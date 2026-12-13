import pg from 'pg';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const seams = vi.hoisted(() => ({
  source: vi.fn(),
  baseline: vi.fn(),
  retained: vi.fn(),
  inspect: vi.fn(),
  reserve: vi.fn(),
}));
vi.mock('../../src/tooling/hosted-install176-execution-source.ts', () => ({
  assertHostedInstall176ExecutionSource: seams.source,
}));
vi.mock('../../src/tooling/hosted-install176-baseline.ts', () => ({
  verifiedHostedInstall176Baseline: seams.baseline,
}));
vi.mock('../../src/tooling/hosted-install176-retention.ts', () => ({
  verifiedRetainedHostedInstall176Baseline: seams.retained,
}));
vi.mock('../../src/tooling/hosted-install176-target.ts', () => ({
  inspectHostedInstall176Target: seams.inspect,
  HostedInstall176TargetError: class extends Error {
    stage = 'shape';
  },
}));
vi.mock('../../src/tooling/hosted-install-custody.ts', () => ({
  withHostedInstallReservation: seams.reserve,
}));
import { executeHostedInstall176 } from '../../src/tooling/hosted-install176-execution.ts';

afterEach(() => vi.clearAllMocks());
function fixture() {
  const events: string[] = [],
    client = new pg.Client({
      connectionString: 'postgresql://fictional:fictional@127.0.0.1/crest_migrate_0123456789abcdef',
    }),
    query = vi
      .spyOn(client, 'query')
      .mockImplementation(() =>
        Promise.resolve({ rows: [{ acquired: true }], rowCount: 1, command: 'SELECT', oid: 0, fields: [] }),
      ),
    end = vi.spyOn(client, 'end').mockResolvedValue(undefined),
    baseline = {
      version: 176,
      baselineManifest: Buffer.from(JSON.stringify({ historyArchive: { sha256: 'e'.repeat(64) } })),
      baselineManifestSha256: 'a'.repeat(64),
      historyRowsSha256: 'b'.repeat(64),
      software: {
        software: {
          manifest: { release: { sourceCommit: 'c'.repeat(40), migrationRegistrySha256: 'd'.repeat(64) } },
        },
      },
    },
    retained = {
      baselineManifestSha256: baseline.baselineManifestSha256,
      historyRowsSha256: baseline.historyRowsSha256,
      baseline: {
        sourceCommit: 'c'.repeat(40),
        migrationRegistrySha256: 'd'.repeat(64),
        historySha256: 'e'.repeat(64),
      },
    };
  seams.source.mockImplementation(async () => {
    events.push('source');
  });
  seams.baseline.mockReturnValue(baseline);
  seams.retained.mockReturnValue(retained);
  const empty = { state: 'empty', installerPrivilegesObserved: true },
    installed = {
      state: 'installed_empty',
      coreSchemaVerified: true,
      exactMigrationHistoryVerified: true,
      providerSessionColumnBoundaryVerified: true,
    };
  let observations = 0;
  seams.inspect.mockImplementation(async () => {
    events.push(observations++ === 0 ? 'preflight' : 'verify');
    return observations === 1 ? empty : installed;
  });
  const acknowledge = vi.fn(async () => {
    events.push('acknowledge');
    return { key: 'fictional-commit', versionId: 'fictional-version', sha256: 'a'.repeat(64) };
  });
  seams.reserve.mockImplementation(async (_client, _target, _custody, _baseline, signal, work) => {
    events.push('intent');
    return work({
      signal,
      intent: {
        receipt: { key: 'fictional-intent', versionId: 'fictional-version', sha256: 'b'.repeat(64) },
      },
      assertHeld: async () => {},
      recordCommitAcknowledged: acknowledge,
    });
  });
  const dispatch = vi.fn(async (input: { scriptSha256: string }) => {
      events.push('dispatch');
      return { commitAcknowledged: true as const, scriptSha256: input.scriptSha256 };
    }),
    input = {
      client,
      baselineProof: { fictional: true },
      retainedProof: { fictional: true },
      targetSha256: 'f'.repeat(64),
      scriptSha256: 'a'.repeat(64),
    },
    ports = { custody: {} as Parameters<typeof executeHostedInstall176>[1]['custody'], dispatch };
  return { events, query, end, baseline, retained, empty, installed, acknowledge, input, ports };
}
it('acknowledges only after bound source, empty target, retained intent, single dispatch and exact verification', async () => {
  const f = fixture(),
    result = await executeHostedInstall176(f.input, f.ports, new AbortController().signal);
  expect(f.events).toEqual(['source', 'preflight', 'intent', 'dispatch', 'verify', 'acknowledge']);
  expect(result).toMatchObject({
    coreDatabaseInstalled: true,
    emptyBusinessVerified: true,
    providerStorageSetupRequired: true,
    realCustomerImportAuthorized: false,
    productionReady: false,
    retryAuthorized: false,
  });
  expect(f.ports.dispatch).toHaveBeenCalledOnce();
  expect(f.end).toHaveBeenCalledOnce();
});
it.each([
  'source',
  'binding',
  'preflight',
  'reservation',
  'dispatch',
  'unacknowledged-dispatch',
  'changed-script',
  'verification',
  'acknowledgement',
])('does not retry or certify success after %s failure', async (kind) => {
  const f = fixture();
  let phase = kind;
  if (kind === 'source') seams.source.mockRejectedValue(Error('FICTIONAL_PRIVATE_SOURCE'));
  if (kind === 'binding') f.retained.historyRowsSha256 = 'e'.repeat(64);
  if (kind === 'preflight') f.empty.state = 'installed_empty';
  if (kind === 'reservation')
    seams.reserve.mockRejectedValue(Error('FICTIONAL_PRIVATE_INTENT_OUTCOME_UNKNOWN'));
  if (kind === 'dispatch')
    f.ports.dispatch.mockRejectedValue(Error('FICTIONAL_PRIVATE_COMMIT_OUTCOME_UNKNOWN'));
  if (kind === 'unacknowledged-dispatch') {
    f.ports.dispatch.mockResolvedValue({
      commitAcknowledged: false as unknown as true,
      scriptSha256: f.input.scriptSha256,
    });
    phase = 'dispatch';
  }
  if (kind === 'changed-script') {
    f.ports.dispatch.mockResolvedValue({ commitAcknowledged: true, scriptSha256: 'e'.repeat(64) });
    phase = 'dispatch';
  }
  if (kind === 'verification') f.installed.exactMigrationHistoryVerified = false;
  if (kind === 'acknowledgement')
    f.acknowledge.mockRejectedValue(Error('FICTIONAL_PRIVATE_RECEIPT_OUTCOME_UNKNOWN'));
  const error = await executeHostedInstall176(f.input, f.ports, new AbortController().signal).catch(
    (error) => error,
  );
  expect(error).toMatchObject({
    message: 'HOSTED_INSTALL176_EXECUTION_REVIEW_REQUIRED',
    phase,
    retryAuthorized: false,
    productionReady: false,
    databaseDispatchStarted: ['dispatch', 'verification', 'acknowledgement'].includes(phase),
  });
  expect(JSON.stringify(error)).not.toContain('FICTIONAL_PRIVATE');
  expect(f.ports.dispatch.mock.calls.length).toBeLessThanOrEqual(1);
  if (phase !== 'acknowledgement') expect(f.acknowledge).not.toHaveBeenCalled();
  expect(f.end).toHaveBeenCalledOnce();
});
it.each(['extra', 'bad-sha', 'cancelled'])('refuses %s before a dispatch', async (kind) => {
  const f = fixture(),
    controller = new AbortController();
  if (kind === 'extra') Object.assign(f.input, { override: true });
  if (kind === 'bad-sha') f.input.scriptSha256 = 'not-a-sha';
  if (kind === 'cancelled') controller.abort();
  await expect(executeHostedInstall176(f.input, f.ports, controller.signal)).rejects.toThrow(
    'HOSTED_INSTALL176_EXECUTION_REVIEW_REQUIRED',
  );
  expect(f.ports.dispatch).not.toHaveBeenCalled();
  expect(f.acknowledge).not.toHaveBeenCalled();
});
