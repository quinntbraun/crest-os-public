import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { assembleNativeExportStorage180 } from './assemble-native-export-storage180.mjs';
import { assembleReviewedBooks181 } from './assemble-reviewed-books181.mjs';
import { reviewedBooks181SourceProfile } from '../src/tooling/reviewed-books181-identity.ts';

// Deployment-specific, applied only to the exact portable core. Native storage
// credentials and tenant bucket contents never enter a database migration.
export async function assembleNativeExportStorage181() {
  const [previous, assembly, observed] = await Promise.all([
    assembleNativeExportStorage180(),
    assembleReviewedBooks181(),
    readFile(new URL('../planning/CURRENT181_ROUTINE_SQL_IDENTITY.json', import.meta.url), 'utf8').then(
      JSON.parse,
    ),
  ]);
  assert.equal(assembly.history.length, 181);
  assert.equal(assembly.registrySha256, reviewedBooks181SourceProfile.migrationRegistrySha256);
  assert.equal(assembly.migration.sha256, reviewedBooks181SourceProfile.migrationSha256);
  assert.equal(observed.migrationRegistrySha256, assembly.registrySha256);
  assert.equal(observed.migrationSha256, assembly.migration.sha256);
  assert.equal(observed.searchPath, 'pg_catalog');
  assert.equal(observed.sourceSchemaVersion, 181);
  assert.match(observed.routineSqlSha256, /^[a-f0-9]{64}$/);
  assert(Number.isSafeInteger(observed.routineCount) && observed.routineCount === 2275);
  let sql = previous.sql;
  for (const [from, to] of [
    [JSON.stringify(assembly.history.slice(0, 180)), JSON.stringify(assembly.history)],
    ['observed_count<>2232', 'observed_count<>' + observed.routineCount],
    [
      "observed_sha<>'04cdd7fe6c6e5a8b71e6e88317ae35f54dda9087706f28f2b5a88bb50e7ef4c5'",
      "observed_sha<>'" + observed.routineSqlSha256 + "'",
    ],
    ['exact field service core180 only', 'exact reviewed books core181 only'],
  ]) {
    assert.equal(sql.split(from).length, 2);
    sql = sql.replace(from, to);
  }
  return Object.freeze({
    sql,
    sha256: createHash('sha256').update(sql).digest('hex'),
    predecessorSha256: previous.sha256,
    sourceSchemaVersion: 181,
    registered: false,
    productionActivation: false,
  });
}
