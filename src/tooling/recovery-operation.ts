// Deliberately separate from the historical candidate command. No CLI
// argument can turn a prior candidate into a successful operational run.
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRecoveryAttempt } from './recovery-attempt.ts';
import { createR2RecoveryPrimaryStore } from './recovery-primary-store.ts';
import { createPinnedSharedSoftwareRecoveryRun } from './recovery-shared-software-command.ts';
import { createRecoveryMonitorAttempt, signalVerifiedRecovery } from './recovery-monitor.ts';
import { ensure, fields, recoveryCatalogId, time, uuid } from './recovery-publication-approval.ts';
import { prepareRecoveryPublication, reconcilePublishedPoint } from './recovery-publication.ts';
import { publicationProfile } from './recovery-operational-profile.ts';
import type { OperationalProfile } from './recovery-operational-profile.ts';
import { latestRecoveryBackupSlot } from './recovery-protection-policy.ts';
import { loadRecoveryCatalog, openRecoveryPoint, retentionCounts } from './recovery-complete-catalog.ts';
import { readPrivateToolText } from './private-tool-files.ts';
import { parseRecoveryJson } from './recovery-json.ts';

type Stage = 'slot' | 'intent' | 'acceptance' | 'vault' | 'capture' | 'mirror' | 'heartbeat' | 'cleanup';
export class OperationalRecoveryError extends Error {
  readonly stage: Stage;
  constructor(stage: Stage) {
    super('OPERATIONAL_RECOVERY_REVIEW_REQUIRED');
    this.stage = stage;
  }
}
export async function reserveOperationalRecord(directory: string, name: string, value: unknown) {
  const data = Buffer.from(JSON.stringify(value) + '\n');
  ensure(data.length > 0 && data.length <= 16384);
  const file = await open(
    join(directory, name),
    constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW,
    0o600,
  );
  try {
    await file.writeFile(data);
    await file.sync();
  } finally {
    await file.close();
  }
  const root = await open(directory, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  try {
    await root.sync();
  } finally {
    await root.close();
  }
}
const instant = () => new Date().toISOString();

export async function inspectOperationalVault(profile: OperationalProfile, signal: AbortSignal) {
  const vault = profile.openVault();
  try {
    const catalog = await loadRecoveryCatalog(
      vault.reader,
      {
        catalogId: recoveryCatalogId(profile.edition),
        verificationKey: profile.publisher,
        timeZone: profile.edition.timeZone,
        anchors: await profile.audit.anchors(signal),
      },
      signal,
    );
    if (catalog.last) await openRecoveryPoint(vault.reader, catalog, catalog.last.point.pointId, signal);
    return {
      latest: catalog.last?.point.snapshotAt ?? null,
      points: catalog.entries.length,
      retained: retentionCounts(catalog),
      bytes: catalog.totalBytes,
      missingBoundaries: catalog.plan.missingBoundaryCount,
    };
  } finally {
    vault.close();
  }
}

async function capture(
  profile: OperationalProfile,
  startedAt: string,
  pointId: string,
  signal: AbortSignal,
  vault: ReturnType<OperationalProfile['openVault']>,
  publication: Awaited<ReturnType<typeof prepareRecoveryPublication>>,
) {
  const { primary, edition, inputs } = profile;
  const close: (() => void)[] = [];
  const attempt = await createRecoveryAttempt(primary.stateDirectory, {
    formatVersion: 1,
    pointId,
    startedAt,
    businessId: edition.businessId,
    appReleaseId: edition.appReleaseId,
    migrationRegistrySha256: edition.migrationRegistrySha256,
    sourceSchemaVersion: edition.sourceSchemaVersion,
  });
  try {
    const load = (domain: keyof typeof primary.sources) => {
      const handle = createR2RecoveryPrimaryStore(primary.sources[domain], domain);
      close.push(handle.close);
      return handle.store;
    };
    const sources = {
      expense_receipt: load('expense_receipt'),
      supplier_document: load('supplier_document'),
      condition_photo: load('condition_photo'),
    };
    const software = await createPinnedSharedSoftwareRecoveryRun(primary, signal);
    close.push(software.close);
    const client = profile.backup();
    client.on('error', () => {});
    try {
      signal.throwIfAborted();
      await client.connect();
      signal.throwIfAborted();
      await software.run(
        { ...inputs, client, retainUntil: publication.retainUntil },
        {
          attempt,
          sources,
          vault: publication.budgeted(vault.vault),
          protection: publication.protection,
          beforeRelease: publication.beforeRelease,
        },
        signal,
      );
    } finally {
      await client.end();
    }
  } finally {
    for (const release of close.reverse()) release();
    await attempt.close();
  }
}

async function run(profile: OperationalProfile, slot: string | null, external: AbortSignal) {
  const signal = AbortSignal.any([external, AbortSignal.timeout(250 * 60000)]);
  const { primary } = profile;
  const startedAt = instant(),
    pointId = randomUUID(),
    directory = primary.stateDirectory;
  const base = 'operational-' + pointId;
  const start = { slot, pointId, startedAt };
  let stage: Stage = 'slot',
    committed = false,
    intended = false;
  let publication: Awaited<ReturnType<typeof prepareRecoveryPublication>> | undefined;
  const monitor = createRecoveryMonitorAttempt(primary.monitorPingUrl, { runId: pointId, startedAt });
  try {
    if (slot) {
      ensure(slot === latestRecoveryBackupSlot(startedAt));
      const name = 'operational-slot-' + String(time(slot)) + '.json';
      try {
        await reserveOperationalRecord(directory, name, { profile: 'crest.operational-slot.v1', ...start });
      } catch (error) {
        if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'EEXIST') throw error;
        const existing = parseRecoveryJson(
          await readPrivateToolText(join(directory, name), 16384, signal),
          16384,
        );
        fields(existing, ['profile', 'pointId', 'slot', 'startedAt']);
        ensure(existing.profile === 'crest.operational-slot.v1' && existing.slot === slot);
        uuid(existing.pointId);
        const terminal = parseRecoveryJson(
          await readPrivateToolText(
            join(directory, 'operational-' + existing.pointId + '.finished.json'),
            16384,
            signal,
          ),
          16384,
        );
        ensure(
          terminal &&
            typeof terminal === 'object' &&
            'pointId' in terminal &&
            terminal.pointId === existing.pointId &&
            'state' in terminal &&
            terminal.state === 'verified',
        );
        return { state: 'already_recorded' as const, slot };
      }
    }
    stage = 'intent';
    await reserveOperationalRecord(directory, base + '.started.json', {
      profile: 'crest.operational-start.v1',
      ...start,
    });
    intended = true;
    // The independent monitor observes an attempt, never a fabricated success.
    try {
      await monitor.start(signal);
    } catch {
      /* capture is still needed */
    }
    stage = 'acceptance';
    const { acceptance, privateKey } = await profile.keys(signal);
    stage = 'vault';
    const vault = profile.openVault();
    try {
      publication = await prepareRecoveryPublication(
        {
          approval: acceptance,
          privateKey,
          pointId,
          startedAt,
          reader: vault.reader,
          write: vault.write,
          audit: profile.audit,
          verifyNew: vault.verifyNew,
          record: async (event, evidence) =>
            reserveOperationalRecord(directory, base + '.' + event + '.json', {
              pointId,
              startedAt,
              event,
              ...evidence,
            }),
        },
        signal,
      );
      stage = 'capture';
      await capture(profile, startedAt, pointId, signal, vault, publication);
      stage = 'mirror';
      const confirmed = await publication.finish(signal);
      committed = true;
      stage = 'heartbeat';
      await signalVerifiedRecovery(monitor, confirmed, signal);
    } finally {
      vault.close();
    }
    stage = 'cleanup';
    await reserveOperationalRecord(directory, base + '.finished.json', {
      ...start,
      finishedAt: instant(),
      state: 'verified',
      completeBackup: true,
    });
    return Object.freeze({ state: 'verified' as const, slot, pointId, completeBackup: true as const });
  } catch {
    const failedAt = instant();
    if (intended) {
      const uncertain = !!publication?.markerAttempted();
      const reason = uncertain
        ? 'OUTCOME_UNKNOWN'
        : external.aborted
          ? 'CANCELLED'
          : signal.aborted
            ? 'DEADLINE'
            : stage === 'vault'
              ? 'VAULT_FAILED'
              : stage === 'capture'
                ? 'CAPTURE_FAILED'
                : 'VERIFICATION_FAILED';
      const alert = async () => {
        await reserveOperationalRecord(directory, base + '.alert-intent.json', { pointId, failedAt });
        const result = await profile.mail.failure(pointId, failedAt, AbortSignal.timeout(10000));
        await reserveOperationalRecord(directory, base + '.alert-result.json', {
          pointId,
          acknowledged: result.acknowledged,
          id: result.id,
        });
      };
      const mirror = async () => {
        if (committed) return;
        const exists = await profile.audit.inspect(pointId, AbortSignal.timeout(10000));
        if (!exists) await profile.audit.failure({ pointId, startedAt }, reason, AbortSignal.timeout(15000));
      };
      const outcomes = await Promise.allSettled([
        mirror(),
        alert(),
        ...(committed
          ? []
          : [
              monitor.fail(
                {
                  category: external.aborted
                    ? 'cancelled'
                    : signal.aborted
                      ? 'deadline'
                      : stage === 'capture'
                        ? 'capture'
                        : 'verification',
                  failedAt,
                },
                AbortSignal.timeout(10000),
              ),
            ]),
      ]);
      await reserveOperationalRecord(directory, base + '.finished.json', {
        ...start,
        finishedAt: instant(),
        state: committed ? 'confirmation_review_required' : uncertain ? 'uncertain' : 'failed',
        stage,
        delivery: outcomes.map((outcome) => outcome.status),
        completeBackup: committed,
      }).catch(() => {});
    }
    throw new OperationalRecoveryError(stage);
  }
}

