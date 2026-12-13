-- HELD matching claims. Not registered, granted to runtime or production-admitted.
-- Exact source reconstruction, immutable action order and one-use cent ranges.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>158
 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270518185000' AND name='owner_external_evidence')
 OR to_regclass('crest.owner_external_match_actions') IS NOT NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.owner_external_match_body(body jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $body$
DECLARE ref jsonb;item jsonb;ordered jsonb;number numeric;name text;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','envelopeId','revisionId','expectedFinanceSequence','slices','reason']
 OR body-ARRAY['reference','envelopeId','revisionId','expectedFinanceSequence','slices','reason']<>'{}'::jsonb OR octet_length(body::text)>393216
 OR jsonb_typeof(body->'slices') IS DISTINCT FROM 'array' OR jsonb_array_length(body->'slices')>1000
 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000
 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 ref:=body->'reference';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','matchId'] OR ref-ARRAY['operationId','recoveryEpoch','matchId']<>'{}'::jsonb
 OR EXISTS(SELECT FROM jsonb_each(ref) WHERE jsonb_typeof(value) IS DISTINCT FROM 'string' OR value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$')
 OR(SELECT count(DISTINCT value) FROM jsonb_each(ref))<>3
 OR EXISTS(SELECT FROM jsonb_each(body) WHERE key IN('envelopeId','revisionId') AND(jsonb_typeof(value) IS DISTINCT FROM 'string' OR value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'))
 OR jsonb_typeof(body->'expectedFinanceSequence') IS DISTINCT FROM 'string' OR body->>'expectedFinanceSequence'!~'^(0|[1-9][0-9]{0,18})$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 IF(body->>'expectedFinanceSequence')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(body->'slices') LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['allocationId','allocationOffsetCents','componentKind','componentId','componentOffsetCents','cents']
  OR item-ARRAY['allocationId','allocationOffsetCents','componentKind','componentId','componentOffsetCents','cents']<>'{}'::jsonb
  OR EXISTS(SELECT FROM jsonb_each(item) WHERE key IN('allocationId','componentId') AND(jsonb_typeof(value) IS DISTINCT FROM 'string' OR value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'))
  OR jsonb_typeof(item->'componentKind') IS DISTINCT FROM 'string' OR item->>'componentKind' NOT IN('custody_movement','personal_funding','receipt_gross','receipt_fee')
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
  FOREACH name IN ARRAY ARRAY['allocationOffsetCents','componentOffsetCents','cents'] LOOP
   IF jsonb_typeof(item->name) IS DISTINCT FROM 'string' OR item->>name!~'^(0|[1-9][0-9]{0,18})$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
   number:=(item->>name)::numeric;
   IF number>9223372036854775807 OR(name='cents' AND number=0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
  END LOOP;
  IF(item->>'allocationOffsetCents')::numeric+(item->>'cents')::numeric>9223372036854775808 OR(item->>'componentOffsetCents')::numeric+(item->>'cents')::numeric>9223372036854775808
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 END LOOP;
 SELECT coalesce(jsonb_agg(value ORDER BY value->>'allocationId',(value->>'allocationOffsetCents')::bigint,value->>'componentKind',value->>'componentId'),'[]'::jsonb) INTO ordered FROM jsonb_array_elements(body->'slices');
 RETURN jsonb_set(body,'{slices}',ordered);
END $body$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_body(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_body(jsonb) TO crest_finance_account_owner,crest_finance_integrity_owner;

CREATE TABLE crest.owner_external_match_actions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),
 action_kind text NOT NULL CHECK(action_kind IN('match','release')),sequence bigint NOT NULL CHECK(sequence>0),
 envelope_id uuid NOT NULL,revision_id uuid NOT NULL,target_match_id uuid,
 body jsonb NOT NULL CHECK(jsonb_typeof(body)='object'),operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,sequence),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,envelope_id) REFERENCES crest.owner_external_envelopes(business_id,id),
 FOREIGN KEY(business_id,revision_id) REFERENCES crest.owner_external_evidence_revisions(business_id,id),
 FOREIGN KEY(business_id,target_match_id) REFERENCES crest.owner_external_match_actions(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK((action_kind='release')=(target_match_id IS NOT NULL)),CHECK(target_match_id IS DISTINCT FROM id)
);
CREATE UNIQUE INDEX owner_external_match_one_release ON crest.owner_external_match_actions(business_id,target_match_id) WHERE action_kind='release';
CREATE INDEX owner_external_match_envelope ON crest.owner_external_match_actions(business_id,envelope_id,sequence);
CREATE INDEX owner_external_match_ranges ON crest.owner_external_match_actions USING gin(body jsonb_path_ops) WHERE action_kind='match';
ALTER TABLE crest.owner_external_match_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_match_actions FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON crest.owner_external_match_actions TO crest_finance_account_owner;
GRANT SELECT ON crest.owner_external_match_actions TO crest_finance_integrity_owner;
CREATE POLICY external_match_read ON crest.owner_external_match_actions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY external_match_integrity ON crest.owner_external_match_actions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY external_match_append ON crest.owner_external_match_actions FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid
 AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(owner_external_match_actions.business_id,owner_external_match_actions.operation_id,owner_external_match_actions.created_by) AND o.state='pending' AND o.command_type=CASE owner_external_match_actions.action_kind WHEN 'match' THEN 'finance.owner.external_match.save' ELSE 'finance.owner.external_match.release' END));
CREATE TRIGGER external_match_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_external_match_actions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();

CREATE POLICY external_match_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_match_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY external_match_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY external_match_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire'));
CREATE POLICY external_match_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_external_match_actions');
CREATE POLICY external_match_audit_original ON crest_private.audit_events FOR SELECT TO crest_finance_account_owner USING(entity_kind='owner_external_match_actions' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_match_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='owner_external_match_actions' AND action IN('record','release','retire') AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_match_component(requested_business uuid,requested_kind text,component uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $component$
DECLARE result jsonb;
BEGIN
 IF requested_kind='custody_movement' THEN
  SELECT jsonb_build_object('id',m.id,'eventId',e.id,'channelId',m.channel_id,'ownerId',m.owner_actor_id,'accountId',m.account_id,'effectiveOn',e.effective_on,
   'signedCents',(CASE m.direction WHEN 'increase' THEN m.cents ELSE -m.cents END)::text,'fundingElection',NULL,'evidenceId',m.evidence_id,
   'receiptId',CASE WHEN EXISTS(SELECT FROM crest.receipt_embedded_fees f WHERE(f.business_id,f.payment_id)=(e.business_id,e.payment_id)) THEN e.payment_id ELSE NULL END,
   'receiptBasis',CASE WHEN EXISTS(SELECT FROM crest.receipt_embedded_fees f WHERE(f.business_id,f.payment_id)=(e.business_id,e.payment_id)) THEN 'net' ELSE NULL END)
  INTO result FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  JOIN crest.money_channel_versions v ON(v.business_id,v.id,v.channel_id,v.owner_actor_id,v.account_id)=(m.business_id,m.channel_version_id,m.channel_id,m.owner_actor_id,m.account_id)
  WHERE m.business_id=requested_business AND m.id=component AND m.flow='external' AND v.ownership_scope='mixed_personal'
   AND NOT EXISTS(SELECT FROM crest.receipt_embedded_fees f JOIN crest.payments p ON(p.business_id,p.id)=(f.business_id,f.payment_id) WHERE(f.business_id,f.payment_id)=(e.business_id,e.payment_id)
    AND(f.net_cents<>m.cents OR p.gross_cents::numeric<>f.net_cents::numeric+f.cents::numeric OR m.direction<>'increase' OR m.cause<>'receipt'));
 ELSIF requested_kind='personal_funding' THEN
  SELECT jsonb_build_object('id',f.id,'eventId',e.id,'channelId',v.channel_id,'ownerId',f.owner_actor_id,'accountId',v.account_id,'effectiveOn',e.effective_on,
   'signedCents',(-f.personal_cents)::text,'fundingElection',f.personal_kind,'evidenceId',p.evidence_id)
  INTO result FROM crest.owner_funding_splits f JOIN crest.financial_events e ON(e.business_id,e.id)=(f.business_id,f.event_id)
  JOIN crest.posted_expenses p ON(p.business_id,p.id)=(f.business_id,f.posted_expense_id)
  JOIN crest.money_channel_versions v ON(v.business_id,v.id,v.owner_actor_id)=(p.business_id,p.channel_version_id,f.owner_actor_id)
  WHERE f.business_id=requested_business AND f.id=component AND v.ownership_scope='mixed_personal' AND e.template='P12' AND e.effective_on=p.paid_on
   AND f.personal_kind IN('contribution','reimbursement_due') AND f.personal_cents>0 AND f.custody_cents::numeric+f.personal_cents::numeric=p.gross_cents AND f.dedicated_cents=0;
 ELSIF requested_kind='receipt_gross' THEN
  SELECT jsonb_build_object('id',p.id,'eventId',e.id,'channelId',v.channel_id,'ownerId',v.owner_actor_id,'accountId',v.account_id,'effectiveOn',e.effective_on,
   'signedCents',p.gross_cents::text,'fundingElection',NULL,
   'evidenceId',coalesce(f.zero_net_evidence_id,m.evidence_id),'receiptId',p.id,'receiptBasis','gross_fee')
  INTO result FROM crest.payments p JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id)=(p.business_id,p.id)
  JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(p.business_id,p.id) AND e.template='P03'
  JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id)
  LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id,m.channel_id)=(e.business_id,e.id,v.channel_id)
  WHERE p.business_id=requested_business AND p.id=component AND v.ownership_scope='mixed_personal' AND v.account_id=p.account_id AND e.effective_on=p.actual_on
   AND p.gross_cents::numeric=f.net_cents::numeric+f.cents::numeric AND f.cents>0 AND f.net_cents>=0
   AND((f.net_cents=0 AND m.id IS NULL) OR(f.net_cents>0 AND m.cents=f.net_cents AND m.direction='increase' AND m.flow='external' AND m.cause='receipt'))
   AND EXISTS(SELECT FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
    JOIN crest.account_mapping_versions mapping ON(mapping.business_id,mapping.id,mapping.account_id)=(f.business_id,f.mapping_id,l.account_id)
    WHERE(j.business_id,j.event_id)=(e.business_id,e.id) AND l.purpose='receipt_fee' AND l.fixed_mapping_id=f.mapping_id AND l.debit_cents=f.cents AND l.credit_cents=0);
 ELSIF requested_kind='receipt_fee' THEN
  SELECT jsonb_build_object('id',fc.id,'eventId',e.id,'channelId',v.channel_id,'ownerId',v.owner_actor_id,'accountId',v.account_id,'effectiveOn',e.effective_on,
   'signedCents',(-fc.cents)::text,'fundingElection',NULL,'evidenceId',coalesce(f.zero_net_evidence_id,m.evidence_id),'receiptId',p.id,'receiptBasis','gross_fee',
   'feeIdentity',jsonb_build_object('namespace',fc.id_namespace,'id',fc.external_id))
  INTO result FROM crest.fee_components fc JOIN crest.financial_events e ON(e.business_id,e.id)=(fc.business_id,fc.event_id) AND e.template='P03'
  JOIN crest.payments p ON(p.business_id,p.id)=(e.business_id,e.payment_id)
  JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id)=(p.business_id,p.id)
  JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id)
  JOIN crest.journal_lines line ON(line.business_id,line.id,line.fixed_mapping_id)=(fc.business_id,fc.journal_line_id,f.mapping_id)
  JOIN crest.journal_entries journal ON(journal.business_id,journal.id,journal.event_id)=(line.business_id,line.entry_id,e.id)
  LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id,m.channel_id)=(e.business_id,e.id,v.channel_id)
  WHERE fc.business_id=requested_business AND fc.id=component AND fc.mode='embedded' AND fc.economic_account_id=v.account_id AND fc.provider_namespace=v.provider_namespace
   AND fc.cents>0 AND fc.expected_remaining_cents>=fc.cents AND fc.expected_remaining_cents<=f.cents
   AND fc.source_sha256=crest_private.embedded_fee_line(fc.business_id,fc.event_id,fc.journal_line_id)->>'sourceSha256'
   AND v.ownership_scope='mixed_personal' AND v.account_id=p.account_id AND e.effective_on=p.actual_on AND p.gross_cents::numeric=f.net_cents::numeric+f.cents::numeric
   AND line.purpose='receipt_fee' AND line.debit_cents=f.cents AND line.credit_cents=0
   AND((f.net_cents=0 AND m.id IS NULL) OR(f.net_cents>0 AND m.cents=f.net_cents AND m.direction='increase' AND m.flow='external' AND m.cause='receipt'))
   AND NOT EXISTS(SELECT FROM crest.fee_components other WHERE(other.business_id,other.event_id,other.journal_line_id)=(fc.business_id,fc.event_id,fc.journal_line_id) AND other.id<>fc.id
    AND numrange(f.cents::numeric-other.expected_remaining_cents::numeric,f.cents::numeric-other.expected_remaining_cents::numeric+other.cents::numeric,'[)')
     &&numrange(f.cents::numeric-fc.expected_remaining_cents::numeric,f.cents::numeric-fc.expected_remaining_cents::numeric+fc.cents::numeric,'[)'));
 END IF;
 IF result IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_COMPONENT_REQUIRED';END IF;
 RETURN result;
