-- Exact held157 runtime permissions and distinct v29 export handoff. No installation or real-data activation.
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v157(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>157
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v29','sourceSchemaVersion',source_version,
   'appReleaseId',app_release,'businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,
   'observedAt',observed_at,'manifestSha256',manifest_digest,'archiveSha256',archive_digest,'archiveBytes',archive_bytes);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.export_access',1,expected_epoch,
  encode(sha256(convert_to(scope::text,'UTF8')),'hex'),expected_actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'finance_export_accesses',operation,1,'authorized_handoff',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,
  'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=operation AND actor_id=expected_actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $handoff$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;

GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_trial_balance_v15(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_journal_v20(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_receivable_aging_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_customer_funds_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_physical_count_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_work_review_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_work_review_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_money_directory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_money_history_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v15(uuid,text,text,text[],integer) TO crest_export;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;
