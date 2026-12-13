import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import { ownerOperations177SourceProfile } from '../src/tooling/owner-operations177-identity.ts';
import { operations178Identity, operations178History } from '../src/tooling/operations178-identity.ts';
import {unclassified173RoutineIdentitySql} from './unclassified173-predecessor.mjs';
import {reviewedTimeZones} from './reviewed-time-zones178.mjs';
import {indexedEvidence} from './indexed-evidence178.mjs';
import {operationalBackupAudit} from './operational-backup-audit178.mjs';
import {operationalExportAdmission} from './operational-export-admission178.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

export async function assembleOperationalContinuity178() {
  const previous = await read('tests/support/registered177-migration-checksums.json');
  assert.equal(digest(previous), ownerOperations177SourceProfile.migrationRegistrySha256);
  const registry = JSON.parse(previous);
  const before = registry.migrations.map(({version, file}) => ({version, name: file.slice(15, -4)}));
  const history = [...before, operations178Identity];
  assert(operations178History(history));

  const guard = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $owner_predecessor$
DECLARE expected_count integer; fingerprint text;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
        FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(before)}$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPERATIONAL_CONTINUITY_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO expected_count,fingerprint FROM (${unclassified173RoutineIdentitySql}) observed;
  IF expected_count<>2175 OR fingerprint<>'435de2b025cc76f670b8f86433cb0e2429193fff26f161f0b7d161fce388d7b0'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPERATIONAL_CONTINUITY_ROUTINES_REQUIRED'; END IF;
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
  FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 179) migrations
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
  const proposal = name=>read('planning/proposals/'+name+'178.sql');
  const sql = [guard, historyGuard, reviewedTimeZones(), indexedEvidence(),
    await proposal('booking_lookup'), await proposal('expense_register'),
    await operationalBackupAudit(), await operationalExportAdmission(history),
    await proposal('business_cursor'), await proposal('business_controls'),
  ].join('\n');
  const {version, name} = operations178Identity;
  const migration = {version, file: version + '_' + name + '.sql', sha256: digest(sql)};
  registry.migrations.push(migration);
  const registryText = JSON.stringify(registry, null, 2) + '\n';
  return {sql, migration, history, registryText, registrySha256: digest(registryText)};
}

export async function stageOperationalContinuity178(sandbox, client) {
  const candidate = await assembleOperationalContinuity178();
  await sandbox.applyHeldSql(client, candidate.sql +
    "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
    operations178Identity.version + "','" + operations178Identity.name + "');");
  return candidate;
}
