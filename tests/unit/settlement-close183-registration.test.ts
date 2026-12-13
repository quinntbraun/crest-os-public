import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { assembleSettlementClose183 } from '../../scripts/assemble-settlement-close183.mjs';
import { assembleNativeExportStorage183 } from '../../scripts/assemble-native-export-storage183.mjs';
import {
  settlementClose183History,
  settlementClose183SourceProfile as profile,
} from '../../src/tooling/settlement-close183-identity';
import { settlementClose183RecoveryCatalog as catalog } from '../../src/tooling/settlement-close183-catalog';
import { readRecoveryCaptureRegistry } from '../../src/tooling/recovery-capture-registry';
import { recoveryCanonicalSourceProfile } from '../../src/tooling/recovery-source-profile';
import { registeredUnclassifiedOutflowRuntimeBuild } from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import { registeredOwnerWorkspace167Build } from '../../src/bookkeeping/owner-money-runtime-build';
import { volumeSourceProfile } from '../../src/tooling/volume-history';
import { currentExportRequests } from '../../src/security/source-export-profile';

vi.mock('server-only', () => ({}));
const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url));
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');
const registry = read('tests/support/registered183-migration-checksums.json');
const previous = read('tests/support/registered182-migration-checksums.json');

it('rebuilds the exact earlier payment and month-end edition from immutable prerequisites', async () => {
  const { history, migration, registryText, sql } = await assembleSettlementClose183();
  expect(sha(previous)).toBe('c7ba19ee8b5151980c4d56a3a26e156e52df412be50f96be5ff335521380de20');
  expect(JSON.parse(registry.toString()).migrations).toEqual([
    ...JSON.parse(previous.toString()).migrations,
    migration,
  ]);
  expect(registryText).toBe(registry.toString());
  expect(sha(registry)).toBe(profile.migrationRegistrySha256);
  expect(read('supabase/migrations/' + migration.file).toString()).toBe(sql);
  expect(sha(sql)).toBe(profile.migrationSha256);
  expect(settlementClose183History(history)).toBe(true);
  expect(volumeSourceProfile(history)).toBe(profile);
  expect(settlementClose183History(history.slice(0, -1))).toBe(false);
  expect(settlementClose183History([...history, history.at(-1)!])).toBe(false);
  for (const index of [0, 91, 176, 177, 178, 179, 180, 181, 182]) {
    const different = history.map((row, i) => (i === index ? { ...row, name: 'altered' } : row));
    expect(settlementClose183History(different)).toBe(false);
    expect(volumeSourceProfile(different)).toBeNull();
  }
});

it('accepts only the registered release for runtime, archive and native object custody', async () => {
  const release = { sourceSchemaVersion: 183, migrationRegistrySha256: sha(registry) };
  expect(readRecoveryCaptureRegistry(registry)).toMatchObject({
    sourceSchemaVersion: 183,
    registrySha256: sha(registry),
  });
  expect(() => readRecoveryCaptureRegistry(Buffer.concat([registry, Buffer.from(' ')]))).toThrow();
  expect(catalog).toMatchObject({
    registered: true,
    normalRecoveryAdmission: true,
    completeBackup: false,
    sourceCount: 266,
  });
  expect(recoveryCanonicalSourceProfile(183, sha(registry))).toMatchObject({
    registered: true,
    routines: { routineCount: catalog.routineCount, sha256: catalog.routineSha256 },
    schema: { objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 },
  });
  for (const admits of [registeredUnclassifiedOutflowRuntimeBuild, registeredOwnerWorkspace167Build]) {
    expect(admits(release)).toBe(true);
    expect(admits({ ...release, migrationRegistrySha256: sha(previous) })).toBe(false);
    for (const sourceSchemaVersion of [182, 184])
      expect(admits({ ...release, sourceSchemaVersion })).toBe(false);
  }
  expect(currentExportRequests[183]).toBe('request_current_source_export_v26_for_execution');
  const identity = JSON.parse(read('planning/CURRENT183_ROUTINE_SQL_IDENTITY.json').toString());
  expect(identity).toMatchObject({
    ...release,
    registered: true,
    productionActivation: false,
    routineCount: catalog.routineCount,
  });
  const storage = await assembleNativeExportStorage183();
  expect(storage.sql).toContain(JSON.stringify((await assembleSettlementClose183()).history));
  expect(storage.sql).toContain(identity.routineSqlSha256);
  expect(storage.sha256).toBe('b24ab883c19dbb6e9eb757666b5c3817c4acf9019e2564369aea5417e9398421');
  expect(storage.productionActivation).toBe(false);
  expect(JSON.parse(read('release/compatibility.json').toString())).toMatchObject({
    schemaMaximum: 184,
    productionActivation: 'blocked',
  });
});
