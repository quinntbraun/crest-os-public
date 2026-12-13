import 'server-only';
import pg from 'pg';
import { open, lstat, realpath } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';
import { createSecureContext } from 'node:tls';
import { readPrivateToolText } from './private-tool-files.ts';
import { readHostedInstall176OperatorProfile } from './hosted-install176-operator-profile.ts';
import { verifyHostedRelease176 } from './hosted-release176-verification.ts';
import { verifyHostedRelease176Artifact } from './hosted-release176-artifact.ts';
import { assertHostedInstall176OperatorSource } from './hosted-install176-execution-source.ts';
import {
  buildHostedInstall176Baseline,
  verifiedHostedInstall176Baseline,
} from './hosted-install176-baseline.ts';
import { createB2RecoveryVault } from './recovery-vault.ts';
import { createB2HostedInstallCustody } from './hosted-install-custody.ts';
import { createPinnedRecoveryReleaseAgeEncryption } from './recovery-database-capture.ts';
import { retainHostedInstall176Baseline } from './hosted-install176-retention.ts';
import { prepareHostedInstall176Psql } from './hosted-install176-psql.ts';
import { executeHostedInstall176, HostedInstall176ExecutionError } from './hosted-install176-execution.ts';
import { reconcileHostedInstall176 } from './hosted-install176-reconciliation.ts';
import { inspectHostedInstall176Target } from './hosted-install176-target.ts';
import { schemaMigrationLock } from '../security/schema-migration-lock.ts';
import compatibility from '../../release/compatibility.json' with { type: 'json' };
import { assertPrivateWindowsFile } from './private-windows-file.ts';

type Phase =
  | 'profile'
  | 'software'
  | 'source'
  | 'baseline'
  | 'preflight'
  | 'attempt'
  | 'retention'
  | 'preparation'
  | 'installation'
  | 'completion'
  | 'inspection';
