-- Unregistered174 runtime metadata extension; original19 financial parts unchanged.
-- CLI template:20261204131709_unclassified_runtime_metadata.sql.
-- The finance connection cannot read migration SQL or installer credentials.
RESET ROLE;
GRANT USAGE ON SCHEMA supabase_migrations TO crest_auth_reader;
GRANT SELECT(version,name) ON supabase_migrations.schema_migrations TO crest_auth_reader;
GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
SET LOCAL ROLE crest_auth_reader;
CREATE FUNCTION crest_commands.read_unclassified_outflow_runtime_history() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
 SELECT coalesce(jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version),'[]'::jsonb)
 FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 175) migrations
$history$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_outflow_runtime_history() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_unclassified_outflow_runtime_history() TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
