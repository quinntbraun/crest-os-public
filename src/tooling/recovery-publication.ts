// One invocation owns one fresh point. Never resume a dispatched PUT by
// sending the same bytes again. The operator reconciles the pinned version.
import { stat } from 'node:fs/promises';
import { createPublicKey, sign } from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import {
  day,
  digest,
  ensure,
  keyId,
  natural,
  recoveryCatalogId,
  requireAcceptance,
  sha,
  time,
  uuid,
} from './recovery-publication-approval.ts';
import type { PublicationAcceptance } from './recovery-publication-approval.ts';
import type { CatalogReader, createMetadataWriter } from './recovery-publication-vault.ts';
import type { RecoveryBackupLease } from './recovery-backup-lease.ts';
import type { createRecoveryVault } from './recovery-vault.ts';
import type { createRecoveryAudit } from './recovery-publication-audit.ts';
import { verifiedPublicationMaterial } from './recovery-run.ts';
import {
  loadRecoveryCatalog,
  mapBounded,
  openRecoveryPoint,
  readDependencies,
  readPoint,
  retentionCounts,
} from './recovery-complete-catalog.ts';
import type { PublishedPoint } from './recovery-complete-catalog.ts';
import { prepareOriginalProtection } from './recovery-original-protection.ts';

type Audit = ReturnType<typeof createRecoveryAudit>;
type Recorder = (
  event: 'dependency-intent' | 'marker-intent' | 'verified',
  data: Readonly<Record<string, string | number>>,
) => Promise<void>;
type Request = Readonly<{
  approval: PublicationAcceptance;
  privateKey: KeyObject;
  pointId: string;
  startedAt: string;
  reader: CatalogReader;
  write: ReturnType<typeof createMetadataWriter>;
  audit: Audit;
  verifyNew: ReturnType<typeof createRecoveryVault>['verify'];
  record: Recorder;
}>;
type Vault = Pick<ReturnType<typeof createRecoveryVault>, 'publishEncryptedFile'>;

export function requestedProtection(startedAt: string, timeZone: string) {
  const start = time(startedAt);
  const format = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
    calendar: 'iso8601',
    numberingSystem: 'latn',
  });
  function key(at: number) {
    const pieces = format.formatToParts(new Date(at));
    return ['year', 'month', 'day'].map((name) => pieces.find((row) => row.type === name)?.value).join('-');
  }
  // Allow a missed run before the daily boundary, and a two-day margin
  // around month-end. Actual designations are independently recomputed over
  // successful completions. A missed boundary needs a retention administrator.
  const days =
    key(start).slice(0, 7) !== key(start + 2 * day).slice(0, 7)
      ? 405
      : key(start) !== key(start + day / 2)
        ? 38
        : 8;
  return new Date(Math.ceil((start + days * day) / 1000) * 1000).toISOString();
}