async function reconcile(profile: OperationalProfile, pointId: string, signal: AbortSignal) {
  uuid(pointId);
  const source = await readPrivateToolText(
    join(profile.primary.stateDirectory, 'operational-' + pointId + '.marker-intent.json'),
    16384,
    signal,
  );
  const log = parseRecoveryJson(source, 16384);
  fields(log, ['pointId', 'startedAt', 'event', 'sha256', 'byteSize']);
  ensure(
    log.pointId === pointId &&
      log.event === 'marker-intent' &&
      typeof log.sha256 === 'string' &&
      typeof log.startedAt === 'string',
  );
  const { acceptance } = await profile.keys(signal);
  const vault = profile.openVault();
  try {
    const result = await reconcilePublishedPoint(
      {
        reader: vault.reader,
        approval: acceptance,
        verificationKey: profile.publisher,
        audit: profile.audit,
        pointId,
        startedAt: log.startedAt,
        expectedMarkerSha256: log.sha256,
      },
      signal,
    );
    // Never send a second or belated healthy ping for an old point.
    return { state: 'reconciled' as const, pointId: result.pointId };
  } finally {
    vault.close();
  }
}

export async function recoveryOperation(args: readonly string[], signal: AbortSignal) {
  const [action, file, pointId] = args;
  ensure(
    file &&
      action &&
      ['edition', 'verify', 'slot', 'capture', 'reconcile'].includes(action) &&
      args.length === (action === 'reconcile' ? 3 : 2),
  );
  const profile = await publicationProfile(file, signal);
  if (action === 'edition')
    return { edition: profile.edition, catalogId: recoveryCatalogId(profile.edition) };
  if (action === 'verify') return inspectOperationalVault(profile, signal);
  if (action === 'reconcile') return reconcile(profile, pointId!, signal);
  return run(profile, action === 'slot' ? latestRecoveryBackupSlot(instant()) : null, signal);
}
