import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { checkedReports179SourceProfile } from '../src/tooling/checked-reports179-identity.ts';
import { fieldService180Identity, fieldService180History } from '../src/tooling/field-service180-identity.ts';
import { unclassified173RoutineIdentitySql } from './unclassified173-predecessor.mjs';
import { reviseFunction } from './reviewed-function177.mjs';
import { ownerField180 } from './owner-field180.mjs';
import { releaseExport180 } from './release-export180.mjs';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
export async function assembleFieldService180() {
  const source = await read('tests/support/registered179-migration-checksums.json');
  assert.equal(sha256(source), checkedReports179SourceProfile.migrationRegistrySha256);
  const registry = JSON.parse(source);
  const previous = registry.migrations.map(({ version, file }) => ({ version, name: file.slice(15, -4) }));
  const history = [...previous, fieldService180Identity];
  assert(fieldService180History(history));
  const guard = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(previous)}$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_SERVICE_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO STRICT observed FROM (${unclassified173RoutineIdentitySql}) registered;
  IF observed.routine_count<>2186 OR observed.sha256<>'022530664e6ac4707c55c44288c5ffba4ffc0993fa99ff818f52e64a81acf779'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_SERVICE_ROUTINES_REQUIRED'; END IF;
END $required$;
`;
  const sql = [
    guard,
    reviseFunction('crest_commands.read_unclassified_outflow_runtime_history()', [
      ['ORDER BY version LIMIT 180', 'ORDER BY version LIMIT 181'],
    ]),
    reviseFunction('crest_commands.read_unclassified_report_history176()', [
      [JSON.stringify(previous), JSON.stringify(history)],
    ]),
    await read('planning/proposals/event_lookup180.sql'),
    await ownerField180(),
    await releaseExport180(history),
  ].join('\n');
  const { version, name } = fieldService180Identity;
  const migration = { version, file: version + '_' + name + '.sql', sha256: sha256(sql) };
  registry.migrations.push(migration);
  const registryText = JSON.stringify(registry, null, 2) + '\n';
  return { sql, history, migration, registryText, registrySha256: sha256(registryText) };
}

export async function stageFieldService180(sandbox, client) {
  const candidate = await assembleFieldService180();
  await sandbox.applyHeldSql(
    client,
    candidate.sql +
      "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
      fieldService180Identity.version +
      "','" +
      fieldService180Identity.name +
      "');",
  );
  return candidate;
}
