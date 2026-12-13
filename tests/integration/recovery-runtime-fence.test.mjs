import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';

// Keep local operator files, private workspaces, and Git metadata outside the
// test container. Resolve the dependency junction used by Windows checkouts
// before crossing the Linux filesystem boundary.
async function runtimeFenceMounts() {
  const args = [];
  for (const name of ['src', 'tests/support', 'node_modules', 'package.json']) {
    const source = await realpath(name);
    assert(!source.includes(','));
    args.push('--mount', 'type=bind,source=' + source + ',target=/source/' + name + ',readonly');
  }
  return args;
}
import { recoveryCluster } from '../support/recovery-drill.mjs';

test(
  'incident runtime fence disables real old credentials, drains connections and preserves unselected access',
  { timeout: 120000 },
  async () => {
    const cluster = await recoveryCluster({ maxPreparedTransactions: 4 });
    try {
      const destination = await cluster.database(),
        linux = process.platform === 'linux',
        image = (await readFile(new URL('../../Dockerfile', import.meta.url), 'utf8')).match(
          /^FROM (node:[^\s]+@sha256:[a-f0-9]{64}) AS dependencies$/m,
        )?.[1];
      assert(image);
      const command = linux ? process.execPath : 'docker',
        args = linux
          ? ['--conditions=react-server', 'tests/support/recovery-runtime-fence-linux.mjs']
          : [
              'run',
              '--rm',
              '--pull=never',
              '--interactive',
              '--read-only',
              '--user',
              'node',
              '--cap-drop',
              'ALL',
              '--security-opt',
              'no-new-privileges',
              '--pids-limit',
              '64',
              '--memory',
              '512m',
              '--tmpfs',
              '/tmp:rw,noexec,nosuid,size=32m',
              ...(await runtimeFenceMounts()),
              '--workdir',
              '/source',
              '--env',
              'CREST_ENV=test',
              image,
              'node',
              '--conditions=react-server',
              'tests/support/recovery-runtime-fence-linux.mjs',
            ];
      const env = { CREST_ENV: 'test' };
      for (const key of ['PATH', 'SystemRoot', 'WINDIR']) if (process.env[key]) env[key] = process.env[key];
      const child = spawn(command, args, { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
      let stdout = '',
        stderr = '';
      for (const [stream, key] of [
        [child.stdout, 'out'],
        [child.stderr, 'err'],
      ])
        stream.on('data', (chunk) => {
          if (key === 'out') stdout += chunk;
          else stderr += chunk;
          if (stdout.length > 16384 || stderr.length > 8192) child.kill('SIGKILL');
        });
      child.stdin.on('error', () => {});
      child.stdin.end(JSON.stringify({ destination, forwardSourcePort: !linux }) + '\n');
      const status = await new Promise((resolve, reject) => {
        child.once('error', reject);
        child.once('close', resolve);
      });
      assert.equal(status, 0, stderr);
      const result = JSON.parse(stdout);
      for (const key of [
        'selectedLoginsDisabled',
        'oldConnectionsTerminated',
        'oldPasswordReconnectRefused',
        'unselectedLoginAndConnectionsPreserved',
        'sourceRowsPreserved',
        'failedIntentMadeNoCredentialChanges',
        'ordinaryLoginRefused',
        'privilegedCapabilityRefused',
        'durableIntentDisabledAndDrainedRecordsVerified',
        'freshProcessRuntimeFenceStateVerified',
        'journalTamperAndIncompleteRefused',
        'reenabledAndRecreatedRolesRefused',
        'wrongDatabaseAndOrdinaryStatusReaderRefused',
        'knownRuntimeCoverageVerified',
        'freshProcessKnownRuntimeCoverageVerified',
        'unselectedLiveRuntimeRefused',
        'newAndDelegatedRuntimeAccessRefused',
        'capabilityOwnedPreparedWorkRefused',
        'directCapabilityLoginAndConnectionsRefused',
      ])
        assert.equal(result[key], true);
      assert.equal(result.reopenAuthorized, false);
    } finally {
      await cluster.close();
    }
  },
);
