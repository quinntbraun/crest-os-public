// Can run on an independent machine without the application, database,
// writer credentials, source data, signing key or age private identity.
import { lstat, readdir } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { S3Client, PutObjectRetentionCommand } from '@aws-sdk/client-s3';
import type { RecoveryVaultArtifact } from './recovery-vault.ts';
import { readPrivateToolText } from './private-tool-files.ts';
import { parseRecoveryJson } from './recovery-json.ts';
import { createRecoveryAlertDispatcher } from './recovery-alert-dispatch.ts';
import { createResendRecoveryAlertDelivery } from './recovery-alert-resend.ts';
import { readPublicationKey } from './recovery-operational-profile.ts';
import { reserveOperationalRecord } from './recovery-operation.ts';
import { day, digest, ensure, fields, natural, sha, time, uuid } from './recovery-publication-approval.ts';
import {
  loadRecoveryCatalog,
  mapBounded,
  pointDependencies,
  retentionCounts,
} from './recovery-complete-catalog.ts';
import type { RecoveryCatalog, Anchor } from './recovery-complete-catalog.ts';
import { createCatalogReader, objectRef } from './recovery-publication-vault.ts';
import type { CatalogReader } from './recovery-publication-vault.ts';

function keys(value: unknown): asserts value is { accessKeyId: string; secretAccessKey: string } {
  fields(value, ['accessKeyId', 'secretAccessKey']);
  for (const item of Object.values(value)) ensure(typeof item === 'string' && /^[!-~]{16,512}$/.test(item));
}
async function privateDirectory(value: unknown) {
  ensure(typeof value === 'string' && isAbsolute(value));
  const stat = await lstat(value);
  ensure(
    stat.isDirectory() &&
      !stat.isSymbolicLink() &&
      stat.uid === process.getuid!() &&
      (stat.mode & 0o077) === 0,
  );
  return value;
}

export async function independentReader(file: string, signal: AbortSignal) {
  ensure(process.platform === 'linux' && process.versions.node === '24.22.0');
  const config = parseRecoveryJson(await readPrivateToolText(file, 65536, signal), 65536);
  fields(config, [
    'profile',
    'catalogId',
    'publisherPublicFile',
    'timeZone',
    'bucket',
    'region',
    'reader',
    'stateDirectory',
  ]);
  ensure(config.profile === 'crest.independent-vault-reader.v1');
  const { catalogId, publisherPublicFile, timeZone, bucket, region, reader } = config;
  digest(catalogId);
  ensure(
    typeof publisherPublicFile === 'string' &&
      isAbsolute(publisherPublicFile) &&
      typeof timeZone === 'string',
  );
  ensure(typeof bucket === 'string' && /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket));
  ensure(typeof region === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(region));
  keys(reader);
  const verificationKey = await readPublicationKey(publisherPublicFile, signal);
  const stateDirectory = await privateDirectory(config.stateDirectory);
  const sdk = (credentials: typeof reader) =>
    new S3Client({
      region,
      credentials,
      endpoint: 'https://s3.' + region + '.backblazeb2.com',
      forcePathStyle: true,
      maxAttempts: 1,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      requestHandler: { connectionTimeout: 5000, requestTimeout: 60000, throwOnRequestTimeout: true },
      logger: { debug() {}, info() {}, warn() {}, error() {} },
    });
  const client = sdk(reader),
    storage = createCatalogReader(client, bucket);
  const observed = async (signal: AbortSignal) => {
    const names = (await readdir(stateDirectory)).filter((name) => name.endsWith('.anchor.json')).sort();
    ensure(names.length <= 10000);
    const anchors: Anchor[] = await mapBounded(names, async (name) => {
      const record = parseRecoveryJson(
        await readPrivateToolText(join(stateDirectory, name), 4096, signal),
        4096,
      );
      fields(record, ['pointId', 'versionId', 'sha256', 'byteSize', 'retainUntil']);
      uuid(record.pointId);
      digest(record.sha256);
      time(record.retainUntil);
      natural(record.byteSize, 1, 65536);
      ensure(name === record.pointId + '.anchor.json' && typeof record.versionId === 'string');
      return record as Anchor;
    });
    const catalog = await loadRecoveryCatalog(
      storage,
      { catalogId, timeZone, verificationKey, anchors },
      signal,
    );
    const known = new Set(anchors.map((entry) => entry.pointId));
    for (const { point, receipt } of catalog.entries)
      if (!known.has(point.pointId)) {
        const { versionId, sha256, byteSize, retainUntil } = receipt;
        await reserveOperationalRecord(stateDirectory, point.pointId + '.anchor.json', {
          pointId: point.pointId,
          versionId,
          sha256,
          byteSize,
          retainUntil,
        });
      }
    return catalog;
  };
  return Object.freeze({
    storage,
    observed,
    stateDirectory,
    client,
    bucket,
    admin(value: unknown) {
      keys(value);
      ensure(value.accessKeyId !== reader.accessKeyId && value.secretAccessKey !== reader.secretAccessKey);
      return sdk(value);
    },
    close: () => client.destroy(),
  });
}

