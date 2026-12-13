import type { OriginalProtection } from './recovery-original-protection.ts';
import { recoverySourceProfileMatches } from './recovery-source-profile.ts';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import type {
  createRecoveryPrimaryStore,
  RecoveryPrimaryDomain,
  RecoveryPrimaryObject,
} from './recovery-primary-store.ts';
import type {
  captureRecoveryOriginalInventory,
  RecoveryOriginalObject,
} from './recovery-original-inventory.ts';
import type { createRecoveryFileEncryption } from './recovery-database-capture.ts';
import type { createRecoveryAttempt } from './recovery-attempt.ts';
import type { createRecoveryVault, RecoveryVaultArtifact } from './recovery-vault.ts';
import { verifiedHeldOwnerOriginalContext } from './held-owner-original-context.ts';
import { verifiedPeriodClosing168OriginalIndex } from './period-closing-original-index.ts';

type Inventory = ReturnType<Awaited<ReturnType<typeof captureRecoveryOriginalInventory>>['forRecoveryTools']>;
type Attempt = Awaited<ReturnType<typeof createRecoveryAttempt>>;
export class RecoveryRetainedArchiveError extends Error {
  constructor() {
    super('RECOVERY_RETAINED_ARCHIVE_REVIEW_REQUIRED');
    this.name = 'RecoveryRetainedArchiveError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new RecoveryRetainedArchiveError();
}
type CandidateArchive = Readonly<{
  kind: 'ownerCustody' | 'ownerFunding' | 'ownerOpening' | 'ownerMoney' | 'workspace167' | 'periodClosing168';
  capture: unknown;
  pointId: string;
  snapshotId: string;
  domain: RecoveryPrimaryDomain;
  entries: readonly Readonly<{
    source: RecoveryPrimaryObject &
      Readonly<{ sha256: string; versionId: string | null; observedAt: string }>;
    retention: string;
    publishedSource: RecoveryOriginalObject | null;
    artifact: RecoveryVaultArtifact;
  }>[];
}>;
const candidateArchives = new WeakMap<object, CandidateArchive>();
export function verifiedOwnerCustodyRetainedArchive(value: unknown) {
  const result = value && typeof value === 'object' ? candidateArchives.get(value) : undefined;
  require(result && result.kind === 'ownerCustody');
  return result;
}
export function verifiedOwnerFundingRetainedArchive(value: unknown) {
  const result = value && typeof value === 'object' ? candidateArchives.get(value) : undefined;
  require(result && result.kind === 'ownerFunding');
  return result;
}

// Captures a dedicated primary bucket, not just Available attachment rows.
// Unreferenced/staging bytes remain quarantine evidence and never become a
// published attachment or a claimed database-snapshot fact.
export async function captureRecoveryRetainedArchive(
  input: Readonly<{
    inventory: Inventory;
    workspace: string;
    recipient: string;
    retainUntil: string;
    pointRetainUntil?: string;
    protection?: OriginalProtection;
    candidateCapture?: unknown;
  }>,
  ports: Readonly<{
    source: ReturnType<typeof createRecoveryPrimaryStore>;
    encrypt: ReturnType<typeof createRecoveryFileEncryption>;
    attempt: Pick<Attempt, 'view' | 'publish'>;
    vault: Pick<ReturnType<typeof createRecoveryVault>, 'publishEncryptedFile'>;
  }>,
  signal: AbortSignal,
) {
  try {
    signal.throwIfAborted();
    const inventory = input.inventory,
      candidateCapture = input.candidateCapture,
      state = ports.attempt.view(),
      until = Date.parse(input.retainUntil),
      candidate = candidateCapture !== undefined;
    const held = candidate
      ? verifiedHeldOwnerOriginalContext(candidateCapture, inventory, state.header)
      : undefined;
    require(
      !state.reviewRequired &&
        (candidate ||
          (!inventory.heldCandidate &&
            recoverySourceProfileMatches(
              state.header.sourceSchemaVersion,
              state.header.migrationRegistrySha256,
            ))) &&
        inventory.profile === 'crest.private-original-inventory.v1' &&
        Number.isFinite(until) &&
        new Date(until).toISOString() === input.retainUntil &&
        until >= Date.now() + 7 * 86400000 &&
        until <= Date.now() + 500 * 86400000,
    );
    const catalog = (await ports.source.listRetained(signal)).forRecoveryTools(),
      wanted = inventory.objects.filter((object) => object.domain === catalog.domain),
      expected = new Map(wanted.map((object) => [object.key, object])),
      available = new Set(catalog.objects.map((object) => object.key));
    require(expected.size === wanted.length);
    for (const key of expected.keys()) require(available.has(key));
    const entries = [];
    const { protection, pointRetainUntil } = input;
    if (protection)
      require(
        !candidate &&
          state.header.sourceSchemaVersion >= 178 &&
          pointRetainUntil &&
          Date.parse(pointRetainUntil) <= until,
      );
    for (const object of catalog.objects) {
      signal.throwIfAborted();
      const known = expected.get(object.key);
      const retention = known ? ('published' as const) : ('quarantine' as const);
      const purpose = known ? ('original' as const) : ('quarantine' as const);
      if (known) require(known.byteSize === object.byteSize);
      const published = known
        ? protection?.identify(catalog.domain, object, known.sha256, purpose)
        : undefined;
      const reused = published && pointRetainUntil ? await published.prior(pointRetainUntil, signal) : null;
      if (known && reused && published) {
        published.record(reused);
        entries.push(
          Object.freeze({
            source: Object.freeze({
              ...object,
              sha256: known.sha256,
              versionId: null,
              observedAt: catalog.observedAt,
            }),
            retention,
            publishedSource: known,
            artifact: reused,
          }),
        );
        continue;
      }
      const read = (await ports.source.readObserved(object, signal)).forRecoveryTools();
      try {
        if (known)
          require(known.byteSize === read.observation.byteSize && known.sha256 === read.observation.sha256);
        const reference =
          published ?? protection?.identify(catalog.domain, object, read.observation.sha256, purpose);
        let artifact =
          !known && reference && pointRetainUntil ? await reference.prior(pointRetainUntil, signal) : null;
        if (!artifact) {
          const encrypted = (
            await ports.encrypt(
              { workspace: input.workspace, recipient: input.recipient, bytes: read.bytes },
              signal,
            )
          ).forRecoveryTools();
          try {
            require(
              encrypted.plaintext.byteSize === read.observation.byteSize &&
                encrypted.plaintext.sha256 === read.observation.sha256,
            );
            artifact = await ports.attempt.publish(
              {
                artifactId: randomUUID(),
                purpose,
                byteSize: encrypted.ciphertext.byteSize,
                sha256: encrypted.ciphertext.sha256,
                retainUntil: input.retainUntil,
              },
              encrypted.path,
              ports.vault,
              signal,
            );
          } finally {
            await unlink(encrypted.path);
          }
        }
        reference?.record(artifact);
        entries.push(
          Object.freeze({ source: read.observation, retention, publishedSource: known ?? null, artifact }),
        );
      } finally {
        read.bytes.fill(0);
      }
    }
    const stability = await ports.source.verifyStable(catalog, signal),
      evidence = Object.freeze({
        profile: protection
          ? ('crest.private-retained-bucket-archive.v2' as const)
          : ('crest.private-retained-bucket-archive.v1' as const),
        ...(candidate ? { heldCandidate: held!.kind, normalRecoveryAdmitted: false as const } : {}),
        pointId: state.header.pointId,
        snapshotId: inventory.snapshotId,
        domain: catalog.domain,
        observedAt: catalog.observedAt,
        stability,
        entries: Object.freeze(entries),
        publishedCount: expected.size,
        quarantineCount: entries.filter((entry) => entry.retention === 'quarantine').length,
        quarantineRendered: false as const,
        primaryAtomicSnapshot: false as const,
        completeBackup: false as const,
      });
    const envelope = Object.freeze({
      forRecoveryTools: () => evidence,
      toJSON(): never {
        throw new RecoveryRetainedArchiveError();
      },
    });
    if (candidate)
      candidateArchives.set(
        envelope,
        Object.freeze({
          kind: held!.kind,
          capture: candidateCapture,
          pointId: evidence.pointId,
          snapshotId: evidence.snapshotId,
          domain: evidence.domain,
          entries: evidence.entries,
        }),
      );
    return envelope;
  } catch {
    throw new RecoveryRetainedArchiveError();
  }
}

export function verifiedOwnerOpeningRetainedArchive(value: unknown) {
  const result = value && typeof value === 'object' ? candidateArchives.get(value) : undefined;
  require(result && result.kind === 'ownerOpening');
  return result;
}

export function verifiedOwnerMoneyRetainedArchive(value: unknown) {
  const result = value && typeof value === 'object' ? candidateArchives.get(value) : undefined;
  require(result && result.kind === 'ownerMoney');
  return result;
}

export function verifiedOwnerWorkspace167RetainedArchive(value: unknown) {
  const result = value && typeof value === 'object' ? candidateArchives.get(value) : undefined;
  require(result && result.kind === 'workspace167');
  return result;
}
export function verifiedPeriodClosing168RetainedArchive(value: unknown) {
  const result = value && typeof value === 'object' ? candidateArchives.get(value) : undefined;
  require(result && result.kind === 'periodClosing168');
  return result;
}
// Only authenticated index capabilities can rehydrate these archive bindings.
// Raw JSON and ordinary archive evidence never mint a restore capability.
export function periodClosing168IndexedArchives(value: unknown) {
  const facts = verifiedPeriodClosing168OriginalIndex(value);
  return Object.freeze(
    facts.archives.map((archive) => {
      const evidence = Object.freeze({
          profile: 'crest.private-retained-bucket-archive.v1' as const,
          heldCandidate: 'periodClosing168' as const,
          normalRecoveryAdmitted: false as const,
          pointId: facts.root.binding.pointId,
          snapshotId: facts.root.binding.snapshotId,
          ...archive,
          quarantineRendered: false as const,
          primaryAtomicSnapshot: false as const,
          completeBackup: false as const,
        }),
        envelope = Object.freeze({
          forRecoveryTools: () => evidence,
          toJSON(): never {
            throw new RecoveryRetainedArchiveError();
          },
        });
      candidateArchives.set(
        envelope,
        Object.freeze({
          kind: 'periodClosing168',
          capture: value,
          pointId: evidence.pointId,
          snapshotId: evidence.snapshotId,
          domain: archive.domain as RecoveryPrimaryDomain,
          entries: archive.entries,
        }),
      );
      return envelope;
    }),
  );
}
