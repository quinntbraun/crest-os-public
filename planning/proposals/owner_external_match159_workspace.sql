-- HELD bounded matching workspace. Appended to the accepted core by the generator.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
-- Write the scalar predicates explicitly: PostgreSQL flattens the equivalent
-- row-equality conjunction when restoring a dump. Keep schema bytes stable
-- across recovery without ignoring any policy predicate or permission.
ALTER POLICY external_match_append ON crest.owner_external_match_actions
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid
 AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=owner_external_match_actions.business_id AND o.operation_id=owner_external_match_actions.operation_id AND o.actor_id=owner_external_match_actions.created_by AND o.state='pending' AND o.command_type=CASE owner_external_match_actions.action_kind WHEN 'match' THEN 'finance.owner.external_match.save' ELSE 'finance.owner.external_match.release' END));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_match_action_retired(requested_business uuid,requested_action uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
 SELECT EXISTS(SELECT FROM crest_private.operations WHERE business_id=requested_business AND command_type='finance.owner.external_match.retire' AND state='committed' AND result->>'actionId'=requested_action::text)
$retired$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_action_retired(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_action_retired(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_external_match_identity_modes(requested_business uuid,envelope uuid,revision uuid,component jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $identity$
DECLARE root crest.owner_external_envelopes;r crest.owner_external_evidence_revisions;v crest.money_channel_versions;e crest.external_money_evidence;receipt_ok boolean:=true;fee_ok boolean:=false;
BEGIN
 SELECT * INTO STRICT root FROM crest.owner_external_envelopes WHERE(business_id,id)=(requested_business,envelope);
 SELECT * INTO STRICT r FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id,id)=(requested_business,envelope,revision);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(requested_business,r.channel_version_id);
 IF(component->>'channelId',component->>'ownerId',component->>'accountId') IS DISTINCT FROM(v.channel_id::text,v.owner_actor_id::text,v.account_id::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_SCOPE_REQUIRED';END IF;
 IF component->>'evidenceId' IS NOT NULL THEN
  SELECT * INTO STRICT e FROM crest.external_money_evidence WHERE(business_id,id)=(requested_business,(component->>'evidenceId')::uuid);
  receipt_ok:=(e.provider_namespace,e.external_account_id,e.id_namespace,e.external_id,e.confirmed_on) IS NOT DISTINCT FROM(v.provider_namespace,v.account_id,root.id_namespace,root.external_id,(r.content->>'externalOn')::date);
 END IF;
 IF component->'feeIdentity' IS NOT NULL THEN fee_ok:=(component->'feeIdentity'->>'namespace',component->'feeIdentity'->>'id') IS NOT DISTINCT FROM(root.id_namespace,root.external_id);END IF;
 RETURN jsonb_build_object('receiptIdentityCompatible',receipt_ok,'feeIdentityCompatible',fee_ok);
END $identity$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_identity_modes(uuid,uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_private.owner_external_match_family_blocked(requested_business uuid,component jsonb,before_sequence bigint) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $family$
 WITH alternatives AS(
  SELECT 'receipt_gross'::text AS kind,(component->>'receiptId')::uuid AS id WHERE component->>'receiptBasis'='net'
  UNION ALL
  SELECT 'receipt_fee',fc.id FROM crest.fee_components fc WHERE component->>'receiptBasis'='net' AND(fc.business_id,fc.event_id)=(requested_business,(component->>'eventId')::uuid) AND fc.mode='embedded'
  UNION ALL
  SELECT 'custody_movement',m.id FROM crest.owner_custody_movements m WHERE component->>'receiptBasis'='gross_fee' AND(m.business_id,m.event_id,m.channel_id)=(requested_business,(component->>'eventId')::uuid,(component->>'channelId')::uuid) AND m.flow='external'
 ) SELECT component->>'receiptId' IS NOT NULL AND EXISTS(
  SELECT FROM alternatives k JOIN crest.owner_external_match_actions a ON a.business_id=requested_business AND a.action_kind='match'
   AND a.body @> jsonb_build_object('slices',jsonb_build_array(jsonb_build_object('componentKind',k.kind,'componentId',k.id)))
  WHERE(before_sequence IS NULL OR a.sequence<before_sequence)
   AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id) AND(before_sequence IS NULL OR released.sequence<before_sequence))
 )
$family$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_family_blocked(uuid,jsonb,bigint) FROM PUBLIC;

CREATE FUNCTION crest_private.owner_external_match_component_capacity(requested_business uuid,kind text,requested_component uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE source jsonb;used record;available_end numeric:=0;capacity numeric;start_at numeric;end_at numeric;available jsonb:='[]';blocked boolean;
BEGIN
 source:=crest_private.owner_external_match_component(requested_business,kind,requested_component);capacity:=abs((source->>'signedCents')::numeric);
 blocked:=crest_private.owner_external_match_family_blocked(requested_business,source,NULL);
 FOR used IN SELECT selected AS slice FROM crest.owner_external_match_actions a CROSS JOIN LATERAL jsonb_array_elements(a.body->'slices')selected
  WHERE a.business_id=requested_business AND a.action_kind='match' AND a.body @> jsonb_build_object('slices',jsonb_build_array(jsonb_build_object('componentKind',kind,'componentId',requested_component)))
   AND selected->>'componentKind'=kind AND selected->>'componentId'=requested_component::text
   AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id))
  ORDER BY(selected->>'componentOffsetCents')::numeric
 LOOP
  start_at:=(used.slice->>'componentOffsetCents')::numeric;end_at:=start_at+(used.slice->>'cents')::numeric;
  IF start_at<available_end OR end_at>capacity OR end_at<=start_at THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_REQUIRED';END IF;
  IF start_at>available_end THEN available:=available||jsonb_build_array(jsonb_build_object('offsetCents',available_end::text,'cents',(start_at-available_end)::text));END IF;
  available_end:=end_at;
  IF jsonb_array_length(available)>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_LIMIT';END IF;
 END LOOP;
 IF available_end<capacity THEN available:=available||jsonb_build_array(jsonb_build_object('offsetCents',available_end::text,'cents',(capacity-available_end)::text));END IF;
 IF jsonb_array_length(available)>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_LIMIT';END IF;
 RETURN jsonb_build_object('source',source,'available',CASE WHEN blocked THEN '[]'::jsonb ELSE available END,'basisBlocked',blocked);
END $capacity$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_component_capacity(uuid,text,uuid) FROM PUBLIC;

CREATE FUNCTION crest_private.owner_external_match_workspace_data(requested_business uuid,envelope uuid,from_on date,through_on date) RETURNS jsonb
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
  states:=states||jsonb_build_array(jsonb_build_object('kind',selected.kind,'id',selected.id,'receiptId',source->>'receiptId','basisBlocked',capacity->'basisBlocked','receiptIdentityCompatible',modes->'receiptIdentityCompatible','feeIdentityCompatible',modes->'feeIdentityCompatible'));
 END LOOP;
 RETURN jsonb_build_object('schemaVersion',1,'state','workspace','businessId',requested_business,'envelopeId',envelope,'fromOn',from_on,'throughOn',through_on,'matchingSequence',matching_sequence::text,
  'snapshot',snapshot,'inventory',jsonb_build_object('schemaVersion',1,'businessId',requested_business,'envelopeId',envelope,'revisionId',r.id,'channelId',root.channel_id,'ownerId',v.owner_actor_id,'accountId',v.account_id,'financeSequence',finance_sequence::text,'components',components),
  'componentStates',states,'unattributedFees',unattributed,'activeMatch',active,'matchingState',CASE WHEN active IS NULL THEN 'unmatched' WHEN current_match.revision_id=r.id THEN 'active' ELSE 'stale' END,'coverageVerified',false,'closeAuthorized',false);
END $workspace$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_workspace_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_workspace_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_external_match_workspace(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_envelope uuid,from_on date,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
BEGIN
 IF requested_envelope IS NULL OR from_on IS NULL OR through_on IS NULL OR from_on>through_on OR from_on<DATE '0001-01-01' OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_WINDOW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN crest_private.owner_external_match_workspace_data(requested_business,requested_envelope,from_on,through_on);
END $read$;
CREATE FUNCTION crest_commands.read_fictional_owner_external_match_history(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_envelope uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE selected record;receipt jsonb;released jsonb;rows jsonb:='[]';more boolean:=false;last_sequence bigint;latest bigint;
BEGIN
 IF requested_envelope IS NULL OR(before_sequence IS NOT NULL AND before_sequence<=0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_CURSOR_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF NOT EXISTS(SELECT FROM crest.owner_external_envelopes WHERE(business_id,id)=(requested_business,requested_envelope)) THEN RETURN jsonb_build_object('schemaVersion',1,'state','absent','businessId',requested_business,'envelopeId',requested_envelope);END IF;
 IF before_sequence IS NOT NULL AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions WHERE business_id=requested_business AND envelope_id=requested_envelope AND sequence=before_sequence) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_CURSOR_REQUIRED';END IF;
 SELECT coalesce(max(sequence),0) INTO latest FROM crest.owner_external_match_actions WHERE business_id=requested_business AND envelope_id=requested_envelope;
 FOR selected IN SELECT * FROM crest.owner_external_match_actions WHERE business_id=requested_business AND envelope_id=requested_envelope AND(before_sequence IS NULL OR sequence<before_sequence) ORDER BY sequence DESC LIMIT 11 LOOP
  IF jsonb_array_length(rows)=10 THEN more:=true;EXIT;END IF;
  receipt:=crest_private.owner_external_match_action_receipt(requested_business,selected.id);released:=NULL;
  IF selected.action_kind='match' THEN SELECT crest_private.owner_external_match_action_receipt(requested_business,id) INTO released FROM crest.owner_external_match_actions WHERE business_id=requested_business AND target_match_id=selected.id;END IF;
  rows:=rows||jsonb_build_array(jsonb_build_object('receipt',receipt,'releaseReceipt',released));last_sequence:=selected.sequence;
 END LOOP;
 RETURN jsonb_build_object('schemaVersion',1,'state','history','businessId',requested_business,'envelopeId',requested_envelope,'beforeSequence',before_sequence::text,'latestSequence',latest::text,'rows',rows,'hasMore',more,'nextBeforeSequence',CASE WHEN more THEN last_sequence::text ELSE NULL END);
END $history$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_external_match_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) FROM PUBLIC;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_external_match_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
