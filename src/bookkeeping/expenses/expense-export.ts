import { expenseCheck, expenseDate, expenseDollars, expenseHistory } from './expense-contract.ts';
import { emptyExpenseFilter, nextExpensePage, parseExpensePage } from './expense-register.ts';
import type { ExpensePageKey, ExpensePageRequest } from './expense-register.ts';

const columns = [
  'expense_id',
  'revision',
  'is_current',
  'status',
  'paid_on',
  'currency',
  'amount_cents',
  'amount_usd',
  'reportable_amount_cents',
  'reportable_amount_usd',
  'category',
  'description',
  'vendor',
  'payment_method',
  'reference',
  'notes',
  'change_reason',
  'recorded_at',
  'operation_id',
  'actor_id',
];
type Range = Readonly<{ businessId: string; from: string; through: string }>;

function expenseCsv({ businessId, from, through }: Range) {
  expenseCheck(expenseDate(from) && expenseDate(through) && from <= through);
  const escapes: { row: number; column: string }[] = [];
  const categories = new Map<string, bigint>();
  let total = 0n,
    currentRecordCount = 0,
    revisionRowCount = 0;
  function line(fields: string[], row: number) {
    return (
      fields
        .map((value, column) => {
          let cell = value;
          if (row > 0 && (cell.startsWith("'") || ['=', '+', '-', '@'].includes(cell.trimStart()[0] ?? ''))) {
            cell = "'" + cell;
            escapes.push({ row, column: columns[column]! });
          }
          return '"' + cell.replaceAll('"', '""') + '"';
        })
        .join(',') + '\r\n'
    );
  }
  return {
    header: line(columns, 0),
    append(input: unknown) {
      const history = expenseHistory(input, businessId);
      const current = new Map<string, string>();
      for (const row of history.latest) {
        const p = row.payload;
        if (p.paidOn < from || p.paidOn > through) continue;
        current.set(row.expenseId, row.revision);
        currentRecordCount++;
        if (!p.voided) {
          total += BigInt(p.amountCents);
          categories.set(p.category, (categories.get(p.category) ?? 0n) + BigInt(p.amountCents));
        }
      }
      // Include all corrections, even when the old payment date was outside the period.
      const rows: string[] = [];
      for (const row of history.rows) {
        if (!current.has(row.expenseId)) continue;
        const p = row.payload,
          isCurrent = current.get(row.expenseId) === row.revision;
        const reportable = isCurrent && !p.voided ? p.amountCents : '0';
        revisionRowCount++;
        rows.push(
          line(
            [
              row.expenseId,
              row.revision,
              String(isCurrent),
              p.voided ? 'void' : 'recorded',
              p.paidOn,
              p.currency,
              p.amountCents,
              expenseDollars(p.amountCents),
              reportable,
              expenseDollars(reportable),
              p.category,
              p.description,
              p.vendor ?? '',
              p.paymentMethod,
              p.reference ?? '',
              p.notes ?? '',
              p.changeReason ?? '',
              row.recordedAt,
              row.operationId,
              row.actorId,
            ],
            revisionRowCount + 1,
          ),
        );
      }
      return rows.join('');
    },
    metadata: () =>
      JSON.stringify(
        {
          profile: 'crest.owner-cash-expenses.v1',
          businessId,
          from,
          through,
          currency: 'USD',
          basis: 'Owner-entered paid expenses. Latest revision per expense. Voids excluded from totals.',
          amountColumns:
            'amount_cents/amount_usd retain each historical amount. Sum reportable_amount_cents/reportable_amount_usd. Superseded and void revisions contribute zero. is_current identifies the latest revision.',
          recordedExpenseCents: total.toString(),
          recordedExpenseUsd: expenseDollars(total.toString()),
          categories: Object.fromEntries([...categories].map(([k, v]) => [k, v.toString()])),
          currentRecordCount,
          revisionRowCount,
          formulaEscapes: escapes,
          privacy: 'Private business data. No receipt bytes or public receipt URLs.',
          limitations:
            'This file covers the expense list only. It does not establish profit, deductibility, reconciliation, ledger balances, receipt completeness, source completeness or recoverability.',
        },
        null,
        2,
      ) + '\n',
  };
}

export function exportExpenses(input: Range & Readonly<{ history: unknown }>) {
  const writer = expenseCsv(input);
  const csv = writer.header + writer.append(input.history);
  expenseCheck(new TextEncoder().encode(csv).byteLength <= 8 * 1024 * 1024);
  return Object.freeze({ csv, metadata: writer.metadata() });
}

// Expense revisions are immutable. Each write appends one row, including
// corrections and voids. Check the full business row count in the same SQL
// statements as the first and last pages, even for a narrow date range. The
// caller also rechecks the session, business and recovery epoch before release.
export async function exportExpensePages(
  range: Range,
  read: (query: ExpensePageRequest) => Promise<unknown>,
  progress: (revisionCount: number) => void,
  signal: AbortSignal,
) {
  const writer = expenseCsv(range),
    parts: BlobPart[] = [writer.header];
  let key: ExpensePageKey | null = null;
  let count: string | null = null,
    exported = 0;
  do {
    signal.throwIfAborted();
    const query: ExpensePageRequest = {
      ...emptyExpenseFilter,
      ...key,
      from: range.from,
      through: range.through,
    };
    const page = parseExpensePage(await read(query), range.businessId, query);
    signal.throwIfAborted();
    count ??= page.revisionCount;
    exported += page.rows.length;
    expenseCheck(count !== null && BigInt(exported) <= BigInt(count));
    if (!page.hasMore) expenseCheck(page.revisionCount === count);
    parts.push(new Blob([writer.append(page.rows)]));
    key = nextExpensePage(page);
    progress(exported);
  } while (key);
  return Object.freeze({
    csv: new Blob(parts, { type: 'text/csv;charset=utf-8' }),
    metadata: writer.metadata(),
  });
}
