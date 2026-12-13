import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { open, readFile, unlink } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { verifiedHostedInstall176Baseline } from './hosted-install176-baseline.ts';
import { writeHostedInstall176SourceEnvelope } from './hosted-install176-source-envelope.ts';
import { hashRecoveryReleaseFile } from './recovery-release-files.ts';
import { recoveryVaultArtifactKey } from './recovery-vault.ts';
import type { createRecoveryVault } from './recovery-vault.ts';
import type { createRecoveryReleaseFileEncryption } from './recovery-database-capture.ts';
import type { HostedInstallBaseline } from './hosted-install-custody.ts';

export class HostedInstall176RetentionError extends Error {
  constructor() {
    super('HOSTED_INSTALL176_RETENTION_REVIEW_REQUIRED');
    this.name = 'HostedInstall176RetentionError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new HostedInstall176RetentionError();
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
type Ports = Readonly<{
  encrypt: ReturnType<typeof createRecoveryReleaseFileEncryption>;
  writer: Pick<ReturnType<typeof createRecoveryVault>, 'publishEncryptedFile'>;
  reader: Pick<ReturnType<typeof createRecoveryVault>, 'verify'>;
}>;
const verified = new WeakMap<
  object,
  Readonly<{
    baseline: HostedInstallBaseline;
    baselineManifestSha256: string;
    historyRowsSha256: string;
    sourceEnvelope: Readonly<{ byteSize: number; sha256: string }>;
    directory: string;
    installationAuthorized: false;
    productionReady: false;
  }>
>();
export function verifiedRetainedHostedInstall176Baseline(proof: unknown) {
  const value = proof && typeof proof === 'object' ? verified.get(proof) : undefined;
  require(value);
  return value;
}
async function write(path: string, value: unknown) {
  const file = await open(path, 'wx', 0o600);
  try {
    await file.writeFile(JSON.stringify(value) + '\n');
    await file.sync();
  } finally {
    await file.close();
  }
  if (process.platform === 'linux') {
    const directory = await open(dirname(path), 'r');
    try {
      await directory.sync();
    } finally {
      await directory.close();
    }
  }
}

// Trusted operator ports reuse the pinned age encryptor and separate vault
// writer/reader. SDK protocol tests are not live provider qualification.
export async function retainHostedInstall176Baseline(
  input: Readonly<{ baselineProof: unknown; recipient: string; retainUntil: string }>,
  ports: Ports,
  signal: AbortSignal,
) {
  try {
    require(
      input &&
        Object.keys(input).sort().join(',') === 'baselineProof,recipient,retainUntil' &&
        /^age1[a-z0-9]{58}$/.test(input.recipient),
    );
    require(
      ports &&
        typeof ports.encrypt === 'function' &&
        !Object.is(ports.writer, ports.reader) &&
        typeof ports.writer.publishEncryptedFile === 'function' &&
        typeof ports.reader.verify === 'function',
    );
    const request = Object.freeze({ ...input }),
      evidence = verifiedHostedInstall176Baseline(request.baselineProof),
      until = Date.parse(request.retainUntil);
    require(
      Number.isFinite(until) &&
        new Date(until).toISOString() === request.retainUntil &&
        until >= Date.now() + 35 * 86400000 &&
        until <= Date.now() + 500 * 86400000,
    );
    const releaseManifest = Buffer.from(evidence.releaseManifest),
      baselineManifest = Buffer.from(evidence.baselineManifest),
      application = Buffer.from(evidence.applicationArchive),
      history = Buffer.from(evidence.historyArchive);
    require(
      hash(releaseManifest) === evidence.releaseManifestSha256 &&
        hash(baselineManifest) === evidence.baselineManifestSha256 &&
        /^[a-f0-9]{64}$/.test(evidence.historyRowsSha256),
    );
    const baseline = JSON.parse(baselineManifest.toString('utf8')) as {
      applicationArchive: { byteSize: number; sha256: string };
      historyArchive: { byteSize: number; sha256: string };
      sourceCommit: string;
      migrationRegistrySha256: string;
    };
    require(
      application.length === baseline.applicationArchive.byteSize &&
        hash(application) === baseline.applicationArchive.sha256 &&
        history.length === baseline.historyArchive.byteSize &&
        hash(history) === baseline.historyArchive.sha256,
    );
    const directory = evidence.directory,
      software = evidence.software,
      manifest = software.software.manifest;
    require(
      baseline.sourceCommit === manifest.release.sourceCommit &&
        baseline.migrationRegistrySha256 === manifest.release.migrationRegistrySha256,
    );
    for (const [name, expected] of [
      ['release-manifest.json', releaseManifest],
      ['baseline-manifest.json', baselineManifest],
      ['application.dump', application],
      ['history.dump', history],
    ] as const)
      require((await readFile(join(directory, name))).equals(expected));
    signal.throwIfAborted();
    const pointId = randomUUID(),
      marker = {
        profile: `crest.hosted-baseline-retention-attempt${evidence.version}.v1`,
        pointId,
        recordedAt: new Date().toISOString(),
        recipientSha256: hash(Buffer.from(request.recipient)),
        retainUntil: request.retainUntil,
        baselineManifestSha256: evidence.baselineManifestSha256,
        historyRowsSha256: evidence.historyRowsSha256,
        retryAuthorized: false,
        installationAuthorized: false,
      };
    // A durable exclusive marker precedes every PUT. A lost reply or interrupted
    // run cannot silently repeat uploads from this baseline directory.
    await write(join(directory, 'retention-attempt.json'), marker);
    const admission = Buffer.from(
      JSON.stringify({
        profile: `crest.hosted-baseline-software-admission${evidence.version}.v1`,
        sourceCommit: software.ci.sourceCommit,
        testedCommit: software.ci.testedCommit,
        sourceTree: software.ci.sourceTree,
        artifact: software.artifact,
        releaseManifestSha256: evidence.releaseManifestSha256,
        baselineManifestSha256: evidence.baselineManifestSha256,
        historyRowsSha256: evidence.historyRowsSha256,
        installationAuthorized: false,
      }) + '\n',
    );
    const envelope = await writeHostedInstall176SourceEnvelope(
      {
        directory,
        artifactPath: evidence.artifactPath,
        artifactExpected: { byteSize: software.artifact.byteSize, sha256: software.artifact.sha256 },
        releaseManifest,
        baselineManifest,
        softwareAdmission: admission,
      },
      signal,
    );
    async function retain(path: string, expected: Readonly<{ byteSize: number; sha256: string }>) {
      signal.throwIfAborted();
      const actual = await hashRecoveryReleaseFile(path, signal);
      require(isDeepStrictEqual(actual, expected));
      const encrypted = (
        await ports.encrypt({ workspace: directory, recipient: request.recipient, path, expected }, signal)
      ).forRecoveryTools();
      require(
        resolve(dirname(encrypted.path)) === resolve(directory) &&
          /^release-[a-f0-9-]{36}\.age$/.test(basename(encrypted.path)) &&
          encrypted.offset === 0 &&
          isDeepStrictEqual(encrypted.plaintext, expected),
      );
      require(isDeepStrictEqual(await hashRecoveryReleaseFile(encrypted.path, signal), encrypted.ciphertext));
      const key = recoveryVaultArtifactKey(pointId, randomUUID()),
        artifact = await ports.writer.publishEncryptedFile(
          { key, path: encrypted.path, retainUntil: request.retainUntil },
          signal,
        );
      require(
        artifact &&
          Object.keys(artifact).sort().join(',') === 'byteSize,key,retainUntil,sha256,versionId' &&
          typeof artifact.versionId === 'string' &&
          artifact.versionId.length > 0 &&
          artifact.versionId.length <= 1024 &&
          artifact.versionId !== 'null' &&
          !/[\s\p{Cc}]/u.test(artifact.versionId) &&
          artifact.key === key &&
          artifact.byteSize === encrypted.ciphertext.byteSize &&
          artifact.sha256 === encrypted.ciphertext.sha256 &&
          artifact.retainUntil === request.retainUntil,
      );
      require(isDeepStrictEqual(await ports.reader.verify(artifact, signal), artifact));
      signal.throwIfAborted();
      await unlink(encrypted.path);
      return Object.freeze({ ...artifact });
    }
    const source = await retain(envelope.path, { byteSize: envelope.byteSize, sha256: envelope.sha256 }),
      applicationArtifact = await retain(join(directory, 'application.dump'), baseline.applicationArchive),
      historyArtifact = await retain(join(directory, 'history.dump'), baseline.historyArchive);
    require(new Set([source.key, applicationArtifact.key, historyArtifact.key]).size === 3);
    const retained: HostedInstallBaseline = Object.freeze({
      sourceCommit: baseline.sourceCommit,
      migrationRegistrySha256: baseline.migrationRegistrySha256,
      historySha256: baseline.historyArchive.sha256,
      source,
      application: applicationArtifact,
      history: historyArtifact,
    });
    signal.throwIfAborted();
    const record = Object.freeze({
      profile: `crest.retained-hosted-baseline${evidence.version}.v1`,
      pointId,
      baseline: retained,
      baselineManifestSha256: evidence.baselineManifestSha256,
      historyRowsSha256: evidence.historyRowsSha256,
      sourceEnvelope: Object.freeze({ byteSize: envelope.byteSize, sha256: envelope.sha256 }),
      threeEncryptedArtifactsIndependentlyVerified: true,
      operatorReleaseAccepted: false,
      providerQualified: false,
      installationAuthorized: false,
      productionReady: false,
      completeBackup: false,
      retryAuthorized: false,
    });
    await unlink(envelope.path);
    await write(join(directory, 'retained-baseline.json'), record);
    const result = Object.freeze({
      forOperator: () => record,
      toJSON(): never {
        throw new HostedInstall176RetentionError();
      },
    });
    verified.set(
      result,
      Object.freeze({
        baseline: retained,
        baselineManifestSha256: evidence.baselineManifestSha256,
        historyRowsSha256: evidence.historyRowsSha256,
        sourceEnvelope: record.sourceEnvelope,
        directory,
        installationAuthorized: false,
        productionReady: false,
      }),
    );
    return result;
  } catch {
    throw new HostedInstall176RetentionError();
  }
}
