-- Candidate168 immutable close evidence. Apply after period_close_sources168_v2.sql.
-- Storage/integrity only: no business close command or normal runtime grant.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167 OR to_regprocedure('crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.accounting_period_closes(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,period_id uuid NOT NULL,lock_id uuid NOT NULL,
 expected_generation bigint NOT NULL CHECK(expected_generation>=0 AND expected_generation%2=0 AND expected_generation<9223372036854775807),
 locked_generation bigint GENERATED ALWAYS AS(expected_generation+1) STORED,
 kind text NOT NULL CHECK(kind IN('clean','qualified')),
 source_snapshot jsonb NOT NULL,source_snapshot_sha256 text NOT NULL CHECK(source_snapshot_sha256~'^[a-f0-9]{64}$'),
 plan_material jsonb NOT NULL,plan_sha256 text NOT NULL CHECK(plan_sha256~'^[a-f0-9]{64}$'),
 report_original jsonb NOT NULL,report_sha256 text NOT NULL CHECK(report_sha256~'^[a-f0-9]{64}$'),
 reconciliation_ids jsonb NOT NULL CHECK(jsonb_typeof(reconciliation_ids)='array' AND jsonb_array_length(reconciliation_ids)<=1000),
 exception_register jsonb NOT NULL CHECK(jsonb_typeof(exception_register)='array' AND jsonb_array_length(exception_register)<=10000),
 source_confirmation jsonb NOT NULL,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,period_id,locked_generation),UNIQUE(business_id,lock_id),
 FOREIGN KEY(business_id,period_id) REFERENCES crest.accounting_periods(business_id,id),
 FOREIGN KEY(business_id,lock_id) REFERENCES crest.accounting_period_locks(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,period_id,locked_generation) REFERENCES crest.accounting_period_locks(business_id,period_id,generation) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.accounting_period_closes ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.accounting_period_closes FORCE ROW LEVEL SECURITY;
