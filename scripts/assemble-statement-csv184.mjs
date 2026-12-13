import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { settlementClose183SourceProfile } from '../src/tooling/settlement-close183-identity.ts';
import {
  statementCsv184Identity,
  statementCsv184History,
} from '../src/tooling/statement-csv184-identity.ts';
import { unclassified173RoutineIdentitySql } from './unclassified173-predecessor.mjs';
import { reviseFunction } from './reviewed-function177.mjs';
import { statementStaging184 } from './statement-staging184.mjs';
import { releaseExport184 } from './release-export184.mjs';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
export async function assembleStatementCsv184() {
  const source = await read('tests/support/registered183-migration-checksums.json');
  assert.equal(sha256(source), settlementClose183SourceProfile.migrationRegistrySha256);
  const registry = JSON.parse(source);
  const previous = registry.migrations.map(({ version, file }) => ({ version, name: file.slice(15, -4) }));
  const history = [...previous, statementCsv184Identity];
  assert(statementCsv184History(history));
  const guard = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(previous)}$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='STATEMENT_CSV_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO STRICT observed FROM (${unclassified173RoutineIdentitySql}) registered;
  IF observed.routine_count<>2320 OR observed.sha256<>'9b786e1d18eb894c51e30b3c76334f996a28c62ab541af261901fd515b4e4124'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='STATEMENT_CSV_ROUTINES_REQUIRED'; END IF;
END $required$;
`;
  const sql = [
    guard,
    reviseFunction('crest_commands.read_unclassified_outflow_runtime_history()', [
      ['ORDER BY version LIMIT 184', 'ORDER BY version LIMIT 185'],
    ]),
    reviseFunction('crest_commands.read_unclassified_report_history176()', [
      [JSON.stringify(previous), JSON.stringify(history)],
    ]),
    await read('planning/proposals/statement_csv184.sql'),
    statementStaging184(),
    await releaseExport184(history),
  ].join('\n');
  const { version, name } = statementCsv184Identity;
  const migration = { version, file: version + '_' + name + '.sql', sha256: sha256(sql) };
  registry.migrations.push(migration);
  const registryText = JSON.stringify(registry, null, 2) + '\n';
  return { sql, history, migration, registryText, registrySha256: sha256(registryText) };
}

export async function stageStatementCsv184(sandbox, client) {
  const candidate = await assembleStatementCsv184();
  await sandbox.applyHeldSql(
    client,
    candidate.sql +
      "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
      statementCsv184Identity.version +
      "','" +
      statementCsv184Identity.name +
      "');",
  );
  return candidate;
}
