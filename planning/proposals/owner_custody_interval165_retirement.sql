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
