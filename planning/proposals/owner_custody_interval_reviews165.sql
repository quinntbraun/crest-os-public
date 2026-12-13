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
