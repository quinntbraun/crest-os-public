-- HELD nonposting D02/D12 approval. Apply after source closure and database plan.
-- Approval binds both exact server-derived hashes, not caller-supplied journal
-- lines. Posting must re-resolve under the exclusive finance fence separately.
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.opening_journal_approvals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL REFERENCES crest.businesses(id),
 cutover_id uuid NOT NULL,worksheet_revision_id uuid NOT NULL,recovery_epoch uuid NOT NULL,
 source_material jsonb NOT NULL,source_material_sha256 text NOT NULL CHECK(source_material_sha256~'^[a-f0-9]{64}$'),
 plan jsonb NOT NULL,plan_sha256 text NOT NULL CHECK(plan_sha256~'^[a-f0-9]{64}$'),
 decision jsonb NOT NULL,
 operation_id uuid NOT NULL,audit_event_id uuid NOT NULL,
 approved_by uuid NOT NULL,approved_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(approved_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,worksheet_revision_id) REFERENCES crest.opening_worksheet_revisions(business_id,id),
 FOREIGN KEY(business_id,operation_id,approved_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 FOREIGN KEY(business_id,audit_event_id) REFERENCES crest_private.audit_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 CHECK(octet_length(source_material::text)<=33554432 AND octet_length(plan::text)<=33554432),
 CHECK((jsonb_typeof(decision)='object' AND decision?&ARRAY['d02','d12','evidence','reason']
  AND decision-ARRAY['d02','d12','evidence','reason']='{}' AND decision->'d02'='true' AND decision->'d12'='true'
  AND crest_private.opening_worksheet_document(decision->'evidence')
  AND jsonb_typeof(decision->'reason')='string' AND crest_private.opening_worksheet_note(decision->'reason')) IS TRUE),
 CHECK((source_material->>'profile'='crest.opening-source-material.v1'
  AND source_material->'basis'->>'businessId'=business_id::text
  AND source_material->'basis'->>'cutoverId'=cutover_id::text
  AND source_material->'basis'->>'worksheetRevisionId'=worksheet_revision_id::text
  AND source_material->'context'->>'recoveryEpoch'=recovery_epoch::text
  AND source_material->'basis'=plan->'basis' AND plan->>'profile'='crest.opening-journal-plan.v1'
  AND plan->>'template'='P27' AND plan->'posted'='false' AND plan->'postingAuthorized'='false'
  AND plan->'completeOpening'='false' AND plan->>'profitAndLossCents'='0') IS TRUE)
);
ALTER TABLE crest.opening_journal_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.opening_journal_approvals FORCE ROW LEVEL SECURITY;
CREATE TRIGGER opening_journal_approvals_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.opening_journal_approvals
 FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.opening_journal_approvals TO crest_finance_account_owner;
GRANT SELECT ON crest.opening_journal_approvals TO crest_finance_integrity_owner;
CREATE POLICY opening_journal_approval_read ON crest.opening_journal_approvals FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY opening_journal_approval_append ON crest.opening_journal_approvals FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND approved_by=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY opening_journal_approval_integrity ON crest.opening_journal_approvals FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY opening_journal_approval_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND command_type='finance.opening_journal.approve');
CREATE POLICY opening_journal_approval_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening_journal.approve'
  AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_journal_approval_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening_journal.approve' AND state='pending')
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening_journal.approve' AND state='committed');
CREATE POLICY opening_journal_approval_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND entity_kind='opening_journal_approvals'
  AND entity_version=1 AND action='approve' AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_journal_approval_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner
 USING(command_type='finance.opening_journal.approve');
CREATE POLICY opening_journal_approval_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='opening_journal_approvals');
GRANT SELECT(id,recovery_epoch,result_schema_version) ON crest_private.operations TO crest_finance_integrity_owner;
GRANT SELECT(created_by) ON crest_private.audit_events TO crest_finance_integrity_owner;

