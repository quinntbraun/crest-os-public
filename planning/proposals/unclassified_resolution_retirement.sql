-- Held explicit retirement of an absent P34 original attempt, across all implemented families.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY unclassified_resolution_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_resolution.retire' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_resolution_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_resolution.retire' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_resolution.retire' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_resolution_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_resolution.retire');
CREATE POLICY unclassified_resolution_retire_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.entity_id) AND o.command_type='finance.unclassified_resolution.retire'));
CREATE POLICY unclassified_resolution_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.actor_id,audit_events.entity_id) AND o.command_type='finance.unclassified_resolution.retire' AND o.state='pending'));

RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_resolution_attempt(family text,body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(CASE family WHEN 'distribution' THEN crest_private.valid_unclassified_distribution_request(body)
 WHEN 'expense' THEN crest_private.valid_unclassified_expense_request(body)
 WHEN 'capital' THEN crest_private.valid_unclassified_capital_request(body)
 WHEN 'bank_return' THEN crest_private.valid_unclassified_bank_return_request(body)
 WHEN 'payable' THEN crest_private.valid_unclassified_payable_request(body) ELSE false END,false);
$valid$;
CREATE FUNCTION crest_private.unclassified_resolution_retirement_result(saved crest_private.operations,family text,body jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp AS $result$
DECLARE expected jsonb;
BEGIN
 expected:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',body->'reference'->>'operationId','originalEpoch',body->'reference'->>'recoveryEpoch','reviewEpoch',saved.recovery_epoch,'itemId',body->>'itemId','resolutionId',body->'reference'->>'resolutionId','family',family,'body',body,'auditEventId',saved.result->>'auditEventId');
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_resolution.retire' OR saved.state<>'committed' OR saved.result_schema_version<>1 OR saved.result IS DISTINCT FROM expected THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','retired','receipt',saved.result);
END $result$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_resolution_attempt(text,jsonb),crest_private.unclassified_resolution_retirement_result(crest_private.operations,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_resolution_attempt(text,jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_bank_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='6756778a7f20f0edae9ab2ef5dd78605fdf4fcfc65c0bc11dabc4c1b0f85423d') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='6b8ed51683d1709d1bb1b955a8ab0cc5009a743f4b735d4b90de2fcb7e663908') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='9aba4da8dab5de5a3d80d2b3d1ceb32dcb47bb768ff6472fe11a4924330aefce') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='238d5cc5958f308cfe9ed4aad998faf8ac5963f6dafc7d250bc40642b4cb9a1d') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_payable_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='37a53341e7415ceacff1764be06039117cb3a753f927ee9011ed6e2b0d92c299') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
END $baseline$;
DO $lookups$ DECLARE candidate record;definition text;needle text:='IF saved.id IS NULL THEN RETURN jsonb_build_object(''state'',CASE WHEN body->''reference''->>''recoveryEpoch''=review_epoch::text THEN ''absent'' ELSE ''review_required'' END);END IF;';BEGIN
 FOR candidate IN SELECT * FROM(VALUES ('distribution','crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'),('expense','crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'),('capital','crest_commands.lookup_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'),('bank_return','crest_commands.lookup_fictional_unclassified_bank_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'),('payable','crest_commands.lookup_fictional_unclassified_payable_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'))v(family,signature) LOOP
  IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=candidate.signature::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
  SELECT pg_get_functiondef(candidate.signature::regprocedure) INTO definition;IF(length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
  EXECUTE replace(definition,needle,needle||format(' IF saved.command_type=''finance.unclassified_resolution.retire'' THEN RETURN crest_private.unclassified_resolution_retirement_result(saved,%L,body);END IF;',candidate.family));
 END LOOP;
END $lookups$;
CREATE FUNCTION crest_commands.review_fictional_unclassified_resolution_attempt(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,family text,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
BEGIN
 IF NOT crest_private.valid_unclassified_resolution_attempt(family,body) OR body->>'businessId' IS DISTINCT FROM business::text THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_RETIRE_INPUT_REQUIRED';END IF;
 CASE family WHEN 'distribution' THEN RETURN crest_commands.lookup_fictional_unclassified_owner_distribution($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
 WHEN 'expense' THEN RETURN crest_commands.lookup_fictional_unclassified_expense($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
 WHEN 'capital' THEN RETURN crest_commands.lookup_fictional_unclassified_capital($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
 WHEN 'bank_return' THEN RETURN crest_commands.lookup_fictional_unclassified_bank_return($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
 WHEN 'payable' THEN RETURN crest_commands.lookup_fictional_unclassified_payable_resolution($1,$2,$3,$4,$5,$6,$7,$8,$9,body); ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_RETIRE_INPUT_REQUIRED';END CASE;
END $review$;
CREATE FUNCTION crest_commands.retire_fictional_unclassified_resolution_attempt(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,family text,body jsonb,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE decision jsonb;observed jsonb;claim uuid;event uuid:=gen_random_uuid();operation uuid;digest text;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF NOT crest_private.valid_unclassified_resolution_attempt(family,body) OR body->>'businessId' IS DISTINCT FROM business::text OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_RETIRE_INPUT_REQUIRED';END IF;
 operation:=(body->'reference'->>'operationId')::uuid;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',body->'reference'->>'recoveryEpoch','reviewEpoch',review_epoch,'itemId',body->>'itemId','resolutionId',body->'reference'->>'resolutionId','family',family,'body',body,'auditEventId',event);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_resolution.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_resolution.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN observed:=crest_commands.review_fictional_unclassified_resolution_attempt($1,$2,$3,$4,$5,$6,$7,$8,$9,family,body);IF observed->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN observed;END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(event,business,operation,actor,actor,'operations',claim,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,operation);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.review_fictional_unclassified_resolution_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb),crest_commands.retire_fictional_unclassified_resolution_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_unclassified_resolution_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved crest_private.operations;decision jsonb;body jsonb;family text;
BEGIN
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_resolution.retire' THEN RETURN NULL;END IF;decision:=saved.result;body:=decision->'body';family:=decision->>'family';
 IF(saved.state,saved.schema_version,saved.result_schema_version) IS DISTINCT FROM('committed',1,1)
 OR crest_private.valid_unclassified_resolution_attempt(family,body) IS NOT TRUE OR body->>'businessId' IS DISTINCT FROM saved.business_id::text OR body->'reference'->>'operationId' IS DISTINCT FROM saved.operation_id::text
 OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',body->'reference'->>'recoveryEpoch','reviewEpoch',saved.recovery_epoch,'itemId',body->>'itemId','resolutionId',body->'reference'->>'resolutionId','family',family,'body',body,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.operation_id)=(saved.business_id,saved.operation_id)) OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id,a.id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id,(decision->>'auditEventId')::uuid) AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND crest_private.business_transfer_text(to_jsonb(a.reason),1000) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision) AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_resolution.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RESOLUTION_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_unclassified_resolution_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_resolution_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_resolution_retire_operation AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_resolution.retire') EXECUTE FUNCTION crest_private.check_unclassified_resolution_retirement();
CREATE CONSTRAINT TRIGGER unclassified_resolution_retire_audit AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='operations' AND NEW.action='retire') EXECUTE FUNCTION crest_private.check_unclassified_resolution_retirement();
RESET ROLE;
