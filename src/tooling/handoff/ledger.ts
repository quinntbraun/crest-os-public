import { requireHandoff as check, cents, dataset } from './model.ts';
import type { Row } from './model.ts';
import type { Books } from './store.ts';
import type { Statements } from './books.ts';

const identifiers = [
  'invoice_id',
  'payment_id',
  'posted_expense_id',
  'unclassified_money_item_id',
  'supplier_payable_id',
  'opening_cutover_id',
  'owner_settlement_id',
  'business_transfer_leg_id',
];
// JSON is an additional short join index. Every original dimension is also
// present as a named column in the normalized evidence, including NULLs.
function dimensions(books: Books, name: string, alias: string, omit: string[]) {
  const fields = books.sources.get(name)!.columns.filter((key) => key.endsWith('_id') && !omit.includes(key));
  return 'json_object(' + fields.map((key) => "'" + key + "'," + alias + '."' + key + '"').join(',') + ')';
}
const compact = (json: string) =>
  JSON.stringify(
    Object.fromEntries(Object.entries(JSON.parse(json) as Row).filter(([, value]) => value !== null)),
  );
const columns =
  'account_code account_name effective_on purpose debit_cents credit_cents opening_net_debit_cents running_net_debit_cents normal_side running_normal_cents template template_version recorded_at posted_at period_id period_generation commit_sequence event_sequence entry_sequence line_id entry_id event_id group_id account_id operation_id fixed_mapping_id invoice_item_id receivable_id fund_lot_id money_movement_id allocation_event_id ' +
  identifiers.join(' ') +
  ' book_adjustment_id line_sources event_sources';
export function selectedLedger(books: Books, report: Statements) {
  const sql = `SELECT l.id line_id,l.entry_id,l.account_id,l.purpose,l.debit_cents,l.credit_cents,l.fixed_mapping_id,
 l.invoice_item_id,l.receivable_id,l.fund_lot_id,l.money_movement_id,l.allocation_event_id,
 j.event_id,j.entry_sequence,e.group_id,e.period_id,e.period_generation,e.event_sequence,e.template,
 e.template_version,e.effective_on,e.posted_at,g.created_at recorded_at,g.operation_id,g.commit_sequence,b.id book_adjustment_id,
 ${identifiers.map((key) => 'e.' + key).join(',')},
 ${dimensions(books, 'journal_lines', 'l', ['business_id', 'entry_id', 'account_id', 'fixed_mapping_id', 'invoice_item_id', 'receivable_id', 'fund_lot_id', 'money_movement_id', 'allocation_event_id'])} line_sources,
 ${dimensions(books, 'financial_events', 'e', ['business_id', 'group_id', 'period_id', ...identifiers])} event_sources
 FROM financial_events e JOIN atomic_finance_groups g ON g.id=e.group_id
 JOIN journal_entries j ON j.event_id=e.id JOIN journal_lines l ON l.entry_id=j.id
 LEFT JOIN book_adjustments b ON b.event_id=e.id
 WHERE e.effective_on>=:from AND e.effective_on<=:through
 ORDER BY e.effective_on,length(g.commit_sequence),g.commit_sequence,length(e.event_sequence),e.event_sequence,
 length(j.entry_sequence),j.entry_sequence,l.id`;
  function* records(): IterableIterator<Row> {
    const balances = new Map<string, bigint>();
    let debits = 0n,
      credits = 0n,
      count = 0n;
    for (const row of books.dated(sql)) {
      const id = row.account_id!;
      const account = report.accounts.get(id);
      check(account);
      const dr = cents(row.debit_cents),
        cr = cents(row.credit_cents);
      check(dr >= 0n && cr >= 0n && dr > 0n !== cr > 0n);
      const amount = (balances.get(id) ?? account.opening) + dr - cr;
      count++;
      debits += dr;
      credits += cr;
      balances.set(id, amount);
      yield {
        ...row,
        account_code: account.code,
        account_name: account.name,
        normal_side: account.side,
        opening_net_debit_cents: String(account.opening),
        running_net_debit_cents: String(amount),
        running_normal_cents: String(account.side === 'debit' ? amount : -amount),
        line_sources: compact(row.line_sources!),
        event_sources: compact(row.event_sources!),
      };
    }
    check(
      debits === report.totals.periodDebits &&
        credits === report.totals.periodCredits &&
        count === report.totals.lines,
      'HANDOFF_JOURNAL_INCOMPLETE',
    );
    for (const [id, { opening, closing }] of report.accounts)
      check((balances.get(id) ?? opening) === closing, 'HANDOFF_RUNNING_BALANCE');
  }
  return dataset(
    'general_ledger',
    'GL',
    'Selected period in effective date, commit, event, entry and line order. Opening repeats per account. Running balances carry across files.',
    columns,
    records(),
  );
}
