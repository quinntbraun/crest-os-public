-- Candidate only: append-only managed-provider compatibility successor.
-- All registered167 migrations remain byte-for-byte unchanged.
DO $source_review$
DECLARE item record;
BEGIN
 IF to_regprocedure('crest_commands.require_fresh_provider_read(boolean)') IS NOT NULL THEN
  RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='MANAGED_PROVIDER_READER_SOURCE_REVIEW_REQUIRED';
 END IF;
 FOR item IN SELECT * FROM (VALUES
  ('crest_private.dropoff_policy_projection(crest.custody_authorization_configs)',
   '8657edc9d3199608b990d692aca9e8a175b92288d7cb18573e88b545ce0c62e5','supabase_admin',false),
  ('crest_private.follow_up_snapshot(crest.follow_up_tasks,crest.follow_up_task_events)',
   '97a8dcfe5b7ffec3d88cda4b945458f1288c5598444bcfc2a4d06748b0dc43b1','supabase_admin',false),
  ('crest_commands.provider_session_is_live(uuid,uuid)',
   '730b7e20565aec8f08700b959db473d1605b7bdabc5dec97ea155d0286550f41','crest_auth_reader',true)
 ) AS expected(signature,sha256,owner_name,is_definer)
 LOOP
  IF NOT EXISTS(SELECT FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner
    WHERE p.oid=to_regprocedure(item.signature) AND r.rolname=item.owner_name
     AND p.prosecdef=item.is_definer
     AND encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex')=item.sha256) THEN
   RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='MANAGED_PROVIDER_READER_SOURCE_REVIEW_REQUIRED';
  END IF;
 END LOOP;
 IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='crest_auth_reader'
   AND NOT(rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
   AND rolconfig IS NULL)
  OR EXISTS(SELECT FROM pg_auth_members WHERE member='crest_auth_reader'::regrole) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MANAGED_PROVIDER_READER_ROLE_REVIEW_REQUIRED';
 END IF;
END
$source_review$;

-- These two unchanged invoker utilities do not need a provider administrator
-- as owner. Their bodies and existing caller grants remain intact.
DO $utility_owners$
DECLARE had_create boolean:=has_schema_privilege('crest_schema_owner','crest_private','CREATE');
BEGIN
 IF NOT had_create THEN GRANT CREATE ON SCHEMA crest_private TO crest_schema_owner; END IF;
 ALTER FUNCTION crest_private.dropoff_policy_projection(crest.custody_authorization_configs) OWNER TO crest_schema_owner;
 ALTER FUNCTION crest_private.follow_up_snapshot(crest.follow_up_tasks,crest.follow_up_task_events) OWNER TO crest_schema_owner;
 IF NOT had_create THEN REVOKE CREATE ON SCHEMA crest_private FROM crest_schema_owner; END IF;
END
$utility_owners$;

GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
CREATE FUNCTION crest_commands.require_fresh_provider_read(is_live boolean)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $fresh$
BEGIN
 IF pg_catalog.current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='CREST_PROVIDER_FRESH_READ_REQUIRED';
 END IF;
 RETURN is_live;
END
$fresh$;
ALTER FUNCTION crest_commands.require_fresh_provider_read(boolean) OWNER TO crest_auth_reader;
REVOKE ALL ON FUNCTION crest_commands.require_fresh_provider_read(boolean) FROM PUBLIC;

-- A SQL-standard body binds the reviewed table/column references at creation.
-- Runtime access still requires the four explicit SELECT grants and RLS policy.
-- No Auth namespace USAGE, login, inherited role or BYPASSRLS is required.
CREATE OR REPLACE FUNCTION crest_commands.provider_session_is_live(expected_subject uuid,expected_session uuid)
RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on
RETURN crest_commands.require_fresh_provider_read(EXISTS(
 SELECT 1 FROM auth.sessions s
 WHERE s.id=expected_session AND s.user_id=expected_subject AND s.aal='aal2'
  AND (s.not_after IS NULL OR (pg_catalog.isfinite(s.not_after) AND s.not_after>pg_catalog.clock_timestamp()))
));
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
REVOKE USAGE ON SCHEMA auth FROM crest_auth_reader;
