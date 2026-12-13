-- HELD original lookup and recently authenticated retirement for draft/approval.
-- Retirement occupies the original operation identity; it never deletes history.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(payload_hash) ON crest_private.operations TO crest_finance_integrity_owner;
CREATE POLICY reconciliation_retire_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.reconciliation.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid);
CREATE POLICY reconciliation_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.reconciliation.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY reconciliation_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.reconciliation.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.reconciliation.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY reconciliation_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id AND o.id=audit_events.entity_id AND o.command_type='finance.reconciliation.retire' AND o.state='pending'));
CREATE POLICY reconciliation_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.reconciliation.retire');
CREATE POLICY reconciliation_retire_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND action='retire' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.id=audit_events.entity_id AND o.command_type='finance.reconciliation.retire'));
CREATE FUNCTION crest_private.reconciliation_recovery_reference(kind text,operation uuid,original_epoch uuid,statement uuid,expected_revision bigint,reconciliation uuid)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $reference$
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR statement IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RECONCILIATION_ORIGINAL_REVIEW_REQUIRED'; END IF;
 IF kind='draft' AND expected_revision BETWEEN 0 AND 9223372036854775806 AND reconciliation IS NULL THEN
  RETURN jsonb_build_object('kind',kind,'reference',jsonb_build_object('operationId',operation,'statementId',statement,'recoveryEpoch',original_epoch,'expectedRevision',expected_revision::text));
 ELSIF kind='approval' AND expected_revision IS NULL AND reconciliation IS NOT NULL THEN
  RETURN jsonb_build_object('kind',kind,'reference',jsonb_build_object('operationId',operation,'statementId',statement,'recoveryEpoch',original_epoch,'reconciliationId',reconciliation));
 END IF;
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RECONCILIATION_ORIGINAL_REVIEW_REQUIRED';
END $reference$;
REVOKE ALL ON FUNCTION crest_private.reconciliation_recovery_reference(text,uuid,uuid,uuid,bigint,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.reconciliation_recovery_reference(text,uuid,uuid,uuid,bigint,uuid) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.reconciliation_original_outcome(business uuid,actor uuid,review_epoch uuid,operation uuid,original_epoch uuid,kind text,statement uuid,expected_revision bigint,reconciliation uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $outcome$
DECLARE original jsonb; saved crest_private.operations; draft crest.statement_match_draft_revisions; approval crest.statement_reconciliations;
BEGIN
 IF(business,actor,operation) IS DISTINCT FROM(nullif(current_setting('crest.business_id',true),'')::uuid,nullif(current_setting('crest.actor_id',true),'')::uuid,nullif(current_setting('crest.operation_id',true),'')::uuid) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECONCILIATION_ORIGINAL_SCOPE_REQUIRED';
 END IF;
 original:=crest_private.reconciliation_recovery_reference(kind,operation,original_epoch,statement,expected_revision,reconciliation);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF saved.command_type='finance.reconciliation.retire' THEN
  IF saved.result->'operation' IS DISTINCT FROM original THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
 IF saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 IF kind='draft' AND saved.command_type='finance.statement_match_draft.save' THEN
  SELECT * INTO draft FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.operation_id,d.recorded_by)=(business,operation,actor);
  IF draft.statement_id=statement AND draft.revision=expected_revision+1 AND saved.result=crest.statement_match_draft_receipt(draft) THEN RETURN jsonb_build_object('state','committed','receipt',saved.result); END IF;
 ELSIF kind='approval' AND saved.command_type='finance.statement_reconciliation.approve' THEN
  SELECT * INTO approval FROM crest.statement_reconciliations r WHERE(r.business_id,r.operation_id,r.approved_by)=(business,operation,actor);
  IF approval.statement_id=statement AND approval.id=reconciliation AND saved.result=crest_private.initial_reconciliation_receipt(approval) THEN RETURN jsonb_build_object('state','committed','receipt',saved.result); END IF;
 END IF;
 RETURN jsonb_build_object('state','conflict','reason','operation');
END $outcome$;
REVOKE ALL ON FUNCTION crest_private.reconciliation_original_outcome(uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.reconciliation_original_outcome(uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_reconciliation_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,kind text,statement uuid,expected_revision bigint,reconciliation uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE result jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 result:=crest_private.reconciliation_original_outcome(business,actor,review_epoch,operation,original_epoch,kind,statement,expected_revision,reconciliation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN result;
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_reconciliation_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,kind text,statement uuid,expected_revision bigint,reconciliation uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb; decision jsonb; digest text; claimed uuid; event_id uuid:=gen_random_uuid(); result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 original:=crest_private.reconciliation_recovery_reference(kind,operation,original_epoch,statement,expected_revision,reconciliation);
 IF crest_private.opening_worksheet_note(to_jsonb(reason)) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RECONCILIATION_ORIGINAL_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operation',original,'reviewEpoch',review_epoch,'auditEventId',event_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.reconciliation.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.reconciliation.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_private.reconciliation_original_outcome(business,actor,review_epoch,operation,original_epoch,kind,statement,expected_revision,reconciliation);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
  RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=decision WHERE(o.business_id,o.operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_reconciliation_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid),
 crest_commands.retire_fictional_reconciliation_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_reconciliation_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid),
 crest_commands.retire_fictional_reconciliation_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid,text) TO crest_finance_preview;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_reconciliation_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $check$
DECLARE saved record; decision jsonb; original jsonb;
BEGIN
 SELECT o.id,o.business_id,o.operation_id,o.actor_id,o.command_type,o.schema_version,o.recovery_epoch,o.payload_hash,o.state,o.result_schema_version,o.result INTO saved
 FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.reconciliation.retire' THEN RETURN NULL; END IF;
 decision:=saved.result;
 original:=crest_private.reconciliation_recovery_reference(decision->'operation'->>'kind',saved.operation_id,(decision->'operation'->'reference'->>'recoveryEpoch')::uuid,
  (decision->'operation'->'reference'->>'statementId')::uuid,(decision->'operation'->'reference'->>'expectedRevision')::bigint,(decision->'operation'->'reference'->>'reconciliationId')::uuid);
 IF saved.state<>'committed' OR saved.schema_version<>1 OR saved.result_schema_version<>1
  OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operation',original,'reviewEpoch',saved.recovery_epoch,'auditEventId',decision->>'auditEventId')
  OR EXISTS(SELECT FROM crest.statement_reconciliations r WHERE(r.business_id,r.operation_id)=(saved.business_id,saved.operation_id))
  OR EXISTS(SELECT FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.operation_id)=(saved.business_id,saved.operation_id))
  OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id)
   AND a.id::text=decision->>'auditEventId' AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire'
   AND crest_private.opening_worksheet_note(to_jsonb(a.reason)) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision)
   AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.reconciliation.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RECONCILIATION_RETIREMENT_PROOF_REQUIRED'; END IF;
 RETURN NULL;
END $check$;
REVOKE ALL ON FUNCTION crest_private.check_reconciliation_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_reconciliation_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER reconciliation_retirement_operation_proof AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_reconciliation_retirement();
CREATE CONSTRAINT TRIGGER reconciliation_retirement_audit_proof AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_reconciliation_retirement();
RESET ROLE;
