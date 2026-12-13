-- HELD160: subtract evidenced no-movement corrections from current matching
-- capacity. Historical matches use their pinned finance sequence; neither their
-- original receipts nor the original financial source is changed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
-- New saves carry rule-version2; releases and absent-attempt retirement retain
-- version1. Preserve every original scope, actor, state and origin restriction.
ALTER POLICY external_match_operation_claim ON crest_private.operations
 WITH CHECK(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire')
 AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
 AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending'
 AND schema_version=CASE command_type WHEN 'finance.owner.external_match.save' THEN 2 ELSE 1 END AND origin='manual' AND import_row_id IS NULL);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_match_corrected_ranges(requested_business uuid,requested_component uuid,through_finance_sequence bigint DEFAULT NULL) RETURNS int8multirange
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $corrected$
DECLARE source crest.owner_custody_movements;original_event crest.financial_events;result int8multirange:='{}';selected record;total numeric;start_at numeric;end_at numeric;
BEGIN
 SELECT * INTO STRICT source FROM crest.owner_custody_movements WHERE(business_id,id)=(requested_business,requested_component);
 SELECT * INTO STRICT original_event FROM crest.financial_events WHERE(business_id,id)=(requested_business,source.event_id);
 IF source.flow<>'external' OR original_event.owner_settlement_id IS NULL THEN RETURN result;END IF;
 IF through_finance_sequence IS NOT NULL AND through_finance_sequence<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_FINANCE_SEQUENCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.owner_capital_return_reversals c JOIN crest.financial_events e ON(e.business_id,e.owner_capital_return_reversal_id)=(c.business_id,c.id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE(c.business_id,c.original_settlement_id)=(requested_business,original_event.owner_settlement_id) AND(through_finance_sequence IS NULL OR g.commit_sequence<=through_finance_sequence)) THEN RETURN result;END IF;
 -- Source-cent coordinates are fixed by ascending original consumption ID.
 -- Each restoration selects exact lot coordinates inside that consumption.
 SELECT sum(r.cents) INTO total FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.movement_id,r.kind)=(requested_business,source.id,'consume');
 IF total IS DISTINCT FROM source.cents::numeric OR source.direction<>'decrease' OR source.cause<>'capital_return' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_CORRECTION_SOURCE_REQUIRED';END IF;
 FOR selected IN
  WITH originals AS(SELECT r.*,coalesce(sum(r.cents::numeric) OVER(ORDER BY r.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS base
   FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.movement_id,r.kind)=(requested_business,source.id,'consume'))
  SELECT r.base,r.offset_cents AS original_offset,r.cents AS original_cents,restored.offset_cents,restored.cents
  FROM originals r JOIN crest.owner_custody_range_movements restored ON(restored.business_id,restored.restoration_of_id,restored.kind)=(r.business_id,r.id,'restore')
  JOIN crest.owner_capital_return_reversals c ON(c.business_id,c.id,c.original_settlement_id)=(restored.business_id,restored.source_return_reversal_id,original_event.owner_settlement_id)
  JOIN crest.financial_events e ON(e.business_id,e.owner_capital_return_reversal_id,e.id)=(c.business_id,c.id,restored.event_id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE through_finance_sequence IS NULL OR g.commit_sequence<=through_finance_sequence
  ORDER BY r.id,restored.offset_cents,restored.id
 LOOP
  start_at:=selected.base+selected.offset_cents::numeric-selected.original_offset::numeric;end_at:=start_at+selected.cents::numeric;
  IF selected.offset_cents<selected.original_offset OR selected.offset_cents::numeric+selected.cents>selected.original_offset::numeric+selected.original_cents
   OR start_at<0 OR end_at>source.cents OR result&&int8multirange(int8range(start_at::bigint,end_at::bigint,'[)')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_CORRECTION_SOURCE_REQUIRED';END IF;
  result:=result+int8multirange(int8range(start_at::bigint,end_at::bigint,'[)'));
 END LOOP;
 RETURN result;
END $corrected$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_corrected_ranges(uuid,uuid,bigint) FROM PUBLIC;

CREATE OR REPLACE FUNCTION crest_private.owner_external_match_component_capacity(requested_business uuid,kind text,requested_component uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity160$
DECLARE source jsonb;used record;available_end numeric:=0;capacity numeric;start_at numeric;end_at numeric;available jsonb:='[]';blocked boolean;corrected int8multirange:='{}';remaining int8multirange;part int8range;corrected_cents numeric:=0;correction_ranges jsonb:='[]';
BEGIN
 source:=crest_private.owner_external_match_component(requested_business,kind,requested_component);capacity:=abs((source->>'signedCents')::numeric);
 blocked:=crest_private.owner_external_match_family_blocked(requested_business,source,NULL);
 IF kind='custody_movement' THEN corrected:=crest_private.owner_external_match_corrected_ranges(requested_business,requested_component,NULL);END IF;
 remaining:=int8multirange(int8range(0,capacity::bigint,'[)'))-corrected;
 FOR part IN SELECT unnest(corrected) LOOP
  IF jsonb_array_length(correction_ranges)>=1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_LIMIT';END IF;
  corrected_cents:=corrected_cents+upper(part)::numeric-lower(part)::numeric;
  correction_ranges:=correction_ranges||jsonb_build_array(jsonb_build_object('offsetCents',lower(part)::text,'cents',(upper(part)::numeric-lower(part)::numeric)::text));
 END LOOP;
 FOR used IN SELECT selected AS slice FROM crest.owner_external_match_actions a CROSS JOIN LATERAL jsonb_array_elements(a.body->'slices')selected
  WHERE a.business_id=requested_business AND a.action_kind='match' AND selected->>'componentKind'=kind AND selected->>'componentId'=requested_component::text
   AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id))
  ORDER BY(selected->>'componentOffsetCents')::numeric
 LOOP
  start_at:=(used.slice->>'componentOffsetCents')::numeric;end_at:=start_at+(used.slice->>'cents')::numeric;
  IF start_at<available_end OR end_at>capacity OR end_at<=start_at THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_REQUIRED';END IF;
  remaining:=remaining-int8multirange(int8range(start_at::bigint,end_at::bigint,'[)'));available_end:=end_at;
 END LOOP;
 FOR part IN SELECT unnest(remaining) LOOP
  IF jsonb_array_length(available)>=1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_LIMIT';END IF;
  available:=available||jsonb_build_array(jsonb_build_object('offsetCents',lower(part)::text,'cents',(upper(part)::numeric-lower(part)::numeric)::text));
 END LOOP;
 RETURN jsonb_build_object('source',source,'available',CASE WHEN blocked THEN '[]'::jsonb ELSE available END,'basisBlocked',blocked,'correctedCents',corrected_cents::text,'correctedRanges',correction_ranges);
END $capacity160$;

-- The generated remainder pins the accepted159 function bodies before replacing
-- review and workspace. No existing registered migration is edited.

DO $pin$ BEGIN IF(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_private' AND p.proname='owner_external_match_review' AND p.proargtypes=ARRAY['uuid'::regtype::oid,'uuid'::regtype::oid,'uuid'::regtype::oid,'bigint'::regtype::oid,'jsonb'::regtype::oid]::oidvector) IS DISTINCT FROM '0c3b3e3ca44baab02bec9ab32d1ddf798b2d292918b40fa83174295faf7cf7b2' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH160_BASE_REQUIRED';END IF;END $pin$;

DO $pin$ BEGIN IF(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_private' AND p.proname='owner_external_match_workspace_data' AND p.proargtypes=ARRAY['uuid'::regtype::oid,'uuid'::regtype::oid,'date'::regtype::oid,'date'::regtype::oid]::oidvector) IS DISTINCT FROM '746384cb8d8eee70cc952ddcce6f438e5f7d5b4515f0c0c6f7f19dbc1dc7bcc2' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH160_BASE_REQUIRED';END IF;END $pin$;

DO $pin$ BEGIN IF(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_private' AND p.proname='owner_external_match_action_receipt' AND p.proargtypes=ARRAY['uuid'::regtype::oid,'uuid'::regtype::oid]::oidvector) IS DISTINCT FROM '4dbf9ab6a7674cf3794f9a93684be16a870020171fab513467ae6145ee72cc51' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH160_BASE_REQUIRED';END IF;END $pin$;

DO $pin$ BEGIN IF(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_commands' AND p.proname='save_fictional_owner_external_match' AND p.proargtypes=ARRAY['bytea'::regtype::oid,'uuid'::regtype::oid,'uuid'::regtype::oid,'text'::regtype::oid,'uuid'::regtype::oid,'uuid'::regtype::oid,'timestamptz'::regtype::oid,'uuid'::regtype::oid,'uuid'::regtype::oid,'jsonb'::regtype::oid]::oidvector) IS DISTINCT FROM '8bc089fc99006aae990d608a2c2c714f464e4ec938e1ceca802503b7df9ddcb5' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH160_BASE_REQUIRED';END IF;END $pin$;

CREATE OR REPLACE FUNCTION crest_private.owner_external_match_review(requested_business uuid,envelope uuid,revision uuid,claim_sequence bigint,body jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE root crest.owner_external_envelopes;r crest.owner_external_evidence_revisions;v crest.money_channel_versions;item jsonb;allocation jsonb;component jsonb;evidence crest.external_money_evidence;
 identity_modes jsonb;a_start numeric;c_start numeric;amount numeric;a_end numeric;c_end numeric;total numeric;business numeric:=0;personal numeric:=0;custody numeric:=0;funding numeric:=0;signed numeric;
BEGIN
 body:=crest_private.owner_external_match_body(body);
 SELECT * INTO STRICT root FROM crest.owner_external_envelopes WHERE(business_id,id)=(requested_business,envelope);
 SELECT * INTO STRICT r FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id,id)=(requested_business,envelope,revision);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(requested_business,r.channel_version_id);
 IF root.channel_id<>v.channel_id OR v.ownership_scope<>'mixed_personal' OR(body->>'envelopeId')::uuid<>envelope OR(body->>'revisionId')::uuid<>revision
 OR r.content->>'providerStatus'<>'confirmed' OR EXISTS(SELECT FROM jsonb_array_elements(r.content->'allocations')a WHERE a->>'scope'='unknown')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_REVIEW_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.owner_external_match_actions a WHERE a.business_id=requested_business AND a.envelope_id=envelope AND a.action_kind='match' AND a.sequence<claim_sequence
  AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id) AND released.sequence<claim_sequence))
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_ACTIVE_REQUIRED';END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(body->'slices') LOOP
  SELECT value INTO allocation FROM jsonb_array_elements(r.content->'allocations') WHERE value->>'id'=item->>'allocationId';
  IF allocation IS NULL OR allocation->>'scope'<>'business' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_BUSINESS_REQUIRED';END IF;
  component:=crest_private.owner_external_match_component(requested_business,item->>'componentKind',(item->>'componentId')::uuid);
  IF(component->>'channelId',component->>'ownerId',component->>'accountId') IS DISTINCT FROM(v.channel_id::text,v.owner_actor_id::text,v.account_id::text)
  OR sign((component->>'signedCents')::numeric)<>sign((allocation->>'signedCents')::numeric)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_SCOPE_REQUIRED';END IF;
  identity_modes:=crest_private.owner_external_match_identity_modes(requested_business,envelope,revision,component);
  IF item->>'componentKind'='receipt_fee' AND NOT EXISTS(SELECT FROM jsonb_array_elements(body->'slices')selected WHERE selected->>'componentKind'='receipt_gross' AND selected->>'componentId'=component->>'receiptId') THEN
   IF identity_modes->>'feeIdentityCompatible'<>'true' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_IDENTITY_REQUIRED';END IF;
  ELSE
   IF identity_modes->>'receiptIdentityCompatible'<>'true' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_IDENTITY_REQUIRED';END IF;
  END IF;
  IF crest_private.owner_external_match_family_blocked(requested_business,component,claim_sequence)
   OR EXISTS(SELECT FROM jsonb_array_elements(body->'slices')selected
    CROSS JOIN LATERAL(SELECT crest_private.owner_external_match_component(requested_business,selected->>'componentKind',(selected->>'componentId')::uuid) AS source)s
    WHERE s.source->>'receiptId'=component->>'receiptId' AND s.source->>'receiptBasis'<>component->>'receiptBasis')
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_RECEIPT_BASIS_REQUIRED';END IF;
  a_start:=(item->>'allocationOffsetCents')::numeric;c_start:=(item->>'componentOffsetCents')::numeric;amount:=(item->>'cents')::numeric;a_end:=a_start+amount;c_end:=c_start+amount;
  IF item->>'componentKind'='custody_movement' AND EXISTS(SELECT FROM crest_private.operations op WHERE(op.business_id,op.operation_id,op.schema_version)=(requested_business,(body->'reference'->>'operationId')::uuid,2)) AND crest_private.owner_external_match_corrected_ranges(requested_business,(item->>'componentId')::uuid,(body->>'expectedFinanceSequence')::bigint)&&int8multirange(int8range(c_start::bigint,c_end::bigint,'[)')) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_CORRECTED_SOURCE_REQUIRED';END IF;
  IF a_end>abs((allocation->>'signedCents')::numeric) OR c_end>abs((component->>'signedCents')::numeric)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_REQUIRED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_match_actions a CROSS JOIN LATERAL jsonb_array_elements(a.body->'slices')used WHERE a.business_id=requested_business AND a.action_kind='match' AND a.sequence<claim_sequence
   AND a.body @> jsonb_build_object('slices',jsonb_build_array(jsonb_build_object('componentKind',item->>'componentKind','componentId',item->>'componentId')))
   AND used->>'componentKind'=item->>'componentKind' AND used->>'componentId'=item->>'componentId'
   AND (used->>'componentOffsetCents')::numeric<c_end AND (used->>'componentOffsetCents')::numeric+(used->>'cents')::numeric>c_start
   AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id) AND released.sequence<claim_sequence))
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_REQUIRED';END IF;
  signed:=sign((allocation->>'signedCents')::numeric)*amount;
  IF item->>'componentKind'='personal_funding' THEN funding:=funding+signed;ELSE custody:=custody+signed;END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(body->'slices')WITH ORDINALITY a(item,n) CROSS JOIN jsonb_array_elements(body->'slices')WITH ORDINALITY b(item,n) WHERE a.n<b.n AND(
  (a.item->>'allocationId'=b.item->>'allocationId' AND(a.item->>'allocationOffsetCents')::numeric<(b.item->>'allocationOffsetCents')::numeric+(b.item->>'cents')::numeric AND(b.item->>'allocationOffsetCents')::numeric<(a.item->>'allocationOffsetCents')::numeric+(a.item->>'cents')::numeric)
  OR(a.item->>'componentKind'=b.item->>'componentKind' AND a.item->>'componentId'=b.item->>'componentId' AND(a.item->>'componentOffsetCents')::numeric<(b.item->>'componentOffsetCents')::numeric+(b.item->>'cents')::numeric AND(b.item->>'componentOffsetCents')::numeric<(a.item->>'componentOffsetCents')::numeric+(a.item->>'cents')::numeric)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_OVERLAP_REQUIRED';END IF;
 FOR allocation IN SELECT value FROM jsonb_array_elements(r.content->'allocations') LOOP
  IF allocation->>'scope'='business' THEN
   SELECT coalesce(sum((value->>'cents')::numeric),0) INTO total FROM jsonb_array_elements(body->'slices') WHERE value->>'allocationId'=allocation->>'id';
   IF total<>abs((allocation->>'signedCents')::numeric) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_COMPLETE_REQUIRED';END IF;
   business:=business+(allocation->>'signedCents')::numeric;
  ELSE personal:=personal+(allocation->>'signedCents')::numeric;END IF;
 END LOOP;
 IF custody+funding<>business OR business+personal<>(r.content->>'signedCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_BRIDGE_REQUIRED';END IF;
 RETURN jsonb_build_object('businessCents',business::text,'custodyExternalCents',custody::text,'personalFundingExternalCents',funding::text,'excludedPersonalCents',personal::text);
END $review$;
CREATE OR REPLACE FUNCTION crest_private.owner_external_match_workspace_data(requested_business uuid,envelope uuid,from_on date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $workspace$
DECLARE root crest.owner_external_envelopes;r crest.owner_external_evidence_revisions;v crest.money_channel_versions;snapshot jsonb;current_match crest.owner_external_match_actions;active jsonb:=NULL;
 selected record;payment record;source jsonb;capacity jsonb;modes jsonb;components jsonb:='[]';states jsonb:='[]';unattributed jsonb:='[]';missing uuid[]:='{}';counted integer:=0;ranges integer:=0;finance_sequence bigint;matching_sequence bigint;
BEGIN
 SELECT * INTO root FROM crest.owner_external_envelopes WHERE(business_id,id)=(requested_business,envelope);
 IF NOT FOUND THEN RETURN jsonb_build_object('schemaVersion',1,'state','absent','businessId',requested_business,'envelopeId',envelope);END IF;
 SELECT * INTO STRICT r FROM crest.owner_external_evidence_revisions WHERE business_id=requested_business AND envelope_id=envelope ORDER BY sequence DESC LIMIT 1;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(requested_business,r.channel_version_id);
 snapshot:=crest_private.owner_external_evidence_snapshot(requested_business,r.id);
 IF snapshot IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_REQUIRED';END IF;
 SELECT coalesce(max(commit_sequence),0) INTO finance_sequence FROM crest.atomic_finance_groups WHERE business_id=requested_business;
 SELECT coalesce(max(sequence),0) INTO matching_sequence FROM crest.owner_external_match_actions WHERE business_id=requested_business;
 IF(SELECT count(*) FROM crest.owner_external_match_actions a WHERE a.business_id=requested_business AND a.envelope_id=envelope AND a.action_kind='match' AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id)))>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_REQUIRED';END IF;
 SELECT * INTO current_match FROM crest.owner_external_match_actions a WHERE a.business_id=requested_business AND a.envelope_id=envelope AND a.action_kind='match'
  AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id));
 IF FOUND THEN active:=crest_private.owner_external_match_action_receipt(requested_business,current_match.id);END IF;
 -- Missing economic fee attribution is visible; it is never silently projected
 -- as a complete gross/fee family. A retained net movement can still be reviewed.
 FOR payment IN
  SELECT p.id,f.cents,coalesce(sum(fc.cents),0) AS attributed FROM crest.payments p JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id)=(p.business_id,p.id)
  JOIN crest.money_channel_versions channel ON(channel.business_id,channel.id)=(p.business_id,p.channel_version_id)
  JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(p.business_id,p.id) AND e.template='P03'
  LEFT JOIN crest.fee_components fc ON(fc.business_id,fc.event_id)=(e.business_id,e.id) AND fc.mode='embedded'
  WHERE p.business_id=requested_business AND channel.channel_id=root.channel_id AND e.effective_on BETWEEN from_on AND through_on
  GROUP BY p.id,f.cents HAVING coalesce(sum(fc.cents),0)<>f.cents ORDER BY p.id LIMIT 1001
 LOOP
  IF jsonb_array_length(unattributed)>=1000 OR payment.attributed>payment.cents THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_LIMIT';END IF;
  missing:=array_append(missing,payment.id);unattributed:=unattributed||jsonb_build_array(jsonb_build_object('paymentId',payment.id,'feeCents',payment.cents::text,'attributedCents',payment.attributed::text,'unattributedCents',(payment.cents-payment.attributed)::text));
 END LOOP;
 FOR selected IN
  SELECT * FROM(
   SELECT 'custody_movement'::text AS kind,m.id FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
    WHERE m.business_id=requested_business AND m.channel_id=root.channel_id AND m.flow='external' AND e.effective_on BETWEEN from_on AND through_on
   UNION ALL
   SELECT 'personal_funding',f.id FROM crest.owner_funding_splits f JOIN crest.posted_expenses p ON(p.business_id,p.id)=(f.business_id,f.posted_expense_id)
    JOIN crest.money_channel_versions channel ON(channel.business_id,channel.id)=(p.business_id,p.channel_version_id)
    JOIN crest.financial_events e ON(e.business_id,e.id)=(f.business_id,f.event_id)
    WHERE f.business_id=requested_business AND channel.channel_id=root.channel_id AND e.effective_on BETWEEN from_on AND through_on
   UNION ALL
   SELECT 'receipt_gross',p.id FROM crest.payments p JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id)=(p.business_id,p.id)
    JOIN crest.money_channel_versions channel ON(channel.business_id,channel.id)=(p.business_id,p.channel_version_id)
    WHERE p.business_id=requested_business AND channel.channel_id=root.channel_id AND p.actual_on BETWEEN from_on AND through_on AND NOT(p.id=ANY(missing))
   UNION ALL
   SELECT 'receipt_fee',fc.id FROM crest.fee_components fc JOIN crest.financial_events e ON(e.business_id,e.id)=(fc.business_id,fc.event_id) AND e.template='P03'
    JOIN crest.payments p ON(p.business_id,p.id)=(e.business_id,e.payment_id)
    JOIN crest.money_channel_versions channel ON(channel.business_id,channel.id)=(p.business_id,p.channel_version_id)
    WHERE fc.business_id=requested_business AND fc.mode='embedded' AND channel.channel_id=root.channel_id AND e.effective_on BETWEEN from_on AND through_on AND NOT(p.id=ANY(missing))
  )candidates ORDER BY kind,id LIMIT 1001
 LOOP
  counted:=counted+1;IF counted>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_LIMIT';END IF;
  capacity:=crest_private.owner_external_match_component_capacity(requested_business,selected.kind,selected.id);source:=capacity->'source';modes:=crest_private.owner_external_match_identity_modes(requested_business,envelope,r.id,source);
  ranges:=ranges+jsonb_array_length(capacity->'available');IF ranges>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_LIMIT';END IF;
  components:=components||jsonb_build_array(jsonb_build_object('kind',selected.kind,'id',selected.id,'eventId',source->>'eventId','channelId',root.channel_id,'ownerId',v.owner_actor_id,'accountId',v.account_id,'effectiveOn',source->>'effectiveOn','signedCents',source->>'signedCents','flow','external','fundingElection',source->'fundingElection','available',capacity->'available'));
  states:=states||jsonb_build_array(jsonb_build_object('kind',selected.kind,'id',selected.id,'receiptId',source->>'receiptId','basisBlocked',capacity->'basisBlocked','correctedCents',capacity->>'correctedCents','correctedRanges',capacity->'correctedRanges','receiptIdentityCompatible',modes->'receiptIdentityCompatible','feeIdentityCompatible',modes->'feeIdentityCompatible'));
 END LOOP;
 RETURN jsonb_build_object('schemaVersion',2,'state','workspace','businessId',requested_business,'envelopeId',envelope,'fromOn',from_on,'throughOn',through_on,'matchingSequence',matching_sequence::text,
  'snapshot',snapshot,'inventory',jsonb_build_object('schemaVersion',1,'businessId',requested_business,'envelopeId',envelope,'revisionId',r.id,'channelId',root.channel_id,'ownerId',v.owner_actor_id,'accountId',v.account_id,'financeSequence',finance_sequence::text,'components',components),
  'correctionAffectedMatch',active IS NOT NULL AND (EXISTS(SELECT FROM jsonb_array_elements(current_match.body->'slices')part WHERE CASE WHEN part->>'componentKind'='custody_movement' THEN crest_private.owner_external_match_corrected_ranges(requested_business,(part->>'componentId')::uuid,NULL)&&int8multirange(int8range((part->>'componentOffsetCents')::bigint,((part->>'componentOffsetCents')::numeric+(part->>'cents')::numeric)::bigint,'[)')) ELSE false END)),'componentStates',states,'unattributedFees',unattributed,'activeMatch',active,'matchingState',CASE WHEN active IS NULL THEN 'unmatched' WHEN EXISTS(SELECT FROM jsonb_array_elements(current_match.body->'slices')part WHERE CASE WHEN part->>'componentKind'='custody_movement' THEN crest_private.owner_external_match_corrected_ranges(requested_business,(part->>'componentId')::uuid,NULL)&&int8multirange(int8range((part->>'componentOffsetCents')::bigint,((part->>'componentOffsetCents')::numeric+(part->>'cents')::numeric)::bigint,'[)')) ELSE false END) THEN 'source_changed' WHEN current_match.revision_id=r.id THEN 'active' ELSE 'stale' END,'coverageVerified',false,'closeAuthorized',false);
