-- Candidate168 readonly whole-database recovery coverage. No runtime command,
-- normal source-profile admission or mutation privilege is granted.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167
 OR NOT EXISTS(SELECT FROM pg_class c WHERE c.oid=to_regclass('crest.accounting_period_closes') AND c.relkind='r' AND c.relowner='crest_schema_owner'::regrole AND c.relrowsecurity AND c.relforcerowsecurity)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BACKUP_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.accounting_period_closes TO crest_backup_reader;
RESET ROLE;
