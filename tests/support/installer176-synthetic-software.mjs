import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { zipSync } from 'fflate';
import { serverBuildIdentity } from '../../scripts/server-build-identity.mjs';
import { hostedRelease176Responses, root, runs } from './hosted-release176-responses.ts';
import { releaseCandidate176Fixture } from './release-candidate176-fixture.ts';
import { verifyHostedRelease176 } from '../../src/tooling/hosted-release176-verification.ts';
import { verifyHostedRelease176Artifact } from '../../src/tooling/hosted-release176-artifact.ts';
import { buildHostedInstall176Baseline } from '../../src/tooling/hosted-install176-baseline.ts';

// Protocol fixture: genuine immutable source and native databases, explicitly
// fictional CI replies and nonexecutable source/image payloads. No live API.
export async function createInstaller176SyntheticBaseline(sourceWorkspace, outputRoot, signal) {
  assert.equal(process.env.CREST_ENV, 'test');
  const workspace = resolve(sourceWorkspace),
    original = process.cwd(),
    fetcher = globalThis.fetch,
    hash = (bytes) => createHash('sha256').update(bytes).digest('hex'),
    git = (...args) =>
      execFileSync('git', ['-C', workspace, ...args], { encoding: 'utf8', windowsHide: true }).trim();
  assert.equal(git('status', '--porcelain'), '');
  const sourceCommit = git('rev-parse', 'HEAD'),
    sourceTree = git('rev-parse', 'HEAD^{tree}'),
    directory = await mkdtemp(join(resolve(outputRoot), 'fictional-installer176-')),
    candidate = releaseCandidate176Fixture();
  candidate.manifest.sourceCommit = sourceCommit;
  candidate.manifest.buildIdentity = await serverBuildIdentity(pathToFileURL(workspace + sep));
  candidate.manifest.migrationRegistrySha256 = candidate.manifest.buildIdentity.migrationRegistrySha256;
  candidate.manifest.compatibility.schemaMaximum = candidate.manifest.buildIdentity.sourceSchemaVersion;
  for (const [field, path] of [
    ['lockfileSha256', 'package-lock.json'],
    ['toolchainSha256', 'release/toolchain.json'],
    ['canonicalMaintenanceSha256', 'docs/CANONICAL_MAINTENANCE.json'],
  ])
    candidate.manifest[field] = hash(await readFile(join(workspace, path)));
  candidate.files['build-manifest.json'] = Buffer.from(JSON.stringify(candidate.manifest));
  const bytes = zipSync(candidate.files),
    artifactPath = join(directory, 'fictional-candidate.zip');
  await writeFile(artifactPath, bytes, { flag: 'wx', mode: 0o600 });
  const responses = hostedRelease176Responses({ sourceCommit, testedCommit: sourceCommit, sourceTree });
  responses.set(root + '/actions/artifacts/500', {
    id: 500,
    name: 'phase-1-candidate-' + sourceCommit + '-attempt-1',
    digest: 'sha256:' + hash(bytes),
    size_in_bytes: bytes.length,
    expired: false,
    expires_at: new Date(Date.now() + 3600000).toISOString(),
    workflow_run: {
      id: runs.main,
      repository_id: 1427689536,
      head_repository_id: 1427689536,
      head_sha: sourceCommit,
    },
  });
  globalThis.fetch = async (url, options) => {
    signal.throwIfAborted();
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, undefined);
    const value = responses.get(String(url));
    assert(value, 'fictional API route must be explicit');
    return new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const ci = await verifyHostedRelease176({ sourceCommit, testedCommit: sourceCommit, runs }, signal),
      softwareProof = await verifyHostedRelease176Artifact(
        { ciProof: ci, artifactId: 500, path: artifactPath },
        signal,
      );
    process.chdir(workspace);
    return await buildHostedInstall176Baseline(
      { softwareProof, sourceWorkspace: workspace, artifactPath, outputRoot: join(workspace, '.local') },
      signal,
    );
  } finally {
    globalThis.fetch = fetcher;
    process.chdir(original);
  }
}