END $component$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_component(uuid,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_component(uuid,text,uuid) TO crest_finance_account_owner;

CREATE FUNCTION crest_private.owner_external_match_review(requested_business uuid,envelope uuid,revision uuid,claim_sequence bigint,body jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE root crest.owner_external_envelopes;r crest.owner_external_evidence_revisions;v crest.money_channel_versions;item jsonb;allocation jsonb;component jsonb;evidence crest.external_money_evidence;
 a_start numeric;c_start numeric;amount numeric;a_end numeric;c_end numeric;total numeric;business numeric:=0;personal numeric:=0;custody numeric:=0;funding numeric:=0;signed numeric;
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
  IF item->>'componentKind'='receipt_fee' AND NOT EXISTS(SELECT FROM jsonb_array_elements(body->'slices')selected WHERE selected->>'componentKind'='receipt_gross' AND selected->>'componentId'=component->>'receiptId') THEN
   -- A separate provider fee entry uses its original economic fee identity.
   -- A combined gross/fee envelope instead uses the receipt's original identity.
   IF(component->'feeIdentity'->>'namespace',component->'feeIdentity'->>'id') IS DISTINCT FROM(root.id_namespace,root.external_id)
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_IDENTITY_REQUIRED';END IF;
  ELSIF component->>'evidenceId' IS NOT NULL THEN
   SELECT * INTO STRICT evidence FROM crest.external_money_evidence WHERE(business_id,id)=(requested_business,(component->>'evidenceId')::uuid);
   IF(evidence.provider_namespace,evidence.external_account_id,evidence.id_namespace,evidence.external_id,evidence.confirmed_on) IS DISTINCT FROM(v.provider_namespace,v.account_id,root.id_namespace,root.external_id,(r.content->>'externalOn')::date)
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_IDENTITY_REQUIRED';END IF;
  END IF;
  IF component->>'receiptId' IS NOT NULL THEN
   -- Net and gross/fee are alternative presentations of one economic receipt.
   -- Preserve this exclusion even without a legacy external identity.
   IF EXISTS(SELECT FROM crest.owner_external_match_actions a CROSS JOIN LATERAL jsonb_array_elements(a.body->'slices')used
    CROSS JOIN LATERAL(SELECT crest_private.owner_external_match_component(requested_business,used->>'componentKind',(used->>'componentId')::uuid) AS source)s
    WHERE a.business_id=requested_business AND a.action_kind='match' AND a.sequence<claim_sequence
     AND s.source->>'receiptId'=component->>'receiptId' AND s.source->>'receiptBasis'<>component->>'receiptBasis'
     AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id) AND released.sequence<claim_sequence))
   OR EXISTS(SELECT FROM jsonb_array_elements(body->'slices')selected
    CROSS JOIN LATERAL(SELECT crest_private.owner_external_match_component(requested_business,selected->>'componentKind',(selected->>'componentId')::uuid) AS source)s
    WHERE s.source->>'receiptId'=component->>'receiptId' AND s.source->>'receiptBasis'<>component->>'receiptBasis')
   THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_RECEIPT_BASIS_REQUIRED';END IF;

  END IF;
  a_start:=(item->>'allocationOffsetCents')::numeric;c_start:=(item->>'componentOffsetCents')::numeric;amount:=(item->>'cents')::numeric;a_end:=a_start+amount;c_end:=c_start+amount;
  IF a_end>abs((allocation->>'signedCents')::numeric) OR c_end>abs((component->>'signedCents')::numeric)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_REQUIRED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_match_actions a CROSS JOIN LATERAL jsonb_array_elements(a.body->'slices')used WHERE a.business_id=requested_business AND a.action_kind='match' AND a.sequence<claim_sequence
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
REVOKE ALL ON FUNCTION crest_private.owner_external_match_review(uuid,uuid,uuid,bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_review(uuid,uuid,uuid,bigint,jsonb) TO crest_finance_account_owner;

CREATE FUNCTION crest_private.owner_external_match_action_receipt(requested_business uuid,requested_action uuid) RETURNS jsonb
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
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.origin,op.recovery_epoch) IS DISTINCT FROM(command,'committed'::text,1,1,a.created_by,a.created_by,'manual'::text,a.recovery_epoch)
 OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM expected OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array(command,1,a.business_id,a.created_by,a.recovery_epoch,a.body)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE business_id=a.business_id AND operation_id=a.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events e WHERE(e.business_id,e.operation_id,e.actor_id,e.created_by,e.entity_kind,e.entity_id,e.entity_version,e.action,e.reason,e.origin)=(a.business_id,a.operation_id,a.created_by,a.created_by,'owner_external_match_actions',a.id,1,audit_action,a.body->>'reason','manual') AND e.import_row_id IS NULL AND e.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_AUDIT_REQUIRED';END IF;
 RETURN expected;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_action_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_action_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_owner_external_match_action() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $trigger$
