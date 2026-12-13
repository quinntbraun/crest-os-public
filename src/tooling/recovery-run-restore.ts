import {isVolumeEdition} from '../export/volume-edition.ts';
import {
  recoveryArchiveMetadataLimit,
  recoveryDatabaseVolumeLimit,
  recoveryDatabasePartBytes,
  restoreDatabaseParts,
  checkDatabaseParts,
  type RecoveryDatabasePart,
} from './recovery-database-volumes.ts';
import { parseArchiveMetadata178 } from './recovery-json.ts';
import { requireRecoveryPoint } from './recovery-complete-catalog.ts';
import type { SelectedRecoveryPoint } from './recovery-complete-catalog.ts';
import { recoverySourceProfileMatches } from './recovery-source-profile.ts';
// Offline recovery preparation: exact linked bytes, not SQL application/reopen.
import { isDeepStrictEqual } from 'node:util';
import type { KeyObject } from 'node:crypto';
import {
  readRecoverySharedSoftware,
  recoverySharedSoftwareRestoreScope,
  recoverySharedSoftwareScope,
} from './recovery-shared-software-reference.ts';
import { readFile, lstat, mkdtemp, rm, open } from 'node:fs/promises';
import { join, resolve, dirname, basename, isAbsolute } from 'node:path';
import { parseRecoveryJson } from './recovery-json.ts';
import {
  createRecoveryArtifactRestore,
  createPinnedRecoveryArtifactRestore,
  createRecoveryReleaseArchiveRestore,
  createPinnedRecoveryReleaseArchiveRestore,
} from './recovery-database-capture.ts';
import type { RecoveryCaptureLauncher } from './recovery-database-capture.ts';
import { readRecoveryReleaseManifest } from './recovery-release-distribution.ts';
import { readRecoveryReleaseArchive } from './recovery-release-archive.ts';
import { readRecoveryFileWorkerIndex } from './recovery-file-worker-distribution.ts';
import { readRecoveryConfiguration } from './recovery-configuration.ts';
import type { RecoveryVaultArtifact, createRecoveryVault } from './recovery-vault.ts';

type Expected = Readonly<{
  pointId: string;
  businessId: string;
  appReleaseId: string;
  migrationRegistrySha256: string;
  sourceSchemaVersion: import('./recovery-source-profile.ts').RecoverySourceSchemaVersion;
  referenceDirectoryId: string;
}>;
const preparedDatabases = new WeakMap<
  object,
  Readonly<{
    binding: Expected;
    snapshotId: string;
    database: Readonly<{ path: string; byteSize: number; sha256: string }>;
    metadata: Readonly<{ path: string; byteSize: number; sha256: string }>;
    inventory: Readonly<Record<string, unknown>>;
    originals: Readonly<Record<string, unknown>>;
    financial: Readonly<Record<string, unknown>>;
  }>
>();
export type PreparedRecoveryObject = Readonly<{
  path: string;
  domain: 'expense_receipt' | 'supplier_document' | 'condition_photo';
  key: string;
  byteSize: number;
  sha256: string;
  retention: 'published' | 'quarantine';
  contentType: string;
}>;
const preparedObjects = new WeakMap<
  object,
  Readonly<{ binding: Expected; objects: readonly PreparedRecoveryObject[] }>
>();
const preparedApplications = new WeakMap<
  object,
  Readonly<{ binding: Expected; buildManifest: unknown; archive: unknown }>
>();
const preparedFileWorkers = new WeakMap<
  object,
  Readonly<{ binding: Expected; manifest: unknown; sourceArchive: unknown; imageArchive: unknown }>
