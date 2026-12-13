import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { assembleNativeExportStorage178 } from './assemble-native-export-storage178.mjs';
import { assembleCheckedReports179 } from './assemble-checked-reports179.mjs';
import { checkedReports179SourceProfile } from '../src/tooling/checked-reports179-identity.ts';

// Deployment-specific, applied only to the exact portable core. Native storage
// credentials and tenant bucket contents never enter a database migration.
export async function assembleNativeExportStorage179() {
  const [previous, assembly, observed] = await Promise.all([
    assembleNativeExportStorage178(),
    assembleCheckedReports179(),
    readFile(new URL('../planning/CURRENT179_ROUTINE_SQL_IDENTITY.json', import.meta.url), 'utf8').then(
      JSON.parse,
    ),
  ]);
  assert.equal(assembly.history.length, 179);
  assert.equal(assembly.registrySha256, checkedReports179SourceProfile.migrationRegistrySha256);
  assert.equal(assembly.migration.sha256, checkedReports179SourceProfile.migrationSha256);
  assert.equal(observed.migrationRegistrySha256, assembly.registrySha256);
  assert.equal(observed.migrationSha256, assembly.migration.sha256);
  assert.equal(observed.searchPath, 'pg_catalog');
  assert.equal(observed.sourceSchemaVersion, 179);
  assert.match(observed.routineSqlSha256, /^[a-f0-9]{64}$/);
  assert(Number.isSafeInteger(observed.routineCount) && observed.routineCount === 2186);
  let sql = previous.sql;
  for (const [from, to] of [
    [JSON.stringify(assembly.history.slice(0, 178)), JSON.stringify(assembly.history)],
    ['observed_count<>2183', 'observed_count<>' + observed.routineCount],
    [
      "observed_sha<>'547e9f84e299835af5034f2880b410c34ac33edef04b67c7907ee2c8f49907cd'",
      "observed_sha<>'" + observed.routineSqlSha256 + "'",
    ],
    ['exact operational continuity core178 only', 'exact checked reports core179 only'],
  ]) {
    assert.equal(sql.split(from).length, 2);
    sql = sql.replace(from, to);
  }
  return Object.freeze({
    sql,
    sha256: createHash('sha256').update(sql).digest('hex'),
    predecessorSha256: previous.sha256,
    sourceSchemaVersion: 179,
    registered: false,
    productionActivation: false,
  });
}
