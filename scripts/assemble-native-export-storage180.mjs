import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { assembleNativeExportStorage179 } from './assemble-native-export-storage179.mjs';
import { assembleFieldService180 } from './assemble-field-service180.mjs';
import { fieldService180SourceProfile } from '../src/tooling/field-service180-identity.ts';

// Deployment-specific, applied only to the exact portable core. Native storage
// credentials and tenant bucket contents never enter a database migration.
export async function assembleNativeExportStorage180() {
  const [previous, assembly, observed] = await Promise.all([
    assembleNativeExportStorage179(),
    assembleFieldService180(),
    readFile(new URL('../planning/CURRENT180_ROUTINE_SQL_IDENTITY.json', import.meta.url), 'utf8').then(
      JSON.parse,
    ),
  ]);
  assert.equal(assembly.history.length, 180);
  assert.equal(assembly.registrySha256, fieldService180SourceProfile.migrationRegistrySha256);
  assert.equal(assembly.migration.sha256, fieldService180SourceProfile.migrationSha256);
  assert.equal(observed.migrationRegistrySha256, assembly.registrySha256);
  assert.equal(observed.migrationSha256, assembly.migration.sha256);
  assert.equal(observed.searchPath, 'pg_catalog');
  assert.equal(observed.sourceSchemaVersion, 180);
  assert.match(observed.routineSqlSha256, /^[a-f0-9]{64}$/);
  assert(Number.isSafeInteger(observed.routineCount) && observed.routineCount === 2232);
  let sql = previous.sql;
  for (const [from, to] of [
    [JSON.stringify(assembly.history.slice(0, 179)), JSON.stringify(assembly.history)],
    ['observed_count<>2186', 'observed_count<>' + observed.routineCount],
    [
      "observed_sha<>'022530664e6ac4707c55c44288c5ffba4ffc0993fa99ff818f52e64a81acf779'",
      "observed_sha<>'" + observed.routineSqlSha256 + "'",
    ],
    ['exact checked reports core179 only', 'exact field service core180 only'],
  ]) {
    assert.equal(sql.split(from).length, 2);
    sql = sql.replace(from, to);
  }
  return Object.freeze({
    sql,
    sha256: createHash('sha256').update(sql).digest('hex'),
    predecessorSha256: previous.sha256,
    sourceSchemaVersion: 180,
    registered: false,
    productionActivation: false,
  });
}
