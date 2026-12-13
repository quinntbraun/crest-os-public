-- Held167 authoritative, audited owner reopening. No normal runtime grants.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.accounting_period_reopenings(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,period_id uuid NOT NULL,locked_generation bigint NOT NULL CHECK(locked_generation>0 AND locked_generation%2=1 AND locked_generation<9223372036854775807),
 reopened_generation bigint GENERATED ALWAYS AS(locked_generation+1) STORED,prior_lock_id uuid NOT NULL,new_lock_id uuid NOT NULL,
 prior_lock_snapshot jsonb NOT NULL,prior_lock_sha256 text NOT NULL CHECK(prior_lock_sha256~'^[a-f0-9]{64}$'),period_scope jsonb NOT NULL,reconciliation_heads jsonb NOT NULL,invalidated_reconciliations jsonb NOT NULL,draft_copies jsonb NOT NULL,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,period_id,locked_generation),
 FOREIGN KEY(business_id,period_id) REFERENCES crest.accounting_periods(business_id,id),FOREIGN KEY(business_id,prior_lock_id) REFERENCES crest.accounting_period_locks(business_id,id),FOREIGN KEY(business_id,new_lock_id) REFERENCES crest.accounting_period_locks(business_id,id),
 FOREIGN KEY(business_id,period_id,reopened_generation) REFERENCES crest.accounting_period_locks(business_id,period_id,generation),FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.accounting_period_reopenings ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.accounting_period_reopenings FORCE ROW LEVEL SECURITY;
