import { describe, it, expect } from 'vitest';
import type { ExpenseRevision } from '../../src/bookkeeping/expenses/expense-contract.ts';
import {
  emptyExpenseFilter,
  expensePageRequest,
  nextExpensePage,
  parseExpensePage,
} from '../../src/bookkeeping/expenses/expense-register.ts';
import { exportExpensePages, exportExpenses } from '../../src/bookkeeping/expenses/expense-export.ts';
const id = (n: number) => 'aaaaaaaa-bbbb-4444-aaaa-' + String(n).padStart(12, '0');
const businessId = id(1000),
  range = { businessId, from: '2026-11-01', through: '2026-12-31' };
const query = { ...emptyExpenseFilter, from: range.from, through: range.through };
const row = (i: number, rev = 1, overrides: Partial<ExpenseRevision['payload']> = {}): ExpenseRevision => ({
  businessId,
  expenseId: id(i),
  operationId: id(100 + i * 10 + rev),
  actorId: id(2000),
  revision: String(rev),
  recordedAt: '2026-12-01T00:00:00.000000Z',
  payload: {
    paidOn: '2026-12-01',
    amountCents: '1299',
    description: 'Test cloth',
    vendor: null,
    reference: null,
    notes: null,
    currency: 'USD',
    paymentMethod: 'card',
    category: 'supplies',
    voided: false,
    changeReason: rev > 1 ? 'Amount on slip' : null,
    ...overrides,
  },
});
const page = {
  schemaVersion: 1,
  businessId,
  rows: [row(3), row(2, 1, { paidOn: '2026-10-15' }), row(2, 2, { amountCents: '1337' })],
  posted: [id(3)],
  hasMore: true,
  revisionCount: null,
};
const first = { ...page, revisionCount: '12' },
  last = {
    ...first,
    hasMore: false,
    rows: [row(1, 1, { vendor: '=SUM(B2)' }), row(1, 2, { vendor: '=SUM(B2)', voided: true })],
    posted: [],
  };

describe('expense register', () => {
  it('checks complete chains, reports posted purchases and resumes exclusively after the latest payment', () => {
    const result = parseExpensePage(page, businessId, emptyExpenseFilter);
    expect(result.posted).toEqual([id(3)]);
    expect(nextExpensePage(result)).toEqual({ afterDay: '2026-12-01', afterExpenseId: id(2) });
    expect(
      parseExpensePage({ ...last, revisionCount: null }, businessId, {
        ...emptyExpenseFilter,
        ...nextExpensePage(result),
      }).rows,
    ).toHaveLength(2);
  });
  it.each([
    { afterExpenseId: id(1) },
    { afterDay: '2026-02-29', afterExpenseId: id(1) },
    { from: '2026-01-01' },
    { through: '2026-03-01', from: '2026-03-02' },
    { ...query, search: 'x' },
    { search: 'in\u0000valid' },
    { search: 'é'.repeat(201) },
    { targetExpenseId: id(1), search: 'charged' },
    { ...query, targetExpenseId: id(2) },
    { foreign: true },
  ])('denies ambiguous filters %#', (change) =>
    expect(() => expensePageRequest({ ...emptyExpenseFilter, ...change })).toThrow(),
  );
  it.each([
    { rows: [row(2, 2)] },
    { rows: [row(1), row(3)] },
    { rows: [row(3), row(2), row(3, 2)] },
    { posted: [id(3), id(3)] },
    { posted: [id(7)] },
    { rows: [row(3), row(3, 2, { voided: true })] },
    { rows: [row(3), { ...row(2), operationId: row(3).operationId }] },
    { rows: [], posted: [] },
    { businessId: id(5) },
    { revisionCount: '12' },
    { rows: [{ ...row(3), businessId: id(1) }] },
    { rows: Array.from({ length: 26 }, (_, i) => row(26 - i)) },
  ])('rejects substitution or incomplete pages %#', (change) =>
    expect(() => parseExpensePage({ ...page, ...change }, businessId, emptyExpenseFilter)).toThrow(),
  );
  it('rejects wrong target, repeated cursor, date and missing export marker', () => {
    const single = { ...page, hasMore: false, rows: [row(3)] };
    expect(() =>
      parseExpensePage(single, businessId, { ...emptyExpenseFilter, targetExpenseId: id(2) }),
    ).toThrow();
    expect(() =>
      parseExpensePage(single, businessId, {
        ...emptyExpenseFilter,
        afterDay: '2026-12-01',
        afterExpenseId: id(3),
      }),
    ).toThrow();
    expect(() => parseExpensePage(first, businessId, { ...query, from: '2026-12-05' })).toThrow();
    expect(() => parseExpensePage(page, businessId, query)).toThrow();
  });
  it('exports the same totals and complete safe rows across page boundaries and includes moved dates', async () => {
    const events: number[] = [];
    const files = await exportExpensePages(
      range,
      async (q) => (q.afterExpenseId === null ? first : last),
      (n) => events.push(n),
      new AbortController().signal,
    );
    const expected = exportExpenses({ ...range, history: first.rows.concat(last.rows) });
    const notes = JSON.parse(files.metadata);
    expect(events).toEqual([3, 5]);
    expect(notes.recordedExpenseCents).toBe('2636');
    expect(notes.revisionRowCount).toBe(5);
    expect(notes.formulaEscapes).toEqual([
      { row: 5, column: 'vendor' },
      { row: 6, column: 'vendor' },
    ]);
    expect((await files.csv.text()).trim().split('\r\n').sort()).toEqual(
      expected.csv.trim().split('\r\n').sort(),
    );
  });
  it('releases no file after a concurrent correction or a suspended tab', async () => {
    await expect(
      exportExpensePages(
        range,
        async (q) => (q.afterExpenseId ? { ...last, revisionCount: '13' } : first),
        () => {},
        new AbortController().signal,
      ),
    ).rejects.toThrow();
    const control = new AbortController();
    await expect(
      exportExpensePages(
        range,
        async () => first,
        () => control.abort(),
        control.signal,
      ),
    ).rejects.toThrow();
  });
});
