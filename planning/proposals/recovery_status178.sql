-- Only counts from the independently verified vault catalog are mirrored
-- here. A check of the mirror cannot establish artifact availability.
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.backup_runs
 ADD COLUMN retained_daily integer CHECK(retained_daily BETWEEN 0 AND 35),
 ADD COLUMN retained_monthly integer CHECK(retained_monthly BETWEEN 0 AND 15),
 ADD COLUMN retained_intraday integer CHECK(retained_intraday>=0),
 ADD COLUMN drill_verified_at timestamptz,
 ADD COLUMN drill_report_sha256 text,
 ADD CONSTRAINT backup_verified_catalog CHECK(
   CASE WHEN state='success' THEN
     retained_daily IS NOT NULL AND retained_monthly IS NOT NULL AND retained_intraday IS NOT NULL
     AND drill_verified_at IS NOT NULL AND isfinite(drill_verified_at) AND drill_verified_at<=finished_at
     AND drill_report_sha256 IS NOT NULL AND drill_report_sha256~'^[a-f0-9]{64}$'
   ELSE retained_daily IS NULL AND retained_monthly IS NULL AND retained_intraday IS NULL
     AND drill_verified_at IS NULL AND drill_report_sha256 IS NULL END);
GRANT INSERT(retained_daily,retained_monthly,retained_intraday,drill_verified_at,drill_report_sha256)
 ON crest.backup_runs TO crest_backup_audit_writer;
GRANT SELECT ON crest.backup_runs TO crest_backup_reader;
CREATE INDEX backup_runs_status ON crest.backup_runs (business_id,scope,finished_at DESC,id);
CREATE POLICY backup_runs_restore ON crest.backup_runs FOR SELECT TO crest_backup_reader USING(true);

-- Do not expose vault pointers, key identifiers, private error text, drill
-- reports, hashes, login names or other businesses to the browser.
GRANT SELECT(business_id,id,previous_result_id,scope,state,snapshot_at,finished_at,object_count,
  retained_daily,retained_monthly,retained_intraday,drill_verified_at)
  ON crest.backup_runs TO crest_session_owner;
CREATE POLICY backup_runs_session_read ON crest.backup_runs FOR SELECT TO crest_session_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
GRANT CREATE ON SCHEMA crest_commands TO crest_session_owner;
RESET ROLE;
SET LOCAL ROLE crest_session_owner;
CREATE FUNCTION crest_commands.read_recovery_status(
  credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
  expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_scope text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $status$
DECLARE context jsonb; stamp timestamptz; response jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF requested_scope IS NULL OR requested_scope NOT IN ('scheduling','complete') THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BACKUP_SCOPE_REQUIRED'; END IF;
 context:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true);
 stamp:=clock_timestamp();
 WITH attempts AS NOT MATERIALIZED (
   SELECT b.id,b.scope,b.state,b.snapshot_at,b.finished_at,b.object_count,b.retained_daily,b.retained_monthly,
          b.retained_intraday,b.drill_verified_at
     FROM crest.backup_runs b WHERE b.business_id=requested_business AND b.scope=requested_scope
       AND NOT EXISTS(SELECT FROM crest.backup_runs next WHERE next.business_id=b.business_id AND next.previous_result_id=b.id)
 ), latest AS (SELECT * FROM attempts ORDER BY finished_at DESC,id LIMIT 1),
 success AS (SELECT * FROM attempts WHERE state='success' ORDER BY snapshot_at DESC,id LIMIT 1)
 SELECT jsonb_build_object(
   'schemaVersion',1,'businessId',requested_business,'scope',requested_scope,
   'checkedAt',to_char(stamp AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
   'lastAttempt',(SELECT jsonb_build_object('state',state,'finishedAt',to_char(finished_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) FROM latest),
   'failedWeek',(SELECT count(*) FROM attempts WHERE state='failed' AND finished_at>=stamp-interval '168 hours'),
   'unresolved',(SELECT count(*) FROM attempts WHERE state='uncertain'),
   'lastComplete',(SELECT jsonb_build_object(
        'snapshotAt',to_char(snapshot_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'finishedAt',to_char(finished_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'objects',object_count::text,'daily',retained_daily,'monthly',retained_monthly,'intraday',retained_intraday,
        'drillAt',to_char(drill_verified_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) FROM success)
 ) INTO response;
 RETURN response;
END $status$;
REVOKE ALL ON FUNCTION crest_commands.read_recovery_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_recovery_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text) TO crest_web;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_session_owner;
RESET ROLE;
