-- Held interrupted-return review/retirement. No posted source is changed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY inflow_return_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_inflow.return.retire' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY inflow_return_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_inflow.return.retire' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_inflow.return.retire' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY inflow_return_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_inflow.return.retire');
CREATE POLICY inflow_return_retire_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.entity_id) AND o.command_type='finance.unclassified_inflow.return.retire'));
CREATE POLICY inflow_return_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.actor_id,audit_events.entity_id) AND o.command_type='finance.unclassified_inflow.return.retire' AND o.state='pending'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_inflow_return_attempt(attempt jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
BEGIN
 IF attempt IS NULL OR jsonb_typeof(attempt)<>'object' OR octet_length(attempt::text)>1024 THEN RETURN false;END IF;
 RETURN coalesce(attempt?&ARRAY['operationId','recoveryEpoch','returnId','moneyMovementId','itemId','fundingOriginId'] AND attempt-ARRAY['operationId','recoveryEpoch','returnId','moneyMovementId','itemId','fundingOriginId']='{}'::jsonb AND crest_private.unclassified_uuid(attempt->'operationId') AND crest_private.unclassified_uuid(attempt->'recoveryEpoch') AND crest_private.unclassified_uuid(attempt->'returnId') AND crest_private.unclassified_uuid(attempt->'moneyMovementId') AND crest_private.unclassified_uuid(attempt->'itemId') AND crest_private.unclassified_uuid(attempt->'fundingOriginId') AND attempt->'itemId'<>attempt->'fundingOriginId' AND(SELECT count(DISTINCT value) FROM jsonb_each(attempt-ARRAY['itemId','fundingOriginId']))=4,false);
END
$valid$;
CREATE FUNCTION crest_private.unclassified_inflow_return_attempt_outcome(business uuid,actor uuid,review_epoch uuid,attempt jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $outcome$
DECLARE saved crest_private.operations;r crest.unclassified_inflow_returns;decision jsonb;
BEGIN
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,(attempt->>'operationId')::uuid,actor);
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN attempt->>'recoveryEpoch'=review_epoch::text THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.state<>'committed' THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 IF saved.command_type='finance.unclassified_inflow.return.retire' THEN
  IF NOT crest_private.unclassified_uuid(saved.result->'auditEventId') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,'operationId',saved.operation_id,'originalEpoch',(attempt->>'recoveryEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'returnId',(attempt->>'returnId')::uuid,'moneyMovementId',(attempt->>'moneyMovementId')::uuid,'itemId',(attempt->>'itemId')::uuid,'fundingOriginId',(attempt->>'fundingOriginId')::uuid,'auditEventId',(saved.result->>'auditEventId')::uuid);
  IF saved.result IS DISTINCT FROM decision THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','retired','receipt',decision);
 END IF;
 IF saved.command_type<>'finance.unclassified_inflow.return' OR saved.recovery_epoch::text IS DISTINCT FROM attempt->>'recoveryEpoch' THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 SELECT * INTO r FROM crest.unclassified_inflow_returns WHERE(business_id,operation_id,created_by)=(business,saved.operation_id,actor);
 IF r.id IS NULL OR(r.id::text,r.money_movement_id::text,r.item_id::text,r.funding_origin_id::text) IS DISTINCT FROM(attempt->>'returnId',attempt->>'moneyMovementId',attempt->>'itemId',attempt->>'fundingOriginId') OR saved.result IS DISTINCT FROM crest_private.unclassified_inflow_return_receipt(r) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $outcome$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_inflow_return_attempt(jsonb),crest_private.unclassified_inflow_return_attempt_outcome(uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_inflow_return_attempt(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_inflow_return_attempt(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,attempt jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE review_epoch uuid;outcome jsonb;
BEGIN
 IF NOT crest_private.valid_unclassified_inflow_return_attempt(attempt) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_ATTEMPT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',attempt->>'operationId',true);
 SELECT active_epoch INTO STRICT review_epoch FROM crest_private.business_recovery_authorities WHERE business_id=business;
 outcome:=crest_private.unclassified_inflow_return_attempt_outcome(business,actor,review_epoch,attempt);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'purpose','unclassified_inflow_return.original.read','businessId',business,'attempt',attempt,'reviewEpoch',review_epoch,'outcome',outcome);
END $read$;
CREATE FUNCTION crest_commands.retire_fictional_unclassified_inflow_return_attempt(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,attempt jsonb,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claim uuid;event uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF NOT crest_private.valid_unclassified_inflow_return_attempt(attempt) OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_RETIRE_INPUT_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',attempt->>'operationId',true);
 IF NOT EXISTS(SELECT FROM crest.unclassified_money_items WHERE(business_id,id,funding_origin_id,kind)=(business,(attempt->>'itemId')::uuid,(attempt->>'fundingOriginId')::uuid,'inflow')) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,'operationId',(attempt->>'operationId')::uuid,'originalEpoch',(attempt->>'recoveryEpoch')::uuid,'reviewEpoch',review_epoch,'returnId',(attempt->>'returnId')::uuid,'moneyMovementId',(attempt->>'moneyMovementId')::uuid,'itemId',(attempt->>'itemId')::uuid,'fundingOriginId',(attempt->>'fundingOriginId')::uuid,'auditEventId',event);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.return.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,(attempt->>'operationId')::uuid,actor,'finance.unclassified_inflow.return.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN result:=crest_private.unclassified_inflow_return_attempt_outcome(business,actor,review_epoch,attempt);IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(event,business,(attempt->>'operationId')::uuid,actor,actor,'operations',claim,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,(attempt->>'operationId')::uuid);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,(attempt->>'operationId')::uuid);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_inflow_return_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb),crest_commands.retire_fictional_unclassified_inflow_return_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_unclassified_inflow_return_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved crest_private.operations;decision jsonb;attempt jsonb;
BEGIN
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_inflow.return.retire' THEN RETURN NULL;END IF;decision:=saved.result;
 attempt:=jsonb_build_object('operationId',saved.operation_id,'recoveryEpoch',decision->'originalEpoch','returnId',decision->'returnId','moneyMovementId',decision->'moneyMovementId','itemId',decision->'itemId','fundingOriginId',decision->'fundingOriginId');
 IF(saved.state,saved.schema_version,saved.result_schema_version) IS DISTINCT FROM('committed',1,1) OR NOT crest_private.valid_unclassified_inflow_return_attempt(attempt) OR NOT crest_private.unclassified_uuid(decision->'auditEventId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_RETIREMENT_REQUIRED';END IF;
 IF decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'actorId',saved.actor_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'returnId',(decision->>'returnId')::uuid,'moneyMovementId',(decision->>'moneyMovementId')::uuid,'itemId',(decision->>'itemId')::uuid,'fundingOriginId',(decision->>'fundingOriginId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR NOT EXISTS(SELECT FROM crest.unclassified_money_items WHERE(business_id,id,funding_origin_id,kind)=(saved.business_id,(decision->>'itemId')::uuid,(decision->>'fundingOriginId')::uuid,'inflow'))
 OR EXISTS(SELECT FROM crest.unclassified_inflow_returns WHERE(business_id,operation_id)=(saved.business_id,saved.operation_id)) OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE(business_id,operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events WHERE(business_id,operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_id,a.id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.actor_id,saved.id,(decision->>'auditEventId')::uuid) AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.origin='manual' AND a.import_row_id IS NULL AND crest_private.business_transfer_text(to_jsonb(a.reason),1000) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision) AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.return.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_RETIREMENT_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_unclassified_inflow_return_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_inflow_return_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER inflow_return_retire_operation AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_inflow.return.retire') EXECUTE FUNCTION crest_private.check_unclassified_inflow_return_retirement();
CREATE CONSTRAINT TRIGGER inflow_return_retire_audit AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='operations' AND NEW.action='retire') EXECUTE FUNCTION crest_private.check_unclassified_inflow_return_retirement();
RESET ROLE;
