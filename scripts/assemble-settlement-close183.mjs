import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { physicalMoney182SourceProfile } from '../src/tooling/physical-money182-identity.ts';
import {
  settlementClose183Identity,
  settlementClose183History,
} from '../src/tooling/settlement-close183-identity.ts';
import { unclassified173RoutineIdentitySql } from './unclassified173-predecessor.mjs';
import { reviseFunction } from './reviewed-function177.mjs';
import { monthReview183 } from './month-review183.mjs';
import legacyDispatch from './legacy-dispatch183.mjs';
import legacyReports from './legacy-reports183.mjs';
import { releaseExport183 } from './release-export183.mjs';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
export async function assembleSettlementClose183() {
  const source = await read('tests/support/registered182-migration-checksums.json');
  assert.equal(sha256(source), physicalMoney182SourceProfile.migrationRegistrySha256);
  const registry = JSON.parse(source);
  const previous = registry.migrations.map(({ version, file }) => ({ version, name: file.slice(15, -4) }));
  const history = [...previous, settlementClose183Identity];
  assert(settlementClose183History(history));
  const guard = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(previous)}$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SETTLEMENT_CLOSE_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO STRICT observed FROM (${unclassified173RoutineIdentitySql}) registered;
  IF observed.routine_count<>2290 OR observed.sha256<>'8735df6302814fc912e9762c1c02dd36f2d03d48323ef0855d0667374410b6c5'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SETTLEMENT_CLOSE_ROUTINES_REQUIRED'; END IF;
END $required$;
`;
  const sql = [
    guard,
    reviseFunction('crest_commands.read_unclassified_outflow_runtime_history()', [
      ['ORDER BY version LIMIT 183', 'ORDER BY version LIMIT 184'],
    ]),
    reviseFunction('crest_commands.read_unclassified_report_history176()', [
      [JSON.stringify(previous), JSON.stringify(history)],
    ]),
    ...(await Promise.all(
      ['sources', 'inputs', 'bridge', 'ranges', 'plan', 'operations', 'integrity', 'directory'].map((name) =>
        read('planning/proposals/legacy_' + name + '183.sql'),
      ),
    )),
    legacyDispatch(),
    legacyReports(),
    monthReview183(),
    await releaseExport183(history),
  ].join('\n');
  const { version, name } = settlementClose183Identity;
  const migration = { version, file: version + '_' + name + '.sql', sha256: sha256(sql) };
  registry.migrations.push(migration);
  const registryText = JSON.stringify(registry, null, 2) + '\n';
  return { sql, history, migration, registryText, registrySha256: sha256(registryText) };
}

export async function stageSettlementClose183(sandbox, client) {
  const candidate = await assembleSettlementClose183();
  await sandbox.applyHeldSql(
    client,
    candidate.sql +
      "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
      settlementClose183Identity.version +
      "','" +
      settlementClose183Identity.name +
      "');",
  );
  return candidate;
}
