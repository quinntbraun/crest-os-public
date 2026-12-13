import 'server-only';
import pg from 'pg';
import { schemaMigrationLock } from '../security/schema-migration-lock.ts';
import { verifiedHostedInstall176Baseline } from './hosted-install176-baseline.ts';
import { inspectHostedInstall176Target, HostedInstall176TargetError } from './hosted-install176-target.ts';
import type { createHostedInstallCustody } from './hosted-install-custody.ts';
import type { createRecoveryVault } from './recovery-vault.ts';

export class HostedInstall176ReconciliationError extends Error {
  constructor() {
    super('HOSTED_INSTALL176_RECONCILIATION_REVIEW_REQUIRED');
    this.name = 'HostedInstall176ReconciliationError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new HostedInstall176ReconciliationError();
}
type Ports = Readonly<{
  custody: ReturnType<typeof createHostedInstallCustody>;
  reader: Pick<ReturnType<typeof createRecoveryVault>, 'verify'>;
}>;

// Dedicated read-only inspection. A fresh baseline verifies the immutable SQL
// history semantically; it never substitutes its fresh dump bytes for an old
// retained artifact. No intent, acknowledgement, retry or SQL write is issued.
export async function reconcileHostedInstall176(
  input: Readonly<{ client: pg.Client; baselineProof: unknown; targetSha256: string }>,
  ports: Ports,
  signal: AbortSignal,
) {
  const client = input?.client;
  try {
    require(
      input &&
        Object.keys(input).sort().join(',') === 'baselineProof,client,targetSha256' &&
        client instanceof pg.Client &&
        /^[a-f0-9]{64}$/.test(input.targetSha256) &&
        ports &&
        typeof ports.custody.inspect === 'function' &&
        typeof ports.reader.verify === 'function',
    );
    const request = Object.freeze({ ...input }),
      baseline = verifiedHostedInstall176Baseline(request.baselineProof),
      parameters = client as unknown as Record<string, unknown>,
      ssl = parameters.ssl;
    require(['test', 'production'].includes(process.env.CREST_ENV ?? ''));
    if (!['127.0.0.1', '::1'].includes(String(parameters.host)))
      require(
        process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0' &&
          (ssl === true ||
            (!!ssl &&
              typeof ssl === 'object' &&
              'rejectUnauthorized' in ssl &&
              ssl.rejectUnauthorized === true)) &&
          parameters.port === 5432,
      );
    signal.throwIfAborted();
    await client.query("SET statement_timeout='5s'; SET lock_timeout='2s'");
    require(
      (
        await client.query('SELECT pg_try_advisory_lock($1::integer,$2::integer) AS acquired', [
          ...schemaMigrationLock,
        ])
      ).rows[0]?.acquired === true,
    );
    const receipts = await ports.custody.inspect(request.targetSha256, signal),
      intent = receipts.intent,
      commit = receipts.commit;
    const record = (state: string, details: Readonly<Record<string, unknown>> = {}) =>
      Object.freeze({
        profile: `crest.hosted-install-reconciliation${baseline.version}.v1` as const,
        targetSha256: request.targetSha256,
        sourceCommit: baseline.software.software.manifest.release.sourceCommit,
        state,
        intentPresent: !!intent,
        acknowledgementPresent: !!commit,
        ...details,
        acknowledgementWritten: false,
        retryAuthorized: false,
        installationAuthorized: false,
        realCustomerImportAuthorized: false,
        productionReady: false,
        completeBackup: false,
      });
    if (intent) {
      if (
        intent.value.baseline.sourceCommit !== baseline.software.software.manifest.release.sourceCommit ||
        intent.value.baseline.migrationRegistrySha256 !==
          baseline.software.software.manifest.release.migrationRegistrySha256
      )
        return record('source_binding_review_required');
      for (const artifact of [
        intent.value.baseline.source,
        intent.value.baseline.application,
        intent.value.baseline.history,
      ]) {
        signal.throwIfAborted();
        const checked = await ports.reader.verify(artifact, signal);
        require(
          checked.key === artifact.key &&
            checked.versionId === artifact.versionId &&
            checked.sha256 === artifact.sha256 &&
            checked.byteSize === artifact.byteSize &&
            checked.retainUntil === artifact.retainUntil,
        );
      }
    }
    let target;
    try {
      target = await inspectHostedInstall176Target(
        { client, baselineProof: request.baselineProof, targetSha256: request.targetSha256 },
        signal,
      );
    } catch (error) {
      if (error instanceof HostedInstall176TargetError)
        return record('target_review_required', { targetStage: error.stage });
      throw error;
    }
    if (!intent)
      return record(
        target.state === 'empty'
          ? 'empty_without_recorded_attempt'
          : 'installed_without_matching_intent_review_required',
      );
    if (target.state === 'empty')
      return record(
        commit
          ? 'acknowledgement_target_mismatch_review_required'
          : 'intent_without_installed_schema_review_required',
      );
    if (target.state === 'installed_business_present_review_required')
      return record('existing_business_review_required');
    require(
      target.state === 'installed_empty' &&
        target.coreSchemaVerified === true &&
        target.exactMigrationHistoryVerified === true,
    );
    return record(
      commit ? 'installation_acknowledged' : 'installed_without_acknowledgement_review_required',
      {
        coreSchemaVerified: true,
        exactMigrationHistoryVerified: true,
        retainedArtifactsIndependentlyVerified: true,
      },
    );
  } catch {
    throw new HostedInstall176ReconciliationError();
  } finally {
    if (client instanceof pg.Client) await client.end().catch(() => {});
  }
}