export async function lastProtectedSnapshot(
  catalog: RecoveryCatalog,
  storage: CatalogReader,
  signal: AbortSignal,
) {
  retentionCounts(catalog);
  if (!catalog.last) return null;
  const entry = catalog.last;
  const { items, receipt } = await pointDependencies(storage, entry, signal);
  ensure(receipt.retainUntil >= entry.receipt.retainUntil && time(entry.receipt.retainUntil) > Date.now());
  // The signed marker records original full-byte verification. Require every
  // exact version still to be present. Periodic restores recompute the hashes.
  for (const { artifact } of items) {
    const actual = catalog.versions.get(artifact.key);
    ensure(actual && actual.versionId === artifact.versionId && actual.byteSize === artifact.byteSize);
  }
  return entry.point.snapshotAt;
}

export async function watchRecovery(file: string, signal: AbortSignal) {
  const config = parseRecoveryJson(await readPrivateToolText(file, 65536, signal), 65536);
  fields(config, ['profile', 'readerFile', 'mail', 'alertDirectory']);
  ensure(config.profile === 'crest.independent-backup-watch.v1' && typeof config.readerFile === 'string');
  const mail = createResendRecoveryAlertDelivery(
    config.mail as Parameters<typeof createResendRecoveryAlertDelivery>[0],
  );
  const directory = await privateDirectory(config.alertDirectory);
  const watcher = await independentReader(config.readerFile, signal);
  try {
    ensure(directory !== watcher.stateDirectory);
    const dispatch = createRecoveryAlertDispatcher({
      directory,
      deliver: mail.deliver,
      async readLastVerifiedCompleteSnapshot(signal) {
        return lastProtectedSnapshot(await watcher.observed(signal), watcher.storage, signal);
      },
    });
    const result = await dispatch(signal);
    ensure(result.delivery !== 'unknown');
    return { level: result.status.level, delivery: result.delivery, checkedAt: result.status.evaluatedAt };
  } catch {
    // A read failure cannot be converted into an empty catalog or a healthy
    // signal. Reserve one separate delivery per UTC day, including timeout.
    const at = new Date().toISOString();
    const name = 'catalog-' + at.slice(0, 10);
    await reserveOperationalRecord(watcher.stateDirectory, name + '.intent.json', { at });
    const receipt = await mail.catalogFailure(at, AbortSignal.timeout(10000));
    await reserveOperationalRecord(watcher.stateDirectory, name + '.response.json', receipt);
    throw Error('INDEPENDENT_CATALOG_REVIEW_REQUIRED');
  } finally {
    watcher.close();
  }
}

// Retention administration is intentionally a separate invocation and key.
// A point's marker is extended last. Refuse expired locks, shorter protection,
// blind retries, new versions and any attempt to collect or delete objects.
export async function extendRecoveryRetention(file: string, signal: AbortSignal) {
  const config = parseRecoveryJson(await readPrivateToolText(file, 65536, signal), 65536);
  fields(config, ['profile', 'readerFile', 'administrator']);
  ensure(
    config.profile === 'crest.vault-retention-administration.v1' && typeof config.readerFile === 'string',
  );
  const vault = await independentReader(config.readerFile, signal);
  let admin: S3Client | undefined;
  try {
    const catalog = await vault.observed(signal);
    const actions = catalog.plan.points.filter((p) => p.currentlyRequired && p.existingLockInsufficient);
    if (!actions.length) return { extended: 0 };
    const client = (admin = vault.admin(config.administrator));
    ensure((await client.config.maxAttempts()) === 1);
    async function extend(item: RecoveryVaultArtifact, target: string) {
      const previous = await vault.storage.protectedVersion(item, item.retainUntil, signal);
      if (time(previous) >= time(target)) return;
      const until = new Date(Math.ceil(Math.max(time(target), Date.now() + 7 * day) / 1000) * 1000);
      ensure(until.getTime() <= Date.now() + 500 * day);
      const token = sha(JSON.stringify([item.key, item.versionId, target]));
      const record = 'extension-' + token;
      await reserveOperationalRecord(vault.stateDirectory, record + '.intent.json', { target, previous });
      await client.send(
        new PutObjectRetentionCommand({
          ...objectRef(vault.bucket, item),
          Retention: { Mode: 'COMPLIANCE', RetainUntilDate: until },
        }),
        { abortSignal: signal },
      );
      const actual = await vault.storage.protectedVersion(item, until.toISOString(), signal);
      await reserveOperationalRecord(vault.stateDirectory, record + '.verified.json', { actual });
    }
    for (const plan of actions) {
      ensure(!plan.existingLockExpired);
      const entry = catalog.entries.find((p) => p.point.pointId === plan.pointId);
      ensure(entry);
      const { items, receipt } = await pointDependencies(vault.storage, entry, signal);
      const target = plan.minimumRetainUntil;
      for (const item of items) await extend(item.artifact, target);
      await extend(receipt, target);
      await extend(entry.receipt, target);
    }
    const after = await vault.observed(signal);
    retentionCounts(after);
    return { extended: actions.length };
  } finally {
    admin?.destroy();
    vault.close();
  }
}
