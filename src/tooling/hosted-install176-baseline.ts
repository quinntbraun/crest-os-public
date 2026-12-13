import 'server-only';
// Private operator-workbench construction, never a production database target.
// The existing full native rehearsal supplies the authentic source/rollback proof.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { realpath, mkdtemp, open, readFile } from 'node:fs/promises';
import { isAbsolute, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { verifiedHostedRelease176Software } from './hosted-release176-artifact.ts';
import { managedInstallEdition } from './managed-install-edition.ts';
import { hashRecoveryReleaseFile } from './recovery-release-files.ts';
import { runManagedInstallPreparationCommand } from './managed-install-preparation-command.ts';
import { serverBuildIdentity } from '../../scripts/server-build-identity.mjs';
import type { ManagedInstallScriptInput } from './managed-install-script.ts';

type NativeBaselineSource = Readonly<{
  application: Buffer;
  history: Buffer;
  directory: string;
  emptyBusinessCount: number;
  historyRowsSha256: string;
  backupInventoryJson: string;
}>;
type NativeBaselineRehearsal = (
  options: Readonly<{
    atomic: true;
    resolutionReference176: true;
    ownerOperations177?: boolean;
    operations178?:boolean;
    checkedReports179?:boolean;
    fieldService180?:boolean;
    reviewedBooks181?:boolean;
    physicalMoney182?:boolean;
    settlementClose183?:boolean;
    statementCsv184?:boolean;
    prepare176: (
      input: ManagedInstallScriptInput,
      source: NativeBaselineSource,
    ) => Promise<{ script: string; sha256: string; installerRole: string; productionReady: false }>;
  }>,
) => Promise<Readonly<Record<string, unknown>>>;

export class HostedInstall176BaselineError extends Error {
  constructor() {
    super('HOSTED_INSTALL176_BASELINE_REVIEW_REQUIRED');
    this.name = 'HostedInstall176BaselineError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new HostedInstall176BaselineError();
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const verified = new WeakMap<
  object,
  Readonly<{
    version: 176 | 177 | 178 | 179 | 180 | 181 | 182 | 183 | 184;
    software: ReturnType<typeof verifiedHostedRelease176Software>;
    directory: string;
    artifactPath: string;
    releaseManifest: Buffer;
    releaseManifestSha256: string;
    baselineManifest: Buffer;
    baselineManifestSha256: string;
    applicationArchive: Buffer;
    historyArchive: Buffer;
    historyRowsSha256: string;
    backupInventoryJson: string;
    baselineVerified: true;
    operatorReleaseAccepted: false;
    retentionVerified: false;
    installationAuthorized: false;
    productionReady: false;
  }>
>();
export function verifiedHostedInstall176Baseline(value: unknown) {
  const result = value && typeof value === 'object' ? verified.get(value) : undefined;
  require(result);
  return result;
}
async function privateWrite(path: string, bytes: Uint8Array) {
  const file = await open(path, 'wx', 0o600);
  try {
    await file.writeFile(bytes);
    await file.sync();
  } finally {
    await file.close();
  }
}
const git = (root: string, ...args: string[]) =>
  execFileSync('git', ['-C', root, ...args], {
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 1048576,
  }).trim();

export async function buildHostedInstall176Baseline(
  input: Readonly<{
    softwareProof: unknown;
    sourceWorkspace: string;
    artifactPath: string;
    outputRoot: string;
  }>,
  signal: AbortSignal,
) {
  try {
    require(
      input &&
        Object.keys(input).sort().join(',') === 'artifactPath,outputRoot,softwareProof,sourceWorkspace' &&
        process.env.CREST_ENV === 'test' &&
        process.versions.node === '24.22.0',
    );
    const request = Object.freeze({ ...input }),
      software = verifiedHostedRelease176Software(request.softwareProof);
    require(
      [request.sourceWorkspace, request.artifactPath, request.outputRoot].every(
        (path) => typeof path === 'string' && isAbsolute(path),
      ),
    );
    signal.throwIfAborted();
    const workspace = await realpath(request.sourceWorkspace),
      cwd = await realpath(process.cwd()),
      outputRoot = await realpath(request.outputRoot),
      privateRoot = join(workspace, '.local');
    const same = (a: string, b: string) =>
      process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
    require(
      same(workspace, cwd) &&
        (same(outputRoot, privateRoot) || outputRoot.startsWith(privateRoot + sep)) &&
        git(workspace, 'status', '--porcelain') === '' &&
        git(workspace, 'rev-parse', 'HEAD^{tree}') === software.ci.sourceTree,
    );
    const edition = managedInstallEdition(software.software.manifest.release.migrationRegistrySha256),
      { catalog, version } = edition;
    const identity = await serverBuildIdentity(pathToFileURL(workspace + sep));
    require(
      isDeepStrictEqual(identity, software.software.manifest.buildIdentity) &&
        identity.migrationRegistrySha256 === catalog.migrationRegistrySha256,
    );
    const manifest = software.software.manifest,
      releaseManifest = Buffer.from(software.software.manifestBytes),
      releaseManifestSha256 = software.software.manifestSha256;
    require(hash(releaseManifest) === releaseManifestSha256);
    const pins = JSON.parse(releaseManifest.toString('utf8')) as Record<string, unknown>;
    for (const [path, expected] of [
      ['package-lock.json', pins.lockfileSha256],
      ['release/toolchain.json', pins.toolchainSha256],
      ['docs/CANONICAL_MAINTENANCE.json', pins.canonicalMaintenanceSha256],
    ] as const)
      require(hash(await readFile(join(workspace, path))) === expected);
    const artifact = await hashRecoveryReleaseFile(request.artifactPath, signal);
    require(artifact.byteSize === software.artifact.byteSize && artifact.sha256 === software.artifact.sha256);
    const directory = await mkdtemp(join(outputRoot, `crest-hosted-baseline${version}-`));
    let captured:
      | Readonly<{
          baselineManifest: Buffer;
          baselineManifestSha256: string;
          applicationArchive: Buffer;
          historyArchive: Buffer;
          historyRowsSha256: string;
          backupInventoryJson: string;
        }>
      | undefined;
    // This source tool is intentionally installed in the full operator workbench.
    // Its API accepts only disposable loopback databases, never a hosted URL.
    // The app image deliberately excludes the operator's native test workbench.
    // Resolve it only when this full-source, accepted-workbench command is used.
    const rehearsalPath = '../../tests/support/managed-backup169-rehearsal.mjs';
    const { rehearseManagedBackup169Baseline } = (await import(rehearsalPath)) as {
      rehearseManagedBackup169Baseline: NativeBaselineRehearsal;
    };
    require(typeof rehearseManagedBackup169Baseline === 'function');
    const result = await rehearseManagedBackup169Baseline({
      atomic: true,
      resolutionReference176: true,
      ...(version === 177 ? { ownerOperations177: true } : {}),
      ...(version === 178 ? { operations178: true } : {}),
      ...(version === 179 ? { checkedReports179: true } : {}),
      ...(version === 180 ? { fieldService180: true } : {}),
      ...(version === 181 ? { reviewedBooks181: true } : {}),
      ...(version === 182 ? { physicalMoney182: true } : {}),
      ...(version === 183 ? { settlementClose183: true } : {}),
      ...(version === 184 ? { statementCsv184: true } : {}),
      async prepare176(compilerInput, source) {
        signal.throwIfAborted();
        require(source.emptyBusinessCount === 0 && /^[a-f0-9]{64}$/.test(source.historyRowsSha256));
        const snapshot = JSON.parse(
          await readFile(join(source.directory, 'candidate169-catalog.json'), 'utf8'),
        );
        require(
          snapshot.routines.routineCount === catalog.routineCount &&
            snapshot.routines.sha256 === catalog.routineSha256 &&
            snapshot.schema.objectCount === catalog.schemaObjectCount &&
            snapshot.schema.sha256 === catalog.schemaSha256,
        );
        const { roles, namespaces, temporaryCreates, extensionUsers } = compilerInput,
          applicationArchive = Buffer.from(source.application),
          historyArchive = Buffer.from(source.history);
        const baselineManifest = Buffer.from(
            JSON.stringify({
              profile: edition.baselineProfile,
              sourceCommit: manifest.release.sourceCommit,
              sourceContentSha256: manifest.buildIdentity.sourceContentSha256,
              releaseManifestSha256,
              migrationRegistrySha256: catalog.migrationRegistrySha256,
              emptyBusinessCount: 0,
              applicationArchive: { byteSize: applicationArchive.length, sha256: hash(applicationArchive) },
              historyArchive: { byteSize: historyArchive.length, sha256: hash(historyArchive) },
              metadata: { roles, namespaces, temporaryCreates, extensionUsers },
            }) + '\n',
          ),
          baselineManifestSha256 = hash(baselineManifest);
        const paths = {
          release: join(directory, 'release-manifest.json'),
          baseline: join(directory, 'baseline-manifest.json'),
          application: join(directory, 'application.dump'),
          history: join(directory, 'history.dump'),
        };
        for (const [path, bytes] of [
          [paths.release, releaseManifest],
          [paths.baseline, baselineManifest],
          [paths.application, applicationArchive],
          [paths.history, historyArchive],
        ] as const)
          await privateWrite(path, bytes);
        const prepared = await runManagedInstallPreparationCommand(
          [
            '--release-manifest',
            paths.release,
            '--release-sha256',
            releaseManifestSha256,
            '--baseline-manifest',
            paths.baseline,
            '--baseline-sha256',
            baselineManifestSha256,
            '--application-archive',
            paths.application,
            '--history-archive',
            paths.history,
            '--database',
            compilerInput.database,
            '--output-root',
            directory,
          ],
          signal,
        );
        const script = await readFile(join(prepared.directory, 'prepared-install.sql'), 'utf8');
        require(
          hash(Buffer.from(script)) === prepared.scriptSha256 &&
            prepared.emptyData.bootstrapRows === 14 &&
            prepared.emptyData.securityEventRows === 6,
        );
        captured = Object.freeze({
          baselineManifest,
          baselineManifestSha256,
          applicationArchive,
          historyArchive,
          historyRowsSha256: source.historyRowsSha256,
          backupInventoryJson: source.backupInventoryJson,
        });
        return {
          script,
          sha256: prepared.scriptSha256,
          installerRole: prepared.installerRole,
          productionReady: false,
        };
      },
    });
    signal.throwIfAborted();
    require(
      captured &&
        result.schemaVersion === version &&
        result.routines === catalog.routineCount &&
        result.schemaObjects === catalog.schemaObjectCount,
    );
    for (const name of [
      'originalMigrationBytesUnchanged',
      'pinnedCliCreatedSourceHistory',
      'restoredHistoryExact',
      'globalDefaultPrivilegesExact',
      'namespaceOwnersAndGrantsExact',
      'restrictedBackupReaderProven',
      'wholeDatabaseReadProven',
      'applicationTableInventoryExact',
      'providerAuthFixturePreserved',
      'providerMfaFixturePreserved',
      'verifiedLedgerOwnerMapping',
      'providerAuthBridgeProven',
      'atomicInstallationProven',
      'lateFailureRollsBackRolesSchemaHistoryAndPolicy',
    ] as const)
      require(result[name] === true);
    require(
      result.closedRoleMemberships === 0 &&
        result.predefinedBackupReadMemberships === 1 &&
        result.managedAdministratorSuperuser === false &&
        result.hostedDatabaseChanged === false &&
        result.productionReady === false &&
        result.releaseAccepted === false,
    );
    require(
      git(workspace, 'status', '--porcelain') === '' &&
        git(workspace, 'rev-parse', 'HEAD^{tree}') === software.ci.sourceTree,
    );
    const record = Object.freeze({
      profile: `crest.qualified-hosted-baseline${version}.v1`,
      directory,
      sourceCommit: software.ci.sourceCommit,
      testedCommit: software.ci.testedCommit,
      sourceTree: software.ci.sourceTree,
      releaseManifestSha256,
      baselineManifestSha256: captured.baselineManifestSha256,
      historyRowsSha256: captured.historyRowsSha256,
      applicationArchive: {
        byteSize: captured.applicationArchive.length,
        sha256: hash(captured.applicationArchive),
      },
      historyArchive: { byteSize: captured.historyArchive.length, sha256: hash(captured.historyArchive) },
      baselineVerified: true,
      operatorReleaseAccepted: false,
      retentionVerified: false,
      installationAuthorized: false,
      productionReady: false,
    });
    await privateWrite(
      join(directory, 'qualified-baseline.json'),
      Buffer.from(JSON.stringify(record) + '\n'),
    );
    if (process.platform === 'linux') {
      const handle = await open(directory, 'r');
      try {
        await handle.sync();
      } finally {
        await handle.close();
      }
    }
    const evidence = Object.freeze({
      version,
      software,
      directory,
      artifactPath: resolve(request.artifactPath),
      releaseManifest,
      releaseManifestSha256,
      ...captured,
      baselineVerified: true as const,
      operatorReleaseAccepted: false as const,
      retentionVerified: false as const,
      installationAuthorized: false as const,
      productionReady: false as const,
    });
    const proof = Object.freeze({
      forOperator: () => record,
      toJSON(): never {
        throw new HostedInstall176BaselineError();
      },
    });
    verified.set(proof, evidence);
    return proof;
  } catch {
    throw new HostedInstall176BaselineError();
  }
}