export async function prepareRecoveryPublication(request: Request, external: AbortSignal) {
  const { approval, privateKey, pointId, startedAt, reader, write, audit, verifyNew, record } = request;
  const { edition } = requireAcceptance(approval);
  uuid(pointId);
  ensure(privateKey.type === 'private' && time(startedAt) <= Date.now());
  const verificationKey = createPublicKey(privateKey);
  ensure(keyId(verificationKey) === edition.publisherKeySha256);
  const catalogId = recoveryCatalogId(edition);
  const refresh = async (signal: AbortSignal) =>
    loadRecoveryCatalog(
      reader,
      {
        catalogId,
        verificationKey,
        timeZone: edition.timeZone,
        anchors: await audit.anchors(signal),
      },
      signal,
    );
  const prefix = 'recovery/' + pointId + '/';
  ensure(!(await audit.inspect(pointId, external)));
  const previous = await refresh(external);
  retentionCounts(previous);
  ensure(![...previous.versions.keys()].some((key) => key.startsWith(prefix)));
  ensure(previous.totalBytes <= approval.capacityBytes - approval.runBudgetBytes);
  const retainUntil = requestedProtection(startedAt, edition.timeZone);
  const protection = await prepareOriginalProtection(
    { approval, privateKey, reader, catalog: previous, retainUntil },
    external,
  );
  let reserved = 0,
    dispatched = false,
    entered = false,
    verified = false;
  const consume = (bytes: number) => {
    requireAcceptance(approval);
    natural(bytes, 1);
    ensure(bytes <= approval.runBudgetBytes - reserved);
    reserved += bytes;
  };
  const budgeted = (vault: Vault): Vault =>
    Object.freeze({
      async publishEncryptedFile(input: Parameters<Vault['publishEncryptedFile']>[0], signal: AbortSignal) {
        ensure(!entered && input.key.startsWith(prefix));
        const info = await stat(input.path);
        ensure(info.isFile());
        consume(info.size);
        return vault.publishEncryptedFile(input, signal);
      },
    });
  async function beforeRelease(proof: object, lease: RecoveryBackupLease) {
    const { signal } = lease;
    requireAcceptance(approval);
    ensure(!entered && lease.businessId === edition.businessId);
    entered = true;
    const material = verifiedPublicationMaterial(proof),
      { header } = material;
    ensure(
      header.pointId === pointId &&
        header.startedAt === startedAt &&
        header.businessId === edition.businessId &&
        header.appReleaseId === edition.appReleaseId &&
        header.sourceSchemaVersion === edition.sourceSchemaVersion &&
        header.migrationRegistrySha256 === edition.migrationRegistrySha256 &&
        material.referenceDirectoryId === edition.referenceDirectoryId &&
        material.recipientSha256 === edition.recipientSha256 &&
        material.softwareKeySha256 === edition.softwareKeySha256 &&
        material.applicationImageDigest === edition.applicationImageDigest &&
        material.workerImageDigest === edition.workerImageDigest &&
        material.retainUntil >= retainUntil,
    );
    ensure(time(material.snapshotAt) >= time(startedAt) && time(material.snapshotAt) <= Date.now());
    const prior = await refresh(signal);
    ensure(prior.last?.receipt.sha256 === previous.last?.receipt.sha256);
    const index =
      JSON.stringify({ profile: 'crest.recovery-dependencies.v1', pointId, items: material.items }) + '\n';
    consume(Buffer.byteLength(index));
    ensure(prior.totalBytes <= approval.capacityBytes - Buffer.byteLength(index) - 65536);
    const indexKey = prefix + 'dependencies.json',
      markerKey = prefix + 'complete.json';
    ensure(!prior.versions.has(indexKey) && !prior.versions.has(markerKey));
    const newKeys = new Set<string>();
    await mapBounded(
      material.items,
      async ({ artifact }) => {
        const listed = prior.versions.get(artifact.key);
        ensure(
          listed?.versionId === artifact.versionId &&
            listed.byteSize === artifact.byteSize &&
            artifact.retainUntil >= material.retainUntil,
        );
        if (artifact.key.startsWith(prefix)) {
          newKeys.add(artifact.key);
          await verifyNew(artifact, signal);
        } else await reader.protectedVersion(artifact, material.retainUntil, signal);
      },
      3,
    );
    for (const key of prior.versions.keys()) if (key.startsWith(prefix)) ensure(newKeys.has(key));
    requireAcceptance(approval);
    await lease.assertHeld();
    await record('dependency-intent', { sha256: sha(index), byteSize: Buffer.byteLength(index) });
    const dependencies = await write(indexKey, index, material.retainUntil, signal);
    const body: PublishedPoint = Object.freeze({
      profile: 'crest.complete-recovery-point.v1',
      pointId,
      catalogId,
      publisherKeySha256: edition.publisherKeySha256,
      recipientSha256: edition.recipientSha256,
      editionSha256: sha(JSON.stringify(edition)),
      snapshotId: material.snapshotId,
      snapshotAt: material.snapshotAt,
      completedAt: new Date().toISOString(),
      retainUntil: material.retainUntil,
      previous: prior.last?.receipt.sha256 ?? null,
      objects: material.objects,
      quarantined: material.quarantined,
      artifacts: material.items.length,
      approvalSha256: sha(JSON.stringify(approval)),
      drillAt: approval.drillAt,
      drillReportSha256: approval.reports.completeRestore,
      manifest: material.manifest,
      manifestPlaintext: material.manifestPlaintext,
      dependencies,
    });
    const signature = sign(null, Buffer.from(JSON.stringify(body)), privateKey).toString('base64url');
    const marker = JSON.stringify({ body, signature }) + '\n';
    readDependencies(index, readPoint(marker, catalogId, verificationKey));
    ensure(!prior.last || prior.last.point.completedAt < body.completedAt);
    consume(Buffer.byteLength(marker));
    await record('marker-intent', { sha256: sha(marker), byteSize: Buffer.byteLength(marker) });
    await lease.assertHeld();
    requireAcceptance(approval);
    signal.throwIfAborted();
    dispatched = true;
    const receipt = await write(markerKey, marker, body.retainUntil, signal);
    digest(receipt.sha256);
    ensure(receipt.sha256 === sha(marker));
    const catalog = await refresh(signal);
    ensure(
      catalog.last?.receipt.versionId === receipt.versionId && catalog.last.receipt.sha256 === receipt.sha256,
    );
    await openRecoveryPoint(reader, catalog, pointId, signal);
    retentionCounts(catalog);
    await record('verified', { sha256: receipt.sha256, byteSize: receipt.byteSize });
    await lease.assertHeld();
    verified = true;
  }
  // Re-read after database capture has closed, not from in-process receipts.
  async function finish(signal: AbortSignal) {
    ensure(verified && dispatched);
    const catalog = await refresh(signal);
    ensure(catalog.last?.point.pointId === pointId);
    const selected = await openRecoveryPoint(reader, catalog, pointId, signal);
    return audit.complete({ pointId, startedAt }, selected, catalog, approval, signal);
  }
  return Object.freeze({
    budgeted,
    retainUntil,
    protection,
    beforeRelease,
    finish,
    markerAttempted: () => dispatched,
  });
}

