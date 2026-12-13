import { isDeepStrictEqual } from 'node:util';
import type { PointDependency } from './recovery-complete-catalog.ts';
import type { RecoveryBackupLease } from './recovery-backup-lease.ts';
import { recoverySourceProfileMatches } from './recovery-source-profile.ts';
// One bounded business lease coordinates database, three stores, application
// distribution and configuration. This candidate has no success marker/heartbeat
// until offline material, provider/restore and full-control acceptance exist.
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { unlink } from 'node:fs/promises';
import { createRecoveryDataArchive, createPinnedRecoveryDataArchive } from './recovery-data-archive.ts';
import type { RecoveryDataArchiveInput, RecoveryDataArchivePorts } from './recovery-data-archive.ts';
import {
  createRecoveryReleaseDistribution,
  createPinnedRecoveryReleaseDistribution,
  readRecoveryReleaseManifest,
} from './recovery-release-distribution.ts';
import { readRecoveryFileWorkerManifest } from './recovery-file-worker-distribution.ts';
import {
  createRecoveryConfigurationArchive,
  createPinnedRecoveryConfigurationArchive,
  readRecoveryConfiguration,
} from './recovery-configuration.ts';
import {
  createRecoveryFileEncryption,
  createPinnedRecoveryFileEncryption,
} from './recovery-database-capture.ts';
import type { RecoveryCaptureLauncher } from './recovery-database-capture.ts';
import type { RecoverySoftwareDistribution } from './recovery-shared-software-distribution.ts';
import { recoveryVaultArtifactKey } from './recovery-vault.ts';

type ConfigurationInput = Parameters<ReturnType<typeof createRecoveryConfigurationArchive>>[0];
type DistributionInput = Parameters<ReturnType<typeof createRecoveryReleaseDistribution>>[0];
type Input = RecoveryDataArchiveInput &
  Readonly<{
    distribution: Pick<
      DistributionInput,
      'manifest' | 'sourcePath' | 'imagePath' | 'partByteSize' | 'fileWorker'
    >;
    configuration: Pick<ConfigurationInput, 'source' | 'expected'>;
  }>;
type PointMaterial = Readonly<{
  header: import('./recovery-attempt.ts').RecoveryAttemptHeader;
  snapshotAt: string;
  snapshotId: string;
  applicationImageDigest: string;
  workerImageDigest: string;
  referenceDirectoryId: string;
  recipientSha256: string;
  softwareKeySha256: string;
  manifest: import('./recovery-vault.ts').RecoveryVaultArtifact;
  manifestPlaintext: Readonly<{ byteSize: number; sha256: string }>;
  retainUntil: string;
  objects: number;
  quarantined: number;
  items: readonly PointDependency[];
}>;
const publicationMaterial = new WeakMap<object, PointMaterial>();
export function verifiedPublicationMaterial(proof: object) {
  const material = publicationMaterial.get(proof);
  require(material);
  return material;
}
type Ports = Omit<RecoveryDataArchivePorts, 'afterData'> &
  Readonly<{
    beforeRelease?: (proof: object, lease: RecoveryBackupLease) => Promise<void>;
  }>;
