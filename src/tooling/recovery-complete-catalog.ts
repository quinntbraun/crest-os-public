import { isDeepStrictEqual } from 'node:util';
import type { KeyObject } from 'node:crypto';
import {
  day,
  digest,
  ensure,
  fields,
  keyId,
  natural,
  sha,
  time,
  uuid,
  verifySignedBody,
} from './recovery-publication-approval.ts';
import type { CatalogReader, VaultVersion } from './recovery-publication-vault.ts';
import { checkReceipt } from './recovery-publication-vault.ts';
import type { RecoveryVaultArtifact as Receipt } from './recovery-vault.ts';
import { parseDependencyIndex } from './recovery-json.ts';
import { planRecoveryRetention } from './recovery-retention-policy.ts';

export type PointDependency = Readonly<{
  kind: 'application' | 'original' | 'quarantine' | 'database' | 'manifest' | 'configuration' | 'roles';
  artifact: Receipt;
  // Deterministic, private-key-derived tag of scoped original identity.
  // Only ciphertext identifiers are allowed in this index.
  tag: string | null;
}>;
export type PublishedPoint = Readonly<{
  profile: 'crest.complete-recovery-point.v1';
  pointId: string;
  catalogId: string;
  publisherKeySha256: string;
  recipientSha256: string;
  editionSha256: string;
  snapshotId: string;
  snapshotAt: string;
  completedAt: string;
  retainUntil: string;
  previous: string | null;
  objects: number;
  quarantined: number;
  artifacts: number;
  approvalSha256: string;
  drillAt: string;
  drillReportSha256: string;
  manifest: Receipt;
  manifestPlaintext: Readonly<{ byteSize: number; sha256: string }>;
  dependencies: Receipt;
}>;
export type CatalogEntry = Readonly<{ point: PublishedPoint; receipt: Receipt }>;
export type Anchor = Readonly<{
  pointId: string;
  versionId: string;
  sha256: string;
  byteSize: number;
  retainUntil: string;
}>;
const approved = new WeakSet<object>();
const selection = new WeakSet<object>();
const purposes = new Set([
  'database',
  'roles',
  'original',
  'quarantine',
  'application',
  'configuration',
  'manifest',
]);
export function candidateSource(point: PublishedPoint) {
  return JSON.stringify({
    profile: 'crest.verified-recovery-run-candidate.v1',
    pointId: point.pointId,
    snapshotId: point.snapshotId,
    manifest: point.manifest,
    manifestPlaintext: point.manifestPlaintext,
    completeBackup: false,
  });
}
export function readPoint(source: string, catalogId: string, verificationKey: KeyObject) {
  const p = verifySignedBody(source, 'crest.complete-recovery-point.v1', verificationKey);
  fields(p, [
    'profile',
    'pointId',
    'catalogId',
    'publisherKeySha256',
    'recipientSha256',
    'editionSha256',
    'snapshotId',
    'snapshotAt',
    'completedAt',
    'retainUntil',
    'previous',
    'objects',
    'quarantined',
    'artifacts',
    'approvalSha256',
    'drillAt',
    'drillReportSha256',
    'manifest',
    'manifestPlaintext',
    'dependencies',
  ]);
  uuid(p.pointId);
  digest(p.catalogId);
  digest(p.recipientSha256);
  digest(p.editionSha256);
  digest(p.approvalSha256);
  digest(p.drillReportSha256);
  ensure(p.catalogId === catalogId && p.publisherKeySha256 === keyId(verificationKey));
  if (p.previous !== null) digest(p.previous);
  ensure(
    typeof p.snapshotId === 'string' && /^[a-fA-F0-9]{8}-[a-fA-F0-9]{8}-[0-9]{1,32}$/.test(p.snapshotId),
  );
  ensure(
    time(p.drillAt) <= time(p.completedAt) &&
      time(p.snapshotAt) <= time(p.completedAt) &&
      time(p.completedAt) < time(p.retainUntil),
  );
  ensure(time(p.retainUntil) >= time(p.snapshotAt) + 7 * day);
  natural(p.objects, 0, 100000);
  natural(p.quarantined, 0, 100000);
  natural(p.artifacts, p.objects + p.quarantined + 6, 120000);
  checkReceipt(p.manifest);
  checkReceipt(p.dependencies, 'metadata');
  fields(p.manifestPlaintext, ['byteSize', 'sha256']);
  natural(p.manifestPlaintext.byteSize, 1, 1048576);
  digest(p.manifestPlaintext.sha256);
  ensure(
    p.manifest.key.startsWith('recovery/' + p.pointId + '/artifacts/') &&
      p.dependencies.key === 'recovery/' + p.pointId + '/dependencies.json',
  );
  ensure(
    time(p.manifest.retainUntil) >= time(p.retainUntil) &&
      time(p.dependencies.retainUntil) >= time(p.retainUntil),
  );
  return p as PublishedPoint;
}

