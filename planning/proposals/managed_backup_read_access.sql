-- Proposed169 successor. No prior migration, business row or routine changes.
-- pg_read_all_data provides schema USAGE and SELECT, never writes or RLS bypass.
-- The existing closed backup reader retains its separately reviewed BYPASSRLS.
DO $backup_read_source$
BEGIN
 IF current_setting('server_version_num')::integer NOT BETWEEN 170000 AND 179999
  OR (SELECT count(*) FROM supabase_migrations.schema_migrations)<>168
  OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations
   WHERE version='20270528185100' AND name='managed_provider_compatibility') THEN
  RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='MANAGED_BACKUP_READ_SOURCE_REVIEW_REQUIRED';
 END IF;
 IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='crest_backup_reader'
  AND rolbypassrls AND NOT(rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication)
  AND rolconnlimit=-1 AND rolconfig IS NULL)
  OR EXISTS(SELECT FROM pg_auth_members WHERE member='crest_backup_reader'::regrole)
  OR NOT EXISTS(SELECT FROM pg_roles WHERE rolname='pg_read_all_data'
   AND NOT(rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
   AND rolconfig IS NULL)
  OR EXISTS(SELECT FROM pg_auth_members WHERE member='pg_read_all_data'::regrole) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MANAGED_BACKUP_READ_ROLE_REVIEW_REQUIRED';
 END IF;
END
$backup_read_source$;

GRANT pg_read_all_data TO crest_backup_reader WITH ADMIN FALSE,INHERIT TRUE,SET FALSE;

DO $backup_read_boundary$
BEGIN
 IF (SELECT count(*) FROM pg_auth_members WHERE member='crest_backup_reader'::regrole)<>1
  OR NOT EXISTS(SELECT FROM pg_auth_members WHERE member='crest_backup_reader'::regrole
   AND roleid='pg_read_all_data'::regrole AND NOT admin_option AND inherit_option AND NOT set_option)
  OR EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND c.relkind IN('r','p')
    AND has_table_privilege('crest_backup_reader',c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MANAGED_BACKUP_READ_BOUNDARY_REVIEW_REQUIRED';
 END IF;
END
$backup_read_boundary$;
