import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { assembleOwnerOperations177 } from '../../scripts/assemble-owner-operations177.mjs';
import { assembleNativeExportStorage177 } from '../../scripts/assemble-native-export-storage177.mjs';
import {
  ownerOperations177History,
  ownerOperations177SourceProfile as profile,
} from '../../src/tooling/owner-operations177-identity';
import { ownerOperations177RecoveryCatalog as catalog } from '../../src/tooling/owner-operations177-catalog';
import { readRecoveryCaptureRegistry } from '../../src/tooling/recovery-capture-registry';
import { recoveryCanonicalSourceProfile } from '../../src/tooling/recovery-source-profile';
import { registeredUnclassifiedOutflowRuntimeBuild } from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import { registeredOwnerWorkspace167Build } from '../../src/bookkeeping/owner-money-runtime-build';
import { ownerBusinessSourceInventory } from '../../src/bookkeeping/owner-source-columns';
import { ownerOperations177RecoveryInventory } from '../../src/tooling/owner-operations177-inventory';
import { currentExportRequests } from '../../src/security/source-export-profile';

vi.mock('server-only', () => ({}));
const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url));
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');

it('rebuilds the reviewed migration, preserving every byte and entry through 176', async () => {
  const previous = read('tests/support/registered176-migration-checksums.json');
  const registry = read('tests/support/registered177-migration-checksums.json');
  const { history, migration, registryText, sql } = await assembleOwnerOperations177();
  const files = JSON.parse(registry.toString()).migrations;
  expect(sha(previous)).toBe('aac0705d6857526a9a602f91a5b1fb99380be872eb0bd589f909a1303f62cb81');
  expect(files).toHaveLength(177);
  expect(files.slice(0, 176)).toEqual(JSON.parse(previous.toString()).migrations);
  expect(files[176]).toEqual(migration);
  expect(registryText).toBe(registry.toString());
  expect(sha(registry)).toBe(profile.migrationRegistrySha256);
  expect(read('supabase/migrations/' + migration.file).toString()).toBe(sql);
  expect(sha(sql)).toBe(profile.migrationSha256);
  expect(ownerOperations177History(history)).toBe(true);
  expect(ownerOperations177History(history.slice(0, -1))).toBe(false);
  expect(ownerOperations177History([...history, history[176]!])).toBe(false);
  for (const index of [0, 91, 175, 176]) {
    expect(
      ownerOperations177History(history.map((h, i) => (i === index ? { ...h, name: 'altered' } : h))),
    ).toBe(false);
  }
});

it('admits the complete registered catalog only with its own release identity', () => {
  const registry = read('tests/support/registered177-migration-checksums.json');
  const release = { sourceSchemaVersion: 177, migrationRegistrySha256: sha(registry) };
  expect(readRecoveryCaptureRegistry(registry)).toMatchObject({
    sourceSchemaVersion: 177,
    registrySha256: release.migrationRegistrySha256,
  });
  expect(() => readRecoveryCaptureRegistry(Buffer.concat([registry, Buffer.from(' ')]))).toThrow();
  expect(catalog).toMatchObject({
    registered: true,
    normalRecoveryAdmission: true,
    completeBackup: false,
    sourceCount: 254,
  });
  expect(recoveryCanonicalSourceProfile(177, release.migrationRegistrySha256)).toMatchObject({
    registered: true,
    routines: { routineCount: catalog.routineCount, sha256: catalog.routineSha256 },
    schema: { objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 },
  });
  for (const admits of [registeredUnclassifiedOutflowRuntimeBuild, registeredOwnerWorkspace167Build]) {
    expect(admits(release)).toBe(true);
    expect(admits({ ...release, migrationRegistrySha256: '0'.repeat(64) })).toBe(false);
    for (const sourceSchemaVersion of [176, 178])
      expect(admits({ ...release, sourceSchemaVersion })).toBe(false);
  }
  expect(profile.registered).toBe(true);
});

it('binds owner exports and native storage to the same history and reviews every new column', async () => {
  const assembly = await assembleOwnerOperations177();
  const storage = await assembleNativeExportStorage177();
  const identity = JSON.parse(read('planning/CURRENT177_ROUTINE_SQL_IDENTITY.json').toString());
  expect(identity).toMatchObject({
    registered: true,
    productionActivation: false,
    sourceSchemaVersion: 177,
    routineCount: catalog.routineCount,
  });
  expect(storage.sql).toContain(JSON.stringify(assembly.history));
  expect(storage.sql).toContain(identity.routineSqlSha256);
  expect(storage.productionActivation).toBe(false);
  expect(currentExportRequests[177]).toBe('request_current_source_export_v20_for_execution');
  expect(ownerBusinessSourceInventory).toHaveLength(232);
  expect(ownerOperations177RecoveryInventory).toHaveLength(catalog.sourceCount);
  const columns = (name: string) =>
    ownerBusinessSourceInventory.find((x) => x.source === 'crest.' + name)!.columns;
  expect(columns('allocation_unapplications').at(-1)).toBe('fund_application_id');
  for (const table of [
    'journal_lines',
    'customer_fund_lots',
    'fund_lot_range_consumptions',
    'owner_contribution_lots',
    'owner_contribution_movements',
  ]) {
    expect(columns(table).at(-1)).toBe('clearing_decision_id');
  }
});