CREATE FUNCTION crest_private.opening_journal_approval_receipt(saved crest.opening_journal_approvals)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',saved.business_id,'approvalId',saved.id,
  'cutoverId',saved.cutover_id,'worksheetRevisionId',saved.worksheet_revision_id,'recoveryEpoch',saved.recovery_epoch,
  'sourceMaterialSha256',saved.source_material_sha256,'planSha256',saved.plan_sha256,'decision',saved.decision,
  'operationId',saved.operation_id,'auditEventId',saved.audit_event_id,'approvedBy',saved.approved_by,
  'approvedAt',to_char(saved.approved_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'approvalRecorded',true,'postingAuthorized',false,'posted',false,'completeOpening',false)
$receipt$;

CREATE FUNCTION crest_private.check_opening_journal_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $integrity$
DECLARE saved crest.opening_journal_approvals; operation record; audit record;
BEGIN
 IF TG_TABLE_NAME='opening_journal_approvals' THEN saved:=NEW;
 ELSE SELECT * INTO saved FROM crest.opening_journal_approvals a WHERE a.business_id=NEW.business_id AND a.operation_id=NEW.operation_id;
 END IF;
 IF saved.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_APPROVAL_AUDIT_REQUIRED'; END IF;
 SELECT o.id,o.command_type,o.state,o.actor_id,o.recovery_epoch,o.result_schema_version,o.result INTO operation
  FROM crest_private.operations o WHERE o.business_id=saved.business_id AND o.operation_id=saved.operation_id;
 SELECT a.id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin,a.delta INTO audit
  FROM crest_private.audit_events a WHERE a.business_id=saved.business_id AND a.id=saved.audit_event_id;
 IF operation.id IS NULL OR audit.id IS NULL OR(operation.command_type,operation.state,operation.actor_id,operation.recovery_epoch,operation.result_schema_version)
  IS DISTINCT FROM('finance.opening_journal.approve','committed',saved.approved_by,saved.recovery_epoch,1)
  OR operation.result IS DISTINCT FROM crest_private.opening_journal_approval_receipt(saved)
  OR(audit.operation_id,audit.actor_id,audit.created_by,audit.entity_kind,audit.entity_id,audit.entity_version,audit.action,audit.reason,audit.origin)
   IS DISTINCT FROM(saved.operation_id,saved.approved_by,saved.approved_by,'opening_journal_approvals',saved.id,1::bigint,'approve',saved.decision->>'reason','manual')
  OR audit.delta IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',crest_private.opening_journal_approval_receipt(saved))
  OR saved.source_material_sha256 IS DISTINCT FROM encode(sha256(convert_to(saved.source_material::text,'UTF8')),'hex')
  OR saved.plan IS DISTINCT FROM crest_private.opening_journal_plan_from_sources(jsonb_build_object(
   'profile','crest.opening-source-closure.v1','fullSourceClosureVerified',true,'material',saved.source_material))
  OR saved.plan_sha256 IS DISTINCT FROM saved.plan->>'planSha256' THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_APPROVAL_AUDIT_REQUIRED'; END IF;
 RETURN NULL;
END $integrity$;
CREATE CONSTRAINT TRIGGER opening_journal_approval_integrity AFTER INSERT ON crest.opening_journal_approvals
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_journal_approval();
CREATE CONSTRAINT TRIGGER opening_journal_approval_operation_integrity AFTER INSERT OR UPDATE ON crest_private.operations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.opening_journal.approve') EXECUTE FUNCTION crest_private.check_opening_journal_approval();
CREATE CONSTRAINT TRIGGER opening_journal_approval_audit_integrity AFTER INSERT ON crest_private.audit_events
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='opening_journal_approvals') EXECUTE FUNCTION crest_private.check_opening_journal_approval();

