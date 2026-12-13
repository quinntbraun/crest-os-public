import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { assembleNativeExportStorage183 } from './assemble-native-export-storage183.mjs';
import { assembleStatementCsv184 } from './assemble-statement-csv184.mjs';
import { statementCsv184SourceProfile } from '../src/tooling/statement-csv184-identity.ts';

// Deployment-specific, applied only to the exact portable core. Native storage
// credentials and tenant bucket contents never enter a database migration.
export async function assembleNativeExportStorage184() {
  const [previous, assembly, observed] = await Promise.all([
    assembleNativeExportStorage183(),
    assembleStatementCsv184(),
    readFile(new URL('../planning/CURRENT184_ROUTINE_SQL_IDENTITY.json', import.meta.url), 'utf8').then(
      JSON.parse,
    ),
  ]);
  assert.equal(assembly.history.length, 184);
  assert.equal(assembly.registrySha256, statementCsv184SourceProfile.migrationRegistrySha256);
  assert.equal(assembly.migration.sha256, statementCsv184SourceProfile.migrationSha256);
  assert.equal(observed.migrationRegistrySha256, assembly.registrySha256);
  assert.equal(observed.migrationSha256, assembly.migration.sha256);
  assert.equal(observed.searchPath, 'pg_catalog');
  assert.equal(observed.sourceSchemaVersion, 184);
  assert.match(observed.routineSqlSha256, /^[a-f0-9]{64}$/);
  assert(Number.isSafeInteger(observed.routineCount) && observed.routineCount === 2328);
  let sql = previous.sql;
  for (const [from, to] of [
    [JSON.stringify(assembly.history.slice(0, 183)), JSON.stringify(assembly.history)],
    ['observed_count<>2320', 'observed_count<>' + observed.routineCount],
    [
      "observed_sha<>'9b786e1d18eb894c51e30b3c76334f996a28c62ab541af261901fd515b4e4124'",
      "observed_sha<>'" + observed.routineSqlSha256 + "'",
    ],
    ['exact settlement close core183 only', 'exact mapped statement core184 only'],
  ]) {
    assert.equal(sql.split(from).length, 2);
    sql = sql.replace(from, to);
  }
  return Object.freeze({
    sql,
    sha256: createHash('sha256').update(sql).digest('hex'),
    predecessorSha256: previous.sha256,
    sourceSchemaVersion: 184,
    registered: false,
    productionActivation: false,
  });
}
