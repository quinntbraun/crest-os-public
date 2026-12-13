-- Registered165 immutable custody interval review records and originals.
-- Approved review facts only; no closing or business-source-completeness authority.
-- Prior accepted fragments are concatenated unchanged; final grants are explicit.

-- Accepted fragment planning/proposals/owner_custody_interval_reviews165.sql SHA256 4aa571a46afe2f87907c986ab1bca88862d7b3888a480fb623c7b57aa40e8f7d
-- Held165 immutable owner decisions on registered164. No normal runtime grants.
-- A recorded decision is not a reconciliation approval or period-close authority.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>164 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270524185000' AND name='owner_custody_fee_report') OR to_regclass('crest.owner_custody_interval_reviews') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INTERVAL_REVIEW_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_custody_interval_reviews(
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),sequence bigint NOT NULL CHECK(sequence>0),channel_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,
 from_exclusive_on date NOT NULL,through_on date NOT NULL,prior_review_id uuid,predecessor_review_id uuid,body jsonb NOT NULL,source_snapshot jsonb NOT NULL,source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,sequence),UNIQUE(business_id,operation_id),CHECK(created_by=owner_actor_id),CHECK(from_exclusive_on<through_on),CHECK(id IS DISTINCT FROM prior_review_id),CHECK(id IS DISTINCT FROM predecessor_review_id),
 FOREIGN KEY(business_id,prior_review_id) REFERENCES crest.owner_custody_interval_reviews(business_id,id),FOREIGN KEY(business_id,predecessor_review_id) REFERENCES crest.owner_custody_interval_reviews(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE UNIQUE INDEX custody_interval_single_revision ON crest.owner_custody_interval_reviews(business_id,prior_review_id) WHERE prior_review_id IS NOT NULL;
CREATE UNIQUE INDEX custody_interval_initial_review ON crest.owner_custody_interval_reviews(business_id,channel_id,from_exclusive_on,through_on) WHERE prior_review_id IS NULL;
CREATE INDEX custody_interval_predecessors ON crest.owner_custody_interval_reviews(business_id,predecessor_review_id);
ALTER TABLE crest.owner_custody_interval_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_custody_interval_reviews FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON crest.owner_custody_interval_reviews TO crest_finance_account_owner;
GRANT SELECT ON crest.owner_custody_interval_reviews TO crest_finance_integrity_owner;
CREATE POLICY custody_interval_read ON crest.owner_custody_interval_reviews FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY custody_interval_integrity ON crest.owner_custody_interval_reviews FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY custody_interval_append ON crest.owner_custody_interval_reviews FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE TRIGGER custody_interval_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_custody_interval_reviews FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE POLICY custody_interval_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.custody_interval.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY custody_interval_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.custody_interval.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY custody_interval_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.custody_interval.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.custody_interval.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY custody_interval_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.custody_interval.record');
CREATE POLICY custody_interval_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_custody_interval_reviews');
CREATE POLICY custody_interval_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_custody_interval_reviews' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.custody_interval_review_body(value jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $body$
DECLARE ref jsonb;span jsonb;d jsonb;item jsonb;support jsonb;field text;
BEGIN
 IF jsonb_typeof(value) IS DISTINCT FROM 'object' OR NOT value?&ARRAY['reference','interval','priorReviewId','predecessorReviewId','decisions','reason'] OR value-ARRAY['reference','interval','priorReviewId','predecessorReviewId','decisions','reason']<>'{}'::jsonb OR octet_length(value::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 ref:=value->'reference';span:=value->'interval';d:=value->'decisions';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','reviewId'] OR ref-ARRAY['operationId','recoveryEpoch','reviewId']<>'{}'::jsonb OR EXISTS(SELECT FROM jsonb_each(ref) x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT x.value) FROM jsonb_each(ref) x)<>3
 OR jsonb_typeof(span) IS DISTINCT FROM 'object' OR NOT span?&ARRAY['channelId','fromExclusiveOn','throughOn'] OR span-ARRAY['channelId','fromExclusiveOn','throughOn']<>'{}'::jsonb OR jsonb_typeof(span->'channelId') IS DISTINCT FROM 'string' OR span->>'channelId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR jsonb_typeof(span->'fromExclusiveOn') IS DISTINCT FROM 'string' OR jsonb_typeof(span->'throughOn') IS DISTINCT FROM 'string' OR span->>'fromExclusiveOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR span->>'throughOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(span->>'fromExclusiveOn')::date>=(span->>'throughOn')::date
 OR jsonb_typeof(value->'reason') IS DISTINCT FROM 'string' OR char_length(value->>'reason')<1 OR char_length(value->>'reason')>1000 OR value->>'reason'<>btrim(value->>'reason') OR value->>'reason'~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['priorReviewId','predecessorReviewId'] LOOP IF value->field<>'null'::jsonb AND(jsonb_typeof(value->field) IS DISTINCT FROM 'string' OR value->>field!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR value->>field=ref->>'reviewId') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;END LOOP;
 IF jsonb_typeof(d) IS DISTINCT FROM 'object' OR NOT d?&ARRAY['sourceInventorySha256','aliasSequence','attestation','timing','exceptions'] OR d-ARRAY['sourceInventorySha256','aliasSequence','attestation','timing','exceptions']<>'{}'::jsonb OR jsonb_typeof(d->'sourceInventorySha256') IS DISTINCT FROM 'string' OR d->>'sourceInventorySha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(d->'aliasSequence') IS DISTINCT FROM 'string' OR d->>'aliasSequence'!~'^(0|[1-9][0-9]{0,18})$' OR(d->>'aliasSequence')::numeric>9223372036854775807
 OR jsonb_typeof(d->'attestation') IS DISTINCT FROM 'object' OR NOT(d->'attestation')?&ARRAY['scope','reviewed','evidence','reason'] OR(d->'attestation')-ARRAY['scope','reviewed','evidence','reason']<>'{}'::jsonb OR jsonb_typeof(d->'attestation'->'scope') IS DISTINCT FROM 'string' OR d->'attestation'->>'scope'<>'crest_business_activity' OR jsonb_typeof(d->'attestation'->'reviewed') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(d->'timing') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'timing')>20000 OR jsonb_typeof(d->'exceptions') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'exceptions')>1000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 FOR item IN SELECT d->'attestation' UNION ALL SELECT x FROM jsonb_array_elements(d->'exceptions') x LOOP
  IF jsonb_typeof(item->'reason') IS DISTINCT FROM 'string' OR char_length(item->>'reason')<1 OR char_length(item->>'reason')>1000 OR item->>'reason'<>btrim(item->>'reason') OR item->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 END LOOP;
 FOR item IN SELECT x FROM jsonb_array_elements(d->'exceptions') x LOOP IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['id','reason','evidence'] OR item-ARRAY['id','reason','evidence']<>'{}'::jsonb OR jsonb_typeof(item->'id') IS DISTINCT FROM 'string' OR item->>'id'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;END LOOP;
 IF (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(d->'exceptions') x)<>jsonb_array_length(d->'exceptions') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 FOR item IN SELECT x FROM jsonb_array_elements(d->'timing') x LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['movementId','offsetCents','cents','expectedClearOn','evidence'] OR item-ARRAY['movementId','offsetCents','cents','expectedClearOn','evidence']<>'{}'::jsonb OR jsonb_typeof(item->'movementId') IS DISTINCT FROM 'string' OR item->>'movementId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR jsonb_typeof(item->'offsetCents') IS DISTINCT FROM 'string' OR item->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$' OR jsonb_typeof(item->'cents') IS DISTINCT FROM 'string' OR item->>'cents'!~'^[1-9][0-9]{0,18}$' OR(item->>'offsetCents')::numeric+(item->>'cents')::numeric>9223372036854775807 OR jsonb_typeof(item->'expectedClearOn') IS DISTINCT FROM 'string' OR item->>'expectedClearOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(item->>'expectedClearOn')::date<=(span->>'throughOn')::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 END LOOP;
 FOR support IN SELECT d->'attestation'->'evidence' UNION ALL SELECT x->'evidence' FROM jsonb_array_elements(d->'timing') x UNION ALL SELECT x->'evidence' FROM jsonb_array_elements(d->'exceptions') x LOOP
  IF jsonb_typeof(support) IS DISTINCT FROM 'object' OR NOT support?&ARRAY['reference','sha256'] OR support-ARRAY['reference','sha256']<>'{}'::jsonb OR jsonb_typeof(support->'reference') IS DISTINCT FROM 'string' OR char_length(support->>'reference')<1 OR char_length(support->>'reference')>1000 OR support->>'reference'<>btrim(support->>'reference') OR support->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(support->'sha256') IS DISTINCT FROM 'string' OR support->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 END LOOP;
 RETURN value;