CREATE FUNCTION crest_commands.approve_fictional_opening_journal(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,worksheet bigint,receivables bigint,funds bigint,payables bigint,allocations bigint,details bigint,
 cutover_id uuid,reviews jsonb,source_hash text,plan_hash text,decision jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $approve$
DECLARE digest text; claimed uuid; existing crest_private.operations; closure jsonb; plan jsonb;
 saved crest.opening_journal_approvals; receipt jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_CONTEXT_FRESH_READ_REQUIRED'; END IF;
 IF operation IS NULL OR source_hash IS NULL OR source_hash!~'^[a-f0-9]{64}$' OR plan_hash IS NULL OR plan_hash!~'^[a-f0-9]{64}$'
  OR(jsonb_typeof(decision)='object' AND decision?&ARRAY['d02','d12','evidence','reason'] AND decision-ARRAY['d02','d12','evidence','reason']='{}'
   AND decision->'d02'='true' AND decision->'d12'='true' AND crest_private.opening_worksheet_document(decision->'evidence')
   AND jsonb_typeof(decision->'reason')='string' AND crest_private.opening_worksheet_note(decision->'reason')) IS NOT TRUE
  OR octet_length(coalesce(reviews::text,''))>4194304 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_APPROVAL_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_journal.approve',1,business,actor,epoch,
  worksheet,receivables,funds,payables,allocations,details,cutover_id,reviews,source_hash,plan_hash,decision)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_journal.approve',1,epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor;
  IF existing.id IS NULL OR(existing.command_type,existing.state,existing.recovery_epoch,existing.payload_hash)
   IS DISTINCT FROM('finance.opening_journal.approve','committed',epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 -- Take UPDATE before calling the SHARE reader. Concurrent approvals/postings
 -- cannot deadlock by upgrading a previously acquired shared finance lock.
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 closure:=crest_commands.resolve_fictional_opening_journal_sources($1,$2,$3,$4,$5,$6,$7,$8,$9,$11,$12,$13,$14,$15,$16,$17,$18);
 plan:=crest_private.opening_journal_plan_from_sources(closure);
 IF closure->>'materialSha256' IS DISTINCT FROM source_hash OR plan->>'planSha256' IS DISTINCT FROM plan_hash THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_APPROVAL_PREVIEW_CHANGED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.opening_journal_approvals(business_id,cutover_id,worksheet_revision_id,recovery_epoch,
  source_material,source_material_sha256,plan,plan_sha256,decision,operation_id,audit_event_id,approved_by)
 VALUES(business,cutover_id,(closure->'material'->'basis'->>'worksheetRevisionId')::uuid,epoch,
  closure->'material',source_hash,plan,plan_hash,decision,operation,gen_random_uuid(),actor) RETURNING * INTO saved;
 receipt:=crest_private.opening_journal_approval_receipt(saved);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(saved.audit_event_id,business,operation,actor,actor,'opening_journal_approvals',saved.id,1,'approve',decision->>'reason',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $approve$;

CREATE FUNCTION crest_commands.read_fictional_opening_journal_approval(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE existing crest_private.operations;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR original_epoch IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_APPROVAL_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation
  AND o.actor_id=actor AND o.command_type='finance.opening_journal.approve' AND o.state='committed';
 IF existing.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF existing.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 RETURN jsonb_build_object('state','committed','receipt',existing.result);
END $read$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner,crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_journal_approval_receipt(crest.opening_journal_approvals) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_private.check_opening_journal_approval() OWNER TO crest_finance_integrity_owner;
ALTER FUNCTION crest_commands.approve_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb,text,text,jsonb) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.read_fictional_opening_journal_approval(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner,crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.opening_journal_approval_receipt(crest.opening_journal_approvals),crest_private.check_opening_journal_approval(),
 crest_commands.approve_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb,text,text,jsonb),
 crest_commands.read_fictional_opening_journal_approval(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_journal_approval_receipt(crest.opening_journal_approvals),
 crest_private.opening_journal_plan_from_sources(jsonb),crest_private.opening_journal_canonical_text(jsonb) TO crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_commands.approve_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb,text,text,jsonb),
 crest_commands.read_fictional_opening_journal_approval(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