END $workspace$;
CREATE OR REPLACE FUNCTION crest_private.owner_external_match_action_receipt(requested_business uuid,requested_action uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE a crest.owner_external_match_actions;target crest.owner_external_match_actions;op record;expected jsonb;proof jsonb;command text;audit_action text;
BEGIN
 SELECT * INTO STRICT a FROM crest.owner_external_match_actions WHERE(business_id,id)=(requested_business,requested_action);
 IF a.sequence<>(SELECT count(*) FROM crest.owner_external_match_actions WHERE business_id=a.business_id AND sequence<=a.sequence) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_ORDER_REQUIRED';END IF;
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch INTO STRICT op FROM crest_private.operations WHERE(business_id,operation_id)=(a.business_id,a.operation_id);
 IF a.action_kind='match' THEN
  IF a.body IS DISTINCT FROM crest_private.owner_external_match_body(a.body) OR(a.body->'reference'->>'operationId',a.body->'reference'->>'recoveryEpoch',a.body->'reference'->>'matchId') IS DISTINCT FROM(a.operation_id::text,a.recovery_epoch::text,a.id::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
  proof:=crest_private.owner_external_match_review(a.business_id,a.envelope_id,a.revision_id,a.sequence,a.body);command:='finance.owner.external_match.save';audit_action:='record';
 ELSE
  SELECT * INTO STRICT target FROM crest.owner_external_match_actions WHERE(business_id,id)=(a.business_id,a.target_match_id);
  IF target.action_kind<>'match' OR target.sequence>=a.sequence OR(a.envelope_id,a.revision_id) IS DISTINCT FROM(target.envelope_id,target.revision_id)
  OR a.body IS DISTINCT FROM jsonb_build_object('reference',jsonb_build_object('operationId',a.operation_id,'recoveryEpoch',a.recovery_epoch,'releaseId',a.id),'matchId',target.id,'reason',a.body->>'reason')
  OR a.body->>'reason' IS NULL OR char_length(a.body->>'reason') NOT BETWEEN 1 AND 1000 OR a.body->>'reason'<>btrim(a.body->>'reason') OR a.body->>'reason'~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_RELEASE_REQUIRED';END IF;
  proof:='{}';command:='finance.owner.external_match.release';audit_action:='release';
 END IF;
 expected:=jsonb_build_object('schemaVersion',1,'businessId',a.business_id,'actionId',a.id,'actionKind',a.action_kind,'sequence',a.sequence::text,'operationId',a.operation_id,'recoveryEpoch',a.recovery_epoch,'envelopeId',a.envelope_id,'revisionId',a.revision_id,'targetMatchId',a.target_match_id,'body',a.body,'totals',proof);
 IF(op.schema_version<>1 AND(a.action_kind<>'match' OR op.schema_version<>2)) OR(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.origin,op.recovery_epoch) IS DISTINCT FROM(command,'committed'::text,op.schema_version,1,a.created_by,a.created_by,'manual'::text,a.recovery_epoch)
 OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM expected OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array(command,op.schema_version,a.business_id,a.created_by,a.recovery_epoch,a.body)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE business_id=a.business_id AND operation_id=a.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events e WHERE(e.business_id,e.operation_id,e.actor_id,e.created_by,e.entity_kind,e.entity_id,e.entity_version,e.action,e.reason,e.origin)=(a.business_id,a.operation_id,a.created_by,a.created_by,'owner_external_match_actions',a.id,1,audit_action,a.body->>'reason','manual') AND e.import_row_id IS NULL AND e.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_AUDIT_REQUIRED';END IF;
 RETURN expected;
END $verify$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.save_fictional_owner_external_match(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE operation uuid;match uuid;envelope uuid;revision uuid;claimed uuid;digest text;prior crest_private.operations;sequence bigint;proof jsonb;receipt jsonb;finance_sequence bigint;
BEGIN
 body:=crest_private.owner_external_match_body(body);operation:=(body->'reference'->>'operationId')::uuid;match:=(body->'reference'->>'matchId')::uuid;envelope:=(body->>'envelopeId')::uuid;revision:=(body->>'revisionId')::uuid;
 IF expected_epoch IS NULL OR(body->'reference'->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.save',2,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.owner.external_match.save',2,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO prior FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,operation);
  IF prior.schema_version=1 AND prior.command_type='finance.owner.external_match.save' THEN digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.save',1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');END IF;
  IF NOT FOUND OR prior.command_type<>'finance.owner.external_match.save' OR prior.schema_version NOT IN(1,2) OR prior.actor_id<>expected_actor OR prior.state<>'committed' OR(prior.recovery_epoch,prior.payload_hash) IS DISTINCT FROM(expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',prior.result);
 END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT coalesce(max(commit_sequence),0) INTO finance_sequence FROM crest.atomic_finance_groups WHERE business_id=requested_business;
 IF finance_sequence<>(body->>'expectedFinanceSequence')::bigint OR revision IS DISTINCT FROM(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=requested_business AND r.envelope_id=envelope ORDER BY r.sequence DESC LIMIT 1)
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_CHANGED';END IF;
 SELECT coalesce(max(a.sequence),0)+1 INTO sequence FROM crest.owner_external_match_actions a WHERE business_id=requested_business;
 proof:=crest_private.owner_external_match_review(requested_business,envelope,revision,sequence,body);
 INSERT INTO crest.owner_external_match_actions(id,business_id,action_kind,sequence,envelope_id,revision_id,body,operation_id,recovery_epoch,created_by) VALUES(match,requested_business,'match',sequence,envelope,revision,body,operation,expected_epoch,expected_actor);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'actionId',match,'actionKind','match','sequence',sequence::text,'operationId',operation,'recoveryEpoch',expected_epoch,'envelopeId',envelope,'revisionId',revision,'targetMatchId',NULL,'body',body,'totals',proof);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'owner_external_match_actions',match,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(requested_business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Held160 source dictionary18 and finance32 handoff. No source registration.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.business_source_dictionary_v17()'::regprocedure AND proowner='crest_schema_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='efd938729a209da5d2fce981f704c8f862eb52afd754cd84df1153e06b57264d') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_CORRECTION_SOURCE_BASE_REQUIRED';END IF;
END $baseline$;
CREATE FUNCTION crest_private.business_source_dictionary_v18() RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$ SELECT * FROM crest_private.business_source_dictionary_v17() $dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v18() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v18() TO crest_business_source_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v18(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v18() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-external-match-correction-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
 SELECT array_agg(a.attname::text ORDER BY k.position) INTO pk FROM pg_index i
  CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
  JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number WHERE i.indrelid=source_oid AND i.indisprimary;
 IF pk IS NULL OR cardinality(pk)>16 OR after_key IS NOT NULL AND cardinality(after_key)<>cardinality(pk)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
  THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
  ELSE format('t.%I::text',field) END),',' ORDER BY position),
  jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
  FROM unnest(d.fields) WITH ORDINALITY f(field,position) JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field;
 SELECT 'ARRAY['||string_agg(format('t.%I::text',field),',' ORDER BY position)||']::text[]' INTO key_sql FROM unnest(pk) WITH ORDINALITY f(field,position);
 EXECUTE format('SELECT coalesce(jsonb_agg(value ORDER BY key COLLATE "C"),''[]''::jsonb),coalesce(jsonb_agg(to_jsonb(key) ORDER BY key COLLATE "C"),''[]''::jsonb) FROM (SELECT %s AS key,jsonb_build_object(%s) AS value FROM %s t WHERE t.%I=$1 AND ($2::text[] IS NULL OR (%s COLLATE "C")>($2::text[] COLLATE "C")) ORDER BY %s COLLATE "C" LIMIT $3) bounded',key_sql,projection,source_oid::regclass,d.business_column,key_sql,key_sql)
  INTO data,keys USING requested_business,after_key,page_size+1;
 IF jsonb_array_length(data)>page_size THEN data:=data-page_size;next_cursor:=keys->(page_size-1); END IF;
 IF octet_length(data::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v18(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v18(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

-- Proposed160 permissions. No owner installation or HTTP feature activation.
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v160(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>160
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v32','sourceSchemaVersion',source_version,
   'appReleaseId',app_release,'businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,
   'observedAt',observed_at,'manifestSha256',manifest_digest,'archiveSha256',archive_digest,'archiveBytes',archive_bytes);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.export_access',1,expected_epoch,
  encode(sha256(convert_to(scope::text,'UTF8')),'hex'),expected_actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'finance_export_accesses',operation,1,'authorized_handoff',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,
  'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=operation AND actor_id=expected_actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $handoff$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v160(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v18(uuid,text,text,text[],integer) TO crest_export;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v160(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;