END $body$;
REVOKE ALL ON FUNCTION crest_private.custody_interval_review_body(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.custody_interval_review_body(jsonb) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.custody_interval_review_receipt(business uuid,review uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE saved crest.owner_custody_interval_reviews;op record;result jsonb;
BEGIN
 SELECT * INTO STRICT saved FROM crest.owner_custody_interval_reviews WHERE business_id=business AND id=review;
 IF saved.body IS DISTINCT FROM crest_private.custody_interval_review_body(saved.body) OR saved.source_sha256 IS DISTINCT FROM saved.body->'decisions'->>'sourceInventorySha256' OR saved.source_sha256 IS DISTINCT FROM saved.source_snapshot->>'sourceInventorySha256' OR saved.source_sha256<>encode(sha256(convert_to((saved.source_snapshot-'sourceInventorySha256')::text,'UTF8')),'hex') OR(saved.body->'reference'->>'reviewId',saved.body->'reference'->>'operationId',saved.body->'reference'->>'recoveryEpoch',saved.body->'interval'->>'channelId',saved.body->'interval'->>'fromExclusiveOn',saved.body->'interval'->>'throughOn',saved.body->>'priorReviewId',saved.body->>'predecessorReviewId') IS DISTINCT FROM(saved.id::text,saved.operation_id::text,saved.recovery_epoch::text,saved.channel_id::text,saved.from_exclusive_on::text,saved.through_on::text,saved.prior_review_id::text,saved.predecessor_review_id::text) OR(saved.source_snapshot->>'businessId',saved.source_snapshot->>'ownerId',saved.source_snapshot->>'accountId',saved.source_snapshot->>'channelId',saved.source_snapshot->>'fromExclusiveOn',saved.source_snapshot->>'throughOn',saved.source_snapshot->>'aliasSequence') IS DISTINCT FROM(saved.business_id::text,saved.owner_actor_id::text,saved.account_id::text,saved.channel_id::text,saved.from_exclusive_on::text,saved.through_on::text,saved.body->'decisions'->>'aliasSequence') OR saved.sequence<>(SELECT count(*) FROM crest.owner_custody_interval_reviews WHERE business_id=business AND sequence<=saved.sequence) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INTERVAL_REVIEW_HISTORY_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'reviewId',saved.id,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'sequence',saved.sequence::text,'body',saved.body,'sourceSnapshot',saved.source_snapshot,'sourceCompletenessVerified',false,'closeAuthorized',false);
 SELECT operation_row.command_type,operation_row.state,operation_row.schema_version,operation_row.result_schema_version,operation_row.result,operation_row.actor_id,operation_row.created_by,operation_row.recovery_epoch,operation_row.origin,operation_row.import_row_id,operation_row.payload_hash INTO STRICT op FROM crest_private.operations operation_row WHERE operation_row.business_id=business AND operation_row.operation_id=saved.operation_id;
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.recovery_epoch,op.origin) IS DISTINCT FROM('finance.owner.custody_interval.record'::text,'committed'::text,1,1,saved.created_by,saved.created_by,saved.recovery_epoch,'manual'::text) OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM result OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_interval.record',1,business,saved.created_by,saved.recovery_epoch,saved.body)::text,'UTF8')),'hex') OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.business_id=business AND a.operation_id=saved.operation_id AND a.actor_id=saved.created_by AND a.created_by=saved.created_by AND a.entity_kind='owner_custody_interval_reviews' AND a.entity_id=saved.id AND a.entity_version=1 AND a.action='record' AND a.reason=saved.body->>'reason' AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',result)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INTERVAL_REVIEW_HISTORY_REQUIRED';END IF;
 RETURN result;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.custody_interval_review_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.custody_interval_review_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_custody_interval_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.custody_interval_review_receipt(NEW.business_id,NEW.id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_custody_interval_review() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_custody_interval_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_custody_interval_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE prior crest.owner_custody_interval_reviews;parent crest.owner_custody_interval_reviews;current_source jsonb;
BEGIN
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM crest_private.business_recovery_authorities a WHERE a.business_id=NEW.business_id AND a.active_epoch=NEW.recovery_epoch AND a.writes_enabled) OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.operation_id=NEW.operation_id AND o.actor_id=NEW.created_by AND o.state='pending' AND o.command_type='finance.owner.custody_interval.record') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INTERVAL_REVIEW_FENCE_REQUIRED';END IF;
 current_source:=crest_private.owner_custody_interval_alias_inventory_data(NEW.business_id,NEW.channel_id,NEW.from_exclusive_on,NEW.through_on);
 IF NEW.source_snapshot IS DISTINCT FROM current_source OR NEW.source_sha256 IS DISTINCT FROM current_source->>'sourceInventorySha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INTERVAL_REVIEW_SOURCE_REQUIRED';END IF;
 SELECT * INTO prior FROM crest.owner_custody_interval_reviews WHERE business_id=NEW.business_id AND channel_id=NEW.channel_id AND from_exclusive_on=NEW.from_exclusive_on AND through_on=NEW.through_on ORDER BY sequence DESC LIMIT 1;
 IF NEW.prior_review_id IS DISTINCT FROM prior.id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INTERVAL_REVIEW_REVISION_REQUIRED';END IF;
 IF NEW.predecessor_review_id IS NOT NULL THEN
  SELECT * INTO STRICT parent FROM crest.owner_custody_interval_reviews WHERE business_id=NEW.business_id AND id=NEW.predecessor_review_id;
  IF parent.channel_id<>NEW.channel_id OR parent.owner_actor_id<>NEW.owner_actor_id OR parent.account_id<>NEW.account_id OR parent.through_on<>NEW.from_exclusive_on OR parent.sequence>=NEW.sequence OR EXISTS(SELECT FROM crest.owner_custody_interval_reviews later WHERE later.business_id=parent.business_id AND later.prior_review_id=parent.id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INTERVAL_REVIEW_PREDECESSOR_REQUIRED';END IF;
 END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.lock_custody_interval_review() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_custody_interval_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER custody_interval_original_verified AFTER INSERT ON crest.owner_custody_interval_reviews DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_custody_interval_review();
CREATE TRIGGER custody_interval_source_fence BEFORE INSERT ON crest.owner_custody_interval_reviews FOR EACH ROW EXECUTE FUNCTION crest_private.lock_custody_interval_review();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_owner_custody_interval_review(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE operation uuid;review uuid;digest text;old crest_private.operations;current_source jsonb;last_review uuid;next_sequence bigint;saved_receipt jsonb;claimed uuid;
BEGIN
 body:=crest_private.custody_interval_review_body(body);operation:=(body->'reference'->>'operationId')::uuid;review:=(body->'reference'->>'reviewId')::uuid;
 IF expected_epoch IS NULL OR(body->'reference'->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_interval.record',1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO old FROM crest_private.operations WHERE business_id=requested_business AND operation_id=operation;
 IF FOUND THEN IF(old.command_type,old.state,old.recovery_epoch,old.payload_hash) IS DISTINCT FROM('finance.owner.custody_interval.record'::text,'committed'::text,expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.custody_interval_review_receipt(requested_business,review));END IF;
 current_source:=crest_private.owner_custody_interval_alias_inventory_data(requested_business,(body->'interval'->>'channelId')::uuid,(body->'interval'->>'fromExclusiveOn')::date,(body->'interval'->>'throughOn')::date);
 IF(body->'decisions'->>'sourceInventorySha256',body->'decisions'->>'aliasSequence') IS DISTINCT FROM(current_source->>'sourceInventorySha256',current_source->>'aliasSequence') THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 SELECT id INTO last_review FROM crest.owner_custody_interval_reviews WHERE business_id=requested_business AND channel_id=(record_fictional_owner_custody_interval_review.body->'interval'->>'channelId')::uuid AND from_exclusive_on=(record_fictional_owner_custody_interval_review.body->'interval'->>'fromExclusiveOn')::date AND through_on=(record_fictional_owner_custody_interval_review.body->'interval'->>'throughOn')::date ORDER BY sequence DESC LIMIT 1;
 IF last_review IS DISTINCT FROM(body->>'priorReviewId')::uuid THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,operation,expected_actor,'finance.owner.custody_interval.record',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 SELECT coalesce(max(sequence),0)+1 INTO next_sequence FROM crest.owner_custody_interval_reviews WHERE business_id=requested_business;
 INSERT INTO crest.owner_custody_interval_reviews(id,business_id,sequence,channel_id,owner_actor_id,account_id,from_exclusive_on,through_on,prior_review_id,predecessor_review_id,body,source_snapshot,source_sha256,operation_id,recovery_epoch,created_by) VALUES(review,requested_business,next_sequence,(body->'interval'->>'channelId')::uuid,(current_source->>'ownerId')::uuid,(current_source->>'accountId')::uuid,(body->'interval'->>'fromExclusiveOn')::date,(body->'interval'->>'throughOn')::date,(body->>'priorReviewId')::uuid,(body->>'predecessorReviewId')::uuid,body,current_source,current_source->>'sourceInventorySha256',operation,expected_epoch,expected_actor);
 saved_receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'reviewId',review,'operationId',operation,'recoveryEpoch',expected_epoch,'sequence',next_sequence::text,'body',body,'sourceSnapshot',current_source,'sourceCompletenessVerified',false,'closeAuthorized',false);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,operation,expected_actor,expected_actor,'owner_custody_interval_reviews',review,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved_receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=saved_receipt WHERE business_id=requested_business AND operation_id=operation;
 RETURN jsonb_build_object('state','committed','receipt',saved_receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_owner_custody_interval_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_owner_custody_interval_review(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,original_epoch uuid,original_operation uuid,original_review uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_review IS NULL OR original_epoch IN(original_operation,original_review) OR original_operation=original_review THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=requested_business AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=requested_business AND active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF(saved.command_type,saved.state,saved.recovery_epoch) IS DISTINCT FROM('finance.owner.custody_interval.record'::text,'committed'::text,original_epoch) OR saved.result->>'reviewId' IS DISTINCT FROM original_review::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 RETURN jsonb_build_object('state','committed','receipt',crest_private.custody_interval_review_receipt(requested_business,original_review));
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_custody_interval_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.custody_interval_review_current(business uuid,review uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $current$
DECLARE row_review crest.owner_custody_interval_reviews;root_source_current boolean;root_superseded boolean;parents_current boolean:=true;source_current boolean;superseded boolean;next_id uuid:=review;visited uuid[]:='{}';source jsonb;
BEGIN
 LOOP
  IF next_id=ANY(visited) OR cardinality(visited)>=256 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CUSTODY_INTERVAL_REVIEW_CHAIN_REQUIRED';END IF;
  SELECT * INTO STRICT row_review FROM crest.owner_custody_interval_reviews WHERE business_id=business AND id=next_id;
  PERFORM crest_private.custody_interval_review_receipt(business,next_id);
  source:=crest_private.owner_custody_interval_alias_inventory_data(business,row_review.channel_id,row_review.from_exclusive_on,row_review.through_on);
  source_current:=source->>'sourceInventorySha256'=row_review.source_sha256;
  SELECT EXISTS(SELECT FROM crest.owner_custody_interval_reviews later WHERE later.business_id=business AND later.prior_review_id=next_id) INTO superseded;
  IF cardinality(visited)=0 THEN root_source_current:=source_current;root_superseded:=superseded;ELSE parents_current:=parents_current AND source_current AND NOT superseded;END IF;
  visited:=array_append(visited,next_id);next_id:=row_review.predecessor_review_id;EXIT WHEN next_id IS NULL;
 END LOOP;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'reviewId',review,'sourceCurrent',root_source_current,'superseded',root_superseded,'predecessorCurrent',parents_current,'current',root_source_current AND NOT root_superseded AND parents_current,'checkedReviews',cardinality(visited),'sourceCompletenessVerified',false,'closeAuthorized',false);
END $current$;
REVOKE ALL ON FUNCTION crest_private.custody_interval_review_current(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.custody_interval_review_current(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_review_status(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_review uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_review IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.custody_interval_review_current(requested_business,requested_review);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_review_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


-- Accepted fragment planning/proposals/owner_custody_interval165_retirement.sql SHA256 a92608c20e44d083c3f520914e3e6b526422c290ea56bc87357ce7c341594902
-- Held165 absent-attempt closure. Keep the accepted interval core bytes unchanged.
RESET ROLE;
DO $baseline$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>164 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270524185000' AND name='owner_custody_fee_report') OR to_regclass('crest.owner_custody_interval_reviews') IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INTERVAL_REVIEW_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY custody_interval_retire_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.custody_interval.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY custody_interval_retire_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.custody_interval.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY custody_interval_retire_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.custody_interval.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.custody_interval.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY custody_interval_retire_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.custody_interval.retire');
CREATE POLICY custody_interval_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_custody_interval_reviews' AND action='retire' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.custody_interval_review_retirement_receipt(business uuid,operation uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE o record;r jsonb;retire_reason text;
BEGIN
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,operation);
 r:=o.result;retire_reason:=r->>'reason';
 IF(o.command_type,o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('finance.owner.custody_interval.retire'::text,'committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL
 OR r IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'reviewId',r->>'reviewId','originalEpoch',r->>'originalEpoch','reviewEpoch',o.recovery_epoch,'reason',retire_reason,'auditEventId',r->>'auditEventId')
 OR r->>'reviewId' IS NULL OR r->>'originalEpoch' IS NULL OR r->>'auditEventId' IS NULL
 OR retire_reason IS NULL OR char_length(retire_reason) NOT BETWEEN 1 AND 1000 OR retire_reason<>btrim(retire_reason) OR retire_reason~'[[:cntrl:]]'
 OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_interval.retire',1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'reviewId')::uuid,retire_reason)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.owner_custody_interval_reviews a WHERE a.business_id=business AND(a.id=(r->>'reviewId')::uuid OR a.operation_id=operation)) OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(business,operation))
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)=((r->>'auditEventId')::uuid,business,operation,o.actor_id,o.actor_id,'owner_custody_interval_reviews',(r->>'reviewId')::uuid,1,'retire',retire_reason,'manual') AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INTERVAL_REVIEW_RETIREMENT_REQUIRED';END IF;
 RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.custody_interval_review_retirement_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.custody_interval_review_retirement_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_custody_interval_review_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.custody_interval_review_retirement_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_custody_interval_review_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_custody_interval_review_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER custody_interval_review_retirement_verify AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.owner.custody_interval.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_custody_interval_review_retirement();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_owner_custody_interval_review_current(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_review uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_review IS NULL OR original_operation IN(original_epoch,original_review) OR original_epoch=original_review THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,original_operation);
 IF FOUND AND saved.command_type='finance.owner.custody_interval.retire' AND saved.state='committed' THEN
  r:=crest_private.custody_interval_review_retirement_receipt(requested_business,original_operation);
  IF(r->>'reviewId',r->>'originalEpoch') IS DISTINCT FROM(original_review::text,original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
  RETURN jsonb_build_object('state','retired','receipt',r);
 END IF;
 RETURN crest_commands.lookup_fictional_owner_custody_interval_review($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_custody_interval_review_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_owner_custody_interval_review(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 original_epoch uuid,original_operation uuid,original_review uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;r jsonb;claimed uuid;digest text;audit uuid:=gen_random_uuid();
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_REVIEW_INPUT_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_owner_custody_interval_review_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);
 IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 original:=crest_commands.lookup_fictional_owner_custody_interval_review_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);
 IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 -- A fresh authorized review may close a genuinely absent older-epoch attempt.
 -- Never overwrite any operation or review merely because lookup needs review.
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=original_operation) OR EXISTS(SELECT FROM crest.owner_custody_interval_reviews r0 WHERE r0.business_id=requested_business AND(r0.id=original_review OR r0.operation_id=original_operation)) THEN RETURN jsonb_build_object('state','review_required');END IF;
 r:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'reviewId',original_review,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_interval.retire',1,requested_business,expected_actor,review_epoch,original_epoch,original_operation,original_review,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,original_operation,expected_actor,'finance.owner.custody_interval.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_owner_custody_interval_review_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit,requested_business,original_operation,expected_actor,expected_actor,'owner_custody_interval_reviews',original_review,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',r),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=r WHERE(business_id,operation_id)=(requested_business,original_operation);
 RETURN jsonb_build_object('state','retired','receipt',r);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_custody_interval_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- A new operation cannot recycle a review ID from a retired attempt.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.refuse_retired_custody_interval_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
BEGIN
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.command_type='finance.owner.custody_interval.retire' AND o.state='committed' AND o.result->>'reviewId'=NEW.id::text) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INTERVAL_REVIEW_RETIRED';END IF;RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.refuse_retired_custody_interval_review() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.refuse_retired_custody_interval_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER custody_interval_retired_id BEFORE INSERT ON crest.owner_custody_interval_reviews FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_retired_custody_interval_review();
RESET ROLE;


-- Accepted fragment planning/proposals/owner_custody_interval165_sources.sql SHA256 5febf71d313371a04f6e85e014d2b127870f371d9b15a8d8f22b8687ae9c8eae
-- Held165 complete interval-review source vocabulary21; no production/export admission.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>164 OR to_regclass('crest.owner_custody_interval_reviews') IS NULL
 OR (SELECT encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex') FROM pg_proc WHERE oid='crest_commands.business_source_page_v20(uuid,text,text,text[],integer)'::regprocedure) IS DISTINCT FROM '42f9386ef1204bd3bf0852cbe1e4c1c65a39466e306ea387b833f4f3a321c711'
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INTERVAL_REVIEW_SOURCE_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(id,business_id,sequence,channel_id,owner_actor_id,account_id,from_exclusive_on,through_on,prior_review_id,predecessor_review_id,body,source_snapshot,source_sha256,operation_id,recovery_epoch,created_by,created_at) ON crest.owner_custody_interval_reviews TO crest_business_source_owner;
CREATE POLICY current_business_source_scope ON crest.owner_custody_interval_reviews FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
CREATE FUNCTION crest_private.business_source_dictionary_v21() RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v20()
 UNION ALL SELECT 'crest.owner_custody_interval_reviews',ARRAY['id','business_id','sequence','channel_id','owner_actor_id','account_id','from_exclusive_on','through_on','prior_review_id','predecessor_review_id','body','source_snapshot','source_sha256','operation_id','recovery_epoch','created_by','created_at'],'business_id'
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v21() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v21() TO crest_business_source_owner;
CREATE FUNCTION crest_commands.business_source_page_v21(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v21() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-custody-interval-review-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_custody_interval_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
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
RESET ROLE;ALTER FUNCTION crest_commands.business_source_page_v21(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v21(uuid,text,text,text[],integer) FROM PUBLIC;


-- Accepted fragment planning/proposals/owner_custody_interval165_backup.sql SHA256 fd6d8f85d73aa46fb8701a2be647f5f1a9ba6bdd05bb27af24c6f4c000185953
-- Held165 private backup projection. No application write/command authority.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>164
  OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270524185000' AND name='owner_custody_fee_report')
  OR NOT EXISTS(SELECT FROM pg_class WHERE oid='crest.owner_custody_interval_reviews'::regclass AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR (SELECT count(*) FROM pg_attribute WHERE attrelid='crest.owner_custody_interval_reviews'::regclass AND attnum>0 AND NOT attisdropped)<>17
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INTERVAL_BACKUP_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.owner_custody_interval_reviews TO crest_backup_reader;
RESET ROLE;


-- Registered private runtime permissions, without tenant activation.
GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_owner_custody_interval_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_custody_interval_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_interval_review_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_custody_interval_review_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_custody_interval_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v21(uuid,text,text,text[],integer) TO crest_export;

-- Exact165 audited finance35 handoff.
RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v165(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>165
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
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v35','sourceSchemaVersion',source_version,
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
RESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v165(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v165(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;
