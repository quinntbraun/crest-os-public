import {expect, it, vi} from 'vitest';
import {incomePostingPages, IncomePostingsChanged} from '../../src/client/income-postings';

const period = {businessId: 'business', throughOn: '2026-06-30', fromOn: '2026-06-01', timeZone: 'UTC'};
const account = {accountId: 'account', debitCents: '789', creditCents: '20'};
const expense = {
  accountId: account.accountId, effectiveOn: period.fromOn, lineId: 'expense',
  source: {kind: 'posted_expense', id: 'bill'}, debitCents: '789', creditCents: '0', runningBalanceCents: '889',
};
const earlier = {...expense, lineId: 'earlier', effectiveOn: '2026-05-31', debitCents: '100', runningBalanceCents: '100'};
const credit = {...expense, lineId: 'credit', effectiveOn: period.throughOn,
  debitCents: '0', creditCents: '20', runningBalanceCents: '869'};
const first = {
  ...period, sourceSha256: 'a'.repeat(64), observedAt: '2026-07-01T00:00:00.000000Z',
  hasMore: true, nextAfterLineId: expense.lineId, rows: [earlier, expense],
};
const last = {...first, hasMore: false, nextAfterLineId: null, rows: [credit]};

function start(read: Parameters<typeof incomePostingPages>[2], expected = account) {
  return incomePostingPages(period, expected, read, new AbortController().signal);
}

it('reads one page per request and checks dated entries against both sides of the account', async () => {
  const read = vi.fn(async (after: string | null) => after ? last : first);
  const pages = start(read);
  expect(read).not.toHaveBeenCalled();
  expect((await pages.next()).value).toEqual({more: true, lines: [expense], observedAt: first.observedAt});
  expect(read.mock.calls).toEqual([[null, null]]);
  expect((await pages.next()).value).toEqual({more: false, lines: [credit], observedAt: last.observedAt});
  expect(read.mock.calls[1]).toEqual([expense.lineId, first.sourceSha256]);
  expect((await pages.next()).done).toBe(true);
  expect(read).toHaveBeenCalledTimes(2);
});

it('excludes opening entries from income while preserving ledger continuity', async () => {
  const opening = {...earlier, effectiveOn: period.fromOn, source: {kind: 'opening_cutover', id: 'opening'}};
  const pages = start(async () => ({...last, rows: [opening, expense, credit]}));
  expect((await pages.next()).value).toMatchObject({more: false, lines: [expense, credit]});
});

it('refuses an equal net with different debits and credits', async () => {
  const pages = start(async () => ({...last, rows: [earlier, expense, credit]}),
    {...account, debitCents: '790', creditCents: '21'});
  await expect(pages.next()).rejects.toThrow(IncomePostingsChanged);
});

it.each([
  ['different business', {...last, businessId: 'another'}],
  ['different cutoff', {...last, throughOn: '2026-07-01'}],
  ['different time zone', {...last, timeZone: 'America/New_York'}],
  ['different source', {...last, sourceSha256: 'b'.repeat(64)}],
  ['cross-account line', {...last, rows: [{...credit, accountId: 'different'}]}],
  ['repeated line', {...last, rows: [{...credit, lineId: earlier.lineId}]}],
  ['misordered pages', {...last, rows: [{...credit, effectiveOn: '2026-05-31'}]}],
  ['later line', {...last, rows: [{...credit, effectiveOn: '2026-07-01'}]}],
  ['discontinuous running balance', {...last, rows: [{...credit, runningBalanceCents: '868'}]}],
  ['unsubstantiated continuation', {...last, hasMore: true}],
  ['wrong cursor', {...last, hasMore: true, nextAfterLineId: earlier.lineId}],
] as const)('refuses a %s before showing the affected page', async (_, changed) => {
  const pages = start(async after => after ? changed : first);
  await pages.next();
  await expect(pages.next()).rejects.toThrow(IncomePostingsChanged);
});

it('discards an in-flight response and issues no further reads when closed', async () => {
  const controller = new AbortController();
  const read = vi.fn(async () => {
    controller.abort();
    return first;
  });
  const pages = incomePostingPages(period, account, read, controller.signal);
  await expect(pages.next()).rejects.toMatchObject({name: 'AbortError'});
  expect((await pages.next()).done).toBe(true);
  expect(read).toHaveBeenCalledTimes(1);
});
