import {
  expenseCheck as check,
  expenseDate,
  expenseExact,
  expenseHistory,
  expenseId,
  expenseRevision,
  parseExpenseRevision,
} from './expense-contract.ts';
import type { ExpenseRevision } from './expense-contract.ts';

export const registerFields = [
  'search',
  'afterDay',
  'afterExpenseId',
  'targetExpenseId',
  'from',
  'through',
] as const;
export type ExpensePageKey = Readonly<{ afterDay: string; afterExpenseId: string }>;
export type ExpensePageRequest = Readonly<{
  search: string;
  afterDay: string | null;
  afterExpenseId: string | null;
  targetExpenseId: string | null;
  from: string | null;
  through: string | null;
}>;
export const emptyExpenseFilter: ExpensePageRequest = Object.freeze({
  search: '',
  afterDay: null,
  afterExpenseId: null,
  targetExpenseId: null,
  from: null,
  through: null,
});
export type ExpenseRegisterPage = Readonly<{
  schemaVersion: 1;
  businessId: string;
  rows: readonly ExpenseRevision[];
  posted: readonly string[];
  hasMore: boolean;
  revisionCount: string | null;
}>;

export function expensePageRequest(value: unknown): ExpensePageRequest {
  check(expenseExact(value, registerFields));
  const { search, afterDay, afterExpenseId, targetExpenseId, from, through } = value;
  check(
    typeof search === 'string' &&
      Array.from(search).length <= 200 &&
      !Array.from(search).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127),
  );
  check(
    (afterDay === null && afterExpenseId === null) || (expenseDate(afterDay) && expenseId(afterExpenseId)),
  );
  check(
    (from === null && through === null) ||
      (expenseDate(from) && expenseDate(through) && from <= through && search === ''),
  );
  check(
    targetExpenseId === null ||
      (expenseId(targetExpenseId) && afterDay === null && from === null && search === ''),
  );
  return Object.freeze({
    search,
    afterDay,
    afterExpenseId,
    targetExpenseId,
    from,
    through,
  }) as ExpensePageRequest;
}

export function nextExpensePage(page: ExpenseRegisterPage): ExpensePageKey | null {
  if (!page.hasMore) return null;
  const row = page.rows.at(-1);
  check(row);
  return Object.freeze({ afterDay: row.payload.paidOn, afterExpenseId: row.expenseId });
}

// Rows are grouped by the latest payment date, then expense identity. A
// correction may move a purchase between dates, so validate filters only on
// the head of each complete, independently replayed chain.
export function parseExpensePage(
  value: unknown,
  businessId: string,
  input: ExpensePageRequest,
): ExpenseRegisterPage {
  const query = expensePageRequest(input);
  check(
    expenseExact(value, ['schemaVersion', 'businessId', 'rows', 'posted', 'hasMore', 'revisionCount']) &&
      value.schemaVersion === 1 &&
      value.businessId === businessId &&
      expenseId(businessId) &&
      Array.isArray(value.rows) &&
      value.rows.length <= 1000 &&
      Array.isArray(value.posted) &&
      typeof value.hasMore === 'boolean' &&
      (!value.hasMore || value.rows.length > 0),
  );
  const boundary = query.from !== null && (!query.afterExpenseId || !value.hasMore);
  check(
    boundary
      ? expenseRevision(value.revisionCount, true) && BigInt(value.revisionCount) >= BigInt(value.rows.length)
      : value.revisionCount === null,
  );
  const rows = value.rows.map((r) => parseExpenseRevision(r, businessId));
  const latest = new Map(expenseHistory(rows, businessId).latest.map((row) => [row.expenseId, row]));
  const maximum = query.from ? 400 : query.targetExpenseId ? 1 : 25;
  check(latest.size <= maximum && value.posted.length <= latest.size);
  let day = query.afterDay,
    id = query.afterExpenseId;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!,
      prior = rows[i - 1];
    check(
      row.expenseId === prior?.expenseId
        ? BigInt(row.revision) === BigInt(prior.revision) + 1n
        : row.revision === '1',
    );
    if (row.expenseId === rows[i + 1]?.expenseId) continue;
    check(row.revision === latest.get(row.expenseId)?.revision);
    const paid = row.payload.paidOn;
    check(day === null || paid < day || (paid === day && id !== null && row.expenseId < id));
    check(query.from === null || (paid >= query.from && paid <= query.through!));
    check(query.targetExpenseId === null || (row.expenseId === query.targetExpenseId && !value.hasMore));
    day = paid;
    id = row.expenseId;
  }
  const posted: string[] = [];
  for (const item of value.posted) {
    check(
      expenseId(item) &&
        item > (posted.at(-1) ?? '') &&
        latest.has(item) &&
        !latest.get(item)!.payload.voided,
    );
    posted.push(item);
  }
  return Object.freeze({
    schemaVersion: 1,
    businessId,
    rows: Object.freeze(rows),
    posted: Object.freeze(posted),
    hasMore: value.hasMore,
    revisionCount: value.revisionCount as string | null,
  });
}
