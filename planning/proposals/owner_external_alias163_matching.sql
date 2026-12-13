-- Held163 versioned original-bound alternate identity match admission.
RESET ROLE;
DO $baseline$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR to_regprocedure('crest_private.owner_external_alias_identity_modes(uuid,uuid,uuid,jsonb,bigint,uuid[],boolean)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_BASE_REQUIRED';END IF;
 IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_private.owner_external_match_review(uuid,uuid,uuid,bigint,jsonb)'::regprocedure) IS DISTINCT FROM 'a6d711b3279d050c442749c623f32ddd15aa13557849bbe7216745416d87a78f' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_BASE_REQUIRED';END IF;
 IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_private.owner_external_match_action_receipt(uuid,uuid)'::regprocedure) IS DISTINCT FROM 'aa68b24f9caeb053dbdfdb34f3536877c7f529a6408279cf07cd1dc33dc17c8a' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_BASE_REQUIRED';END IF;
 IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_commands.save_fictional_owner_external_match(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure) IS DISTINCT FROM '50b64b03da1d5661f7320555bd75d2c76a4674daad37863b629e43f95892fbb7' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
ALTER POLICY external_match_operation_claim ON crest_private.operations
 WITH CHECK(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire')
 AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
 AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending'
 AND (CASE WHEN command_type='finance.owner.external_match.save' THEN schema_version IN(2,3) ELSE schema_version=1 END) AND origin='manual' AND import_row_id IS NULL);
ALTER FUNCTION crest_private.owner_external_match_body(jsonb) RENAME TO owner_external_match_body_pre_alias163;
CREATE FUNCTION crest_private.owner_external_match_body(body jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $body$
DECLARE original jsonb;review jsonb;links jsonb;
BEGIN
 IF NOT(body?'aliasReview') THEN RETURN crest_private.owner_external_match_body_pre_alias163(body);END IF;
 original:=crest_private.owner_external_match_body_pre_alias163(body-'aliasReview');review:=body->'aliasReview';
 IF jsonb_typeof(review) IS DISTINCT FROM 'object' OR NOT review?&ARRAY['sequence','linkIds'] OR review-ARRAY['sequence','linkIds']<>'{}'::jsonb
 OR octet_length(body::text)>393216 OR jsonb_array_length(body->'slices')=0 OR jsonb_typeof(review->'sequence') IS DISTINCT FROM 'string' OR review->>'sequence'!~'^[1-9][0-9]{0,18}$'
 OR jsonb_typeof(review->'linkIds') IS DISTINCT FROM 'array' OR jsonb_array_length(review->'linkIds') NOT BETWEEN 1 AND 1000
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 IF (review->>'sequence')::numeric>9223372036854775807 OR EXISTS(SELECT FROM jsonb_array_elements(review->'linkIds') x WHERE jsonb_typeof(x) IS DISTINCT FROM 'string' OR x#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$')
 OR (SELECT count(DISTINCT x) FROM jsonb_array_elements(review->'linkIds') x)<>jsonb_array_length(review->'linkIds') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 SELECT jsonb_agg(x ORDER BY x#>>'{}') INTO links FROM jsonb_array_elements(review->'linkIds') x;
 RETURN original||jsonb_build_object('aliasReview',jsonb_build_object('sequence',review->>'sequence','linkIds',links));
END $body$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_body(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_body(jsonb) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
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
  IF body?'aliasReview' THEN
   identity_modes:=crest_private.owner_external_alias_identity_modes(requested_business,envelope,revision,component,(body->'aliasReview'->>'sequence')::bigint,ARRAY(SELECT jsonb_array_elements_text(body->'aliasReview'->'linkIds')::uuid),false);
  ELSE identity_modes:=crest_private.owner_external_match_identity_modes(requested_business,envelope,revision,component);END IF;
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
  IF item->>'componentKind'='custody_movement' AND EXISTS(SELECT FROM crest_private.operations op WHERE(op.business_id,op.operation_id)=(requested_business,(body->'reference'->>'operationId')::uuid) AND op.schema_version IN(2,3)) AND crest_private.owner_external_match_corrected_ranges(requested_business,(item->>'componentId')::uuid,(body->>'expectedFinanceSequence')::bigint)&&int8multirange(int8range(c_start::bigint,c_end::bigint,'[)')) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_CORRECTED_SOURCE_REQUIRED';END IF;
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
 IF(op.schema_version<>1 AND(a.action_kind<>'match' OR op.schema_version NOT IN(2,3))) OR (a.action_kind='match' AND (a.body?'aliasReview') IS DISTINCT FROM (op.schema_version=3)) OR(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.origin,op.recovery_epoch) IS DISTINCT FROM(command,'committed'::text,op.schema_version,1,a.created_by,a.created_by,'manual'::text,a.recovery_epoch)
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
DECLARE operation uuid;match uuid;envelope uuid;revision uuid;claimed uuid;digest text;prior crest_private.operations;sequence bigint;proof jsonb;receipt jsonb;finance_sequence bigint;operation_schema integer;item jsonb;component jsonb;
BEGIN
 body:=crest_private.owner_external_match_body(body);operation_schema:=CASE WHEN body?'aliasReview' THEN 3 ELSE 2 END;operation:=(body->'reference'->>'operationId')::uuid;match:=(body->'reference'->>'matchId')::uuid;envelope:=(body->>'envelopeId')::uuid;revision:=(body->>'revisionId')::uuid;
 IF expected_epoch IS NULL OR(body->'reference'->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.save',operation_schema,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.owner.external_match.save',operation_schema,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO prior FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,operation);
  IF prior.schema_version=1 AND prior.command_type='finance.owner.external_match.save' THEN digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.save',1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');END IF;
  IF NOT FOUND OR prior.command_type<>'finance.owner.external_match.save' OR prior.schema_version NOT IN(1,2,3) OR prior.actor_id<>expected_actor OR prior.state<>'committed' OR(prior.recovery_epoch,prior.payload_hash) IS DISTINCT FROM(expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',prior.result);
 END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT coalesce(max(commit_sequence),0) INTO finance_sequence FROM crest.atomic_finance_groups WHERE business_id=requested_business;
 IF finance_sequence<>(body->>'expectedFinanceSequence')::bigint OR revision IS DISTINCT FROM(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=requested_business AND r.envelope_id=envelope ORDER BY r.sequence DESC LIMIT 1)
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_CHANGED';END IF;
 SELECT coalesce(max(a.sequence),0)+1 INTO sequence FROM crest.owner_external_match_actions a WHERE business_id=requested_business;
 IF body?'aliasReview' THEN
  FOR item IN SELECT value FROM jsonb_array_elements(body->'slices') LOOP
   component:=crest_private.owner_external_match_component(requested_business,item->>'componentKind',(item->>'componentId')::uuid);
   PERFORM crest_private.owner_external_alias_identity_modes(requested_business,envelope,revision,component,(body->'aliasReview'->>'sequence')::bigint,ARRAY(SELECT jsonb_array_elements_text(body->'aliasReview'->'linkIds')::uuid),true);
  END LOOP;
 END IF;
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
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.fence_owner_external_alias_match_identity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE item jsonb;component jsonb;
BEGIN
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NEW.action_kind='match' AND NEW.body?'aliasReview' THEN
  PERFORM crest_private.owner_external_match_body(NEW.body);
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.body->'slices') LOOP
   component:=crest_private.owner_external_match_component(NEW.business_id,item->>'componentKind',(item->>'componentId')::uuid);
   PERFORM crest_private.owner_external_alias_identity_modes(NEW.business_id,NEW.envelope_id,NEW.revision_id,component,(NEW.body->'aliasReview'->>'sequence')::bigint,ARRAY(SELECT jsonb_array_elements_text(NEW.body->'aliasReview'->'linkIds')::uuid),true);
  END LOOP;
 END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.fence_owner_external_alias_match_identity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fence_owner_external_alias_match_identity() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_external_alias_match_identity_fence BEFORE INSERT ON crest.owner_external_match_actions FOR EACH ROW EXECUTE FUNCTION crest_private.fence_owner_external_alias_match_identity();
RESET ROLE;