GRANT SELECT ON crest.accounting_period_closes TO crest_finance_account_owner,crest_finance_integrity_owner;
GRANT INSERT(id,business_id,period_id,lock_id,expected_generation,kind,source_snapshot,source_snapshot_sha256,plan_material,plan_sha256,report_original,report_sha256,reconciliation_ids,exception_register,source_confirmation,reason,operation_id,recovery_epoch,created_by) ON crest.accounting_period_closes TO crest_finance_account_owner;
CREATE POLICY period_closing_read ON crest.accounting_period_closes FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY period_closing_integrity ON crest.accounting_period_closes FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY period_closing_append ON crest.accounting_period_closes FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE TRIGGER period_closing_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.accounting_period_closes FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest_private.operations,crest_private.audit_events TO crest_finance_integrity_owner;
CREATE POLICY period_closing_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.period.close');
CREATE POLICY period_closing_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='accounting_period_closes');
CREATE POLICY period_closing_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='accounting_period_closes' AND action='close' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_closing_receipt(business uuid,closing uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $receipt$
DECLARE saved crest.accounting_period_closes;period crest.accounting_periods;locked crest.accounting_period_locks;body jsonb;material jsonb;result jsonb;op record;request jsonb;required_checks text[]:=ARRAY['openings','receivables','customer_funds','money_movements','supplier_payables','debt_and_other_liabilities','tax_classification','assets_and_prepaids','cash_and_checks','transit','owner_custody','reconciliations','outstanding_items','source_inventory'];
BEGIN
 SELECT * INTO STRICT saved FROM crest.accounting_period_closes WHERE business_id=business AND id=closing;
 SELECT * INTO STRICT period FROM crest.accounting_periods WHERE business_id=business AND id=saved.period_id;
 SELECT * INTO STRICT locked FROM crest.accounting_period_locks WHERE business_id=business AND id=saved.lock_id;
 body:=saved.source_snapshot->'snapshot';material:=saved.plan_material;
 IF octet_length(to_jsonb(saved)::text)>12582912 OR body->>'profile' IS DISTINCT FROM 'crest.period-close-source-snapshot.v1' OR body->>'businessId' IS DISTINCT FROM business::text OR body->>'periodId' IS DISTINCT FROM period.id::text
 OR body->>'periodGeneration' IS DISTINCT FROM saved.expected_generation::text OR body->>'periodState' IS DISTINCT FROM 'open' OR body->>'startsOn' IS DISTINCT FROM period.starts_on::text OR body->>'throughOn' IS DISTINCT FROM period.through_on::text OR body->>'timeZone' IS DISTINCT FROM period.time_zone
 OR saved.source_snapshot->>'sourceSha256' IS DISTINCT FROM saved.source_snapshot_sha256 OR saved.source_snapshot_sha256 IS DISTINCT FROM encode(sha256(convert_to(body::text,'UTF8')),'hex')
 OR saved.report_original IS DISTINCT FROM body->'trialBalance' OR saved.report_sha256 IS DISTINCT FROM encode(sha256(convert_to(saved.report_original::text,'UTF8')),'hex')
 OR saved.plan_sha256 IS DISTINCT FROM encode(sha256(convert_to(material::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_SOURCE_EVIDENCE_REQUIRED';END IF;
 IF saved.report_original->>'schemaVersion' IS DISTINCT FROM '15' OR saved.report_original->>'businessId' IS DISTINCT FROM business::text OR saved.report_original->>'throughOn' IS DISTINCT FROM period.through_on::text
 OR saved.report_original#>'{coverage,openingBalancesIncluded}' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(saved.report_original->'controls') IS DISTINCT FROM 'object'
 OR NOT(saved.report_original->'controls'?&ARRAY['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie'])
 OR EXISTS(SELECT FROM jsonb_each(saved.report_original->'controls')c WHERE c.value IS DISTINCT FROM 'true'::jsonb)
 OR period.through_on>=(saved.created_at AT TIME ZONE period.time_zone)::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_REPORT_EVIDENCE_REQUIRED';END IF;
 IF material->>'profile' IS DISTINCT FROM 'crest.period-closing-plan.v1' OR material->>'businessId' IS DISTINCT FROM business::text OR material->>'periodId' IS DISTINCT FROM period.id::text OR material->>'expectedGeneration' IS DISTINCT FROM saved.expected_generation::text OR material->>'sourceSnapshotSha256' IS DISTINCT FROM saved.source_snapshot_sha256
 OR material->>'state' IS DISTINCT FROM 'ready' OR material->>'kind' IS DISTINCT FROM saved.kind OR material->'confirmation' IS DISTINCT FROM saved.source_confirmation OR saved.source_confirmation->>'reason' IS DISTINCT FROM saved.reason OR saved.source_confirmation->>'sourceSha256' IS DISTINCT FROM saved.source_snapshot_sha256 OR saved.source_confirmation->'sourceInventoryConfirmed' IS DISTINCT FROM 'true'::jsonb
 OR material->'lockAuthorized' IS DISTINCT FROM 'false'::jsonb OR material->'lockPerformed' IS DISTINCT FROM 'false'::jsonb OR material->'completeBooks' IS DISTINCT FROM 'false'::jsonb OR material#>>'{review,state}' IS DISTINCT FROM 'review_ready' OR material#>'{review,basis,exceptionsComplete}' IS DISTINCT FROM 'true'::jsonb
 OR material#>'{review,basis,exceptions}' IS DISTINCT FROM saved.exception_register OR jsonb_typeof(material#>'{review,blockers}') IS DISTINCT FROM 'array' OR material#>'{review,blockers}'<>'[]'::jsonb
 OR jsonb_typeof(material#>'{review,basis,checks}') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_PLAN_EVIDENCE_REQUIRED';END IF;
 IF (SELECT array_agg(c->>'requirement' ORDER BY c->>'requirement') FROM jsonb_array_elements(material#>'{review,basis,checks}')c) IS DISTINCT FROM(SELECT array_agg(x ORDER BY x) FROM unnest(required_checks)x)
 OR EXISTS(SELECT FROM jsonb_array_elements(material#>'{review,basis,checks}')c WHERE c->>'state' IS DISTINCT FROM 'verified' OR jsonb_typeof(c->'evidence') IS DISTINCT FROM 'object')
 OR (saved.kind='clean') IS DISTINCT FROM(jsonb_array_length(saved.exception_register)=0)
 OR EXISTS(SELECT FROM jsonb_array_elements(saved.exception_register)e WHERE e->>'kind' IS NULL OR e->>'kind' NOT IN('pending_draft','unbilled_work'))
 OR EXISTS(SELECT FROM jsonb_array_elements_text(saved.reconciliation_ids)x WHERE x!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')
 OR(SELECT count(*) FROM jsonb_array_elements_text(saved.reconciliation_ids))<>(SELECT count(DISTINCT x) FROM jsonb_array_elements_text(saved.reconciliation_ids)x)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_CONTROL_EVIDENCE_REQUIRED';END IF;
 IF material#>'{review,basis,period}' IS DISTINCT FROM jsonb_build_object('id',period.id,'businessId',business,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary,'state','open','generation',saved.expected_generation::text)
 OR material#>>'{review,basis,sourceSha256}' IS DISTINCT FROM saved.source_snapshot_sha256
 OR saved.reconciliation_ids IS DISTINCT FROM(SELECT coalesce(jsonb_agg(to_jsonb(id) ORDER BY id),'[]'::jsonb) FROM(SELECT DISTINCT s#>>'{verification,receipt,reconciliationId}' AS id FROM jsonb_array_elements(body#>'{components,reconciliations,statements}')s WHERE s#>>'{verification,state}'='current')r)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_LINKED_EVIDENCE_REQUIRED';END IF;
 IF jsonb_array_length(saved.exception_register)>0 AND(jsonb_typeof(material#>'{review,basis,disclosure}') IS DISTINCT FROM 'object' OR material#>'{review,basis,disclosure,exceptionIds}' IS DISTINCT FROM(SELECT jsonb_agg(e->'id' ORDER BY e->>'id') FROM jsonb_array_elements(saved.exception_register)e)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_DISCLOSURE_REQUIRED';END IF;
 IF(locked.period_id,locked.generation,locked.state,locked.created_by,locked.operation_id,locked.evidence_ref) IS DISTINCT FROM(saved.period_id,saved.locked_generation,'locked'::text,saved.created_by,saved.operation_id,'crest.period-close:'||saved.id::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_LOCK_EVIDENCE_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'profile','crest.period-closing.v1','businessId',business,'closingId',saved.id,'periodId',period.id,'scope',jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary),'previousGeneration',saved.expected_generation::text,'lockedGeneration',saved.locked_generation::text,'lockId',saved.lock_id,'kind',saved.kind,'sourceSnapshotSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'reportSha256',saved.report_sha256,'exceptionCount',jsonb_array_length(saved.exception_register)::text,'exceptionRegisterSha256',encode(sha256(convert_to(saved.exception_register::text,'UTF8')),'hex'),'reconciliationCount',jsonb_array_length(saved.reconciliation_ids)::text,'reconciliationIdsSha256',encode(sha256(convert_to(saved.reconciliation_ids::text,'UTF8')),'hex'),'sourceCoverageEvidence',saved.source_confirmation->'evidence','reason',saved.reason,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'actorId',saved.created_by,'recordedAt',to_char(saved.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'ownerDeclaredSourceCompleteness',true,'periodGenerationAdvanced',true,'originalEvidenceRetained',true,'postedHistoryChanged',false,'lockPerformed',true,'completeBooks',false);
 SELECT command_type,state,schema_version,result_schema_version,actor_id,created_by,recovery_epoch,origin,import_row_id,payload_hash,result,created_at,committed_at INTO STRICT op FROM crest_private.operations WHERE business_id=business AND operation_id=saved.operation_id;
 request:=jsonb_build_object('reference',jsonb_build_object('operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'closingId',saved.id),'periodId',saved.period_id,'expectedGeneration',saved.expected_generation::text,'sourceSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'confirmation',saved.source_confirmation);
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.recovery_epoch,op.origin) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,1,1,saved.created_by,saved.created_by,saved.recovery_epoch,'manual'::text) OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM result OR saved.created_at<op.created_at OR saved.created_at>op.committed_at
 OR op.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.period.close',1,business,saved.created_by,saved.recovery_epoch,request)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=saved.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.business_id=business AND a.operation_id=saved.operation_id AND a.entity_kind='accounting_period_closes' AND a.entity_id=saved.id AND a.action='close' AND a.entity_version=1 AND a.reason=saved.reason AND a.actor_id=saved.created_by AND a.created_by=saved.created_by AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',result))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_HISTORY_REQUIRED';END IF;
 RETURN result;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.period_closing_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_closing_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_period_closing() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.period_closing_receipt(NEW.business_id,NEW.id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_period_closing() FROM PUBLIC;
CREATE FUNCTION crest_private.verify_period_closing_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE closing uuid;
BEGIN
 SELECT c.id INTO closing FROM crest.accounting_period_closes c WHERE c.business_id=NEW.business_id AND c.lock_id=NEW.id;
 IF closing IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_EVIDENCE_REQUIRED';END IF;
 PERFORM crest_private.period_closing_receipt(NEW.business_id,closing);RETURN NULL;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_period_closing_lock() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_period_closing(),crest_private.verify_period_closing_lock() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER period_closing_verified AFTER INSERT ON crest.accounting_period_closes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_period_closing();
-- Existing historical locks are untouched. Trusted dump restore must load data
-- before post-data triggers, as in the existing independent recovery workflow.
CREATE CONSTRAINT TRIGGER period_closing_lock_verified AFTER INSERT ON crest.accounting_period_locks DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.state='locked') EXECUTE FUNCTION crest_private.verify_period_closing_lock();
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
