import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { reviewedBooks181SourceProfile } from '../src/tooling/reviewed-books181-identity.ts';
import {
  physicalMoney182Identity,
  physicalMoney182History,
} from '../src/tooling/physical-money182-identity.ts';
import { unclassified173RoutineIdentitySql } from './unclassified173-predecessor.mjs';
import { reviseFunction } from './reviewed-function177.mjs';
import { physicalMoney182 } from './physical-money182.mjs';
import { releaseExport182 } from './release-export182.mjs';

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
export async function assemblePhysicalMoney182() {
  const source = await read('tests/support/registered181-migration-checksums.json');
  assert.equal(sha256(source), reviewedBooks181SourceProfile.migrationRegistrySha256);
  const registry = JSON.parse(source);
  const previous = registry.migrations.map(({ version, file }) => ({ version, name: file.slice(15, -4) }));
  const history = [...previous, physicalMoney182Identity];
  assert(physicalMoney182History(history));
  const guard = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$${JSON.stringify(previous)}$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHYSICAL_MONEY_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO STRICT observed FROM (${unclassified173RoutineIdentitySql}) registered;
  IF observed.routine_count<>2275 OR observed.sha256<>'48eea14a6b564a08c0a9c6dac4ba1c4771732f36d0ec8ac2992bfdba1c98912c'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHYSICAL_MONEY_ROUTINES_REQUIRED'; END IF;
END $required$;
`;
  const sql = [
    guard,
    reviseFunction('crest_commands.read_unclassified_outflow_runtime_history()', [
      ['ORDER BY version LIMIT 182', 'ORDER BY version LIMIT 183'],
    ]),
    reviseFunction('crest_commands.read_unclassified_report_history176()', [
      [JSON.stringify(previous), JSON.stringify(history)],
    ]),
    await physicalMoney182(),
    await releaseExport182(history),
  ].join('\n');
  const { version, name } = physicalMoney182Identity;
  const migration = { version, file: version + '_' + name + '.sql', sha256: sha256(sql) };
  registry.migrations.push(migration);
  const registryText = JSON.stringify(registry, null, 2) + '\n';
  return { sql, history, migration, registryText, registrySha256: sha256(registryText) };
}

export async function stagePhysicalMoney182(sandbox, client) {
  const candidate = await assemblePhysicalMoney182();
  await sandbox.applyHeldSql(
    client,
    candidate.sql +
      "\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES ('" +
      physicalMoney182Identity.version +
      "','" +
      physicalMoney182Identity.name +
      "');",
  );
  return candidate;
}
