import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {ownerSource177} from './owner-source177.mjs';
import {resolutionReference176SourceProfile} from '../src/tooling/resolution-reference176-identity.ts';
import {ownerClosing177} from './owner-closing177.mjs';
import {ownerOperations177Identity, ownerOperations177History} from '../src/tooling/owner-operations177-identity.ts';
import {unclassified173RoutineIdentitySql} from './unclassified173-predecessor.mjs';
import {ownerExportAdmission177} from './owner-export-admission177.mjs';
import {incoming177Fragment} from './owner-inflows177.mjs';
import {clearing177} from './owner-clearing177.mjs';
import {ownerControlReports177} from './owner-finance-report177.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

export async function assembleOwnerOperations177() {
  const previous = await read('tests/support/registered176-migration-checksums.json');
  assert.equal(digest(previous), resolutionReference176SourceProfile.migrationRegistrySha256);
  const registry = JSON.parse(previous);
  const before = registry.migrations.map(({version, file}) => ({version, name: file.slice(15, -4)}));
  const history = [...before, ownerOperations177Identity];
  assert(ownerOperations177History(history));

  const guard = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $owner_predecessor$
DECLARE expected_count integer; fingerprint text;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
        FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(before)}$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_OPERATIONS_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO expected_count,fingerprint FROM (${unclassified173RoutineIdentitySql}) observed;
  IF expected_count<>2100 OR fingerprint<>'fbb9e1c3ca60a83374a1a73837ca18a267f6a0bd3fd2ab7b9ed7214e4dec47f9'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_OPERATIONS_ROUTINES_REQUIRED'; END IF;
END $owner_predecessor$;
`;
  // Every release checks one row past the exact allowed history. A truncated
  // prefix cannot accidentally admit a future or partially installed source.
  const historyGuard = `SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
RESET ROLE;
SET LOCAL ROLE crest_auth_reader;
CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_outflow_runtime_history()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog, pg_temp SET row_security=on AS $roster$
  SELECT coalesce(jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version),'[]'::jsonb)
  FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 178) migrations
$roster$;
CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_report_history176()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog, pg_temp SET row_security=on AS $history_guard$
DECLARE history jsonb := crest_commands.read_unclassified_outflow_runtime_history();
BEGIN
  IF history IS DISTINCT FROM $registered$${JSON.stringify(history)}$registered$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_REPORT_VERSION_REQUIRED'; END IF;
  RETURN history;
END $history_guard$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
RESET ROLE;
`;
  const parts = await Promise.all(['owner_reviews177', 'owner_activity177', 'owner_field_compatibility177']
    .map(file => read('planning/proposals/' + file + '.sql')));
  const sql = [guard, await incoming177Fragment(), await clearing177(), await ownerControlReports177(),
    await ownerClosing177(), historyGuard, ownerSource177(), await ownerExportAdmission177(history), ...parts].join('\n');
  const {version, name} = ownerOperations177Identity;
  const migration = {version, file: version + '_' + name + '.sql', sha256: digest(sql)};
  registry.migrations.push(migration);
  const registryText = JSON.stringify(registry, null, 2) + '\n';
  return {sql, migration, history, registryText, registrySha256: digest(registryText)};
}

export async function stageOwnerOperations177(sandbox, client) {
  const candidate = await assembleOwnerOperations177();
  await sandbox.applyHeldSql(client, candidate.sql +
    "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
    ownerOperations177Identity.version + "','" + ownerOperations177Identity.name + "');");
  return candidate;
}
