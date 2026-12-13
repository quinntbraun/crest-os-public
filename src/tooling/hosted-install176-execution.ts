import 'server-only';
import pg from 'pg';
import { schemaMigrationLock } from '../security/schema-migration-lock.ts';
import { verifiedHostedInstall176Baseline } from './hosted-install176-baseline.ts';
import { verifiedRetainedHostedInstall176Baseline } from './hosted-install176-retention.ts';
import { withHostedInstallReservation } from './hosted-install-custody.ts';
import type { createHostedInstallCustody } from './hosted-install-custody.ts';
import { inspectHostedInstall176Target, HostedInstall176TargetError } from './hosted-install176-target.ts';
import type { HostedInstall176TargetStage } from './hosted-install176-target.ts';
import { assertHostedInstall176ExecutionSource } from './hosted-install176-execution-source.ts';

type Phase =
  | 'source'
  | 'binding'
  | 'preflight'
  | 'reservation'
  | 'dispatch'
  | 'verification'
  | 'acknowledgement';
export class HostedInstall176ExecutionError extends Error {
  readonly retryAuthorized = false;
  readonly productionReady = false;
  readonly phase: Phase;
  readonly databaseDispatchStarted: boolean;
  readonly targetStage: HostedInstall176TargetStage | null;
  constructor(
    phase: Phase,
    databaseDispatchStarted: boolean,
    targetStage: HostedInstall176TargetStage | null = null,
  ) {
    super('HOSTED_INSTALL176_EXECUTION_REVIEW_REQUIRED');
    this.name = 'HostedInstall176ExecutionError';
    this.phase = phase;
    this.databaseDispatchStarted = databaseDispatchStarted;
    this.targetStage = targetStage;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw Error('HOSTED_INSTALL176_EXECUTION_REQUIRED');
}
type Ports = Readonly<{
  custody: ReturnType<typeof createHostedInstallCustody>;
  dispatch: (
    input: Readonly<{ database: string; scriptSha256: string; targetSha256: string }>,
    signal: AbortSignal,
  ) => Promise<Readonly<{ commitAcknowledged: true; scriptSha256: string }>>;
}>;

// Trusted operator composition only; no browser route, credentials, raw SQL or
// override flags enter this coordinator. An acknowledged install is not launch.
export async function executeHostedInstall176(
  input: Readonly<{
    client: pg.Client;
    baselineProof: unknown;
    retainedProof: unknown;
    targetSha256: string;
    scriptSha256: string;
  }>,
  ports: Ports,
  signal: AbortSignal,
) {
  let phase: Phase = 'source',
    dispatched = false;
  const client = input?.client;
  try {
    require(
      input &&
        Object.keys(input).sort().join(',') ===
          'baselineProof,client,retainedProof,scriptSha256,targetSha256' &&
        client instanceof pg.Client &&
        /^[a-f0-9]{64}$/.test(input.targetSha256) &&
        /^[a-f0-9]{64}$/.test(input.scriptSha256) &&
        ports &&
        typeof ports.dispatch === 'function',
    );
    const request = Object.freeze({ ...input });
    await assertHostedInstall176ExecutionSource(client, request.baselineProof, signal);
    phase = 'binding';
    const baseline = verifiedHostedInstall176Baseline(request.baselineProof),
      retained = verifiedRetainedHostedInstall176Baseline(request.retainedProof),
      manifest = JSON.parse(baseline.baselineManifest.toString('utf8')) as {
        historyArchive: { sha256: string };
      };
    require(
      retained.baselineManifestSha256 === baseline.baselineManifestSha256 &&
        retained.historyRowsSha256 === baseline.historyRowsSha256 &&
        retained.baseline.sourceCommit === baseline.software.software.manifest.release.sourceCommit &&
        retained.baseline.migrationRegistrySha256 ===
          baseline.software.software.manifest.release.migrationRegistrySha256 &&
        retained.baseline.historySha256 === manifest.historyArchive.sha256,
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
    phase = 'preflight';
    const before = await inspectHostedInstall176Target(
      { client, baselineProof: request.baselineProof, targetSha256: request.targetSha256 },
      signal,
    );
    require(before.state === 'empty' && before.installerPrivilegesObserved === true);
    // The existing reservation reenters this same session lock. Its dedicated
    // client shutdown releases both acquisitions, including every error path.
    phase = 'reservation';
    return await withHostedInstallReservation(
      client,
      request.targetSha256,
      ports.custody,
      retained.baseline,
      signal,
      async (attempt) => {
        await attempt.assertHeld();
        phase = 'dispatch';
        dispatched = true;
        const result = await ports.dispatch(
          {
            database: String((client as unknown as Record<string, unknown>).database),
            scriptSha256: request.scriptSha256,
            targetSha256: request.targetSha256,
          },
          attempt.signal,
        );
        require(
          result &&
            Object.keys(result).sort().join(',') === 'commitAcknowledged,scriptSha256' &&
            result.commitAcknowledged === true &&
            result.scriptSha256 === request.scriptSha256,
        );
        await attempt.assertHeld();
        phase = 'verification';
        const after = await inspectHostedInstall176Target(
          { client, baselineProof: request.baselineProof, targetSha256: request.targetSha256 },
          attempt.signal,
        );
        require(
          after.state === 'installed_empty' &&
            after.coreSchemaVerified === true &&
            after.exactMigrationHistoryVerified === true &&
            after.providerSessionColumnBoundaryVerified === true,
        );
        phase = 'acknowledgement';
        const receipt = await attempt.recordCommitAcknowledged();
        await attempt.assertHeld();
        return Object.freeze({
          profile: `crest.acknowledged-managed-install${baseline.version}.v1` as const,
          sourceCommit: retained.baseline.sourceCommit,
          migrationRegistrySha256: retained.baseline.migrationRegistrySha256,
          targetSha256: request.targetSha256,
          scriptSha256: request.scriptSha256,
          historyRowsSha256: baseline.historyRowsSha256,
          intent: attempt.intent.receipt,
          acknowledgement: receipt,
          coreDatabaseInstalled: true,
          emptyBusinessVerified: true,
          providerStorageSetupRequired: true,
          realCustomerImportAuthorized: false,
          productionReady: false,
          retryAuthorized: false,
        });
      },
    );
  } catch (error) {
    throw new HostedInstall176ExecutionError(
      phase,
      dispatched,
      error instanceof HostedInstall176TargetError ? error.stage : null,
    );
  } finally {
    if (client instanceof pg.Client) await client.end().catch(() => {});
  }
}
