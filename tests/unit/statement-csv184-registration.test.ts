import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { assembleStatementCsv184 } from '../../scripts/assemble-statement-csv184.mjs';
import { assembleNativeExportStorage184 } from '../../scripts/assemble-native-export-storage184.mjs';
import {
  statementCsv184History,
  statementCsv184SourceProfile as profile,
} from '../../src/tooling/statement-csv184-identity';
import { statementCsv184RecoveryCatalog as catalog } from '../../src/tooling/statement-csv184-catalog';
import { readRecoveryCaptureRegistry } from '../../src/tooling/recovery-capture-registry';
import { recoveryCanonicalSourceProfile } from '../../src/tooling/recovery-source-profile';
import { registeredUnclassifiedOutflowRuntimeBuild } from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import { registeredOwnerWorkspace167Build } from '../../src/bookkeeping/owner-money-runtime-build';
import { volumeSourceProfile } from '../../src/tooling/volume-history';
import { currentExportRequests } from '../../src/security/source-export-profile';

vi.mock('server-only', () => ({}));
const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url));
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');
const registry = read('supabase/migration-checksums.json');
const previous = read('tests/support/registered183-migration-checksums.json');

it('rebuilds the exact mapped statement edition from immutable prerequisites', async () => {
  const { history, migration, registryText, sql } = await assembleStatementCsv184();
  expect(sha(previous)).toBe('75954ec24017090f01b533aae0950884e269ceaf1342c2bfab11e0e053236a13');
  expect(JSON.parse(registry.toString()).migrations).toEqual([
    ...JSON.parse(previous.toString()).migrations,
    migration,
  ]);
  expect(registryText).toBe(registry.toString());
  expect(sha(registry)).toBe(profile.migrationRegistrySha256);
  expect(read('supabase/migrations/' + migration.file).toString()).toBe(sql);
  expect(sha(sql)).toBe(profile.migrationSha256);
  expect(statementCsv184History(history)).toBe(true);
  expect(volumeSourceProfile(history)).toBe(profile);
  expect(statementCsv184History(history.slice(0, -1))).toBe(false);
  expect(statementCsv184History([...history, history.at(-1)!])).toBe(false);
  for (const index of [0, 91, 176, 177, 178, 179, 180, 181, 182, 183]) {
    const different = history.map((row, i) => (i === index ? { ...row, name: 'altered' } : row));
    expect(statementCsv184History(different)).toBe(false);
    expect(volumeSourceProfile(different)).toBeNull();
  }
});

it('accepts only the registered release for runtime, archive and native object custody', async () => {
  const release = { sourceSchemaVersion: 184, migrationRegistrySha256: sha(registry) };
  expect(readRecoveryCaptureRegistry(registry)).toMatchObject({
    sourceSchemaVersion: 184,
    registrySha256: sha(registry),
  });
  expect(() => readRecoveryCaptureRegistry(Buffer.concat([registry, Buffer.from(' ')]))).toThrow();
  expect(catalog).toMatchObject({
    registered: true,
    normalRecoveryAdmission: true,
    completeBackup: false,
    sourceCount: 268,
  });
  expect(recoveryCanonicalSourceProfile(184, sha(registry))).toMatchObject({
    registered: true,
    routines: { routineCount: catalog.routineCount, sha256: catalog.routineSha256 },
    schema: { objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 },
  });
  for (const admits of [registeredUnclassifiedOutflowRuntimeBuild, registeredOwnerWorkspace167Build]) {
    expect(admits(release)).toBe(true);
    expect(admits({ ...release, migrationRegistrySha256: sha(previous) })).toBe(false);
    for (const sourceSchemaVersion of [183, 185])
      expect(admits({ ...release, sourceSchemaVersion })).toBe(false);
  }
  expect(currentExportRequests[184]).toBe('request_current_source_export_v27_for_execution');
  const identity = JSON.parse(read('planning/CURRENT184_ROUTINE_SQL_IDENTITY.json').toString());
  expect(identity).toMatchObject({
    ...release,
    registered: true,
    productionActivation: false,
    routineCount: catalog.routineCount,
  });
  const storage = await assembleNativeExportStorage184();
  expect(storage.sql).toContain(JSON.stringify((await assembleStatementCsv184()).history));
  expect(storage.sql).toContain(identity.routineSqlSha256);
  expect(storage.sha256).toBe('07483496ee5aaf0e9495f1ec59b897954ce64d369614c65d2ed92402b7c3e507');
  expect(storage.productionActivation).toBe(false);
  expect(JSON.parse(read('release/compatibility.json').toString())).toMatchObject({
    schemaMaximum: 184,
    productionActivation: 'blocked',
  });
});
