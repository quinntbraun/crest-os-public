import pg from 'pg';
import { resolve } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const compatibility = vi.hoisted(() => ({ productionActivation: 'ready' }));
const windowsFile = vi.hoisted(() => vi.fn());
vi.mock('../../release/compatibility.json', () => ({ default: compatibility }));
vi.mock('../../src/tooling/private-windows-file.ts', () => ({ assertPrivateWindowsFile: windowsFile }));
const seams = vi.hoisted(() => ({
  profile: vi.fn(),
  ci: vi.fn(),
  artifact: vi.fn(),
  source: vi.fn(),
  baseline: vi.fn(),
  details: vi.fn(),
  text: vi.fn(),
  tls: vi.fn(),
  custody: vi.fn(),
  vault: vi.fn(),
  encrypt: vi.fn(),
  retain: vi.fn(),
  prepare: vi.fn(),
  execute: vi.fn(),
  reconcile: vi.fn(),
  target: vi.fn(),
  realpath: vi.fn(),
  lstat: vi.fn(),
  open: vi.fn(),
  ExecutionError: class extends Error {
    readonly databaseDispatchStarted: boolean;
    constructor(_phase: string, started: boolean) {
      super('PRIVATE EXECUTION DETAIL');
      this.databaseDispatchStarted = started;
    }
  },
}));
vi.mock('../../src/tooling/hosted-install176-operator-profile.ts', () => ({
  readHostedInstall176OperatorProfile: seams.profile,
}));
vi.mock('../../src/tooling/hosted-release176-verification.ts', () => ({ verifyHostedRelease176: seams.ci }));
vi.mock('../../src/tooling/hosted-release176-artifact.ts', () => ({
  verifyHostedRelease176Artifact: seams.artifact,
}));
vi.mock('../../src/tooling/hosted-install176-execution-source.ts', () => ({
  assertHostedInstall176OperatorSource: seams.source,
}));
vi.mock('../../src/tooling/hosted-install176-baseline.ts', () => ({
  buildHostedInstall176Baseline: seams.baseline,
  verifiedHostedInstall176Baseline: seams.details,
}));
vi.mock('../../src/tooling/private-tool-files.ts', () => ({ readPrivateToolText: seams.text }));
vi.mock('node:tls', () => ({ createSecureContext: seams.tls }));
vi.mock('node:fs/promises', () => ({ realpath: seams.realpath, lstat: seams.lstat, open: seams.open }));
vi.mock('../../src/tooling/hosted-install-custody.ts', () => ({
  createB2HostedInstallCustody: seams.custody,
}));
vi.mock('../../src/tooling/recovery-vault.ts', () => ({ createB2RecoveryVault: seams.vault }));
vi.mock('../../src/tooling/recovery-database-capture.ts', () => ({
  createPinnedRecoveryReleaseAgeEncryption: seams.encrypt,
}));
vi.mock('../../src/tooling/hosted-install176-retention.ts', () => ({
  retainHostedInstall176Baseline: seams.retain,
}));
vi.mock('../../src/tooling/hosted-install176-psql.ts', () => ({
  prepareHostedInstall176Psql: seams.prepare,
}));
vi.mock('../../src/tooling/hosted-install176-execution.ts', () => ({
  executeHostedInstall176: seams.execute,
  HostedInstall176ExecutionError: seams.ExecutionError,
}));
vi.mock('../../src/tooling/hosted-install176-reconciliation.ts', () => ({
  reconcileHostedInstall176: seams.reconcile,
}));
vi.mock('../../src/tooling/hosted-install176-target.ts', () => ({
  inspectHostedInstall176Target: seams.target,
}));
import {
  runHostedInstall176OperatorCommand,
  runHostedInstall176InspectionCommand,
} from '../../src/tooling/hosted-install176-operator-command.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
function fixture() {
  compatibility.productionActivation = 'ready';
  windowsFile.mockResolvedValue(undefined);
  vi.stubGlobal(
    'process',
    new Proxy(process, {
      get(target, name) {
        if (name === 'platform') return 'linux';
        if (name === 'getuid') return () => 1234;
        return Reflect.get(target, name, target);
      },
    }),
  );
  vi.stubEnv('CREST_ENV', 'production');
  const events: string[] = [],
    writes: { path: string; value: string }[] = [],
    synced: string[] = [],
    args = ['--profile', resolve('.local/fictional-private-install.json')],
    outputRoot = resolve('.local');
  const profile = {
    release: {
      sourceCommit: 'a'.repeat(40),
      testedCommit: 'b'.repeat(40),
      runs: { main: 1, recovery: 2, expense: 3, commercial: 4 },
      artifactId: 5,
      artifactPath: resolve('.local/fictional.zip'),
      sourceWorkspace: resolve('.'),
      outputRoot,
    },
    target: {
      connectionString: 'postgresql://fictional:PRIVATE_DATABASE_PASSWORD@127.0.0.1/fictional',
      rootCertificate: resolve('.local/fictional-ca.pem'),
      targetSha256: 'c'.repeat(64),
    },
    backup: {
      region: 'us-east-005',
      bucket: 'fictional-installer176',
      writer: { accessKeyId: 'fictional-writer-key', secretAccessKey: 'PRIVATE_WRITER_SECRET' },
      reader: { accessKeyId: 'fictional-reader-key', secretAccessKey: 'PRIVATE_READER_SECRET' },
      recipient: 'age1' + 'a'.repeat(58),
      retainUntil: '2027-01-12T00:00:00.000Z',
      ageExecutable: resolve('.local/fictional-age'),
    },
  };
  const baselineProof = { fictionalBaseline: true },
    retainedProof = { fictionalRetention: true },
    softwareProof = { fictionalSoftware: true };
  const connect = vi.spyOn(pg.Client.prototype, 'connect').mockImplementation(() => {
    events.push('connect');
    expect(process.env.CREST_ENV).toBe('production');
    return Promise.resolve();
  });
  const end = vi.spyOn(pg.Client.prototype, 'end').mockResolvedValue(undefined);
  const query = vi.spyOn(pg.Client.prototype, 'query').mockImplementation((sql: unknown) => {
    events.push(String(sql).includes('unlock') ? 'unlock' : 'lock');
    return Promise.resolve({
      rows: [{ acquired: true, released: true }],
      rowCount: 1,
      command: 'SELECT',
      oid: 0,
      fields: [],
    });
  });
  seams.profile.mockImplementation(async () => {
    events.push('profile');
    return { forOperator: () => profile };
  });
  seams.ci.mockImplementation(async () => {
    events.push('ci');
    return {};
  });
  seams.artifact.mockImplementation(async () => {
    events.push('artifact');
    return softwareProof;
  });
  seams.source.mockImplementation(async () => {
    events.push('source');
    expect(process.env.CREST_ENV).toBe('production');
  });
  seams.baseline.mockImplementation(async () => {
    events.push('baseline');
    expect(process.env.CREST_ENV).toBe('test');
    expect(connect).not.toHaveBeenCalled();
    expect(seams.vault).not.toHaveBeenCalled();
    expect(seams.custody).not.toHaveBeenCalled();
    return baselineProof;
  });
  seams.details.mockReturnValue({
    version: 176,
    baselineManifestSha256: 'd'.repeat(64),
    directory: resolve('.local/fictional-baseline'),
  });
  seams.text.mockImplementation(async () => {
    events.push('certificate');
    return '-----BEGIN CERTIFICATE-----\nFICTIONAL PUBLIC CERTIFICATE\n-----END CERTIFICATE-----';
  });
  const prior = { intent: null as object | null, commit: null as object | null },
    inspect = vi.fn(async () => {
      events.push('prior');
      return prior;
    }),
    closeCustody = vi.fn(),
    closeReader = vi.fn(),
    closeWriter = vi.fn();
  seams.custody.mockReturnValue({ custody: { inspect }, close: closeCustody });
  const reader = { verify: vi.fn() },
    writer = { publishEncryptedFile: vi.fn() };
  seams.vault.mockImplementation((config) =>
    config.accessKeyId === profile.backup.reader.accessKeyId
      ? { vault: reader, close: closeReader }
      : { vault: writer, close: closeWriter },
  );
  const target = { state: 'empty', installerPrivilegesObserved: true };
  seams.target.mockImplementation(async () => {
    events.push('target');
    return target;
  });
  seams.encrypt.mockResolvedValue(vi.fn());
  seams.realpath.mockResolvedValue(outputRoot);
  seams.lstat.mockResolvedValue({ isDirectory: () => true, mode: 0o700, uid: 1234 });
  seams.open.mockImplementation(async (path: string, flag: string) => ({
    writeFile: async (value: string) => {
      writes.push({ path, value });
      events.push(path.endsWith('.attempt.json') ? 'marker' : 'completion');
    },
    sync: async () => {
      if (flag === 'wx') synced.push(path);
    },
    close: async () => {
      if (flag === 'wx') expect(process.env.CREST_ENV).toBe('production');
    },
  }));
  seams.retain.mockImplementation(async () => {
    events.push('retain');
    expect(writes.some((row) => row.path.endsWith('.attempt.json'))).toBe(true);
    return retainedProof;
  });
  seams.prepare.mockImplementation(async () => {
    events.push('prepare');
    return { scriptSha256: 'e'.repeat(64), dispatch: vi.fn() };
  });
  const installed = {
    sourceCommit: 'b'.repeat(40),
    coreDatabaseInstalled: true,
    realCustomerImportAuthorized: false,
    productionReady: false,
    retryAuthorized: false,
  };
  seams.execute.mockImplementation(async () => {
    events.push('install');
    return installed;
  });
  seams.reconcile.mockResolvedValue({
    state: 'installation_acknowledged',
    acknowledgementWritten: false,
    realCustomerImportAuthorized: false,
    retryAuthorized: false,
    productionReady: false,
    completeBackup: false,
  });
  return {
    events,
    writes,
    synced,
    args,
    profile,
    prior,
    inspect,
    target,
    connect,
    end,
    query,
    closeCustody,
    closeReader,
    closeWriter,
    baselineProof,
    retainedProof,
    softwareProof,
  };
}
it('opens no live connection in the disposable producer, retains before dispatch and writes only secret-free local receipts', async () => {
  const f = fixture(),
    result = await runHostedInstall176OperatorCommand(f.args, new AbortController().signal);
  expect(f.events).toEqual([
    'profile',
    'ci',
    'artifact',
    'source',
    'baseline',
    'source',
    'certificate',
    'connect',
    'lock',
    'target',
    'prior',
    'unlock',
    'marker',
    'retain',
    'prepare',
    'install',
    'completion',
  ]);
  expect(result).toMatchObject({
    coreDatabaseInstalled: true,
    operatorCommandCompleted: true,
    localAttemptRecorded: true,
    realCustomerImportAuthorized: false,
    productionActivated: false,
    completeBackup: false,
    retryAuthorized: false,
  });
  expect(seams.execute.mock.calls[0]![0]).toMatchObject({
    baselineProof: f.baselineProof,
    retainedProof: f.retainedProof,
    targetSha256: f.profile.target.targetSha256,
  });
  expect(f.writes).toHaveLength(2);
  expect(JSON.stringify(f.writes)).not.toMatch(
    /PRIVATE_DATABASE_PASSWORD|PRIVATE_WRITER_SECRET|PRIVATE_READER_SECRET|BEGIN CERTIFICATE/,
  );
  for (const close of [f.end, f.closeCustody, f.closeReader, f.closeWriter])
    expect(close).toHaveBeenCalledOnce();
  expect(process.env.CREST_ENV).toBe('production');
});
it('checks native Windows private-file access before reading secrets and syncs both attempt files', async () => {
  const f = fixture();
  vi.stubGlobal(
    'process',
    new Proxy(process, {
      get(target, name) {
        if (name === 'platform') return 'win32';
        return Reflect.get(target, name, target);
      },
    }),
  );
  const result = await runHostedInstall176OperatorCommand(f.args, new AbortController().signal);
  expect(result).toMatchObject({
    localAttemptRecorded: true,
    coreDatabaseInstalled: true,
    productionActivated: false,
  });
  expect(windowsFile).toHaveBeenCalledWith(f.args[1], 'private-data', expect.any(AbortSignal));
  expect(windowsFile.mock.invocationCallOrder[0]).toBeLessThan(seams.profile.mock.invocationCallOrder[0]!);
  expect(f.writes).toHaveLength(2);
  expect(f.synced).toEqual(f.writes.map((row) => row.path));
  expect(seams.open.mock.calls.every(([, flag]) => flag === 'wx')).toBe(true);
});
it('refuses unsafe Windows file access before loading any credentials or contacting a provider', async () => {
  const f = fixture();
  vi.stubGlobal(
    'process',
    new Proxy(process, {
      get(target, name) {
        if (name === 'platform') return 'win32';
        return Reflect.get(target, name, target);
      },
    }),
  );
  windowsFile.mockRejectedValue(Error('PRIVATE PATH'));
  await expect(
    runHostedInstall176OperatorCommand(f.args, new AbortController().signal),
  ).rejects.toMatchObject({ phase: 'profile', retryAuthorized: false, databaseDispatchStarted: false });
  expect(seams.profile).not.toHaveBeenCalled();
  expect(seams.ci).not.toHaveBeenCalled();
  expect(f.connect).not.toHaveBeenCalled();
});
it('refuses a writable Windows attempt directory before recording or uploading a baseline', async () => {
  const f = fixture();
  vi.stubGlobal(
    'process',
    new Proxy(process, {
      get(target, name) {
        if (name === 'platform') return 'win32';
        return Reflect.get(target, name, target);
      },
    }),
  );
  windowsFile.mockResolvedValueOnce(undefined).mockRejectedValueOnce(Error('PRIVATE DIRECTORY'));
  await expect(
    runHostedInstall176OperatorCommand(f.args, new AbortController().signal),
  ).rejects.toMatchObject({ phase: 'preflight', databaseDispatchStarted: false, retryAuthorized: false });
  expect(seams.open).not.toHaveBeenCalled();
  expect(seams.retain).not.toHaveBeenCalled();
  expect(seams.execute).not.toHaveBeenCalled();
  expect(f.end).toHaveBeenCalledOnce();
});
it('refuses overlapping operator invocations while the first retained upload is unresolved', async () => {
  const f = fixture();
  let release: () => void = () => {},
    entered: () => void = () => {};
  const waiting = new Promise<void>((done) => {
      release = done;
    }),
    started = new Promise<void>((done) => {
      entered = done;
    });
  seams.retain.mockImplementation(async () => {
    entered();
    await waiting;
    return f.retainedProof;
  });
  const first = runHostedInstall176OperatorCommand(f.args, new AbortController().signal);
  await started;
  try {
    expect(process.env.CREST_ENV).toBe('production');
    await expect(
      runHostedInstall176OperatorCommand(f.args, new AbortController().signal),
    ).rejects.toMatchObject({ phase: 'profile', databaseDispatchStarted: false });
    expect(seams.profile).toHaveBeenCalledOnce();
    expect(seams.retain).toHaveBeenCalledOnce();
  } finally {
    release();
  }
  expect(await first).toMatchObject({ coreDatabaseInstalled: true, productionActivated: false });
});
it('restores production guards after cancellation during the disposable baseline phase', async () => {
  const f = fixture(),
    controller = new AbortController();
  seams.baseline.mockImplementation(async () => {
    controller.abort();
    return f.baselineProof;
  });
  await expect(runHostedInstall176OperatorCommand(f.args, controller.signal)).rejects.toMatchObject({
    phase: 'source',
    databaseDispatchStarted: false,
    retryAuthorized: false,
  });
  expect(process.env.CREST_ENV).toBe('production');
  expect(f.connect).not.toHaveBeenCalled();
  expect(seams.custody).not.toHaveBeenCalled();
});
it('inspection never reserves, encrypts, publishes, dispatches or writes an acknowledgement or local attempt', async () => {
  const f = fixture(),
    result = await runHostedInstall176InspectionCommand(f.args, new AbortController().signal);
  expect(result).toMatchObject({
    acknowledgementWritten: false,
    retryAuthorized: false,
    productionReady: false,
  });
  expect(seams.reconcile).toHaveBeenCalledOnce();
  for (const call of [seams.encrypt, seams.retain, seams.prepare, seams.execute, seams.open])
    expect(call).not.toHaveBeenCalled();
  expect(seams.vault).toHaveBeenCalledTimes(1);
  expect(f.closeWriter).not.toHaveBeenCalled();
  expect(f.end).toHaveBeenCalledOnce();
});
it.each([
  'profile',
  'ci',
  'artifact',
  'source-before',
  'baseline',
  'source-after',
  'certificate',
  'connect',
  'target',
  'intent',
  'commit',
  'encrypt',
  'marker',
  'retention',
  'preparation',
  'installation',
  'completion',
])('fails at %s without an unsafe retry and always restores the production environment', async (kind) => {
  const f = fixture(),
    privateError = Error('PRIVATE_DATABASE_PASSWORD PRIVATE_WRITER_SECRET');
  if (kind === 'profile') seams.profile.mockRejectedValue(privateError);
  if (kind === 'ci') seams.ci.mockRejectedValue(privateError);
  if (kind === 'artifact') seams.artifact.mockRejectedValue(privateError);
  if (kind === 'source-before') seams.source.mockRejectedValueOnce(privateError);
  if (kind === 'baseline') seams.baseline.mockRejectedValue(privateError);
  if (kind === 'source-after')
    seams.source.mockResolvedValueOnce(undefined).mockRejectedValueOnce(privateError);
  if (kind === 'certificate') seams.text.mockResolvedValue('-----BEGIN PRIVATE KEY-----');
  if (kind === 'connect') f.connect.mockRejectedValue(privateError);
  if (kind === 'target') f.target.state = 'installed_empty';
  if (kind === 'intent') f.prior.intent = {};
  if (kind === 'commit') f.prior.commit = {};
  if (kind === 'encrypt') seams.encrypt.mockRejectedValue(privateError);
  if (kind === 'marker') seams.open.mockRejectedValue(Object.assign(privateError, { code: 'EEXIST' }));
  if (kind === 'retention') seams.retain.mockRejectedValue(privateError);
  if (kind === 'preparation') seams.prepare.mockRejectedValue(privateError);
  if (kind === 'installation') seams.execute.mockRejectedValue(new seams.ExecutionError('dispatch', true));
  if (kind === 'completion')
    seams.open.mockImplementation(async (path: string) => {
      if (path.endsWith('.completion.json')) throw privateError;
      return {
        writeFile: async (value: string) => {
          f.writes.push({ path, value });
        },
        sync: async () => {},
        close: async () => {},
      };
    });
  const result = await runHostedInstall176OperatorCommand(f.args, new AbortController().signal).then(
    () => null,
    (error) => error,
  );
  expect(String(result)).toBe('HostedInstall176OperatorError: HOSTED_INSTALL176_OPERATOR_REVIEW_REQUIRED');
  expect(result.retryAuthorized).toBe(false);
  expect(result.databaseDispatchStarted).toBe(kind === 'installation' || kind === 'completion');
  expect(process.env.CREST_ENV).toBe('production');
  const phases: Record<string, string> = {
    profile: 'profile',
    ci: 'software',
    artifact: 'software',
    'source-before': 'source',
    baseline: 'baseline',
    'source-after': 'source',
    certificate: 'preflight',
    connect: 'preflight',
    target: 'preflight',
    intent: 'preflight',
    commit: 'preflight',
    encrypt: 'preflight',
    marker: 'attempt',
    retention: 'retention',
    preparation: 'preparation',
    installation: 'installation',
    completion: 'completion',
  };
  expect(result.phase).toBe(phases[kind]);
  if (kind === 'marker') {
    expect(seams.retain).not.toHaveBeenCalled();
    expect(f.closeWriter).not.toHaveBeenCalled();
  }
  if (!['installation', 'completion'].includes(kind)) expect(seams.execute).not.toHaveBeenCalled();
  if (['source-before', 'baseline', 'source-after'].includes(kind)) {
    expect(f.connect).not.toHaveBeenCalled();
    expect(seams.custody).not.toHaveBeenCalled();
  }
  if (
    ['marker', 'retention', 'preparation', 'installation', 'completion'].includes(kind) &&
    kind !== 'marker'
  )
    expect(f.writes.some((row) => row.path.endsWith('.attempt.json'))).toBe(true);
});
it.each([
  'cancelled',
  'extra-args',
  'relative-profile',
  'test-environment',
  'ssl-bypass',
  'blocked-local-release',
])('rejects %s before loading secrets or opening a connection', async (kind) => {
  const f = fixture(),
    controller = new AbortController();
  if (kind === 'cancelled') controller.abort();
  if (kind === 'extra-args') f.args.push('--retry');
  if (kind === 'relative-profile') f.args[1] = 'private.json';
  if (kind === 'test-environment') vi.stubEnv('CREST_ENV', 'test');
  if (kind === 'ssl-bypass') vi.stubEnv('NODE_TLS_REJECT_UNAUTHORIZED', '0');
  if (kind === 'blocked-local-release') compatibility.productionActivation = 'blocked';
  await expect(runHostedInstall176OperatorCommand(f.args, controller.signal)).rejects.toThrow(
    'HOSTED_INSTALL176_OPERATOR_REVIEW_REQUIRED',
  );
  expect(seams.profile).not.toHaveBeenCalled();
  expect(f.connect).not.toHaveBeenCalled();
});
