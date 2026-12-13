import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { assembleCheckedReports179 } from '../../scripts/assemble-checked-reports179.mjs';
import { assembleNativeExportStorage179 } from '../../scripts/assemble-native-export-storage179.mjs';
import {
  checkedReports179History,
  checkedReports179SourceProfile as profile,
} from '../../src/tooling/checked-reports179-identity';
import { checkedReports179RecoveryCatalog as catalog } from '../../src/tooling/checked-reports179-catalog';
import { readRecoveryCaptureRegistry } from '../../src/tooling/recovery-capture-registry';
import { recoveryCanonicalSourceProfile } from '../../src/tooling/recovery-source-profile';
import { registeredUnclassifiedOutflowRuntimeBuild } from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import { registeredOwnerWorkspace167Build } from '../../src/bookkeeping/owner-money-runtime-build';
import { volumeSourceProfile } from '../../src/tooling/volume-history';
import { currentExportRequests } from '../../src/security/source-export-profile';

vi.mock('server-only', () => ({}));
const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url));
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');
const registry = read('tests/support/registered179-migration-checksums.json');
const previous = read('tests/support/registered178-migration-checksums.json');

it('rebuilds the exact checked reporting edition from immutable prerequisites', async () => {
  const { history, migration, registryText, sql } = await assembleCheckedReports179();
  expect(sha(previous)).toBe('f5cd36fd8c6155c81a61cc9c87a9ed4f1dcf9847c95d3ba30af7523c7bc35695');
  expect(JSON.parse(registry.toString()).migrations).toEqual([
    ...JSON.parse(previous.toString()).migrations,
    migration,
  ]);
  expect(registryText).toBe(registry.toString());
  expect(sha(registry)).toBe(profile.migrationRegistrySha256);
  expect(read('supabase/migrations/' + migration.file).toString()).toBe(sql);
  expect(sha(sql)).toBe(profile.migrationSha256);
  expect(checkedReports179History(history)).toBe(true);
  expect(volumeSourceProfile(history)).toBe(profile);
  expect(checkedReports179History(history.slice(0, -1))).toBe(false);
  expect(checkedReports179History([...history, history.at(-1)!])).toBe(false);
  for (const index of [0, 91, 176, 177, 178]) {
    const different = history.map((row, i) => (i === index ? { ...row, name: 'altered' } : row));
    expect(checkedReports179History(different)).toBe(false);
    expect(volumeSourceProfile(different)).toBeNull();
  }
});

it('accepts only the registered release for runtime, archive and native object custody', async () => {
  const release = { sourceSchemaVersion: 179, migrationRegistrySha256: sha(registry) };
  expect(readRecoveryCaptureRegistry(registry)).toMatchObject({
    sourceSchemaVersion: 179,
    registrySha256: sha(registry),
  });
  expect(() => readRecoveryCaptureRegistry(Buffer.concat([registry, Buffer.from(' ')]))).toThrow();
  expect(catalog).toMatchObject({
    registered: true,
    normalRecoveryAdmission: true,
    completeBackup: false,
    sourceCount: 255,
  });
  expect(recoveryCanonicalSourceProfile(179, sha(registry))).toMatchObject({
    registered: true,
    routines: { routineCount: catalog.routineCount, sha256: catalog.routineSha256 },
    schema: { objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 },
  });
  for (const admits of [registeredUnclassifiedOutflowRuntimeBuild, registeredOwnerWorkspace167Build]) {
    expect(admits(release)).toBe(true);
    expect(admits({ ...release, migrationRegistrySha256: sha(previous) })).toBe(false);
    for (const sourceSchemaVersion of [178, 180])
      expect(admits({ ...release, sourceSchemaVersion })).toBe(false);
  }
  expect(currentExportRequests[179]).toBe('request_current_source_export_v22_for_execution');
  const identity = JSON.parse(read('planning/CURRENT179_ROUTINE_SQL_IDENTITY.json').toString());
  expect(identity).toMatchObject({
    ...release,
    registered: true,
    productionActivation: false,
    routineCount: catalog.routineCount,
  });
  const storage = await assembleNativeExportStorage179();
  expect(storage.sql).toContain(JSON.stringify((await assembleCheckedReports179()).history));
  expect(storage.sql).toContain(identity.routineSqlSha256);
  expect(storage.sha256).toBe('fc20c7efe1b109c831c1ab5f68f5af42b00a0905de9d74a0f3f01dbb8c92463f');
  expect(storage.productionActivation).toBe(false);
  expect(JSON.parse(read('release/compatibility.json').toString())).toMatchObject({
    schemaMaximum: 184,
    productionActivation: 'blocked',
  });
});