function listed(versions: ReadonlyMap<string, VaultVersion>, receipt: Receipt) {
  const item = versions.get(receipt.key);
  ensure(item && item.versionId === receipt.versionId && item.byteSize === receipt.byteSize);
}

export function readDependencies(text: string, point: PublishedPoint) {
  ensure(sha(text) === point.dependencies.sha256 && Buffer.byteLength(text) === point.dependencies.byteSize);
  const value = parseDependencyIndex(text);
  fields(value, ['profile', 'pointId', 'items']);
  ensure(
    value.profile === 'crest.recovery-dependencies.v1' &&
      value.pointId === point.pointId &&
      Array.isArray(value.items) &&
      value.items.length === point.artifacts,
  );
  const ids = new Map<string, PointDependency>(),
    tags = new Set<string>(),
    counts = new Map<string, number>();
  for (const item of value.items) {
    fields(item, ['artifact', 'kind', 'tag']);
    const { artifact, kind, tag } = item;
    checkReceipt(artifact);
    ensure(
      typeof kind === 'string' &&
        purposes.has(kind) &&
        !ids.has(artifact.key) &&
        time(artifact.retainUntil) >= time(point.retainUntil),
    );
    if (kind === 'original' || kind === 'quarantine') {
      digest(tag);
      ensure(!tags.has(tag));
      tags.add(tag);
    } else {
      ensure(tag === null);
      if (kind !== 'application')
        ensure(artifact.key.startsWith('recovery/' + point.pointId + '/artifacts/'));
    }
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    ids.set(artifact.key, item as PointDependency);
  }
  const root = ids.get(point.manifest.key);
  ensure(root?.kind === 'manifest' && isDeepStrictEqual(root.artifact, point.manifest));
  ensure(
    (counts.get('original') ?? 0) === point.objects && (counts.get('quarantine') ?? 0) === point.quarantined,
  );
  ensure(
    counts.get('database') === 1 &&
      counts.get('roles') === 1 &&
      counts.get('configuration') === 1 &&
      (counts.get('manifest') ?? 0) >= 2 &&
      (counts.get('application') ?? 0) > 0,
  );
  return Object.freeze([...ids.values()]);
}

