import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { assembleNativeExportStorage181 } from './assemble-native-export-storage181.mjs';
import { assemblePhysicalMoney182 } from './assemble-physical-money182.mjs';
import { physicalMoney182SourceProfile } from '../src/tooling/physical-money182-identity.ts';

// Deployment-specific, applied only to the exact portable core. Native storage
// credentials and tenant bucket contents never enter a database migration.
export async function assembleNativeExportStorage182() {
  const [previous, assembly, observed] = await Promise.all([
    assembleNativeExportStorage181(),
    assemblePhysicalMoney182(),
    readFile(new URL('../planning/CURRENT182_ROUTINE_SQL_IDENTITY.json', import.meta.url), 'utf8').then(
      JSON.parse,
    ),
  ]);
  assert.equal(assembly.history.length, 182);
  assert.equal(assembly.registrySha256, physicalMoney182SourceProfile.migrationRegistrySha256);
  assert.equal(assembly.migration.sha256, physicalMoney182SourceProfile.migrationSha256);
  assert.equal(observed.migrationRegistrySha256, assembly.registrySha256);
  assert.equal(observed.migrationSha256, assembly.migration.sha256);
  assert.equal(observed.searchPath, 'pg_catalog');
  assert.equal(observed.sourceSchemaVersion, 182);
  assert.match(observed.routineSqlSha256, /^[a-f0-9]{64}$/);
  assert(Number.isSafeInteger(observed.routineCount) && observed.routineCount === 2290);
  let sql = previous.sql;
  for (const [from, to] of [
    [JSON.stringify(assembly.history.slice(0, 181)), JSON.stringify(assembly.history)],
    ['observed_count<>2275', 'observed_count<>' + observed.routineCount],
    [
      "observed_sha<>'48eea14a6b564a08c0a9c6dac4ba1c4771732f36d0ec8ac2992bfdba1c98912c'",
      "observed_sha<>'" + observed.routineSqlSha256 + "'",
    ],
    ['exact reviewed books core181 only', 'exact physical money core182 only'],
  ]) {
    assert.equal(sql.split(from).length, 2);
    sql = sql.replace(from, to);
  }
  return Object.freeze({
    sql,
    sha256: createHash('sha256').update(sql).digest('hex'),
    predecessorSha256: previous.sha256,
    sourceSchemaVersion: 182,
    registered: false,
    productionActivation: false,
  });
}
