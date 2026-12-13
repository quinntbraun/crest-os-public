-- Held P33 explicit original-attempt retirement. Never changes a posted item.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY unclassified_outflow_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.retire' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_outflow_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.retire' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.retire' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_outflow_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.retire');
CREATE POLICY unclassified_outflow_retire_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.entity_id) AND o.command_type='finance.unclassified_outflow.retire'));
CREATE POLICY unclassified_outflow_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.actor_id,audit_events.entity_id) AND o.command_type='finance.unclassified_outflow.retire' AND o.state='pending'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $lookup$ DECLARE definition text;needle text:='IF NOT FOUND THEN RETURN jsonb_build_object(''state'',CASE WHEN original_epoch=review_epoch THEN ''absent'' ELSE ''review_required'' END);END IF;';extra text;BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='d257ce85d7a1dc483df100e49798515d354a1ed6a206d2e7ebc84d15adf13843') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef('crest_commands.lookup_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)'::regprocedure) INTO definition;
 IF(length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 extra:=$branch$
 IF saved.command_type='finance.unclassified_outflow.retire' THEN
  IF saved.result IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',saved.recovery_epoch,'itemId',item,'auditEventId',(saved.result->>'auditEventId')::uuid) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
$branch$;
 EXECUTE replace(definition,needle,needle||extra);
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_unclassified_outflow_original(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid,item uuid,reason text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claim uuid;event uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR item IS NULL OR operation=original_epoch OR operation=item OR original_epoch=item OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_OUTFLOW_RETIRE_INPUT_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'itemId',item,'auditEventId',event);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_outflow.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN
  result:=crest_commands.lookup_fictional_unclassified_outflow_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(event,business,operation,actor,actor,'operations',claim,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_unclassified_outflow_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved crest_private.operations;decision jsonb;
BEGIN
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_outflow.retire' THEN RETURN NULL;END IF;decision:=saved.result;
 IF(saved.state,saved.schema_version,saved.result_schema_version) IS DISTINCT FROM('committed',1,1)
 OR decision->>'originalEpoch' IS NULL OR decision->>'itemId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'itemId',(decision->>'itemId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.unclassified_money_items i WHERE(i.business_id,i.operation_id)=(saved.business_id,saved.operation_id)) OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id,a.id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id,(decision->>'auditEventId')::uuid) AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND crest_private.business_transfer_text(to_jsonb(a.reason),1000) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision) AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_unclassified_outflow_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_outflow_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_outflow_retire_operation AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.retire') EXECUTE FUNCTION crest_private.check_unclassified_outflow_retirement();
CREATE CONSTRAINT TRIGGER unclassified_outflow_retire_audit AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='operations' AND NEW.action='retire') EXECUTE FUNCTION crest_private.check_unclassified_outflow_retirement();
RESET ROLE;