// Use bounded, settling workers. A failed check does not leave detached reads
// using credentials after their caller has closed the clients.
export async function mapBounded<T, R>(items: readonly T[], read: (item: T) => Promise<R>, parallel = 6) {
  natural(parallel, 1, 16);
  const result = new Array<R>(items.length);
  let next = 0,
    failed = false;
  const work = async () => {
    while (!failed && next < items.length) {
      const i = next++;
      try {
        result[i] = await read(items[i]!);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  const jobs = await Promise.allSettled(Array.from({ length: Math.min(items.length, parallel) }, work));
  for (const job of jobs) if (job.status === 'rejected') throw job.reason;
  return result;
}

export async function loadRecoveryCatalog(
  reader: CatalogReader,
  input: Readonly<{
    catalogId: string;
    verificationKey: KeyObject;
    timeZone: string;
    anchors: readonly Anchor[];
  }>,
  signal: AbortSignal,
) {
  digest(input.catalogId);
  keyId(input.verificationKey);
  const { versions, totalBytes } = await reader.list(signal);
  const keys = [...versions.values()].filter((row) => row.key.endsWith('/complete.json'));
  ensure(keys.length <= 10000);
  const entries = await mapBounded(keys, async (key) => {
    const { source, receipt } = await reader.read(key, signal);
    const point = readPoint(source, input.catalogId, input.verificationKey);
    ensure(
      key.key === 'recovery/' + point.pointId + '/complete.json' &&
        time(receipt.retainUntil) >= time(point.retainUntil),
    );
    return Object.freeze({ point, receipt });
  });
  entries.sort((a, b) => time(a.point.completedAt) - time(b.point.completedAt));
  const byId = new Map(entries.map((entry) => [entry.point.pointId, entry]));
  ensure(byId.size === entries.length);
  const now = new Date().toISOString();
  let last: CatalogEntry | undefined;
  for (const entry of entries) {
    const { point } = entry;
    ensure(point.completedAt <= now);
    // A fresh vault has no predecessor. Only expired prefixes may be
    // collected, by a separate administrator. No split chain is accepted.
    if (last) ensure(point.previous === last.receipt.sha256 && point.completedAt > last.point.completedAt);
    last = entry;
  }
  for (const known of input.anchors) {
    const entry = byId.get(known.pointId);
    if (!entry && time(known.retainUntil) <= time(now)) continue;
    ensure(
      entry &&
        entry.receipt.sha256 === known.sha256 &&
        entry.receipt.versionId === known.versionId &&
        entry.receipt.byteSize === known.byteSize &&
        entry.receipt.retainUntil >= known.retainUntil,
    );
  }
  const plan = planRecoveryRetention({
    now,
    timeZone: input.timeZone,
    points: entries.map(({ point, receipt }) => ({
      pointId: point.pointId,
      snapshotAt: point.snapshotAt,
      completedAt: point.completedAt,
      retainUntil: receipt.retainUntil,
    })),
  });
  const required = new Set(plan.points.filter((p) => p.currentlyRequired).map((p) => p.pointId));
  for (const entry of entries) {
    if (entry.receipt.retainUntil > now || required.has(entry.point.pointId)) {
      listed(versions, entry.point.dependencies);
      listed(versions, entry.point.manifest);
    }
    approved.add(entry);
  }
  const result = Object.freeze({ entries: Object.freeze(entries), last, plan, totalBytes, versions });
  approved.add(result);
  return result;
}
export type RecoveryCatalog = Awaited<ReturnType<typeof loadRecoveryCatalog>>;
export function requireCatalog(catalog: RecoveryCatalog) {
  ensure(approved.has(catalog));
}
export async function pointDependencies(reader: CatalogReader, entry: CatalogEntry, signal: AbortSignal) {
  ensure(approved.has(entry));
  const { point } = entry;
  const { source, receipt } = await reader.read(point.dependencies, signal);
  ensure(receipt.retainUntil >= point.dependencies.retainUntil);
  return { items: readDependencies(source, point), receipt };
}

export async function openRecoveryPoint(
  reader: CatalogReader,
  catalog: RecoveryCatalog,
  pointId: string,
  signal: AbortSignal,
) {
  requireCatalog(catalog);
  const entry = catalog.entries.find((row) => row.point.pointId === pointId);
  ensure(entry && time(entry.receipt.retainUntil) > Date.now());
  const { items, receipt } = await pointDependencies(reader, entry, signal);
  ensure(receipt.retainUntil >= entry.receipt.retainUntil);
  await mapBounded(items, async ({ artifact }) => {
    listed(catalog.versions, artifact);
    await reader.protectedVersion(artifact, entry.receipt.retainUntil, signal);
  });
  const point = entry.point;
  const result = Object.freeze({ point, candidateSource: candidateSource(point), items, retainUntil:entry.receipt.retainUntil });
  selection.add(result);
  return result;
}
export type SelectedRecoveryPoint = Awaited<ReturnType<typeof openRecoveryPoint>>;
export function requireRecoveryPoint(value: SelectedRecoveryPoint) {
  ensure(selection.has(value));
  return value;
}

export function retentionCounts(catalog: RecoveryCatalog) {
  requireCatalog(catalog);
  const now = time(catalog.plan.evaluatedAt),
    byId = new Map(catalog.entries.map((entry) => [entry.point.pointId, entry]));
  const daily = new Set<string>(),
    monthly = new Set<string>();
  for (const need of catalog.plan.points) {
    if (!need.currentlyRequired) continue;
    ensure(!need.existingLockInsufficient && !need.existingLockExpired);
    for (const reason of need.designations) {
      if (reason.kind === 'daily') daily.add(need.pointId);
      else monthly.add(need.pointId);
    }
  }
  const intraday = [...byId.values()].filter(
    ({ point }) =>
      time(point.snapshotAt) + 7 * day > now && !daily.has(point.pointId) && !monthly.has(point.pointId),
  ).length;
  return Object.freeze({ daily: daily.size, monthly: monthly.size, intraday });
}
