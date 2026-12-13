import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { operations178SourceProfile } from '../src/tooling/operations178-identity.ts';
import {
  checkedReports179Identity,
  checkedReports179History,
} from '../src/tooling/checked-reports179-identity.ts';
import { unclassified173RoutineIdentitySql } from './unclassified173-predecessor.mjs';
import { reviseFunction } from './reviewed-function177.mjs';
import { scaleReportControls179 } from './scale-report-controls179.mjs';
import { releaseExport179 } from './release-export179.mjs';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
export async function assembleCheckedReports179() {
  const source = await read('tests/support/registered178-migration-checksums.json');
  assert.equal(sha256(source), operations178SourceProfile.migrationRegistrySha256);
  const registry = JSON.parse(source);
  const previous = registry.migrations.map(({ version, file }) => ({ version, name: file.slice(15, -4) }));
  const history = [...previous, checkedReports179Identity];
  assert(checkedReports179History(history));
  const guard = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(previous)}$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CHECKED_REPORT_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO STRICT observed FROM (${unclassified173RoutineIdentitySql}) registered;
  IF observed.routine_count<>2183 OR observed.sha256<>'547e9f84e299835af5034f2880b410c34ac33edef04b67c7907ee2c8f49907cd'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CHECKED_REPORT_ROUTINES_REQUIRED'; END IF;
END $required$;
`;
  const sql = [
    guard,
    reviseFunction('crest_commands.read_unclassified_outflow_runtime_history()', [
      ['ORDER BY version LIMIT 179', 'ORDER BY version LIMIT 180'],
    ]),
    reviseFunction('crest_commands.read_unclassified_report_history176()', [
      [JSON.stringify(previous), JSON.stringify(history)],
    ]),
    await read('planning/proposals/analytical_scope179.sql'),
    await read('planning/proposals/dedicated_expenses179.sql'),
    scaleReportControls179(),
    await releaseExport179(history),
  ].join('\n');
  const { version, name } = checkedReports179Identity;
  const migration = { version, file: version + '_' + name + '.sql', sha256: sha256(sql) };
  registry.migrations.push(migration);
  const registryText = JSON.stringify(registry, null, 2) + '\n';
  return { sql, history, migration, registryText, registrySha256: sha256(registryText) };
}

export async function stageCheckedReports179(sandbox, client) {
  const candidate = await assembleCheckedReports179();
  await sandbox.applyHeldSql(
    client,
    candidate.sql +
      "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
      checkedReports179Identity.version +
      "','" +
      checkedReports179Identity.name +
      "');",
  );
  return candidate;
}
