import { beforeEach, expect, it, vi } from 'vitest';
import {
  analyticalRead,
  analyticalLimits,
  closingLimits,
  wholeBookLimits,
} from '../../src/reports/analytical-reads';
import { financePreviewDatabase, sessionDatabase } from '../../src/security/session-database';

vi.mock('server-only', () => ({}));
const mock = vi.hoisted(() => ({ client: vi.fn(), query: vi.fn(), end: vi.fn() }));
vi.mock('pg', async () => {
  const { EventEmitter } = await import('node:events');
  return {
    default: {
      Client: class extends EventEmitter {
        constructor(options: unknown) {
          super();
          mock.client(options);
        }
        async connect() {}
        query = mock.query;
        async end() {
          mock.end();
          this.emit('end');
        }
      },
    },
  };
});
const config = {
  connectionString: 'postgresql://u:p@127.0.0.1/crest_migrate_0000000000000000',
  environment: 'test' as const,
};
const read = (query: (text: string, values: unknown[]) => Promise<unknown>) =>
  query('SELECT 1 AS result', []);
beforeEach(() => {
  vi.clearAllMocks();
  mock.query.mockImplementation(async (text: string) => ({
    command: text,
    rows: [text.startsWith('SELECT current_user') ? { allowed: true } : { result: 1 }],
  }));
});

it('uses the report budget only on exact whole-book routes', () => {
  for (const route of [
    'owner-activity',
    'owner-batch',
    'owner-today',
    'opening-report-income',
    'opening-report-trial-balance',
    'opening-report-journal',
    'customer-funds-report',
    'receivable-aging',
  ]) {
    expect(analyticalRead(route)).toBe(true);
    expect(analyticalRead(route + '/')).toBe(false);
  }
  for (const route of [
    'owner-review-save',
    'context',
    'report-download-access',
    'opening-journal-post',
    'owner-today?',
    'owner-Today',
    '__proto__',
    'constructor',
    '',
  ]) {
    expect(analyticalRead(route)).toBe(false);
  }
  const { statementMs, queryMs, transactionMs, connectionMs, requestMs, socketMs, clientMs } =
    analyticalLimits;
  const limits = [statementMs, queryMs, transactionMs, connectionMs, requestMs, socketMs, clientMs];
  for (let i = 1; i < limits.length; i++) expect(limits[i]!).toBeGreaterThan(limits[i - 1]!);
});

it('confines the read profile to finance and keeps role and lock controls', async () => {
  const signal = new AbortController().signal;
  await expect(sessionDatabase(config).analyticalTransaction(read, signal)).rejects.toThrow(
    'SESSION_DATABASE_CONFIGURATION_REQUIRED',
  );
  expect(mock.client).not.toHaveBeenCalled();
  const db = financePreviewDatabase(config);
  await expect(db.analyticalTransaction(read, signal)).resolves.toBe(1);
  expect(mock.client).toHaveBeenCalledWith(
    expect.objectContaining({
      statement_timeout: analyticalLimits.statementMs,
      query_timeout: analyticalLimits.queryMs,
      lock_timeout: 3000,
      application_name: 'crest_checked_report',
    }),
  );
  expect(mock.query.mock.calls[0]?.[1]).toEqual(['crest_finance_preview']);
  expect(mock.query.mock.calls[1]?.[0]).toBe('BEGIN ISOLATION LEVEL READ COMMITTED');
  expect(mock.query.mock.calls[2]?.[0]).toContain(
    "SET LOCAL transaction_timeout='" + analyticalLimits.transactionMs + "ms'",
  );
  expect(mock.query.mock.calls.at(-1)?.[0]).toBe('COMMIT');
  await expect(db.commandTransaction(read, signal)).resolves.toBe(1);
  expect(mock.client).toHaveBeenLastCalledWith(
    expect.objectContaining({ statement_timeout: 10000, query_timeout: 11000 }),
  );
});

it.each(['read', 'commit', 'failed commit'] as const)(
  'discards interrupted or rolled back results during %s',
  async (when) => {
    const controller = new AbortController();
    const run = mock.query.getMockImplementation()!;
    mock.query.mockImplementation(async (text: string) => {
      if (text === 'COMMIT' && when === 'failed commit') return { command: 'ROLLBACK' };
      if ((text === 'COMMIT' && when === 'commit') || (text === 'SELECT 1 AS result' && when === 'read'))
        controller.abort();
      return run(text);
    });
    await expect(
      financePreviewDatabase(config).analyticalTransaction(read, controller.signal),
    ).rejects.toThrow('SESSION_DATABASE_FAILED');
    expect(mock.query.mock.calls.filter(([text]) => text === 'COMMIT')).toHaveLength(when === 'read' ? 0 : 1);
    expect(mock.end).toHaveBeenCalled();
  },
);

it('bounds the two full checks required for a signed month and excludes other writes', async () => {
  const database = financePreviewDatabase(config);
  const signal = new AbortController().signal;
  expect(wholeBookLimits('period-closing-save')).toBe(closingLimits);
  expect(wholeBookLimits('period-close-workspace')).toBe(closingLimits);
  expect(wholeBookLimits('period-closing-lookup')).toBeNull();
  expect(wholeBookLimits('period-closing-save/')).toBeNull();
  expect(wholeBookLimits('opening-journal-post')).toBeNull();
  expect(wholeBookLimits('owner-activity')).toBe(analyticalLimits);
  expect(closingLimits.transactionMs).toBeGreaterThan(2 * closingLimits.queryMs);
  expect(closingLimits.clientMs).toBeGreaterThan(closingLimits.socketMs);
  await expect(database.monthCloseTransaction(read, signal)).resolves.toBe(1);
  expect(mock.client).toHaveBeenCalledWith(
    expect.objectContaining({ statement_timeout: closingLimits.statementMs, lock_timeout: 3000 }),
  );
  expect(mock.query.mock.calls[2]?.[0]).toContain(
    "SET LOCAL transaction_timeout='" + closingLimits.transactionMs + "ms'",
  );
  expect(mock.query.mock.calls.at(-1)?.[0]).toBe('COMMIT');
  await expect(sessionDatabase(config).monthCloseTransaction(read, signal)).rejects.toThrow(
    'SESSION_DATABASE_CONFIGURATION_REQUIRED',
  );
});
