-- Candidate168 atomic close command. No normal runtime grant.
-- Source-policy and positive close acceptance remain required before adoption.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167 OR to_regprocedure('crest_private.period_close_source_policy_v168(jsonb,jsonb)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_COMMAND_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY period_closing_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.period.close' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_closing_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.period.close' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_closing_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.period.close' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.period.close' AND state='committed' AND result_schema_version=1 AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_closing_lock_append ON crest.accounting_period_locks FOR INSERT TO crest_finance_account_owner WITH CHECK(state='locked' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=accounting_period_locks.business_id AND o.operation_id=accounting_period_locks.operation_id AND o.actor_id=accounting_period_locks.created_by AND o.command_type='finance.period.close' AND o.state='pending'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_closing_receipt_body_v168(saved crest.accounting_period_closes,period crest.accounting_periods) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO, YMD' AS $body$
 SELECT jsonb_build_object('schemaVersion',1,'profile','crest.period-closing.v1','businessId',saved.business_id,'closingId',saved.id,'periodId',period.id,'scope',jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary),'previousGeneration',saved.expected_generation::text,'lockedGeneration',saved.locked_generation::text,'lockId',saved.lock_id,'kind',saved.kind,'sourceSnapshotSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'reportSha256',saved.report_sha256,'exceptionCount',jsonb_array_length(saved.exception_register)::text,'exceptionRegisterSha256',encode(sha256(convert_to(saved.exception_register::text,'UTF8')),'hex'),'reconciliationCount',jsonb_array_length(saved.reconciliation_ids)::text,'reconciliationIdsSha256',encode(sha256(convert_to(saved.reconciliation_ids::text,'UTF8')),'hex'),'sourceCoverageEvidence',saved.source_confirmation->'evidence','reason',saved.reason,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'actorId',saved.created_by,'recordedAt',to_char(saved.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'ownerDeclaredSourceCompleteness',true,'periodGenerationAdvanced',true,'originalEvidenceRetained',true,'postedHistoryChanged',false,'lockPerformed',true,'completeBooks',false)
$body$;
REVOKE ALL ON FUNCTION crest_private.period_closing_receipt_body_v168(crest.accounting_period_closes,crest.accounting_periods) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_closing_receipt_body_v168(crest.accounting_period_closes,crest.accounting_periods) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.close_fictional_accounting_period_v168(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,body jsonb,plan_material jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $close$
DECLARE ref jsonb;confirmation jsonb;evidence jsonb;operation uuid;closing uuid;expected bigint;digest text;old crest_private.operations;period crest.accounting_periods;generation bigint;wire jsonb;policy jsonb;plan_exceptions jsonb;reconciliations jsonb;new_lock uuid:=gen_random_uuid();claimed uuid;saved crest.accounting_period_closes;receipt jsonb;field text;kind_name text;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation'] OR body-ARRAY['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation']<>'{}'::jsonb OR octet_length(body::text)>16384 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 ref:=body->'reference';confirmation:=body->'confirmation';evidence:=confirmation->'evidence';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','closingId'] OR ref-ARRAY['operationId','recoveryEpoch','closingId']<>'{}'::jsonb OR EXISTS(SELECT FROM jsonb_each(ref)x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT x.value) FROM jsonb_each(ref)x)<>3
 OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR body->>'periodId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR jsonb_typeof(body->'expectedGeneration') IS DISTINCT FROM 'string' OR body->>'expectedGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'expectedGeneration')::numeric>=9223372036854775807 OR(body->>'expectedGeneration')::numeric%2<>0
 OR jsonb_typeof(confirmation) IS DISTINCT FROM 'object' OR NOT confirmation?&ARRAY['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason'] OR confirmation-ARRAY['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason']<>'{}'::jsonb
 OR confirmation->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR confirmation->'sourceInventoryConfirmed' IS DISTINCT FROM 'true'::jsonb OR confirmation->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 200 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(confirmation->'reason') IS DISTINCT FROM 'string' OR char_length(confirmation->>'reason') NOT BETWEEN 1 AND 1000 OR confirmation->>'reason'<>btrim(confirmation->>'reason') OR confirmation->>'reason'~'[[:cntrl:]]' OR epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['sourceSha256','planSha256'] LOOP IF jsonb_typeof(body->field) IS DISTINCT FROM 'string' OR body->>field!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;END LOOP;
 IF jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(plan_material) IS DISTINCT FROM 'object' OR octet_length(plan_material::text)>7340032 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 operation:=(ref->>'operationId')::uuid;closing:=(ref->>'closingId')::uuid;expected:=(body->>'expectedGeneration')::bigint;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.close',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO old FROM crest_private.operations WHERE business_id=business AND operation_id=operation;
 IF FOUND THEN IF(old.command_type,old.state,old.recovery_epoch,old.payload_hash) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.period_closing_receipt(business,closing));END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=(body->>'periodId')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id;
 IF generation<>expected OR generation%2<>0 THEN RETURN jsonb_build_object('state','conflict','reason','generation');END IF;
 wire:=crest_commands.read_fictional_period_close_sources_v168($1,$2,$3,$4,$5,$6,$7,$8,period.id,expected);
 IF wire->>'sourceSha256'<>body->>'sourceSha256' THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 policy:=crest_private.period_close_source_policy_v168(wire,confirmation);
 IF policy->'ready' IS DISTINCT FROM 'true'::jsonb THEN RETURN jsonb_build_object('state','blocked','blockers',policy->'blockers');END IF;
 IF plan_material->>'profile' IS DISTINCT FROM 'crest.period-closing-plan.v1' OR plan_material->>'businessId' IS DISTINCT FROM business::text OR plan_material->>'periodId' IS DISTINCT FROM period.id::text OR plan_material->>'expectedGeneration' IS DISTINCT FROM expected::text OR plan_material->>'sourceSnapshotSha256' IS DISTINCT FROM wire->>'sourceSha256' OR plan_material->'confirmation' IS DISTINCT FROM confirmation OR plan_material->>'state' IS DISTINCT FROM 'ready'
 OR encode(sha256(convert_to(plan_material::text,'UTF8')),'hex')<>body->>'planSha256' OR plan_material#>'{review,basis,report}' IS DISTINCT FROM wire#>'{snapshot,trialBalance}'
 THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',e->'id','kind',e->'kind','sourceSha256',e#>'{evidence,sha256}') ORDER BY e->>'id'),'[]'::jsonb) INTO plan_exceptions FROM jsonb_array_elements(plan_material#>'{review,basis,exceptions}')e;
 IF plan_exceptions IS DISTINCT FROM policy->'exceptions' THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 kind_name:=CASE WHEN jsonb_array_length(policy->'exceptions')=0 THEN 'clean' ELSE 'qualified' END;
 IF plan_material->>'kind' IS DISTINCT FROM kind_name THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(id) ORDER BY id),'[]'::jsonb) INTO reconciliations FROM(SELECT DISTINCT s#>>'{verification,receipt,reconciliationId}' AS id FROM jsonb_array_elements(wire#>'{snapshot,components,reconciliations,statements}')s WHERE s#>>'{verification,state}'='current')r;
 IF octet_length(wire::text)+octet_length(plan_material::text)+octet_length((wire#>'{snapshot,trialBalance}')::text)+octet_length((plan_material#>'{review,basis,exceptions}')::text)+octet_length(reconciliations::text)>12517376 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSING_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.period.close',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest.accounting_period_closes(id,business_id,period_id,lock_id,expected_generation,kind,source_snapshot,source_snapshot_sha256,plan_material,plan_sha256,report_original,report_sha256,reconciliation_ids,exception_register,source_confirmation,reason,operation_id,recovery_epoch,created_by)
 VALUES(closing,business,period.id,new_lock,expected,kind_name,wire,wire->>'sourceSha256',plan_material,body->>'planSha256',wire#>'{snapshot,trialBalance}',encode(sha256(convert_to((wire#>'{snapshot,trialBalance}')::text,'UTF8')),'hex'),reconciliations,plan_material#>'{review,basis,exceptions}',confirmation,confirmation->>'reason',operation,epoch,actor) RETURNING * INTO saved;
 INSERT INTO crest.accounting_period_locks(id,business_id,period_id,generation,state,evidence_ref,created_by,operation_id) VALUES(new_lock,business,period.id,expected+1,'locked','crest.period-close:'||closing::text,actor,operation);
 receipt:=crest_private.period_closing_receipt_body_v168(saved,period);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'accounting_period_closes',closing,1,'close',saved.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $close$;
REVOKE ALL ON FUNCTION crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
