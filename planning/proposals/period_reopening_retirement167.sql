-- Held167 interrupted reopening recovery. No normal runtime grants.
RESET ROLE;
DO $baseline$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regclass('crest.accounting_period_reopenings') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY period_reopen_retire_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.period.reopen.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_reopen_retire_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.period.reopen.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_reopen_retire_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.period.reopen.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.period.reopen.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY period_reopen_retire_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.period.reopen.retire');
CREATE POLICY period_reopen_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='accounting_period_reopenings' AND action='retire' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_reopening_retirement_receipt(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE o record;r jsonb;retire_reason text;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;
 r:=o.result;retire_reason:=r->>'reason';
 IF(o.command_type,o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('finance.period.reopen.retire'::text,'committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL
 OR r IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'profile','crest.period-reopening-retirement.v1','businessId',business,'operationId',operation,'reopeningId',r->>'reopeningId','originalEpoch',r->>'originalEpoch','reviewEpoch',o.recovery_epoch,'reason',retire_reason,'auditEventId',r->>'auditEventId')
 OR r->>'reopeningId' IS NULL OR r->>'originalEpoch' IS NULL OR r->>'auditEventId' IS NULL
 OR retire_reason IS NULL OR char_length(retire_reason) NOT BETWEEN 1 AND 1000 OR retire_reason<>btrim(retire_reason) OR retire_reason~'[[:cntrl:]]'
 OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.period.reopen.retire',1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'reopeningId')::uuid,retire_reason)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.accounting_period_reopenings a WHERE a.business_id=business AND(a.id=(r->>'reopeningId')::uuid OR a.operation_id=operation))
 OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.operation_id=operation)
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)=((r->>'auditEventId')::uuid,business,operation,o.actor_id,o.actor_id,'accounting_period_reopenings',(r->>'reopeningId')::uuid,1,'retire',retire_reason,'manual') AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_RETIREMENT_REQUIRED';END IF;
 RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_retirement_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_retirement_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_reopening_id_retired(business uuid,reopening uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
 SELECT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.period.reopen.retire' AND o.state='committed' AND o.result->>'reopeningId'=reopening::text)
$retired$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_id_retired(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_id_retired(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_period_reopening_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.period_reopening_retirement_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
CREATE FUNCTION crest_private.refuse_retired_period_reopening() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
BEGIN
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.command_type='finance.period.reopen.retire' AND o.state='committed' AND o.result->>'reopeningId'=NEW.id::text) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_RETIRED';END IF;RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.verify_period_reopening_retirement(),crest_private.refuse_retired_period_reopening() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_period_reopening_retirement(),crest_private.refuse_retired_period_reopening() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER period_reopen_retirement_verified AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.period.reopen.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_period_reopening_retirement();
CREATE TRIGGER period_reopening_retired_id BEFORE INSERT ON crest.accounting_period_reopenings FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_retired_period_reopening();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_period_reopening_save(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
 SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true)
$fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_period_reopening_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_period_reopening_current(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,original_operation uuid,original_reopening uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;receipt jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_reopening IS NULL OR original_operation IN(original_epoch,original_reopening) OR original_epoch=original_reopening THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=original_operation;
 IF FOUND AND saved.command_type='finance.period.reopen.retire' AND saved.state='committed' THEN
  receipt:=crest_private.period_reopening_retirement_receipt(business,original_operation);
  IF(receipt->>'reopeningId',receipt->>'originalEpoch') IS DISTINCT FROM(original_reopening::text,original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
  PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state','retired','receipt',receipt);
 END IF;
 RETURN crest_commands.lookup_fictional_period_reopening($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_period_reopening_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_period_reopening(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,original_operation uuid,original_reopening uuid,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;digest text;claimed uuid;audit uuid:=gen_random_uuid();
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 -- Acquire UPDATE authority before any shared original lookup; standalone recovery is read-only.
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_REOPEN_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 original:=crest_commands.lookup_fictional_period_reopening_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);
 IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=original_operation) OR EXISTS(SELECT FROM crest.accounting_period_reopenings a WHERE a.business_id=business AND(a.id=original_reopening OR a.operation_id=original_operation)) OR crest_private.period_reopening_id_retired(business,original_reopening) THEN RETURN jsonb_build_object('state','review_required');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-reopening-retirement.v1','businessId',business,'operationId',original_operation,'reopeningId',original_reopening,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.reopen.retire',1,business,actor,review_epoch,original_epoch,original_operation,original_reopening,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,original_operation,actor,'finance.period.reopen.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_period_reopening_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,original_operation,actor,actor,'accounting_period_reopenings',original_reopening,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=original_operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
