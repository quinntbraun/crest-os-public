import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { assemblePhysicalMoney182 } from '../../scripts/assemble-physical-money182.mjs';
import { assembleNativeExportStorage182 } from '../../scripts/assemble-native-export-storage182.mjs';
import {
  physicalMoney182History,
  physicalMoney182SourceProfile as profile,
} from '../../src/tooling/physical-money182-identity';
import { physicalMoney182RecoveryCatalog as catalog } from '../../src/tooling/physical-money182-catalog';
import { readRecoveryCaptureRegistry } from '../../src/tooling/recovery-capture-registry';
import { recoveryCanonicalSourceProfile } from '../../src/tooling/recovery-source-profile';
import { registeredUnclassifiedOutflowRuntimeBuild } from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import { registeredOwnerWorkspace167Build } from '../../src/bookkeeping/owner-money-runtime-build';
import { volumeSourceProfile } from '../../src/tooling/volume-history';
import { currentExportRequests } from '../../src/security/source-export-profile';

vi.mock('server-only', () => ({}));
const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url));
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');
const registry = read('tests/support/registered182-migration-checksums.json');
const previous = read('tests/support/registered181-migration-checksums.json');

it('rebuilds the exact physical money edition from immutable prerequisites', async () => {
  const { history, migration, registryText, sql } = await assemblePhysicalMoney182();
  expect(sha(previous)).toBe('3d6f21bbc89870d301b53703ab664256825f269fcbb460b7560aec70a3015e6c');
  expect(JSON.parse(registry.toString()).migrations).toEqual([
    ...JSON.parse(previous.toString()).migrations,
    migration,
  ]);
  expect(registryText).toBe(registry.toString());
  expect(sha(registry)).toBe(profile.migrationRegistrySha256);
  expect(read('supabase/migrations/' + migration.file).toString()).toBe(sql);
  expect(sha(sql)).toBe(profile.migrationSha256);
  expect(physicalMoney182History(history)).toBe(true);
  expect(volumeSourceProfile(history)).toBe(profile);
  expect(physicalMoney182History(history.slice(0, -1))).toBe(false);
  expect(physicalMoney182History([...history, history.at(-1)!])).toBe(false);
  for (const index of [0, 91, 176, 177, 178, 179, 180, 181]) {
    const different = history.map((row, i) => (i === index ? { ...row, name: 'altered' } : row));
    expect(physicalMoney182History(different)).toBe(false);
    expect(volumeSourceProfile(different)).toBeNull();
  }
});

it('accepts only the registered release for runtime, archive and native object custody', async () => {
  const release = { sourceSchemaVersion: 182, migrationRegistrySha256: sha(registry) };
  expect(readRecoveryCaptureRegistry(registry)).toMatchObject({
    sourceSchemaVersion: 182,
    registrySha256: sha(registry),
  });
  expect(() => readRecoveryCaptureRegistry(Buffer.concat([registry, Buffer.from(' ')]))).toThrow();
  expect(catalog).toMatchObject({
    registered: true,
    normalRecoveryAdmission: true,
    completeBackup: false,
    sourceCount: 265,
  });
  expect(recoveryCanonicalSourceProfile(182, sha(registry))).toMatchObject({
    registered: true,
    routines: { routineCount: catalog.routineCount, sha256: catalog.routineSha256 },
    schema: { objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 },
  });
  for (const admits of [registeredUnclassifiedOutflowRuntimeBuild, registeredOwnerWorkspace167Build]) {
    expect(admits(release)).toBe(true);
    expect(admits({ ...release, migrationRegistrySha256: sha(previous) })).toBe(false);
    for (const sourceSchemaVersion of [181, 183])
      expect(admits({ ...release, sourceSchemaVersion })).toBe(false);
  }
  expect(currentExportRequests[182]).toBe('request_current_source_export_v25_for_execution');
  const identity = JSON.parse(read('planning/CURRENT182_ROUTINE_SQL_IDENTITY.json').toString());
  expect(identity).toMatchObject({
    ...release,
    registered: true,
    productionActivation: false,
    routineCount: catalog.routineCount,
  });
  const storage = await assembleNativeExportStorage182();
  expect(storage.sql).toContain(JSON.stringify((await assemblePhysicalMoney182()).history));
  expect(storage.sql).toContain(identity.routineSqlSha256);
  expect(storage.sha256).toBe('c56003f1342eb389e0ca303b91d62c147b222f868559ec5adfeabe8a62ffd503');
  expect(storage.productionActivation).toBe(false);
  expect(JSON.parse(read('release/compatibility.json').toString())).toMatchObject({
    schemaMaximum: 184,
    productionActivation: 'blocked',
  });
});