BEGIN PERFORM crest_private.owner_external_match_action_receipt(NEW.business_id,NEW.id);RETURN NULL;END $trigger$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_external_match_action() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_external_match_action() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_external_match_verify AFTER INSERT ON crest.owner_external_match_actions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_owner_external_match_action();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_owner_external_match(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE operation uuid;match uuid;envelope uuid;revision uuid;claimed uuid;digest text;prior crest_private.operations;sequence bigint;proof jsonb;receipt jsonb;finance_sequence bigint;
BEGIN
 body:=crest_private.owner_external_match_body(body);operation:=(body->'reference'->>'operationId')::uuid;match:=(body->'reference'->>'matchId')::uuid;envelope:=(body->>'envelopeId')::uuid;revision:=(body->>'revisionId')::uuid;
 IF expected_epoch IS NULL OR(body->'reference'->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.save',1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.owner.external_match.save',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO prior FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,operation);
  IF NOT FOUND OR prior.state<>'committed' OR(prior.recovery_epoch,prior.payload_hash) IS DISTINCT FROM(expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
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

CREATE FUNCTION crest_commands.release_fictional_owner_external_match(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $release$
DECLARE operation uuid;release uuid;match uuid;claimed uuid;digest text;prior crest_private.operations;target crest.owner_external_match_actions;sequence bigint;receipt jsonb;ref jsonb;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','matchId','reason'] OR body-ARRAY['reference','matchId','reason']<>'{}'::jsonb
 OR jsonb_typeof(body->'matchId') IS DISTINCT FROM 'string' OR body->>'matchId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 ref:=body->'reference';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','releaseId'] OR ref-ARRAY['operationId','recoveryEpoch','releaseId']<>'{}'::jsonb
 OR EXISTS(SELECT FROM jsonb_each(ref) WHERE jsonb_typeof(value) IS DISTINCT FROM 'string' OR value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT value) FROM jsonb_each(ref))<>3
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 operation:=(ref->>'operationId')::uuid;release:=(ref->>'releaseId')::uuid;match:=(body->>'matchId')::uuid;
 IF expected_epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>expected_epoch OR release=match THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.release',1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.owner.external_match.release',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO prior FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,operation);
  IF NOT FOUND OR prior.state<>'committed' OR(prior.recovery_epoch,prior.payload_hash) IS DISTINCT FROM(expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',prior.result);
 END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO target FROM crest.owner_external_match_actions WHERE(business_id,id)=(requested_business,match);
 IF NOT FOUND OR target.action_kind<>'match' OR EXISTS(SELECT FROM crest.owner_external_match_actions WHERE business_id=requested_business AND target_match_id=match)
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_RELEASE_REQUIRED';END IF;
 SELECT coalesce(max(a.sequence),0)+1 INTO sequence FROM crest.owner_external_match_actions a WHERE business_id=requested_business;
 INSERT INTO crest.owner_external_match_actions(id,business_id,action_kind,sequence,envelope_id,revision_id,target_match_id,body,operation_id,recovery_epoch,created_by) VALUES(release,requested_business,'release',sequence,target.envelope_id,target.revision_id,match,body,operation,expected_epoch,expected_actor);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'actionId',release,'actionKind','release','sequence',sequence::text,'operationId',operation,'recoveryEpoch',expected_epoch,'envelopeId',target.envelope_id,'revisionId',target.revision_id,'targetMatchId',match,'body',body,'totals','{}'::jsonb);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'owner_external_match_actions',release,1,'release',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(requested_business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $release$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_owner_external_match(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION crest_commands.release_fictional_owner_external_match(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Raw role inserts must take the same finance fence and source-version checks
-- before their independent deferred operation/audit/range verification.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_owner_external_match_action() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
BEGIN
 IF NEW.business_id IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SCOPE_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 IF NEW.action_kind='match' AND((NEW.body->>'expectedFinanceSequence')::bigint IS DISTINCT FROM(SELECT coalesce(max(commit_sequence),0) FROM crest.atomic_finance_groups WHERE business_id=NEW.business_id)
  OR NEW.revision_id IS DISTINCT FROM(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=NEW.business_id AND r.envelope_id=NEW.envelope_id ORDER BY r.sequence DESC LIMIT 1))
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_CHANGED';END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.lock_owner_external_match_action() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_owner_external_match_action() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_external_match_fence BEFORE INSERT ON crest.owner_external_match_actions FOR EACH ROW EXECUTE FUNCTION crest_private.lock_owner_external_match_action();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_owner_external_match(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 original_epoch uuid,original_operation uuid,original_action uuid,original_kind text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;receipt jsonb;expected_command text;
BEGIN
 IF review_epoch IS NULL OR original_epoch IS NULL OR original_operation IS NULL OR original_action IS NULL OR original_kind IS NULL OR original_kind NOT IN('match','release') OR original_operation IN(original_epoch,original_action) OR original_epoch=original_action
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=requested_business AND active_epoch=review_epoch) THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,original_operation);
 IF NOT FOUND THEN
  IF EXISTS(SELECT FROM crest.owner_external_match_actions WHERE business_id=requested_business AND id=original_action) THEN RETURN jsonb_build_object('state','review_required');END IF;
  RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 END IF;
 IF saved.state<>'committed' OR saved.actor_id<>expected_actor THEN RETURN jsonb_build_object('state','review_required');END IF;
 IF saved.command_type='finance.owner.external_match.retire' THEN
  receipt:=saved.result;
  IF(receipt->>'actionId',receipt->>'originalKind',receipt->>'originalEpoch') IS DISTINCT FROM(original_action::text,original_kind,original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
  IF receipt IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'actionId',original_action,'originalKind',original_kind,'originalEpoch',original_epoch,'reviewEpoch',saved.recovery_epoch,'reason',receipt->>'reason','auditEventId',receipt->>'auditEventId')
  OR saved.schema_version<>1 OR saved.result_schema_version<>1 OR saved.created_by<>expected_actor OR saved.origin<>'manual' OR saved.import_row_id IS NOT NULL
  OR saved.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.retire',1,requested_business,expected_actor,saved.recovery_epoch,original_epoch,original_operation,original_action,original_kind,receipt->>'reason')::text,'UTF8')),'hex')
  OR EXISTS(SELECT FROM crest.owner_external_match_actions WHERE business_id=requested_business AND(id=original_action OR operation_id=original_operation))
  OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)=((receipt->>'auditEventId')::uuid,requested_business,original_operation,expected_actor,expected_actor,'owner_external_match_actions',original_action,1,'retire',receipt->>'reason','manual') AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_ORIGINAL_REQUIRED';END IF;
  RETURN jsonb_build_object('state','retired','receipt',receipt);
 END IF;
 expected_command:=CASE original_kind WHEN 'match' THEN 'finance.owner.external_match.save' ELSE 'finance.owner.external_match.release' END;
 IF saved.command_type<>expected_command OR saved.recovery_epoch<>original_epoch OR NOT EXISTS(SELECT FROM crest.owner_external_match_actions WHERE business_id=requested_business AND id=original_action AND operation_id=original_operation AND action_kind=original_kind)
 THEN RETURN jsonb_build_object('state','review_required');END IF;
 receipt:=crest_private.owner_external_match_action_receipt(requested_business,original_action);
 IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_ORIGINAL_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;

