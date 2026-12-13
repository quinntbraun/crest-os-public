import pg from 'pg';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const seams = vi.hoisted(() => ({ baseline: vi.fn(), target: vi.fn() }));
vi.mock('../../src/tooling/hosted-install176-baseline.ts', () => ({
  verifiedHostedInstall176Baseline: seams.baseline,
}));
vi.mock('../../src/tooling/hosted-install176-target.ts', () => ({
  inspectHostedInstall176Target: seams.target,
  HostedInstall176TargetError: class extends Error {
    stage = 'catalogs';
  },
}));
import { HostedInstall176TargetError } from '../../src/tooling/hosted-install176-target.ts';
import { reconcileHostedInstall176 } from '../../src/tooling/hosted-install176-reconciliation.ts';

afterEach(() => vi.clearAllMocks());
function fixture() {
  const client = new pg.Client({
    connectionString: 'postgresql://fictional:fictional@127.0.0.1/crest_migrate_0123456789abcdef',
  });
  const query = vi
    .spyOn(client, 'query')
    .mockImplementation(() =>
      Promise.resolve({ rows: [{ acquired: true }], rowCount: 1, command: 'SELECT', oid: 0, fields: [] }),
    );
  const end = vi.spyOn(client, 'end').mockResolvedValue(undefined);
  const artifact = (name: string) => ({
    key: 'fictional/' + name,
    versionId: name,
    sha256: 'a'.repeat(64),
    byteSize: 12,
    retainUntil: '2027-12-08T00:00:00.000Z',
  });
  const baseline = {
    sourceCommit: 'b'.repeat(40),
    migrationRegistrySha256: 'c'.repeat(64),
    source: artifact('source'),
    application: artifact('application'),
    history: artifact('history'),
  };
  seams.baseline.mockReturnValue({
    version: 176,
    software: {
      software: {
        manifest: {
          release: {
            sourceCommit: baseline.sourceCommit,
            migrationRegistrySha256: baseline.migrationRegistrySha256,
          },
        },
      },
    },
  });
  const receipts: {
    intent: null | { value: { baseline: typeof baseline } };
    commit: null | { value: object };
  } = { intent: { value: { baseline } }, commit: { value: {} } };
  const inspect = vi.fn(async () => receipts),
    verify = vi.fn(async (input: ReturnType<typeof artifact>) => ({ ...input }));
  const target = { state: 'installed_empty', coreSchemaVerified: true, exactMigrationHistoryVerified: true };
  seams.target.mockResolvedValue(target);
  const ports = { custody: { inspect }, reader: { verify } } as unknown as Parameters<
    typeof reconcileHostedInstall176
  >[1];
  return {
    client,
    query,
    end,
    baseline,
    receipts,
    inspect,
    verify,
    target,
    input: { client, baselineProof: { fictional: true }, targetSha256: 'd'.repeat(64) },
    ports,
  };
}
it('independently reads all retained versions and recognizes the acknowledged exact installation without writing', async () => {
  const f = fixture(),
    result = await reconcileHostedInstall176(f.input, f.ports, new AbortController().signal);
  expect(result).toMatchObject({
    state: 'installation_acknowledged',
    retainedArtifactsIndependentlyVerified: true,
    coreSchemaVerified: true,
    acknowledgementWritten: false,
    retryAuthorized: false,
    installationAuthorized: false,
    realCustomerImportAuthorized: false,
    productionReady: false,
    completeBackup: false,
  });
  expect(f.verify).toHaveBeenCalledTimes(3);
  expect(f.verify.mock.calls.map(([x]) => x.key)).toEqual([
    'fictional/source',
    'fictional/application',
    'fictional/history',
  ]);
  expect(f.query.mock.calls.map(([sql]) => String(sql)).join('\n')).not.toMatch(
    /INSERT|UPDATE|DELETE|CREATE|ALTER|DROP/,
  );
  expect(f.end).toHaveBeenCalledOnce();
});
it.each([
  ['empty', false, false, 'empty_without_recorded_attempt'],
  ['installed_empty', false, false, 'installed_without_matching_intent_review_required'],
  ['empty', true, false, 'intent_without_installed_schema_review_required'],
  ['empty', true, true, 'acknowledgement_target_mismatch_review_required'],
  ['installed_empty', true, false, 'installed_without_acknowledgement_review_required'],
  ['installed_business_present_review_required', true, true, 'existing_business_review_required'],
])(
  'classifies %s with intent=%s acknowledgement=%s without granting retry',
  async (state, intent, commit, expected) => {
    const f = fixture();
    f.target.state = state as string;
    if (!intent) f.receipts.intent = null;
    if (!commit) f.receipts.commit = null;
    const result = await reconcileHostedInstall176(f.input, f.ports, new AbortController().signal);
    expect(result.state).toBe(expected);
    expect(result.retryAuthorized).toBe(false);
    expect(result.acknowledgementWritten).toBe(false);
    expect(f.verify).toHaveBeenCalledTimes(intent ? 3 : 0);
    expect(f.end).toHaveBeenCalledOnce();
  },
);
it('refuses a different source before reading artifacts or inspecting the database catalog', async () => {
  const f = fixture();
  f.baseline.sourceCommit = 'e'.repeat(40);
  expect((await reconcileHostedInstall176(f.input, f.ports, new AbortController().signal)).state).toBe(
    'source_binding_review_required',
  );
  expect(f.verify).not.toHaveBeenCalled();
  expect(seams.target).not.toHaveBeenCalled();
});
it.each(['key', 'versionId', 'sha256', 'byteSize', 'retainUntil'])(
  'refuses a changed retained %s before inspecting the target',
  async (field) => {
    const f = fixture();
    f.verify.mockImplementation(async (input) => ({
      ...input,
      [field]: field === 'byteSize' ? 13 : 'changed',
    }));
    await expect(reconcileHostedInstall176(f.input, f.ports, new AbortController().signal)).rejects.toThrow(
      'HOSTED_INSTALL176_RECONCILIATION_REVIEW_REQUIRED',
    );
    expect(seams.target).not.toHaveBeenCalled();
    expect(f.end).toHaveBeenCalledOnce();
  },
);
it('reports a closed catalog refusal without claiming an installed database', async () => {
  const f = fixture();
  seams.target.mockRejectedValue(new HostedInstall176TargetError());
  const result = await reconcileHostedInstall176(f.input, f.ports, new AbortController().signal);
  expect(result).toMatchObject({
    state: 'target_review_required',
    targetStage: 'catalogs',
    installationAuthorized: false,
  });
});
it.each(['cancelled', 'locked', 'untrusted-baseline', 'reader-error', 'extra-input', 'remote-no-tls'])(
  'fails closed for %s and releases its dedicated connection',
  async (kind) => {
    const f = fixture(),
      controller = new AbortController();
    if (kind === 'cancelled') controller.abort();
    if (kind === 'locked')
      f.query.mockImplementation(() =>
        Promise.resolve({ rows: [{ acquired: false }], rowCount: 1, command: 'SELECT', oid: 0, fields: [] }),
      );
    if (kind === 'untrusted-baseline')
      seams.baseline.mockImplementation(() => {
        throw Error('private');
      });
    if (kind === 'reader-error') f.verify.mockRejectedValue(Error('private'));
    if (kind === 'extra-input') Object.assign(f.input, { override: true });
    if (kind === 'remote-no-tls') Object.assign(f.client, { host: 'example.invalid' });
    await expect(reconcileHostedInstall176(f.input, f.ports, controller.signal)).rejects.toThrow(
      'HOSTED_INSTALL176_RECONCILIATION_REVIEW_REQUIRED',
    );
    expect(f.end).toHaveBeenCalledOnce();
  },
);