GRANT SELECT ON crest.accounting_period_reopenings TO crest_finance_account_owner;
GRANT INSERT(id,business_id,period_id,locked_generation,prior_lock_id,new_lock_id,prior_lock_snapshot,prior_lock_sha256,period_scope,reconciliation_heads,invalidated_reconciliations,draft_copies,reason,operation_id,recovery_epoch,created_by) ON crest.accounting_period_reopenings TO crest_finance_account_owner;
GRANT SELECT ON crest.accounting_period_reopenings TO crest_finance_integrity_owner;
CREATE POLICY period_reopening_read ON crest.accounting_period_reopenings FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY period_reopening_integrity ON crest.accounting_period_reopenings FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY period_reopening_append ON crest.accounting_period_reopenings FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE TRIGGER period_reopening_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.accounting_period_reopenings FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT(business_id,actor_id,role,active) ON crest.memberships TO crest_finance_account_owner;
CREATE POLICY period_reopening_owner_scope ON crest.memberships FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid);
GRANT INSERT(id,business_id,period_id,generation,state,evidence_ref,created_by,operation_id) ON crest.accounting_period_locks TO crest_finance_account_owner;
CREATE POLICY period_reopening_lock_append ON crest.accounting_period_locks FOR INSERT TO crest_finance_account_owner WITH CHECK(state='reopened' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=accounting_period_locks.business_id AND o.operation_id=accounting_period_locks.operation_id AND o.actor_id=accounting_period_locks.created_by AND o.command_type='finance.period.reopen' AND o.state='pending'));
CREATE POLICY period_reopening_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.period.reopen' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_reopening_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.period.reopen' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_reopening_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.period.reopen' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.period.reopen' AND state='committed' AND result_schema_version=1 AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_reopening_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.period.reopen');
CREATE POLICY period_reopening_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='accounting_period_reopenings');
CREATE POLICY period_reopening_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='accounting_period_reopenings' AND action='reopen' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_lock_original(row_lock crest.accounting_period_locks) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',row_lock.business_id,'lockId',row_lock.id,'periodId',row_lock.period_id,'generation',row_lock.generation::text,'previousGeneration',row_lock.previous_generation::text,'state',row_lock.state,'evidenceRef',row_lock.evidence_ref,'actorId',row_lock.created_by,'operationId',row_lock.operation_id,'recordedAt',to_char(row_lock.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
$snapshot$;
REVOKE ALL ON FUNCTION crest_private.period_lock_original(crest.accounting_period_locks) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_lock_original(crest.accounting_period_locks) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_reopening_heads(business uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $heads$
 SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',r.account_id,'generation',r.generation::text) ORDER BY r.account_id),'[]'::jsonb) FROM(SELECT account_id,max(generation) AS generation FROM crest.statement_reconciliations WHERE business_id=business GROUP BY account_id) r
$heads$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_heads(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_heads(uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_reopening_affected(business uuid,requested_period uuid,heads jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $affected$
DECLARE result jsonb;
BEGIN
 IF jsonb_typeof(heads) IS DISTINCT FROM 'array' OR jsonb_array_length(heads)>10000 OR EXISTS(SELECT FROM jsonb_array_elements(heads) x WHERE jsonb_typeof(x) IS DISTINCT FROM 'object' OR x-ARRAY['accountId','generation']<>'{}'::jsonb OR NOT x?&ARRAY['accountId','generation'] OR jsonb_typeof(x->'accountId') IS DISTINCT FROM 'string' OR jsonb_typeof(x->'generation') IS DISTINCT FROM 'string' OR x->>'accountId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR x->>'generation'!~'^[1-9][0-9]{0,18}$' OR(x->>'generation')::numeric>9223372036854775807) OR EXISTS(SELECT FROM jsonb_array_elements(heads) x GROUP BY x->>'accountId' HAVING count(*)<>1) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_HEADS_REQUIRED';END IF;
 WITH RECURSIVE eligible AS MATERIALIZED(SELECT r.* FROM crest.statement_reconciliations r JOIN jsonb_array_elements(heads) x ON(x->>'accountId')::uuid=r.account_id AND r.generation<=(x->>'generation')::bigint WHERE r.business_id=business),affected(id) AS(
  SELECT r.id FROM eligible r JOIN crest.statement_imports s ON(s.business_id,s.id)=(r.business_id,r.statement_id) JOIN crest.accounting_periods p ON p.business_id=business AND p.id=requested_period WHERE s.starts_on<=p.through_on AND s.ends_on>=p.starts_on
  UNION SELECT child.id FROM eligible child JOIN affected parent ON(child.plan->>'previousReconciliationId')::uuid=parent.id
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('reconciliationId',r.id,'statementId',r.statement_id,'generation',r.generation::text,'planSha256',r.plan->>'planSha256') ORDER BY r.id),'[]'::jsonb) INTO result FROM eligible r JOIN affected a ON a.id=r.id;
 IF jsonb_array_length(result)>10000 OR octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_REOPEN_DEPENDENCY_CAPACITY_REQUIRED';END IF;
 RETURN result;
END $affected$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_affected(uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_affected(uuid,uuid,jsonb) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_reopening_receipt(business uuid,reopening uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $receipt$
DECLARE saved crest.accounting_period_reopenings;prior crest.accounting_period_locks;next_lock crest.accounting_period_locks;period crest.accounting_periods;op record;result jsonb;copy jsonb;before_draft crest.statement_match_draft_revisions;after_draft crest.statement_match_draft_revisions;child record;statements uuid[]:='{}';
BEGIN
 SELECT * INTO STRICT saved FROM crest.accounting_period_reopenings WHERE business_id=business AND id=reopening;
 SELECT * INTO STRICT prior FROM crest.accounting_period_locks WHERE business_id=business AND id=saved.prior_lock_id;
 SELECT * INTO STRICT next_lock FROM crest.accounting_period_locks WHERE business_id=business AND id=saved.new_lock_id;
 SELECT * INTO STRICT period FROM crest.accounting_periods WHERE business_id=business AND id=saved.period_id;
 IF prior.state<>'locked' OR(prior.period_id,prior.generation,next_lock.period_id,next_lock.generation,next_lock.state,next_lock.operation_id,next_lock.created_by) IS DISTINCT FROM(saved.period_id,saved.locked_generation,saved.period_id,saved.reopened_generation,'reopened'::text,saved.operation_id,saved.created_by)
 OR saved.prior_lock_snapshot IS DISTINCT FROM crest_private.period_lock_original(prior) OR saved.prior_lock_sha256<>encode(sha256(convert_to(saved.prior_lock_snapshot::text,'UTF8')),'hex')
 OR next_lock.evidence_ref IS DISTINCT FROM 'crest.period-reopening.v1:'||saved.id::text||':'||saved.prior_lock_sha256
 OR saved.period_scope IS DISTINCT FROM jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone)
 OR saved.invalidated_reconciliations IS DISTINCT FROM crest_private.period_reopening_affected(business,period.id,saved.reconciliation_heads)
 OR jsonb_typeof(saved.draft_copies) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_HISTORY_REQUIRED';END IF;
 FOR copy IN SELECT value FROM jsonb_array_elements(saved.draft_copies) LOOP
  IF(copy->>'statementId')::uuid=ANY(statements) OR NOT EXISTS(SELECT FROM jsonb_array_elements(saved.invalidated_reconciliations) r WHERE r->>'statementId'=copy->>'statementId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_DEPENDENCY_HISTORY_REQUIRED';END IF;
  statements:=array_append(statements,(copy->>'statementId')::uuid);
  SELECT * INTO STRICT before_draft FROM crest.statement_match_draft_revisions WHERE business_id=business AND statement_id=(copy->>'statementId')::uuid AND revision=(copy->>'priorRevision')::bigint;
  SELECT * INTO STRICT after_draft FROM crest.statement_match_draft_revisions WHERE business_id=business AND statement_id=(copy->>'statementId')::uuid AND revision=(copy->>'newRevision')::bigint;
  SELECT o.command_type,o.state,o.schema_version,o.result_schema_version,o.recovery_epoch,o.actor_id,o.result INTO STRICT child FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=after_draft.operation_id;
  IF after_draft.revision<>before_draft.revision+1 OR after_draft.allocations IS DISTINCT FROM before_draft.allocations OR after_draft.movement_from_on<>before_draft.movement_from_on OR after_draft.recorded_by<>saved.created_by
  OR after_draft.reason IS DISTINCT FROM 'Period reopened: '||period.starts_on::text||' through '||period.through_on::text||'. Review '||saved.id::text||'.'
  OR copy->>'operationId' IS DISTINCT FROM after_draft.operation_id::text OR copy->'receipt' IS DISTINCT FROM crest.statement_match_draft_receipt(after_draft)
  OR(child.command_type,child.state,child.schema_version,child.result_schema_version,child.recovery_epoch,child.actor_id,child.result) IS DISTINCT FROM('finance.statement_match_draft.save'::text,'committed'::text,1,2,saved.recovery_epoch,saved.created_by,copy->'receipt') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_DEPENDENCY_HISTORY_REQUIRED';END IF;
 END LOOP;
 IF cardinality(statements)<>(SELECT count(DISTINCT r->>'statementId') FROM jsonb_array_elements(saved.invalidated_reconciliations) r) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_DEPENDENCY_HISTORY_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'profile','crest.period-reopening.v1','businessId',business,'reopeningId',saved.id,'periodId',saved.period_id,'scope',saved.period_scope,'lockedGeneration',saved.locked_generation::text,'reopenedGeneration',saved.reopened_generation::text,'priorLock',saved.prior_lock_snapshot,'priorLockSha256',saved.prior_lock_sha256,'newLockId',saved.new_lock_id,'reconciliationHeads',saved.reconciliation_heads,'invalidatedReconciliations',saved.invalidated_reconciliations,'draftCopies',saved.draft_copies,'reason',saved.reason,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'actorId',saved.created_by,'recordedAt',to_char(saved.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'periodGenerationAdvanced',true,'dependentReviewRequired',true,'postedHistoryChanged',false,'originalLockEvidenceRetained',true);
 SELECT o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.created_by,o.recovery_epoch,o.origin,o.import_row_id,o.result,o.payload_hash INTO STRICT op FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=saved.operation_id;
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.recovery_epoch,op.origin) IS DISTINCT FROM('finance.period.reopen'::text,'committed'::text,1,1,saved.created_by,saved.created_by,saved.recovery_epoch,'manual'::text) OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM result
 OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.period.reopen',1,business,saved.created_by,saved.recovery_epoch,jsonb_build_object('reference',jsonb_build_object('operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'reopeningId',saved.id),'periodId',saved.period_id,'expectedGeneration',saved.locked_generation::text,'reason',saved.reason))::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(business,saved.operation_id))
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.business_id=business AND a.operation_id=saved.operation_id AND a.entity_kind='accounting_period_reopenings' AND a.entity_id=saved.id AND a.action='reopen' AND a.entity_version=1 AND a.reason=saved.reason AND a.actor_id=saved.created_by AND a.created_by=saved.created_by AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',result)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_HISTORY_REQUIRED';END IF;
 RETURN result;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_period_reopening() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.period_reopening_receipt(NEW.business_id,NEW.id);RETURN NULL;END $verify$;
CREATE FUNCTION crest_private.verify_period_reopening_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE reopening uuid;BEGIN SELECT r.id INTO STRICT reopening FROM crest.accounting_period_reopenings r WHERE r.business_id=NEW.business_id AND r.operation_id=NEW.operation_id;PERFORM crest_private.period_reopening_receipt(NEW.business_id,reopening);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_period_reopening(),crest_private.verify_period_reopening_lock() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_period_reopening(),crest_private.verify_period_reopening_lock() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER period_reopening_verified AFTER INSERT ON crest.accounting_period_reopenings DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_period_reopening();
CREATE CONSTRAINT TRIGGER period_reopening_lock_verified AFTER INSERT ON crest.accounting_period_locks DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.state='reopened') EXECUTE FUNCTION crest_private.verify_period_reopening_lock();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.reopen_fictional_accounting_period(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $reopen$
DECLARE ref jsonb;operation uuid;reopening uuid;expected bigint;digest text;old crest_private.operations;prior crest.accounting_period_locks;period crest.accounting_periods;prior_snapshot jsonb;prior_sha text;heads jsonb;affected jsonb;copies jsonb:='[]';item record;draft crest.statement_match_draft_revisions;child_op uuid;child jsonb;new_lock uuid:=gen_random_uuid();claimed uuid;saved_receipt jsonb;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','periodId','expectedGeneration','reason'] OR body-ARRAY['reference','periodId','expectedGeneration','reason']<>'{}'::jsonb OR octet_length(body::text)>16384 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 ref:=body->'reference';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','reopeningId'] OR ref-ARRAY['operationId','recoveryEpoch','reopeningId']<>'{}'::jsonb OR EXISTS(SELECT FROM jsonb_each(ref) x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT x.value) FROM jsonb_each(ref) x)<>3
 OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR body->>'periodId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR jsonb_typeof(body->'expectedGeneration') IS DISTINCT FROM 'string' OR body->>'expectedGeneration'!~'^[1-9][0-9]{0,18}$' OR(body->>'expectedGeneration')::numeric>=9223372036854775807 OR(body->>'expectedGeneration')::numeric%2<>1
 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]' OR epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 operation:=(ref->>'operationId')::uuid;reopening:=(ref->>'reopeningId')::uuid;expected:=(body->>'expectedGeneration')::bigint;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_REOPEN_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.reopen',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO old FROM crest_private.operations WHERE business_id=business AND operation_id=operation;
 IF FOUND THEN IF(old.command_type,old.state,old.recovery_epoch,old.payload_hash) IS DISTINCT FROM('finance.period.reopen'::text,'committed'::text,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.period_reopening_receipt(business,reopening));END IF;
 SELECT * INTO STRICT period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=(body->>'periodId')::uuid;
 SELECT * INTO prior FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id ORDER BY l.generation DESC LIMIT 1;
 IF prior.id IS NULL OR prior.generation<>expected OR prior.state<>'locked' THEN RETURN jsonb_build_object('state','conflict','reason','generation');END IF;
 prior_snapshot:=crest_private.period_lock_original(prior);prior_sha:=encode(sha256(convert_to(prior_snapshot::text,'UTF8')),'hex');heads:=crest_private.period_reopening_heads(business);affected:=crest_private.period_reopening_affected(business,period.id,heads);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.period.reopen',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest.accounting_period_locks(id,business_id,period_id,generation,state,evidence_ref,created_by,operation_id) VALUES(new_lock,business,period.id,expected+1,'reopened','crest.period-reopening.v1:'||reopening::text||':'||prior_sha,actor,operation);
 FOR item IN SELECT DISTINCT(x->>'statementId')::uuid AS statement_id FROM jsonb_array_elements(affected) x ORDER BY statement_id LOOP
  SELECT * INTO STRICT draft FROM crest.statement_match_draft_revisions d WHERE d.business_id=business AND d.statement_id=item.statement_id ORDER BY d.revision DESC LIMIT 1;
  child_op:=gen_random_uuid();child:=crest_commands.save_fictional_statement_match_draft_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,child_op,item.statement_id,draft.revision,draft.allocations,'Period reopened: '||period.starts_on::text||' through '||period.through_on::text||'. Review '||reopening::text||'.',draft.movement_from_on);
  IF child->>'state' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_REOPEN_DEPENDENCY_CONFLICT';END IF;
  copies:=copies||jsonb_build_array(jsonb_build_object('statementId',item.statement_id,'priorRevision',draft.revision::text,'newRevision',(draft.revision+1)::text,'operationId',child_op,'receipt',child->'receipt'));
 END LOOP;
 IF octet_length(copies::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_REOPEN_DEPENDENCY_CAPACITY_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.accounting_period_reopenings(id,business_id,period_id,locked_generation,prior_lock_id,new_lock_id,prior_lock_snapshot,prior_lock_sha256,period_scope,reconciliation_heads,invalidated_reconciliations,draft_copies,reason,operation_id,recovery_epoch,created_by) VALUES(reopening,business,period.id,expected,prior.id,new_lock,prior_snapshot,prior_sha,jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone),heads,affected,copies,body->>'reason',operation,epoch,actor);
 SELECT jsonb_build_object('schemaVersion',1,'profile','crest.period-reopening.v1','businessId',business,'reopeningId',r.id,'periodId',r.period_id,'scope',r.period_scope,'lockedGeneration',r.locked_generation::text,'reopenedGeneration',r.reopened_generation::text,'priorLock',r.prior_lock_snapshot,'priorLockSha256',r.prior_lock_sha256,'newLockId',r.new_lock_id,'reconciliationHeads',r.reconciliation_heads,'invalidatedReconciliations',r.invalidated_reconciliations,'draftCopies',r.draft_copies,'reason',r.reason,'operationId',r.operation_id,'recoveryEpoch',r.recovery_epoch,'actorId',r.created_by,'recordedAt',to_char(r.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'periodGenerationAdvanced',true,'dependentReviewRequired',true,'postedHistoryChanged',false,'originalLockEvidenceRetained',true) INTO saved_receipt FROM crest.accounting_period_reopenings r WHERE(r.business_id,r.id)=(business,reopening);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'accounting_period_reopenings',reopening,1,'reopen',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved_receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=saved_receipt WHERE business_id=business AND operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',saved_receipt);
END $reopen$;
REVOKE ALL ON FUNCTION crest_commands.reopen_fictional_accounting_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_period_reopening(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,original_operation uuid,original_reopening uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;result jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_reopening IS NULL OR original_operation IN(original_epoch,original_reopening) OR original_epoch=original_reopening THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=business AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=business AND active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF(saved.command_type,saved.state,saved.recovery_epoch) IS DISTINCT FROM('finance.period.reopen'::text,'committed'::text,original_epoch) OR saved.result->>'reopeningId' IS DISTINCT FROM original_reopening::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 result:=crest_private.period_reopening_receipt(business,original_reopening);PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state','committed','receipt',result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
