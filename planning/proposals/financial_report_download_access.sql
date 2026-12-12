-- Unregistered report handoff. The assembler binds every allowed history row.
RESET ROLE;
GRANT USAGE ON SCHEMA supabase_migrations TO crest_command_owner;
GRANT SELECT(version,name) ON supabase_migrations.schema_migrations TO crest_command_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_financial_report_download_access(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,expected_epoch uuid,metadata jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $report$
DECLARE history jsonb;known jsonb:='__KNOWN_REPORT_HISTORIES__'::jsonb;
 operation uuid:=gen_random_uuid();event uuid;recorded timestamptz;scope jsonb;receipt jsonb;source_version integer;observed timestamptz;
BEGIN
 SELECT jsonb_agg(jsonb_build_array(version,name) ORDER BY version),count(*)::integer INTO history,source_version FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 175) bounded_history;
 IF NOT EXISTS(SELECT FROM jsonb_array_elements(known) k WHERE k.value=history) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='REPORT_DOWNLOAD_SOURCE_REQUIRED';END IF;
 IF expected_epoch IS NULL OR metadata IS NULL OR jsonb_typeof(metadata)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(metadata))<>9 OR NOT metadata ?& ARRAY['businessId','kind','period','observedAt','timeZone','filename','sha256','byteSize','units']
 OR metadata->>'businessId' IS DISTINCT FROM business::text
 OR jsonb_typeof(metadata->'kind')<>'string' OR metadata->>'kind' NOT IN('income','revenue','expenses','balance_sheet','ledger_balances','journal_page','mileage_history','customer_funds','receivable_aging')
 OR metadata->>'units' NOT IN('USD','Miles') OR ((metadata->>'kind'='mileage_history') IS DISTINCT FROM (metadata->>'units'='Miles'))
 OR jsonb_typeof(metadata->'period')<>'string' OR char_length(metadata->>'period') NOT BETWEEN 1 AND 200 OR metadata->>'period'~'[[:cntrl:]]'
 OR jsonb_typeof(metadata->'timeZone')<>'string' OR metadata->>'timeZone'!~'^[A-Za-z_0-9+/-]{1,80}$'
 OR jsonb_typeof(metadata->'filename')<>'string' OR char_length(metadata->>'filename')>185 OR metadata->>'filename'!~'^crest-[a-z0-9-]+[.](pdf|csv)$'
 OR jsonb_typeof(metadata->'sha256')<>'string' OR metadata->>'sha256'!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(metadata->'byteSize')<>'number' OR metadata->>'byteSize'!~'^[1-9][0-9]{0,7}$'
 OR (metadata->>'byteSize')::integer>16777216
 OR jsonb_typeof(metadata->'observedAt')<>'string' OR metadata->>'observedAt'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{6}Z$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='REPORT_DOWNLOAD_INPUT_REQUIRED';END IF;
 observed:=(metadata->>'observedAt')::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='REPORT_DOWNLOAD_INPUT_REQUIRED';END IF;
 -- These existing locks require the current owner, export.bulk, recent MFA,
 -- provider verification and an enabled current recovery epoch.
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 scope:=metadata||jsonb_build_object('profile','crest.financial-report-download.v1','sourceSchemaVersion',source_version,'actorId',actor,'recoveryEpoch',expected_epoch);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.export_access',1,expected_epoch,encode(sha256(convert_to(scope::text,'UTF8')),'hex'),actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(business,operation,actor,actor,'finance_export_accesses',operation,1,'authorized_handoff',jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=operation AND actor_id=actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $report$;
REVOKE ALL ON FUNCTION crest_commands.record_financial_report_download_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_financial_report_download_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