>();
export function preparedRecoveryFileWorker(value: unknown) {
  require(value && typeof value === 'object' && preparedFileWorkers.has(value));
  return preparedFileWorkers.get(value)!;
}
export function preparedRecoveryApplication(value: unknown) {
  require(value && typeof value === 'object' && preparedApplications.has(value));
  return preparedApplications.get(value)!;
}
// A copied/JSON-lookalike file list cannot stand in for authenticated recovery.
export function preparedRecoveryDatabase(value: unknown) {
  require(value && typeof value === 'object' && preparedDatabases.has(value));
  return preparedDatabases.get(value)!;
}
export function preparedRecoveryObjects(value: unknown) {
  require(value && typeof value === 'object' && preparedObjects.has(value));
  return preparedObjects.get(value)!;
}
type Stage = 'candidate' | 'indexes' | 'closure' | 'bytes' | 'release' | 'manifest' | 'cleanup';
export class RecoveryRunRestoreError extends Error {
  readonly stage: Stage;
  constructor(stage: Stage) {
    super('RECOVERY_RUN_RESTORE_REVIEW_REQUIRED');
    this.name = 'RecoveryRunRestoreError';
    this.stage = stage;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new RecoveryRunRestoreError('candidate');
}
function row(value: unknown, fields: string[]): Record<string, unknown> {
  require(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).sort().join(',') === [...fields].sort().join(','),
  );
  return value as Record<string, unknown>;
}
const uuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
const idPattern = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}',
  objectKey = new RegExp(
    `^(?:(?:originals|previews)/${idPattern}/${idPattern}|staging/${idPattern}/${idPattern}/${idPattern})$`,
  );
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
function count(value: unknown, maximum = 100000) {
  require(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum);
  return value;
}
function date(value: unknown) {
  require(
    typeof value === 'string' &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString() === value,
  );
  return value;
}
function expected(value: Expected) {
  row(value, [
    'pointId',
    'businessId',
    'appReleaseId',
    'migrationRegistrySha256',
    'sourceSchemaVersion',
    'referenceDirectoryId',
  ]);
  require(
    uuid(value.pointId) &&
      uuid(value.businessId) &&
      uuid(value.referenceDirectoryId) &&
      /^[a-f0-9]{40}$/.test(value.appReleaseId) &&
      sha(value.migrationRegistrySha256) &&
      recoverySourceProfileMatches(value.sourceSchemaVersion, value.migrationRegistrySha256),
  );
  return Object.freeze({ ...value });
}
function plaintext(value: unknown, maximum = 8388608, minimum = 1) {
  const item = row(value, ['byteSize', 'sha256']);
  require(count(item.byteSize, maximum) >= minimum && sha(item.sha256));
  return Object.freeze({ byteSize: item.byteSize as number, sha256: item.sha256 });
}
function receipt(value: unknown, pointId: string, minimumRetention?: string) {
  const item = row(value, ['key', 'versionId', 'byteSize', 'sha256', 'retainUntil']);
  require(
    typeof item.key === 'string' &&
      new RegExp(
        `^recovery/${pointId}/artifacts/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\\.age$`,
      ).test(item.key) &&
      typeof item.versionId === 'string' &&
      item.versionId.length > 0 &&
      item.versionId.length <= 1024 &&
      item.versionId !== 'null' &&
      !/[\p{Cc}\s]/u.test(item.versionId) &&
      count(item.byteSize, 1073741824) >= 21 &&
      sha(item.sha256),
  );
  const until = date(item.retainUntil);
  require(!minimumRetention || Date.parse(until) >= Date.parse(minimumRetention));
  return Object.freeze({ ...item }) as RecoveryVaultArtifact;
}
function retention(value: unknown) {
  const item = row(value, ['requested', 'data', 'originals']);
  date(item.requested);
  date(item.data);
  date(item.originals);
  require(
    Date.parse(item.originals as string) >= Date.parse(item.data as string) &&
      Date.parse(item.data as string) >= Date.parse(item.requested as string),
  );
  return item as Readonly<{ requested: string; data: string; originals: string }>;
}
function header(value: unknown, target: Expected) {
  const item = row(value, [
    'formatVersion',
    'pointId',
    'businessId',
    'startedAt',
    'appReleaseId',
    'migrationRegistrySha256',
    'sourceSchemaVersion',
  ]);
  require(
    item.formatVersion === 1 &&
      item.pointId === target.pointId &&
      item.businessId === target.businessId &&
      item.appReleaseId === target.appReleaseId &&
      item.migrationRegistrySha256 === target.migrationRegistrySha256 &&
      item.sourceSchemaVersion === target.sourceSchemaVersion,
  );
  date(item.startedAt);
  return item;
}
function integerText(value: unknown) {
  require(typeof value === 'string' && /^(?:0|[1-9][0-9]*)$/.test(value) && value.length <= 100);
  return BigInt(value);
}

