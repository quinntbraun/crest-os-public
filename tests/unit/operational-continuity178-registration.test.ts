import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { assembleOperationalContinuity178 } from '../../scripts/assemble-operational-continuity178.mjs';
import { assembleNativeExportStorage178 } from '../../scripts/assemble-native-export-storage178.mjs';
import {
  operations178History,
  operations178SourceProfile as profile,
} from '../../src/tooling/operations178-identity';
import { operations178RecoveryCatalog as catalog } from '../../src/tooling/operations178-catalog';
import { readRecoveryCaptureRegistry } from '../../src/tooling/recovery-capture-registry';
import { recoveryCanonicalSourceProfile } from '../../src/tooling/recovery-source-profile';
import { registeredUnclassifiedOutflowRuntimeBuild } from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import { registeredOwnerWorkspace167Build } from '../../src/bookkeeping/owner-money-runtime-build';
import { operationalBusinessInventory } from '../../src/bookkeeping/operational-source-columns';
import { operations178RecoveryInventory } from '../../src/tooling/operations178-inventory';
import { currentExportRequests } from '../../src/security/source-export-profile';

vi.mock('server-only', () => ({}));
const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url));
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');

it('rebuilds the reviewed migration, preserving every byte and entry through 177', async () => {
  const previous = read('tests/support/registered177-migration-checksums.json');
  const registry = read('tests/support/registered178-migration-checksums.json');
  const { history, migration, registryText, sql } = await assembleOperationalContinuity178();
  const files = JSON.parse(registry.toString()).migrations;
  expect(sha(previous)).toBe('52e97a084cb0356528bce412ccf1fa9ccfe932eee3a986c7bd4231cff7ca2fa2');
  expect(files).toHaveLength(178);
  expect(files.slice(0, 177)).toEqual(JSON.parse(previous.toString()).migrations);
  expect(files[177]).toEqual(migration);
  expect(registryText).toBe(registry.toString());
  expect(sha(registry)).toBe(profile.migrationRegistrySha256);
  expect(read('supabase/migrations/' + migration.file).toString()).toBe(sql);
  expect(sha(sql)).toBe(profile.migrationSha256);
  expect(operations178History(history)).toBe(true);
  expect(operations178History(history.slice(0, -1))).toBe(false);
  expect(operations178History([...history, history[177]!])).toBe(false);
  for (const index of [0, 91, 176, 177]) {
    expect(operations178History(history.map((h, i) => (i === index ? { ...h, name: 'altered' } : h)))).toBe(
      false,
    );
  }
});

it('admits the complete registered catalog only with its own release identity', () => {
  const registry = read('tests/support/registered178-migration-checksums.json');
  const release = { sourceSchemaVersion: 178, migrationRegistrySha256: sha(registry) };
  expect(readRecoveryCaptureRegistry(registry)).toMatchObject({
    sourceSchemaVersion: 178,
    registrySha256: release.migrationRegistrySha256,
  });
  expect(() => readRecoveryCaptureRegistry(Buffer.concat([registry, Buffer.from(' ')]))).toThrow();
  expect(catalog).toMatchObject({
    registered: true,
    normalRecoveryAdmission: true,
    completeBackup: false,
    sourceCount: 255,
  });
  expect(recoveryCanonicalSourceProfile(178, release.migrationRegistrySha256)).toMatchObject({
    registered: true,
    routines: { routineCount: catalog.routineCount, sha256: catalog.routineSha256 },
    schema: { objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 },
  });
  for (const admits of [registeredUnclassifiedOutflowRuntimeBuild, registeredOwnerWorkspace167Build]) {
    expect(admits(release)).toBe(true);
    expect(admits({ ...release, migrationRegistrySha256: '0'.repeat(64) })).toBe(false);
    for (const sourceSchemaVersion of [177, 179])
      expect(admits({ ...release, sourceSchemaVersion })).toBe(false);
  }
  expect(JSON.parse(read('release/compatibility.json').toString())).toMatchObject({
    schemaMaximum: 184,
    productionActivation: 'blocked',
  });
});

it('binds owner exports and native storage to the same history and reviews every new column', async () => {
  const assembly = await assembleOperationalContinuity178();
  const storage = await assembleNativeExportStorage178();
  const identity = JSON.parse(read('planning/CURRENT178_ROUTINE_SQL_IDENTITY.json').toString());
  expect(identity).toMatchObject({
    registered: true,
    productionActivation: false,
    sourceSchemaVersion: 178,
    routineCount: catalog.routineCount,
  });
  expect(storage.sql).toContain(JSON.stringify(assembly.history));
  expect(storage.sql).toContain(identity.routineSqlSha256);
  expect(storage.sha256).toBe('1f4cdb91733cf4f88978b7b85124e1a1d837c7f5a9cf4f6ef404406bfb8b49df');
  expect(storage.productionActivation).toBe(false);
  expect(currentExportRequests[178]).toBe('request_current_source_export_v21_for_execution');
  expect(operationalBusinessInventory).toHaveLength(233);
  expect(operations178RecoveryInventory).toHaveLength(catalog.sourceCount);
  const columns = (name: string) =>
    operationalBusinessInventory.find((x) => x.source === 'crest.' + name)!.columns;
  expect(columns('backup_runs')).toHaveLength(34);
  expect(columns('backup_runs').at(-1)).toBe('drill_report_sha256');
  const snapshots = operations178RecoveryInventory.find(
    (x) => x.source === 'crest_private.export_job_snapshots',
  );
  expect(snapshots?.columns.at(-1)).toBe('volume_parts');
});
