import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { assembleFieldService180 } from '../../scripts/assemble-field-service180.mjs';
import { assembleNativeExportStorage180 } from '../../scripts/assemble-native-export-storage180.mjs';
import {
  fieldService180History,
  fieldService180SourceProfile as profile,
} from '../../src/tooling/field-service180-identity';
import { fieldService180RecoveryCatalog as catalog } from '../../src/tooling/field-service180-catalog';
import { readRecoveryCaptureRegistry } from '../../src/tooling/recovery-capture-registry';
import { recoveryCanonicalSourceProfile } from '../../src/tooling/recovery-source-profile';
import { registeredUnclassifiedOutflowRuntimeBuild } from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import { registeredOwnerWorkspace167Build } from '../../src/bookkeeping/owner-money-runtime-build';
import { volumeSourceProfile } from '../../src/tooling/volume-history';
import { currentExportRequests } from '../../src/security/source-export-profile';

vi.mock('server-only', () => ({}));
const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url));
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');
const registry = read('tests/support/registered180-migration-checksums.json');
const previous = read('tests/support/registered179-migration-checksums.json');

it('rebuilds the exact field service edition from immutable prerequisites', async () => {
  const { history, migration, registryText, sql } = await assembleFieldService180();
  expect(sha(previous)).toBe('6c68ae569afc9fbefaa3048bbaf0a781e052d74e24a109a199123cd1d074de01');
  expect(JSON.parse(registry.toString()).migrations).toEqual([
    ...JSON.parse(previous.toString()).migrations,
    migration,
  ]);
  expect(registryText).toBe(registry.toString());
  expect(sha(registry)).toBe(profile.migrationRegistrySha256);
  expect(read('supabase/migrations/' + migration.file).toString()).toBe(sql);
  expect(sha(sql)).toBe(profile.migrationSha256);
  expect(fieldService180History(history)).toBe(true);
  expect(volumeSourceProfile(history)).toBe(profile);
  expect(fieldService180History(history.slice(0, -1))).toBe(false);
  expect(fieldService180History([...history, history.at(-1)!])).toBe(false);
  for (const index of [0, 91, 176, 177, 178, 179]) {
    const different = history.map((row, i) => (i === index ? { ...row, name: 'altered' } : row));
    expect(fieldService180History(different)).toBe(false);
    expect(volumeSourceProfile(different)).toBeNull();
  }
});

it('accepts only the registered release for runtime, archive and native object custody', async () => {
  const release = { sourceSchemaVersion: 180, migrationRegistrySha256: sha(registry) };
  expect(readRecoveryCaptureRegistry(registry)).toMatchObject({
    sourceSchemaVersion: 180,
    registrySha256: sha(registry),
  });
  expect(() => readRecoveryCaptureRegistry(Buffer.concat([registry, Buffer.from(' ')]))).toThrow();
  expect(catalog).toMatchObject({
    registered: true,
    normalRecoveryAdmission: true,
    completeBackup: false,
    sourceCount: 263,
  });
  expect(recoveryCanonicalSourceProfile(180, sha(registry))).toMatchObject({
    registered: true,
    routines: { routineCount: catalog.routineCount, sha256: catalog.routineSha256 },
    schema: { objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 },
  });
  for (const admits of [registeredUnclassifiedOutflowRuntimeBuild, registeredOwnerWorkspace167Build]) {
    expect(admits(release)).toBe(true);
    expect(admits({ ...release, migrationRegistrySha256: sha(previous) })).toBe(false);
    for (const sourceSchemaVersion of [179, 181])
      expect(admits({ ...release, sourceSchemaVersion })).toBe(false);
  }
  expect(currentExportRequests[180]).toBe('request_current_source_export_v23_for_execution');
  const identity = JSON.parse(read('planning/CURRENT180_ROUTINE_SQL_IDENTITY.json').toString());
  expect(identity).toMatchObject({
    ...release,
    registered: true,
    productionActivation: false,
    routineCount: catalog.routineCount,
  });
  const storage = await assembleNativeExportStorage180();
  expect(storage.sql).toContain(JSON.stringify((await assembleFieldService180()).history));
  expect(storage.sql).toContain(identity.routineSqlSha256);
  expect(storage.sha256).toBe('6b586789c46a1f2d1956c3c35503f8779317e83c49038f01caa8115feff8d962');
  expect(storage.productionActivation).toBe(false);
  expect(JSON.parse(read('release/compatibility.json').toString())).toMatchObject({
    schemaMaximum: 184,
    productionActivation: 'blocked',
  });
});