export async function reconcilePublishedPoint(
  input: Readonly<{
    reader: CatalogReader;
    approval: PublicationAcceptance;
    verificationKey: KeyObject;
    audit: Audit;
    pointId: string;
    startedAt: string;
    expectedMarkerSha256: string;
  }>,
  signal: AbortSignal,
) {
  const { reader, approval, verificationKey, audit, pointId, startedAt, expectedMarkerSha256 } = input;
  uuid(pointId);
  time(startedAt);
  digest(expectedMarkerSha256);
  const { edition } = requireAcceptance(approval);
  ensure(keyId(verificationKey) === edition.publisherKeySha256);
  const previous = await audit.inspect(pointId, signal);
  ensure(!previous || previous.state === 'uncertain' || previous.state === 'success');
  const catalog = await loadRecoveryCatalog(
    reader,
    {
      catalogId: recoveryCatalogId(edition),
      verificationKey,
      timeZone: edition.timeZone,
      anchors: await audit.anchors(signal),
    },
    signal,
  );
  const entry = catalog.entries.find((row) => row.point.pointId === pointId);
  ensure(entry && entry.receipt.sha256 === expectedMarkerSha256 && entry.point.snapshotAt >= startedAt);
  const selected = await openRecoveryPoint(reader, catalog, pointId, signal);
  if (previous?.state === 'success') return Object.freeze({ pointId, alreadyRecorded: true as const });
  return audit.complete(
    {
      pointId,
      startedAt: previous ? new Date().toISOString() : startedAt,
      ...(previous ? { previousResultId: previous.id } : {}),
    },
    selected,
    catalog,
    approval,
    signal,
  );
}