export class HostedInstall176OperatorError extends Error {
  readonly phase: Phase;
  readonly databaseDispatchStarted: boolean;
  readonly retryAuthorized = false;
  constructor(phase: Phase, databaseDispatchStarted: boolean) {
    super('HOSTED_INSTALL176_OPERATOR_REVIEW_REQUIRED');
    this.name = 'HostedInstall176OperatorError';
    this.phase = phase;
    this.databaseDispatchStarted = databaseDispatchStarted;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw Error('HOSTED_INSTALL176_OPERATOR_REQUIRED');
}
let running = false;

async function durableRecord(path: string, value: unknown, directory: string) {
  const file = await open(path, 'wx', 0o600);
  try {
    await file.writeFile(JSON.stringify(value) + '\n');
    await file.sync();
  } finally {
    await file.close();
  }
  if (process.platform === 'linux') {
    const parent = await open(directory, 'r');
    try {
      await parent.sync();
    } finally {
      await parent.close();
    }
  }
}

// Exclusive, standalone operator process. The only temporary test environment
// encloses the existing disposable baseline producer. No live client or vault
// exists in that scope; production guards run again before opening either.
async function operate(args: readonly string[], signal: AbortSignal, mode: 'install' | 'inspect') {
  let phase: Phase = 'profile',
    dispatched = false,
    client: pg.Client | undefined;
  let custody: ReturnType<typeof createB2HostedInstallCustody> | undefined;
  let reader: ReturnType<typeof createB2RecoveryVault> | undefined,
    writer: ReturnType<typeof createB2RecoveryVault> | undefined;
  let owned = false;
  try {
    require(
      !running &&
        ['linux', 'win32'].includes(process.platform) &&
        process.versions.node === '24.22.0' &&
        process.env.CREST_ENV === 'production' &&
        process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0' &&
        compatibility.productionActivation === 'ready',
    );
    running = true;
    owned = true;
    require(
      Array.isArray(args) &&
        args.length === 2 &&
        args[0] === '--profile' &&
        typeof args[1] === 'string' &&
        isAbsolute(args[1]),
    );
    signal.throwIfAborted();
    if (process.platform === 'win32') await assertPrivateWindowsFile(args[1], 'private-data', signal);
    const profile = (await readHostedInstall176OperatorProfile(args[1], signal)).forOperator(),
      release = profile.release;
    phase = 'software';
    const ciProof = await verifyHostedRelease176(
      { sourceCommit: release.sourceCommit, testedCommit: release.testedCommit, runs: release.runs },
      signal,
    );
    const softwareProof = await verifyHostedRelease176Artifact(
      { ciProof, artifactId: release.artifactId, path: release.artifactPath },
      signal,
    );
    phase = 'source';
    await assertHostedInstall176OperatorSource(softwareProof, signal);
    phase = 'baseline';
    let baselineProof: Awaited<ReturnType<typeof buildHostedInstall176Baseline>>;
    try {
      process.env.CREST_ENV = 'test';
      baselineProof = await buildHostedInstall176Baseline(
        {
          softwareProof,
          sourceWorkspace: release.sourceWorkspace,
          artifactPath: release.artifactPath,
          outputRoot: release.outputRoot,
        },
        signal,
      );
    } finally {
      process.env.CREST_ENV = 'production';
    }
    phase = 'source';
    await assertHostedInstall176OperatorSource(softwareProof, signal);
    signal.throwIfAborted();
    phase = 'preflight';
    const certificate = await readPrivateToolText(profile.target.rootCertificate, 65536, signal, false);
    require(certificate.includes('-----BEGIN CERTIFICATE-----') && !certificate.includes('PRIVATE KEY'));
    createSecureContext({ ca: certificate });
    client = new pg.Client({
      connectionString: profile.target.connectionString,
      ssl: { ca: certificate, rejectUnauthorized: true },
      connectionTimeoutMillis: 5000,
      query_timeout: 10000,
      statement_timeout: 5000,
      application_name: 'crest-install176',
    });
    client.on('error', () => {});
    await client.connect();
    signal.throwIfAborted();
    const backup = profile.backup;
    custody = createB2HostedInstallCustody({
      region: backup.region,
      bucket: backup.bucket,
      writer: backup.writer,
      reader: backup.reader,
    });
    reader = createB2RecoveryVault({ region: backup.region, bucket: backup.bucket, ...backup.reader });
    if (mode === 'inspect') {
      phase = 'inspection';
      return await reconcileHostedInstall176(
        { client, baselineProof, targetSha256: profile.target.targetSha256 },
        { custody: custody.custody, reader: reader.vault },
        signal,
      );
    }
    require(
      (
        await client.query('SELECT pg_try_advisory_lock($1::integer,$2::integer) AS acquired', [
          ...schemaMigrationLock,
        ])
      ).rows[0]?.acquired === true,
    );
    try {
      const target = await inspectHostedInstall176Target(
        { client, baselineProof, targetSha256: profile.target.targetSha256 },
        signal,
      );
      require(target.state === 'empty' && target.installerPrivilegesObserved === true);
      const prior = await custody.custody.inspect(profile.target.targetSha256, signal);
      require(prior.intent === null && prior.commit === null);
    } finally {
      require(
        (
          await client.query('SELECT pg_advisory_unlock($1::integer,$2::integer) AS released', [
            ...schemaMigrationLock,
          ])
        ).rows[0]?.released === true,
      );
    }
    const encrypt = await createPinnedRecoveryReleaseAgeEncryption(backup.ageExecutable);
    const directory = await realpath(release.outputRoot),
      info = await lstat(directory);
    require(
      info.isDirectory() &&
        (process.platform === 'win32' || ((info.mode & 0o022) === 0 && info.uid === process.getuid!())),
    );
    if (process.platform === 'win32') await assertPrivateWindowsFile(directory, 'operator-directory', signal);
    const baseline = verifiedHostedInstall176Baseline(baselineProof),
      prefix = join(directory, 'hosted-install176-' + profile.target.targetSha256);
    phase = 'attempt';
    await durableRecord(
      prefix + '.attempt.json',
      {
        profile: `crest.private-install-attempt${baseline.version}.v1`,
        targetSha256: profile.target.targetSha256,
        sourceCommit: release.sourceCommit,
        baselineManifestSha256: baseline.baselineManifestSha256,
        baselineDirectory: baseline.directory,
        createdAt: new Date().toISOString(),
        retryAuthorized: false,
      },
      directory,
    );
    // The durable marker is intentionally never removed, including failures.
    // A second invocation must reconcile and receive a separate manual review.
    phase = 'retention';
    writer = createB2RecoveryVault({ region: backup.region, bucket: backup.bucket, ...backup.writer });
    const retainedProof = await retainHostedInstall176Baseline(
      { baselineProof, recipient: backup.recipient, retainUntil: backup.retainUntil },
      { encrypt, writer: writer.vault, reader: reader.vault },
      signal,
    );
    phase = 'preparation';
    const program = await prepareHostedInstall176Psql(
      {
        client,
        baselineProof,
        retainedProof,
        targetSha256: profile.target.targetSha256,
        rootCertificate: profile.target.rootCertificate,
      },
      signal,
    );
    phase = 'installation';
    const installed = await executeHostedInstall176(
      {
        client,
        baselineProof,
        retainedProof,
        targetSha256: profile.target.targetSha256,
        scriptSha256: program.scriptSha256,
      },
      { custody: custody.custody, dispatch: program.dispatch },
      signal,
    );
    dispatched = true;
    phase = 'completion';
    const result = Object.freeze({
      ...installed,
      operatorCommandCompleted: true,
      localAttemptRecorded: true,
      productionActivated: false,
      completeBackup: false,
    });
    await durableRecord(prefix + '.completion.json', result, directory);
    return result;
  } catch (error) {
    if (error instanceof HostedInstall176ExecutionError) dispatched = error.databaseDispatchStarted;
    throw new HostedInstall176OperatorError(phase, dispatched);
  } finally {
    await client?.end().catch(() => {});
    writer?.close();
    reader?.close();
    custody?.close();
    if (owned) running = false;
  }
}
export function runHostedInstall176OperatorCommand(args: readonly string[], signal: AbortSignal) {
  return operate(args, signal, 'install');
}
export function runHostedInstall176InspectionCommand(args: readonly string[], signal: AbortSignal) {
  return operate(args, signal, 'inspect');
}