export function readRecoveryRunCandidate(source: string, target: Expected) {
  try {
    const binding = expected(target),
      item = row(parseRecoveryJson(source, 1048576), [
        'profile',
        'pointId',
        'snapshotId',
        'manifest',
        'manifestPlaintext',
        'completeBackup',
      ]);
    require(
      item.profile === 'crest.verified-recovery-run-candidate.v1' &&
        item.pointId === binding.pointId &&
        typeof item.snapshotId === 'string' &&
        /^[a-fA-F0-9]{8}-[a-fA-F0-9]{8}-[0-9]+$/.test(item.snapshotId) &&
        item.completeBackup === false,
    );
    return Object.freeze({
      binding,
      snapshotId: item.snapshotId,
      manifest: receipt(item.manifest, binding.pointId),
      manifestPlaintext: plaintext(item.manifestPlaintext, 1048576),
    });
  } catch {
    throw new RecoveryRunRestoreError('candidate');
  }
}

type Input = Readonly<{
  selected?: SelectedRecoveryPoint;
  candidateSource: string;
  expected: Expected;
  workspace: string;
  identityFile: string;
  sharedSoftware?: Readonly<{ recipient: string; verificationKey: KeyObject }>;
}>;
type Vault = Pick<ReturnType<typeof createRecoveryVault>, 'retrieveEncryptedFile'>;
function compose(
  restore: ReturnType<typeof createRecoveryArtifactRestore>,
  releaseRestore: ReturnType<typeof createRecoveryReleaseArchiveRestore>,
) {
  return async (input: Input, vault: Vault, external: AbortSignal) => {
    let directory: string | undefined,
      workspace: string | undefined,
      stage: Stage = 'candidate';
    const signal = AbortSignal.any([
      external,
      AbortSignal.timeout(isVolumeEdition(input.expected?.sourceSchemaVersion) ? 4 * 3600000 : 3600000),
    ]);
    try {
      signal.throwIfAborted();
      const candidate = readRecoveryRunCandidate(input.candidateSource, input.expected),
        target = candidate.binding,
        volumeMode = isVolumeEdition(target.sourceSchemaVersion),
        metadataLimit = volumeMode ? recoveryArchiveMetadataLimit : 8388608,
        identityFile = input.identityFile;
      workspace = input.workspace;
      require(isAbsolute(workspace) && isAbsolute(identityFile));
      const root = await lstat(workspace);
      require(
        root.isDirectory() &&
          (process.platform !== 'linux' || ((root.mode & 0o077) === 0 && root.uid === process.getuid!())),
      );
      directory = await mkdtemp(join(workspace, 'recover-run-'));
      const destination = directory,
        used = new Set<string>(),
        files: { kind: string; file: string; source?: unknown }[] = [];
      const selected = input.selected ? requireRecoveryPoint(input.selected) : undefined;
      const expectedVersions = new Map(selected?.items.map((item) => [item.artifact.key, item]));
      if (selected) {
        require(
          selected.candidateSource === input.candidateSource &&
            target.sourceSchemaVersion >= 178 &&
            selected.point.pointId === target.pointId &&
            selected.point.snapshotId === candidate.snapshotId,
        );
        // Only an independently verified extension may replace an older minimum
        // in a signed receipt. The immutable version, hash and length never change.
        const own = vault;
        vault = {
          async retrieveEncryptedFile(artifact, destination, signal) {
            const planned = expectedVersions.get(artifact.key);
            require(planned && isDeepStrictEqual(planned.artifact, artifact));
            const until =
              selected.retainUntil > artifact.retainUntil ? selected.retainUntil : artifact.retainUntil;
            await own.retrieveEncryptedFile({ ...artifact, retainUntil: until }, destination, signal);
            return artifact;
          },
        };
      }
      const claimObject = (value: unknown, kind: 'original' | 'quarantine', until: string) => {
        require(
          selected && value && typeof value === 'object' && 'key' in value && typeof value.key === 'string',
        );
        const planned = expectedVersions.get(value.key);
        require(
          planned &&
            planned.kind === kind &&
            planned.artifact.retainUntil >= until &&
            isDeepStrictEqual(planned.artifact, value),
        );
        require(!used.has(value.key));
        used.add(value.key);
        return planned.artifact;
      };
      const claim = (value: unknown, until?: string) => {
        const item = receipt(value, target.pointId, until);
        require(!used.has(item.key));
        used.add(item.key);
        return item;
      };
      async function recover(
        kind: 'metadata' | 'metadata178' | 'database' | 'original' | 'quarantine',
        artifact: RecoveryVaultArtifact,
        plain: Readonly<{ byteSize: number; sha256: string }>,
        source?: unknown,
      ) {
        const result = (
          await restore(
            { kind, artifact, plaintext: plain, workspace: destination, identityFile },
            vault,
            signal,
          )
        ).forRecoveryTools();
        files.push({ kind, file: basename(result.path), ...(source ? { source } : {}) });
        return result.path;
      }
      async function json(
        artifact: RecoveryVaultArtifact,
        plain: Readonly<{ byteSize: number; sha256: string }>,
      ) {
        const path = await recover(
            volumeMode && plain.byteSize > 8388608 ? 'metadata178' : 'metadata',
            artifact,
            plain,
          ),
          bytes = await readFile(path);
        try {
          const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          return {
            path,
            value:
              volumeMode && plain.byteSize > 8388608
                ? parseArchiveMetadata178(source)
                : parseRecoveryJson(source),
          };
        } finally {
          bytes.fill(0);
        }
      }
      stage = 'indexes';
      const top = (await json(claim(candidate.manifest), candidate.manifestPlaintext)).value,
        run = row(top, [
          'profile',
          'header',
          'retention',
          'data',
          'application',
          'configuration',
          'requiredAcceptance',
          'completeBackup',
        ]);
      require(
        (run.profile === 'crest.private-recovery-run-candidate.v1' ||
          run.profile === 'crest.private-recovery-run-candidate.v2') &&
          run.completeBackup === false,
      );
      const point = header(run.header, target),
        dates = retention(run.retention);
      require(
        isDeepStrictEqual(run.requiredAcceptance, [
          'external_configuration_files_and_secrets',
          'offline_age_key_custody',
          'actual_provider_scope_and_retention',
          'full_business_reconciliation',
          'independent_full_restore',
        ]) &&
          Date.parse(candidate.manifest.retainUntil) >= Date.parse(dates.data) &&
          Date.parse(dates.requested) >= Date.parse(point.startedAt as string) + 7 * 86400000 &&
          Date.parse(dates.originals) >= Date.parse(point.startedAt as string) + 400 * 86400000,
      );
      const data = row(run.data, [
        'profile',
        'pointId',
        'snapshotId',
        'manifest',
        'manifestPlaintext',
        'publishedObjectCount',
        'quarantineObjectCount',
        'retention',
        'completeBackup',
      ]);
      require(
        data.profile === 'crest.verified-business-data-archive.v1' &&
          data.pointId === target.pointId &&
          data.snapshotId === candidate.snapshotId &&
          data.completeBackup === false &&
          isDeepStrictEqual(data.retention, dates),
      );
      count(data.publishedObjectCount);
      count(data.quarantineObjectCount);
      let softwarePointId = target.pointId,
        shared: ReturnType<typeof readRecoverySharedSoftware> | undefined;
      if (run.profile === 'crest.private-recovery-run-candidate.v2') {
        const reference = row(run.application, [
          'profile',
          'pointId',
          'release',
          'software',
          'completeBackup',
        ]);
        require(
          reference.profile === 'crest.shared-release-reference.v1' &&
            reference.pointId === target.pointId &&
            reference.completeBackup === false &&
            input.sharedSoftware,
        );
        const envelope = row(reference.software, [
            'profile',
            'scope',
            'originPointId',
            'distribution',
            'artifacts',
            'signature',
          ]),
          scope = recoverySharedSoftwareRestoreScope(
            envelope.scope,
            { ...target, recipient: input.sharedSoftware.recipient },
            input.sharedSoftware.verificationKey,
          );
        shared = readRecoverySharedSoftware(envelope, scope, input.sharedSoftware.verificationKey);
        require(isDeepStrictEqual(reference.release, scope.release));
        softwarePointId = shared.originPointId;
      }
      const app = row(shared?.distribution ?? run.application, [
        'profile',
        'pointId',
        'release',
        'manifest',
        'manifestPlaintext',
        'configurationIncluded',
        'offlineKeyCustodyVerified',
        'applicationLoaded',
        'completeBackup',
      ]);
      require(
        app.profile === 'crest.verified-release-distribution.v1' &&
          app.pointId === softwarePointId &&
          app.configurationIncluded === false &&
          app.offlineKeyCustodyVerified === false &&
          app.applicationLoaded === false &&
          app.completeBackup === false,
      );
      const sharedUsed = new Set<string>();
      const claimSoftware = (value: unknown) => {
        if (!shared) return claim(value, dates.data);
        const item = receipt(value, softwarePointId, dates.data);
        require(
          !used.has(item.key) && shared.artifacts.some((expected) => isDeepStrictEqual(expected, item)),
        );
        used.add(item.key);
        sharedUsed.add(item.key);
        return item;
      };
      const settings = row(run.configuration, [
          'profile',
          'pointId',
          'binding',
          'artifact',
          'plaintext',
          'externalMaterialAvailabilityVerified',
          'applicationStarted',
          'completeBackup',
        ]),
        { pointId: _pointId, ...configurationBinding } = target;
      void _pointId;
      require(
        settings.profile === 'crest.verified-configuration-archive.v1' &&
          settings.pointId === target.pointId &&
          settings.externalMaterialAvailabilityVerified === false &&
          settings.applicationStarted === false &&
          settings.completeBackup === false &&
          isDeepStrictEqual(settings.binding, configurationBinding),
      );
      const dataFile = await json(
          claim(data.manifest, dates.data),
          plaintext(data.manifestPlaintext, metadataLimit),
        ),
        appFile = await json(claimSoftware(app.manifest), plaintext(app.manifestPlaintext, 1048576)),
        configurationFile = await json(
          claim(settings.artifact, dates.data),
          plaintext(settings.plaintext, 262144),
        );
      readRecoveryConfiguration(JSON.stringify(configurationFile.value), configurationBinding);
      stage = 'closure';
      const index = row(dataFile.value, [
        'profile',
        'header',
        'snapshot',
        'retention',
        'database',
        'metadata',
        'financialSummary',
        'sources',
        'publishedObjectCount',
        'quarantineObjectCount',
        'pendingAttachmentCount',
        'primaryAtomicSnapshot',
        'completeBackup',
      ]);
      require(
        index.profile ===
          (volumeMode
            ? 'crest.private-business-data-archive.v2'
            : 'crest.private-business-data-archive.v1') &&
          isDeepStrictEqual(index.header, point) &&
          isDeepStrictEqual(index.retention, dates) &&
          index.publishedObjectCount === data.publishedObjectCount &&
          index.quarantineObjectCount === data.quarantineObjectCount &&
          index.primaryAtomicSnapshot === false &&
          index.completeBackup === false,
      );
      count(index.pendingAttachmentCount);
      const snapshot = row(index.snapshot, ['id', 'capturedAt', 'database', 'databaseRole', 'backendPid']);
      require(
        snapshot.id === candidate.snapshotId &&
          snapshot.databaseRole === 'crest_backup_reader' &&
          typeof snapshot.database === 'string' &&
          typeof snapshot.capturedAt === 'string',
      );
      count(snapshot.backendPid, 2147483647);
      const database = row(index.database, [volumeMode ? 'parts' : 'artifact', 'plaintext', 'tools']),
        metadata = row(index.metadata, ['profile', 'artifact', 'plaintext']);
      require(metadata.profile === 'crest.private-database-recovery-metadata.v2');
      const metadataFile = await json(
          claim(metadata.artifact, dates.data),
          plaintext(metadata.plaintext, metadataLimit),
        ),
        bundle = row(metadataFile.value, [
          'profile',
          'databaseInventory',
          'originalInventory',
          'financialControls',
        ]);
      require(bundle.profile === metadata.profile);
      const inventory = bundle.databaseInventory as Record<string, unknown>,
        originals = bundle.originalInventory as Record<string, unknown>,
        financial = bundle.financialControls as Record<string, unknown>;
      require(
        inventory &&
          originals &&
          financial &&
          inventory.profile === 'crest.private-database-inventory.v1' &&
          originals.profile === 'crest.private-original-inventory.v1' &&
          financial.profile === 'crest.private-financial-recovery-controls.v1' &&
          [inventory, originals, financial].every(
            (item) => item.snapshotId === candidate.snapshotId && item.completeBackup === false,
          ) &&
          inventory.database === snapshot.database &&
          inventory.capturedAt === snapshot.capturedAt &&
          financial.journalBalanced === true &&
          financial.fullBusinessReconciliationVerified === false &&
          integerText(financial.journalDebitCents) === integerText(financial.journalCreditCents),
      );
      const summary = row(index.financialSummary, [
        'journalBalanced',
        'debitCents',
        'creditCents',
        'fullBusinessReconciliationVerified',
      ]);
      require(
        summary.journalBalanced === true &&
          summary.fullBusinessReconciliationVerified === false &&
          summary.debitCents === financial.journalDebitCents &&
          summary.creditCents === financial.journalCreditCents &&
          Array.isArray(originals.objects) &&
          originals.objects.length === data.publishedObjectCount &&
          originals.pendingCount === index.pendingAttachmentCount,
      );
      const expectedObjects = new Map<string, unknown>();
      for (const object of originals.objects) {
        require(object && typeof object === 'object');
        const item = object as Record<string, unknown>;
        require(
          ['expense_receipt', 'supplier_document', 'condition_photo'].includes(item.domain as string) &&
            typeof item.key === 'string' &&
            !expectedObjects.has(item.domain + ':' + item.key),
        );
        expectedObjects.set(item.domain + ':' + item.key, object);
      }
      require(Array.isArray(index.sources) && index.sources.length === 3);
      const objects: {
          kind: 'original' | 'quarantine';
          artifact: RecoveryVaultArtifact;
          plaintext: Readonly<{ byteSize: number; sha256: string }>;
          source: unknown;
        }[] = [],
        found = new Set<string>(),
        domains = new Set<string>();
      let publishedCount = 0,
        quarantineCount = 0;
      for (const value of index.sources) {
        const bucket = row(value, [
          'profile',
          'pointId',
          'snapshotId',
          'domain',
          'observedAt',
          'stability',
          'entries',
          'publishedCount',
          'quarantineCount',
          'quarantineRendered',
          'primaryAtomicSnapshot',
          'completeBackup',
        ]);
        const protectedOriginals = bucket.profile === 'crest.private-retained-bucket-archive.v2';
        require(
          (protectedOriginals
            ? !!selected
            : bucket.profile === 'crest.private-retained-bucket-archive.v1' && !selected) &&
            bucket.pointId === target.pointId &&
            bucket.snapshotId === candidate.snapshotId &&
            typeof bucket.domain === 'string' &&
            ['expense_receipt', 'supplier_document', 'condition_photo'].includes(bucket.domain) &&
            !domains.has(bucket.domain) &&
            bucket.quarantineRendered === false &&
            bucket.primaryAtomicSnapshot === false &&
            bucket.completeBackup === false &&
            Array.isArray(bucket.entries),
        );
        domains.add(bucket.domain);
        date(bucket.observedAt);
        const stability = row(bucket.stability, ['verification', 'verifiedAt', 'atomicSnapshot']);
        require(stability.verification === 'two-matching-listings' && stability.atomicSnapshot === false);
        date(stability.verifiedAt);
        let published = 0,
          quarantine = 0;
        for (const value of bucket.entries) {
          const entry = row(value, ['source', 'retention', 'publishedSource', 'artifact']),
            source = row(entry.source, [
              'key',
              'byteSize',
              'etag',
              'lastModified',
              'sha256',
              'versionId',
              'observedAt',
            ]);
          require(
            typeof source.key === 'string' &&
              objectKey.test(source.key) &&
              typeof source.etag === 'string' &&
              sha(source.sha256) &&
              (source.versionId === null || typeof source.versionId === 'string'),
          );
          date(source.lastModified);
          date(source.observedAt);
          const identity = bucket.domain + ':' + source.key;
          require(!found.has(identity));
          found.add(identity);
          const known = expectedObjects.get(identity),
            kind = entry.retention === 'published' ? 'original' : 'quarantine';
          if (kind === 'original') {
            require(
              known &&
                isDeepStrictEqual(entry.publishedSource, known) &&
                (known as Record<string, unknown>).byteSize === source.byteSize &&
                (known as Record<string, unknown>).sha256 === source.sha256,
            );
            published++;
          } else {
            require(entry.retention === 'quarantine' && entry.publishedSource === null && !known);
            quarantine++;
          }
          objects.push({
            kind,
            artifact: protectedOriginals
              ? claimObject(entry.artifact, kind, dates.data)
              : claim(entry.artifact, dates.originals),
            plaintext: plaintext(
              { byteSize: source.byteSize, sha256: source.sha256 },
              26214400,
              kind === 'quarantine' ? 0 : 1,
            ),
            source: { domain: bucket.domain, ...source, retention: entry.retention },
          });
          require(objects.length <= 100000);
        }
        require(published === bucket.publishedCount && quarantine === bucket.quarantineCount);
        publishedCount += published;
        quarantineCount += quarantine;
      }
      require(
        publishedCount === data.publishedObjectCount &&
          quarantineCount === data.quarantineObjectCount &&
          [...expectedObjects.keys()].every((key) => found.has(key)),
      );
      const workerVersion =
        (appFile.value as { profile?: unknown } | null)?.profile === 'crest.private-release-distribution.v2';
      const application = row(appFile.value, [
          'profile',
          'pointId',
          'release',
          'buildManifest',
          'archives',
          'configurationIncluded',
          'offlineKeyCustodyVerified',
          'applicationLoaded',
          'completeBackup',
          ...(workerVersion ? ['fileWorker'] : []),
        ]),
        build = readRecoveryReleaseManifest(application.buildManifest);
      require(
        application.profile ===
          (workerVersion
            ? 'crest.private-release-distribution.v2'
            : 'crest.private-release-distribution.v1') &&
          application.pointId === softwarePointId &&
          application.configurationIncluded === false &&
          application.offlineKeyCustodyVerified === false &&
          application.applicationLoaded === false &&
          application.completeBackup === false &&
          isDeepStrictEqual(application.release, app.release) &&
          isDeepStrictEqual(build.release, app.release) &&
          build.release.appReleaseId === target.appReleaseId &&
          build.release.migrationRegistrySha256 === target.migrationRegistrySha256 &&
          Array.isArray(application.archives) &&
          application.archives.length === 2,
      );
      const archives = application.archives.map((value) => readRecoveryReleaseArchive(value));
      for (const [index, item] of archives.entries()) {
        const kind = index === 0 ? 'source' : 'image',
          declared = kind === 'source' ? build.sourceArchive : build.imageArchive;
        require(
          item.kind === kind &&
            isDeepStrictEqual(item.release, build.release) &&
            item.byteSize === declared.byteSize &&
            item.sha256 === declared.sha256,
        );
        for (const part of item.parts) claimSoftware(part.artifact);
      }
      const fileWorker = workerVersion
        ? readRecoveryFileWorkerIndex(application.fileWorker, build)
        : undefined;
      for (const archive of fileWorker?.archives ?? [])
        for (const part of archive.parts) claimSoftware(part.artifact);
      if (shared) {
        require(fileWorker && input.sharedSoftware && sharedUsed.size === shared.artifacts.length);
        const actualScope = recoverySharedSoftwareScope(
          {
            businessId: target.businessId,
            referenceDirectoryId: target.referenceDirectoryId,
            recipient: input.sharedSoftware.recipient,
            buildManifest: application.buildManifest,
            workerManifest: (application.fileWorker as { manifest: unknown }).manifest,
          },
          input.sharedSoftware.verificationKey,
        );
        require(isDeepStrictEqual(actualScope, shared.scope));
      }
      const databasePlain = plaintext(
        database.plaintext,
        volumeMode ? recoveryDatabaseVolumeLimit : 1073741824,
      );
      const databaseReceipt = volumeMode ? null : claim(database.artifact, dates.data);
      const databaseParts: RecoveryDatabasePart[] = [];
      if (volumeMode) {
        require(
          Array.isArray(database.parts) &&
            database.parts.length <= recoveryDatabaseVolumeLimit / recoveryDatabasePartBytes,
        );
        for (const item of database.parts) {
          const part = row(item, ['offset', 'artifact', 'plaintext']);
          databaseParts.push({
            offset: count(part.offset, recoveryDatabaseVolumeLimit),
            artifact: claim(part.artifact, dates.data),
            plaintext: plaintext(part.plaintext, recoveryDatabasePartBytes),
          });
        }
        checkDatabaseParts(databaseParts, databasePlain);
      }
      if (selected)
        require(
          shared &&
            used.size === expectedVersions.size &&
            [...used].every((key) => expectedVersions.has(key)) &&
            publishedCount === selected.point.objects &&
            quarantineCount === selected.point.quarantined,
        );
      stage = 'bytes';
      async function restoreVolumes() {
        const path = await restoreDatabaseParts(
          databaseParts,
          databasePlain,
          destination,
          async ({ artifact, plaintext }) => {
            const result = await restore(
              { kind: 'database_part', artifact, plaintext, workspace: destination, identityFile },
              vault,
              signal,
            );
            return result.forRecoveryTools().path;
          },
          signal,
        );
        files.push({ kind: 'database', file: basename(path) });
        return path;
      }
      const databasePath = databaseReceipt
          ? await recover('database', databaseReceipt, databasePlain)
          : await restoreVolumes(),
        objectFiles: PreparedRecoveryObject[] = [];
      for (const object of objects) {
        const path = await recover(object.kind, object.artifact, object.plaintext, object.source),
          observation = object.source as Record<string, unknown>,
          known = expectedObjects.get(observation.domain + ':' + observation.key) as
            | Record<string, unknown>
            | undefined,
          contentType = object.kind === 'quarantine' ? 'application/octet-stream' : known?.contentType;
        require(
          typeof contentType === 'string' &&
            (object.kind === 'quarantine' ||
              ['image/jpeg', 'image/png', 'image/heic', 'application/pdf'].includes(contentType)),
        );
        objectFiles.push(
          Object.freeze({
            path,
            domain: observation.domain as PreparedRecoveryObject['domain'],
            key: observation.key as string,
            ...object.plaintext,
            retention: object.kind === 'quarantine' ? 'quarantine' : 'published',
            contentType,
          }),
        );
      }
      stage = 'release';
      let authenticatedImage: unknown;
      for (const archive of archives) {
        const restored = await releaseRestore(
            { archive, workspace: destination, identityFile },
            vault,
            signal,
          ),
          result = restored.forRecoveryTools();
        if (archive.kind === 'image') authenticatedImage = restored;
        files.push({ kind: archive.kind, file: basename(result.path) });
      }
      require(authenticatedImage);
      let workerSource: unknown, workerImage: unknown;
      for (const archive of fileWorker?.archives ?? []) {
        const restored = await releaseRestore(
          { archive, workspace: destination, identityFile },
          vault,
          signal,
        );
        if (archive.kind === 'source') workerSource = restored;
        else workerImage = restored;
        files.push({ kind: 'file_worker_' + archive.kind, file: basename(restored.forRecoveryTools().path) });
      }
      if (fileWorker) require(workerSource && workerImage);
      stage = 'manifest';
      const evidence = Object.freeze({
          profile: 'crest.recovered-run-files.v1' as const,
          binding: target,
          snapshotId: candidate.snapshotId,
          files: Object.freeze(files.map((file) => Object.freeze(file))),
          filesVerified: true as const,
          databaseApplied: false as const,
          configurationResolved: false as const,
          applicationLoaded: false as const,
          fullBusinessReconciliationVerified: false as const,
          completeBackup: false as const,
        }),
        marker = await open(join(destination, 'recovered-files.json'), 'wx', 0o600);
      try {
        const bytes = Buffer.from(JSON.stringify(evidence) + '\n');
        require(bytes.length <= metadataLimit);
        await marker.writeFile(bytes);
        await marker.sync();
      } finally {
        await marker.close();
      }
      if (process.platform === 'linux') {
        const parent = await open(destination, 'r');
        try {
          await parent.sync();
        } finally {
          await parent.close();
        }
      }
      signal.throwIfAborted();
      const prepared = Object.freeze({
        forRecoveryTools: () =>
          Object.freeze({
            ...evidence,
            directory: destination,
            databasePath,
            metadataPath: metadataFile.path,
            configurationPath: configurationFile.path,
          }),
        toJSON(): never {
          throw new RecoveryRunRestoreError('manifest');
        },
      });
      preparedDatabases.set(
        prepared,
        Object.freeze({
          binding: target,
          snapshotId: candidate.snapshotId,
          database: Object.freeze({ path: databasePath, ...databasePlain }),
          metadata: Object.freeze({
            path: metadataFile.path,
            ...plaintext(metadata.plaintext, metadataLimit),
          }),
          inventory,
          originals,
          financial,
        }),
      );
      preparedObjects.set(prepared, Object.freeze({ binding: target, objects: Object.freeze(objectFiles) }));
      preparedApplications.set(
        prepared,
        Object.freeze({
          binding: target,
          buildManifest: application.buildManifest,
          archive: authenticatedImage,
        }),
      );
      if (fileWorker)
        preparedFileWorkers.set(
          prepared,
          Object.freeze({
            binding: target,
            manifest: (application.fileWorker as { manifest: unknown }).manifest,
            sourceArchive: workerSource,
            imageArchive: workerImage,
          }),
        );
      return prepared;
    } catch {
      let failedStage: Stage = stage;
      if (
        directory &&
        workspace &&
        dirname(resolve(directory)) === resolve(workspace) &&
        basename(directory).startsWith('recover-run-')
      )
        try {
          await rm(directory, { recursive: true, force: true });
        } catch {
          failedStage = 'cleanup';
        }
      throw new RecoveryRunRestoreError(failedStage);
    }
  };
}
export function createRecoveryRunRestore(launch: RecoveryCaptureLauncher) {
  return compose(createRecoveryArtifactRestore(launch), createRecoveryReleaseArchiveRestore(launch));
}
export async function createPinnedRecoveryRunRestore(tools: Readonly<{ pgDump: string; age: string }>) {
  return compose(
    await createPinnedRecoveryArtifactRestore(tools),
    await createPinnedRecoveryReleaseArchiveRestore(tools),
  );
}