export class RecoveryRunError extends Error {
  constructor() {
    super('RECOVERY_RUN_REVIEW_REQUIRED');
    this.name = 'RecoveryRunError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new RecoveryRunError();
}
type RecoveryRunSnapshot = Readonly<{ id: string; capturedAt: string }>;
const runSnapshots = new WeakMap<object, RecoveryRunSnapshot>();
// Only a completed run can supply the original database snapshot time. This
// capability is process-local and does not alter the frozen candidate format.
export function verifiedRecoveryRunSnapshot(value: unknown): RecoveryRunSnapshot {
  require(typeof value === 'object' && value !== null);
  const snapshot = runSnapshots.get(value);
  require(snapshot);
  return snapshot;
}
function compose(
  data: ReturnType<typeof createRecoveryDataArchive>,
  distribution: RecoverySoftwareDistribution,
  configuration: ReturnType<typeof createRecoveryConfigurationArchive>,
  seal: ReturnType<typeof createRecoveryFileEncryption>,
) {
  return async (input: Input, ports: Ports, signal: AbortSignal) => {
    try {
      signal.throwIfAborted();
      const manifest = readRecoveryReleaseManifest(input.distribution.manifest),
        recipe = readRecoveryConfiguration(input.configuration.source, input.configuration.expected),
        expected = recipe.binding;
      const workerFiles = input.distribution.fileWorker
          ? Object.freeze({ ...input.distribution.fileWorker })
          : undefined,
        worker = workerFiles ? readRecoveryFileWorkerManifest(workerFiles.manifest, manifest) : undefined;
      require(
        expected.businessId === input.businessId &&
          expected.appReleaseId === input.expectedAppReleaseId &&
          expected.migrationRegistrySha256 === input.migrationRegistrySha256 &&
          recoverySourceProfileMatches(expected.sourceSchemaVersion, expected.migrationRegistrySha256) &&
          manifest.release.sourceSchemaVersion === expected.sourceSchemaVersion &&
          manifest.release.appReleaseId === expected.appReleaseId &&
          manifest.release.migrationRegistrySha256 === expected.migrationRegistrySha256,
      );
      const { release: _release, ...buildManifest } = manifest;
      void _release;
      const request = Object.freeze({
        ...input,
        database: Object.freeze({ ...input.database }),
        migrations: Object.freeze(input.migrations.map((item) => Object.freeze({ ...item }))),
        distribution: Object.freeze({
          ...input.distribution,
          manifest: buildManifest,
          ...(worker && workerFiles
            ? {
                fileWorker: Object.freeze({
                  ...workerFiles,
                  manifest: Object.fromEntries(Object.entries(worker).filter(([key]) => key !== 'release')),
                }),
              }
            : {}),
        }),
        configuration: Object.freeze({ source: JSON.stringify(recipe), expected }),
      });
      let completed:
        | Readonly<{
            profile: 'crest.verified-recovery-run-candidate.v1';
            pointId: string;
            snapshotId: string;
            manifest: Awaited<ReturnType<Ports['attempt']['publish']>>;
            manifestPlaintext: Readonly<{ byteSize: number; sha256: string }>;
            completeBackup: false;
          }>
        | undefined;
      let runSnapshot: RecoveryRunSnapshot | undefined;
      await data(
        request,
        {
          ...ports,
          async afterData(data, lease, snapshot) {
            require(
              snapshot.id === data.snapshotId &&
                typeof snapshot.capturedAt === 'string' &&
                snapshot.capturedAt.length <= 128 &&
                Number.isFinite(Date.parse(snapshot.capturedAt)),
            );
            runSnapshot = Object.freeze({ id: snapshot.id, capturedAt: snapshot.capturedAt });
            await lease.assertHeld();
            const common = {
              workspace: request.database.workspace,
              recipient: request.database.recipient,
              retainUntil: data.retention.data,
            };
            // Every component dispatch rechecks the same live business lease. Losing it
            // cannot be hidden by successful standalone component uploads.
            const attempt: Ports['attempt'] = Object.freeze({
                view: () => ports.attempt.view(),
                async publish(...args: Parameters<Ports['attempt']['publish']>) {
                  await lease.assertHeld();
                  const result = await ports.attempt.publish(...args);
                  await lease.assertHeld();
                  return result;
                },
              }),
              owned = { attempt, vault: ports.vault, assertLease: () => lease.assertHeld() };
            const application = (
              await distribution({ ...request.distribution, ...common }, owned, lease.signal)
            ).forRecoveryTools();
            await lease.assertHeld();
            const settings = (
              await configuration({ ...request.configuration, ...common }, owned, lease.signal)
            ).forRecoveryTools();
            const header = attempt.view().header;
            require(
              !attempt.view().reviewRequired &&
                application.pointId === data.pointId &&
                settings.pointId === data.pointId &&
                header.pointId === data.pointId &&
                settings.binding.referenceDirectoryId === expected.referenceDirectoryId,
            );
            const index = Object.freeze({
                profile:
                  application.profile === 'crest.shared-release-reference.v1'
                    ? ('crest.private-recovery-run-candidate.v2' as const)
                    : ('crest.private-recovery-run-candidate.v1' as const),
                header,
                retention: data.retention,
                data,
                application,
                configuration: settings,
                requiredAcceptance: Object.freeze([
                  'external_configuration_files_and_secrets',
                  'offline_age_key_custody',
                  'actual_provider_scope_and_retention',
                  'full_business_reconciliation',
                  'independent_full_restore',
                ] as const),
                completeBackup: false as const,
              }),
              bytes = Buffer.from(JSON.stringify(index) + '\n');
            require(bytes.length <= 1048576);
            let encrypted;
            try {
              encrypted = (
                await seal({ workspace: common.workspace, recipient: common.recipient, bytes }, lease.signal)
              ).forRecoveryTools();
            } finally {
              bytes.fill(0);
            }
            const artifactId = randomUUID(),
              artifact = await attempt.publish(
                {
                  artifactId,
                  purpose: 'manifest',
                  byteSize: encrypted.ciphertext.byteSize,
                  sha256: encrypted.ciphertext.sha256,
                  retainUntil: common.retainUntil,
                },
                encrypted.path,
                ports.vault,
                lease.signal,
              );
            require(
              artifact.key === recoveryVaultArtifactKey(header.pointId, artifactId) &&
                artifact.byteSize === encrypted.ciphertext.byteSize &&
                artifact.sha256 === encrypted.ciphertext.sha256 &&
                artifact.retainUntil === common.retainUntil,
            );
            await unlink(encrypted.path);
            await lease.assertHeld();
            completed = Object.freeze({
              profile: 'crest.verified-recovery-run-candidate.v1' as const,
              pointId: header.pointId,
              snapshotId: data.snapshotId,
              manifest: artifact,
              manifestPlaintext: encrypted.plaintext,
              completeBackup: false as const,
            });
            if (ports.beforeRelease) {
              require(
                header.sourceSchemaVersion >= 178 &&
                  ports.protection &&
                  worker &&
                  manifest.release.containerImageId &&
                  application.profile === 'crest.shared-release-reference.v1',
              );
              const authoritative = attempt.view();
              require(!authoritative.reviewRequired);
              const items = new Map<string, PointDependency>();
              const add = (item: PointDependency) => {
                require(!items.has(item.artifact.key));
                items.set(item.artifact.key, Object.freeze(item));
              };
              for (const entry of ports.protection.entries()) add(entry);
              for (const artifact of application.software.artifacts)
                add({ artifact, tag: null, kind: 'application' });
              for (const entry of authoritative.artifacts) {
                require(entry.state === 'verified' && entry.artifact);
                const kind = entry.reservation.purpose;
                if (kind === 'original' || kind === 'quarantine' || kind === 'application') {
                  const planned = items.get(entry.artifact.key);
                  require(
                    planned && planned.kind === kind && isDeepStrictEqual(planned.artifact, entry.artifact),
                  );
                } else add({ kind, artifact: entry.artifact, tag: null });
              }
              const proof = Object.freeze({
                toJSON(): never {
                  throw new RecoveryRunError();
                },
              });
              publicationMaterial.set(
                proof,
                Object.freeze({
                  header,
                  snapshotId: snapshot.id,
                  snapshotAt: new Date(snapshot.capturedAt).toISOString(),
                  manifest: artifact,
                  manifestPlaintext: encrypted.plaintext,
                  referenceDirectoryId: expected.referenceDirectoryId,
                  applicationImageDigest: manifest.release.containerImageId,
                  workerImageDigest: worker.workerImageId,
                  softwareKeySha256: application.software.scope.signingKeySha256,
                  recipientSha256: application.software.scope.recipientSha256,
                  retainUntil: data.retention.data,
                  objects: data.publishedObjectCount,
                  quarantined: data.quarantineObjectCount,
                  items: Object.freeze([...items.values()]),
                }),
              );
              try {
                await lease.assertHeld();
                await ports.beforeRelease(proof, lease);
              } finally {
                publicationMaterial.delete(proof);
              }
              await lease.assertHeld();
            }
          },
        },
        signal,
      );
      require(completed && runSnapshot);
      const evidence = completed,
        proof = Object.freeze({
          forRecoveryTools: () => evidence,
          toJSON(): never {
            throw new RecoveryRunError();
          },
        });
      runSnapshots.set(proof, runSnapshot);
      return proof;
    } catch {
      if (input.client instanceof pg.Client) await input.client.end().catch(() => {});
      throw new RecoveryRunError();
    }
  };
}
export function createRecoveryRun(
  launch: RecoveryCaptureLauncher,
  distribution?: RecoverySoftwareDistribution,
) {
  return compose(
    createRecoveryDataArchive(launch),
    distribution ?? createRecoveryReleaseDistribution(launch),
    createRecoveryConfigurationArchive(launch),
    createRecoveryFileEncryption(launch),
  );
}
export async function createPinnedRecoveryRun(
  tools: Readonly<{ pgDump: string; age: string }>,
  distribution?: RecoverySoftwareDistribution,
) {
  const run = compose(
    await createPinnedRecoveryDataArchive(tools),
    distribution ?? (await createPinnedRecoveryReleaseDistribution(tools)),
    await createPinnedRecoveryConfigurationArchive(tools),
    await createPinnedRecoveryFileEncryption(tools),
  );
  return (
    input: Omit<Input, 'database'> & Readonly<{ database: Omit<Input['database'], 'environment'> }>,
    ports: Ports,
    signal: AbortSignal,
  ) => run({ ...input, database: { ...input.database, environment: 'production' } }, ports, signal);
}
