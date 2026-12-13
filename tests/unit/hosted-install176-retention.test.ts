import { mkdtemp, writeFile, readFile, readdir, unlink, rmdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const boundary = vi.hoisted(() => ({ baseline: vi.fn() }));
vi.mock('../../src/tooling/hosted-install176-baseline.ts', () => ({
  verifiedHostedInstall176Baseline: boundary.baseline,
}));
import {
  retainHostedInstall176Baseline,
  verifiedRetainedHostedInstall176Baseline,
} from '../../src/tooling/hosted-install176-retention.ts';
import { resolutionReference176SourceProfile } from '../../src/tooling/resolution-reference176-identity.ts';
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex'),
  describe = (bytes: Uint8Array) => ({ byteSize: bytes.byteLength, sha256: hash(bytes) }),
  signal = () => new AbortController().signal;
afterEach(() => vi.clearAllMocks());

// Explicit fictional baseline/encryption/vault seams test ordering and failure
// handling. Actual accepted-source construction and real age run separately.
async function fixture(work: (f: Awaited<ReturnType<typeof createFixture>>) => Promise<void>) {
  const f = await createFixture();
  try {
    await work(f);
  } finally {
    for (const name of await readdir(f.directory)) await unlink(join(f.directory, name));
    await rmdir(f.directory);
  }
}
async function createFixture() {
  const directory = await mkdtemp(resolve('.local/retention-unit-')),
    sourceCommit = 'a'.repeat(40),
    registry = resolutionReference176SourceProfile.migrationRegistrySha256,
    releaseManifest = Buffer.from('{"fictional":"release"}'),
    application = Buffer.from('PGDMP fictional application'),
    history = Buffer.from('PGDMP fictional history'),
    artifact = Buffer.from('fictional candidate ZIP'),
    baselineManifest = Buffer.from(
      JSON.stringify({
        sourceCommit,
        migrationRegistrySha256: registry,
        applicationArchive: describe(application),
        historyArchive: describe(history),
      }),
    );
  const artifactPath = join(directory, 'candidate.zip');
  for (const [name, bytes] of [
    ['release-manifest.json', releaseManifest],
    ['baseline-manifest.json', baselineManifest],
    ['application.dump', application],
    ['history.dump', history],
    ['candidate.zip', artifact],
  ] as const)
    await writeFile(join(directory, name), bytes);
  const proof = Object.freeze({ fictionalPrivateCapability: true }),
    evidence = {
      version: 176,
      directory,
      artifactPath,
      releaseManifest,
      releaseManifestSha256: hash(releaseManifest),
      baselineManifest,
      baselineManifestSha256: hash(baselineManifest),
      applicationArchive: application,
      historyArchive: history,
      historyRowsSha256: hash(Buffer.from('fictional migration rows')),
      software: {
        ci: { sourceCommit, testedCommit: sourceCommit, sourceTree: 'c'.repeat(40) },
        artifact: { id: 500, ...describe(artifact) },
        software: { manifest: { release: { sourceCommit, migrationRegistrySha256: registry } } },
      },
    };
  boundary.baseline.mockImplementation((value) => {
    if (value !== proof) throw Error('FICTIONAL_BASELINE_REFUSED');
    return evidence;
  });
  const stored = new Map<string, Buffer>(),
    events: string[] = [],
    encrypt = vi.fn(
      async (input: Parameters<Parameters<typeof retainHostedInstall176Baseline>[1]['encrypt']>[0]) => {
        events.push('encrypt');
        const bytes = Buffer.concat([
            Buffer.from('age-encryption.org/v1\nFICTIONAL-NOT-CRYPTOGRAPHIC\n'),
            await readFile(input.path),
          ]),
          path = join(directory, 'release-' + randomUUID() + '.age');
        await writeFile(path, bytes);
        return {
          forRecoveryTools: () => ({
            profile: 'crest.encrypted-release-file.v1' as const,
            path,
            plaintext: input.expected,
            ciphertext: describe(bytes),
            source: input.expected,
            offset: 0,
            completeBackup: false as const,
          }),
          toJSON(): never {
            throw Error('FICTIONAL_PRIVATE');
          },
        };
      },
    );
  const writer = {
    publishEncryptedFile: vi.fn(async (input: { key: string; path: string; retainUntil: string }) => {
      events.push('write');
      expect(await readFile(join(directory, 'retention-attempt.json'), 'utf8')).toContain('retryAuthorized');
      const bytes = await readFile(input.path);
      stored.set(input.key, bytes);
      return {
        key: input.key,
        versionId: 'fictional-' + randomUUID(),
        ...describe(bytes),
        retainUntil: input.retainUntil,
      };
    }),
  };
  const reader = {
    verify: vi.fn(async (artifact: Awaited<ReturnType<typeof writer.publishEncryptedFile>>) => {
      events.push('independent-read');
      const bytes = stored.get(artifact.key)!;
      expect(describe(bytes)).toEqual({ byteSize: artifact.byteSize, sha256: artifact.sha256 });
      return structuredClone(artifact);
    }),
  };
  return {
    directory,
    evidence,
    stored,
    events,
    ports: { encrypt, writer, reader },
    input: {
      baselineProof: proof,
      recipient: 'age1' + 'a'.repeat(58),
      retainUntil: new Date(Date.now() + 90 * 86400000).toISOString(),
    },
  };
}
it('retains three bound artifacts, verifies each independently, and never grants installation or retry', () =>
  fixture(async (f) => {
    const result = await retainHostedInstall176Baseline(f.input, f.ports, signal()),
      record = result.forOperator(),
      value = verifiedRetainedHostedInstall176Baseline(result);
    expect(f.events).toEqual([
      'encrypt',
      'write',
      'independent-read',
      'encrypt',
      'write',
      'independent-read',
      'encrypt',
      'write',
      'independent-read',
    ]);
    expect(f.stored.size).toBe(3);
    expect(record).toMatchObject({
      threeEncryptedArtifactsIndependentlyVerified: true,
      operatorReleaseAccepted: false,
      providerQualified: false,
      installationAuthorized: false,
      productionReady: false,
      completeBackup: false,
      retryAuthorized: false,
    });
    expect(value.baseline).toEqual(record.baseline);
    expect(JSON.parse(await readFile(join(f.directory, 'retained-baseline.json'), 'utf8'))).toEqual(record);
    expect(() => JSON.stringify(result)).toThrow('HOSTED_INSTALL176_RETENTION_REVIEW_REQUIRED');
    expect(
      (await readdir(f.directory)).some(
        (name) => name.endsWith('.age') || name.startsWith('installer-source-'),
      ),
    ).toBe(false);
    await expect(retainHostedInstall176Baseline(f.input, f.ports, signal())).rejects.toThrow(
      'HOSTED_INSTALL176_RETENTION_REVIEW_REQUIRED',
    );
    expect(f.ports.writer.publishEncryptedFile).toHaveBeenCalledTimes(3);
  }));
it.each([
  'forged-proof',
  'changed-buffer',
  'changed-disk',
  'changed-release',
  'short-retention',
  'extra',
  'same-reader',
  'cancelled',
])('refuses %s before a retained write', (kind) =>
  fixture(async (f) => {
    const controller = new AbortController();
    if (kind === 'forged-proof') f.input.baselineProof = {} as typeof f.input.baselineProof;
    if (kind === 'changed-buffer') f.evidence.applicationArchive[7] = f.evidence.applicationArchive[7]! ^ 1;
    if (kind === 'changed-disk') await writeFile(join(f.directory, 'history.dump'), 'changed');
    if (kind === 'changed-release') f.evidence.releaseManifest[0] = f.evidence.releaseManifest[0]! ^ 1;
    if (kind === 'short-retention') f.input.retainUntil = new Date(Date.now() + 86400000).toISOString();
    if (kind === 'extra') Object.assign(f.input, { execute: true });
    if (kind === 'same-reader') Object.assign(f.ports, { reader: f.ports.writer });
    if (kind === 'cancelled') controller.abort();
    await expect(retainHostedInstall176Baseline(f.input, f.ports, controller.signal)).rejects.toThrow(
      'HOSTED_INSTALL176_RETENTION_REVIEW_REQUIRED',
    );
    expect(f.ports.writer.publishEncryptedFile).not.toHaveBeenCalled();
    expect(await readdir(f.directory)).not.toContain('retained-baseline.json');
  }),
);
it.each([
  'lost-write',
  'reader-failure',
  'reader-drift',
  'wrong-key',
  'wrong-size',
  'wrong-hash',
  'wrong-retention',
  'missing-version',
])('keeps an unresolved marker and no completion after %s', (kind) =>
  fixture(async (f) => {
    if (kind === 'lost-write')
      f.ports.writer.publishEncryptedFile.mockRejectedValue(Error('FICTIONAL_WRITE_OUTCOME_UNKNOWN'));
    if (kind === 'reader-failure')
      f.ports.reader.verify.mockRejectedValue(Error('FICTIONAL_PRIVATE_READER_FAILURE'));
    if (kind === 'reader-drift')
      f.ports.reader.verify.mockImplementation(async (artifact) => ({ ...artifact, sha256: 'e'.repeat(64) }));
    if (kind.startsWith('wrong-') || kind === 'missing-version') {
      const original = f.ports.writer.publishEncryptedFile.getMockImplementation()!;
      f.ports.writer.publishEncryptedFile.mockImplementation(async (input) => {
        const result = await original(input);
        if (kind === 'wrong-key') result.key += 'changed';
        if (kind === 'wrong-size') result.byteSize++;
        if (kind === 'wrong-hash') result.sha256 = 'e'.repeat(64);
        if (kind === 'wrong-retention') result.retainUntil = new Date(Date.now() + 86400000).toISOString();
        if (kind === 'missing-version') result.versionId = 'null';
        return result;
      });
    }
    await expect(retainHostedInstall176Baseline(f.input, f.ports, signal())).rejects.toThrow(
      'HOSTED_INSTALL176_RETENTION_REVIEW_REQUIRED',
    );
    expect(f.ports.writer.publishEncryptedFile).toHaveBeenCalledOnce();
    expect(await readdir(f.directory)).toContain('retention-attempt.json');
    expect(await readdir(f.directory)).not.toContain('retained-baseline.json');
    await expect(retainHostedInstall176Baseline(f.input, f.ports, signal())).rejects.toThrow(
      'HOSTED_INSTALL176_RETENTION_REVIEW_REQUIRED',
    );
    expect(f.ports.writer.publishEncryptedFile).toHaveBeenCalledOnce();
  }),
);
it('refuses forged or serialized retained capabilities', () => {
  expect(() =>
    verifiedRetainedHostedInstall176Baseline({ threeEncryptedArtifactsIndependentlyVerified: true }),
  ).toThrow('HOSTED_INSTALL176_RETENTION_REVIEW_REQUIRED');
});
