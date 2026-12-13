import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { assembleReviewedBooks181 } from '../../scripts/assemble-reviewed-books181.mjs';
import { assembleNativeExportStorage181 } from '../../scripts/assemble-native-export-storage181.mjs';
import {
  reviewedBooks181History,
  reviewedBooks181SourceProfile as profile,
} from '../../src/tooling/reviewed-books181-identity';
import { reviewedBooks181RecoveryCatalog as catalog } from '../../src/tooling/reviewed-books181-catalog';
import { readRecoveryCaptureRegistry } from '../../src/tooling/recovery-capture-registry';
import { recoveryCanonicalSourceProfile } from '../../src/tooling/recovery-source-profile';
import { registeredUnclassifiedOutflowRuntimeBuild } from '../../src/bookkeeping/unclassified-outflow-runtime-build';
import { registeredOwnerWorkspace167Build } from '../../src/bookkeeping/owner-money-runtime-build';
import { volumeSourceProfile } from '../../src/tooling/volume-history';
import { currentExportRequests } from '../../src/security/source-export-profile';

vi.mock('server-only', () => ({}));
const read = (file: string) => readFileSync(new URL('../../' + file, import.meta.url));
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex');
const registry = read('tests/support/registered181-migration-checksums.json');
const previous = read('tests/support/registered180-migration-checksums.json');

it('rebuilds the exact reviewed books edition from immutable prerequisites', async () => {
  const { history, migration, registryText, sql } = await assembleReviewedBooks181();
  expect(sha(previous)).toBe('5fd5620a0efe0b5100345a62d06e35cca13792db29db52dcf6e81dae94dda766');
  expect(JSON.parse(registry.toString()).migrations).toEqual([
    ...JSON.parse(previous.toString()).migrations,
    migration,
  ]);
  expect(registryText).toBe(registry.toString());
  expect(sha(registry)).toBe(profile.migrationRegistrySha256);
  expect(read('supabase/migrations/' + migration.file).toString()).toBe(sql);
  expect(sha(sql)).toBe(profile.migrationSha256);
  expect(reviewedBooks181History(history)).toBe(true);
  expect(volumeSourceProfile(history)).toBe(profile);
  expect(reviewedBooks181History(history.slice(0, -1))).toBe(false);
  expect(reviewedBooks181History([...history, history.at(-1)!])).toBe(false);
  for (const index of [0, 91, 176, 177, 178, 179, 180]) {
    const different = history.map((row, i) => (i === index ? { ...row, name: 'altered' } : row));
    expect(reviewedBooks181History(different)).toBe(false);
    expect(volumeSourceProfile(different)).toBeNull();
  }
});

it('accepts only the registered release for runtime, archive and native object custody', async () => {
  const release = { sourceSchemaVersion: 181, migrationRegistrySha256: sha(registry) };
  expect(readRecoveryCaptureRegistry(registry)).toMatchObject({
    sourceSchemaVersion: 181,
    registrySha256: sha(registry),
  });
  expect(() => readRecoveryCaptureRegistry(Buffer.concat([registry, Buffer.from(' ')]))).toThrow();
  expect(catalog).toMatchObject({
    registered: true,
    normalRecoveryAdmission: true,
    completeBackup: false,
    sourceCount: 264,
  });
  expect(recoveryCanonicalSourceProfile(181, sha(registry))).toMatchObject({
    registered: true,
    routines: { routineCount: catalog.routineCount, sha256: catalog.routineSha256 },
    schema: { objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 },
  });
  for (const admits of [registeredUnclassifiedOutflowRuntimeBuild, registeredOwnerWorkspace167Build]) {
    expect(admits(release)).toBe(true);
    expect(admits({ ...release, migrationRegistrySha256: sha(previous) })).toBe(false);
    for (const sourceSchemaVersion of [180, 182])
      expect(admits({ ...release, sourceSchemaVersion })).toBe(false);
  }
  expect(currentExportRequests[181]).toBe('request_current_source_export_v24_for_execution');
  const identity = JSON.parse(read('planning/CURRENT181_ROUTINE_SQL_IDENTITY.json').toString());
  expect(identity).toMatchObject({
    ...release,
    registered: true,
    productionActivation: false,
    routineCount: catalog.routineCount,
  });
  const storage = await assembleNativeExportStorage181();
  expect(storage.sql).toContain(JSON.stringify((await assembleReviewedBooks181()).history));
  expect(storage.sql).toContain(identity.routineSqlSha256);
  expect(storage.sha256).toBe('b08496e6ecbd2d850e2f313fa11ff489012a9f4373bd8b1dffd95b34308897ce');
  expect(storage.productionActivation).toBe(false);
  expect(JSON.parse(read('release/compatibility.json').toString())).toMatchObject({
    schemaMaximum: 184,
    productionActivation: 'blocked',
  });
});
