import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { assembleNativeExportStorage182 } from './assemble-native-export-storage182.mjs';
import { assembleSettlementClose183 } from './assemble-settlement-close183.mjs';
import { settlementClose183SourceProfile } from '../src/tooling/settlement-close183-identity.ts';

// Deployment-specific, applied only to the exact portable core. Native storage
// credentials and tenant bucket contents never enter a database migration.
export async function assembleNativeExportStorage183() {
  const [previous, assembly, observed] = await Promise.all([
    assembleNativeExportStorage182(),
    assembleSettlementClose183(),
    readFile(new URL('../planning/CURRENT183_ROUTINE_SQL_IDENTITY.json', import.meta.url), 'utf8').then(
      JSON.parse,
    ),
  ]);
  assert.equal(assembly.history.length, 183);
  assert.equal(assembly.registrySha256, settlementClose183SourceProfile.migrationRegistrySha256);
  assert.equal(assembly.migration.sha256, settlementClose183SourceProfile.migrationSha256);
  assert.equal(observed.migrationRegistrySha256, assembly.registrySha256);
  assert.equal(observed.migrationSha256, assembly.migration.sha256);
  assert.equal(observed.searchPath, 'pg_catalog');
  assert.equal(observed.sourceSchemaVersion, 183);
  assert.match(observed.routineSqlSha256, /^[a-f0-9]{64}$/);
  assert(Number.isSafeInteger(observed.routineCount) && observed.routineCount === 2320);
  let sql = previous.sql;
  for (const [from, to] of [
    [JSON.stringify(assembly.history.slice(0, 182)), JSON.stringify(assembly.history)],
    ['observed_count<>2290', 'observed_count<>' + observed.routineCount],
    [
      "observed_sha<>'8735df6302814fc912e9762c1c02dd36f2d03d48323ef0855d0667374410b6c5'",
      "observed_sha<>'" + observed.routineSqlSha256 + "'",
    ],
    ['exact physical money core182 only', 'exact settlement close core183 only'],
  ]) {
    assert.equal(sql.split(from).length, 2);
    sql = sql.replace(from, to);
  }
  return Object.freeze({
    sql,
    sha256: createHash('sha256').update(sql).digest('hex'),
    predecessorSha256: previous.sha256,
    sourceSchemaVersion: 183,
    registered: false,
    productionActivation: false,
  });
}