CREATE FUNCTION crest_commands.retire_fictional_owner_external_match(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 original_epoch uuid,original_operation uuid,original_action uuid,original_kind text,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;claimed uuid;digest text;audit uuid:=gen_random_uuid();
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_owner_external_match($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
 IF original->>'state'<>'absent' THEN RETURN original;END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'actionId',original_action,'originalKind',original_kind,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.retire',1,requested_business,expected_actor,review_epoch,original_epoch,original_operation,original_action,original_kind,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,original_operation,expected_actor,'finance.owner.external_match.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_owner_external_match($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);END IF;
 -- Save/release and retirement claim the original operation before finance.
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF EXISTS(SELECT FROM crest.owner_external_match_actions WHERE business_id=requested_business AND(id=original_action OR operation_id=original_operation)) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_CHANGED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit,requested_business,original_operation,expected_actor,expected_actor,'owner_external_match_actions',original_action,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(requested_business,original_operation);
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_external_match(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_external_match(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_owner_external_match_retirement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
DECLARE r jsonb;retire_reason text;
BEGIN
 r:=NEW.result;retire_reason:=r->>'reason';
 IF NEW.schema_version<>1 OR NEW.result_schema_version<>1 OR NEW.created_by<>NEW.actor_id OR NEW.origin<>'manual' OR NEW.import_row_id IS NOT NULL
 OR r IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',NEW.business_id,'operationId',NEW.operation_id,'actionId',r->>'actionId','originalKind',r->>'originalKind','originalEpoch',r->>'originalEpoch','reviewEpoch',NEW.recovery_epoch,'reason',retire_reason,'auditEventId',r->>'auditEventId')
 OR r->>'originalKind' NOT IN('match','release') OR r->>'originalKind' IS NULL OR r->>'actionId' IS NULL OR r->>'originalEpoch' IS NULL OR r->>'auditEventId' IS NULL
 OR retire_reason IS NULL OR char_length(retire_reason) NOT BETWEEN 1 AND 1000 OR retire_reason<>btrim(retire_reason) OR retire_reason~'[[:cntrl:]]'
 OR NEW.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.retire',1,NEW.business_id,NEW.actor_id,NEW.recovery_epoch,(r->>'originalEpoch')::uuid,NEW.operation_id,(r->>'actionId')::uuid,r->>'originalKind',retire_reason)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.owner_external_match_actions WHERE business_id=NEW.business_id AND(id=(r->>'actionId')::uuid OR operation_id=NEW.operation_id))
 OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE business_id=NEW.business_id AND operation_id=NEW.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)=((r->>'auditEventId')::uuid,NEW.business_id,NEW.operation_id,NEW.actor_id,NEW.actor_id,'owner_external_match_actions',(r->>'actionId')::uuid,1,'retire',retire_reason,'manual') AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_RETIREMENT_REQUIRED';END IF;
 RETURN NULL;
END $retired$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_external_match_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_external_match_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_external_match_retirement_verify AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.owner.external_match.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_owner_external_match_retirement();
RESET ROLE;
