import type { Books } from './store.ts';
import type { Statements } from './books.ts';
import type { Positions } from './subledgers.ts';
import { bookBasis, requireHandoff as check, cents, dataset, dollars } from './model.ts';
import type { Row } from './model.ts';
import { drafts, unposted, unpostedBills, unbilled, lockHistory, reconciliations } from './schedules.ts';

function totals(books: Books, sql: string) {
  const entry = books.dated('SELECT cast(count(*) AS text) n FROM (' + sql + ')').next().value;
  check(entry);
  return Number(entry.n);
}

function unresolved(books: Books, report: Statements) {
  const rows: Row[] = [];
  let inflow = 0n,
    outflow = 0n;
  const query = `WITH movements AS (
 SELECT coalesce(l.unclassified_money_item_id,e.unclassified_money_item_id,d.item_id,r.item_id,
  CASE WHEN b.kind IN ('short_count','excess_count') THEN b.id ELSE json_extract(b.request,'$.input.targetId') END) item_id,
 a.control_kind,l.debit_cents,l.credit_cents FROM accounts a
 JOIN journal_lines l ON l.account_id=a.id JOIN journal_entries j ON j.id=l.entry_id
 JOIN financial_events e ON e.id=j.event_id
 LEFT JOIN clearing_decisions d ON d.id=l.clearing_decision_id
 LEFT JOIN unclassified_outflow_resolutions r ON r.event_id=e.id
 LEFT JOIN book_adjustments b ON b.event_id=e.id AND b.kind IN ('excess_count','short_count','verify_gain','verify_loss','return_cash','recover_cash')
 WHERE a.control_kind IN ('suspense_outflow','unidentified_inflow') AND e.effective_on<=:asOf
 ), amounts AS (
 SELECT item_id,control_kind,add_cents(debit_cents) debits,add_cents(credit_cents) credits FROM movements GROUP BY item_id,control_kind
 )
 SELECT a.*,coalesce(i.kind,CASE b.kind WHEN 'short_count' THEN 'outflow' WHEN 'excess_count' THEN 'inflow' END) kind,
 coalesce(i.cents,b.cents) original_cents,coalesce(i.actual_on,b.effective_on) actual_on,
 coalesce(i.evidence_id,m.evidence_id) evidence_id,coalesce(i.resolution_due_on,json_extract(b.request,'$.input.detail.dueOn')) resolution_due_on,
 coalesce(i.resolution_reason,json_extract(b.request,'$.input.detail.investigation')) resolution_reason
 FROM amounts a LEFT JOIN unclassified_money_items i ON i.id=a.item_id
 LEFT JOIN book_adjustments b ON b.id=a.item_id AND b.kind IN ('short_count','excess_count')
 LEFT JOIN money_movements m ON m.event_id=b.event_id
 ORDER BY actual_on,a.item_id`;
  for (const row of books.dated(query)) {
    const incoming = row.kind === 'inflow';
    check(
      row.item_id && row.kind && row.control_kind === (incoming ? 'unidentified_inflow' : 'suspense_outflow'),
    );
    const balance = (cents(row.credits) - cents(row.debits)) * (incoming ? 1n : -1n);
    check(balance >= 0n && balance <= cents(row.original_cents));
    if (!balance) continue;
    if (incoming) inflow += balance;
    else outflow += balance;
    rows.push({ ...row, balance_cents: String(balance) });
  }
  check(
    (report.controls.get('suspense_outflow') ?? 0n) === outflow &&
      (report.controls.get('unidentified_inflow') ?? 0n) === -inflow,
    'HANDOFF_SUSPENSE_MISMATCH',
  );
  return { rows, inflow, outflow };
}

export function describeCoverage(
  books: Books,
  report: Statements,
  positions: Positions,
  originals: boolean,
  generatedAt: string,
) {
  const { root, controls, dates } = books,
    { from, through, asOf } = dates;
  const warnings: Row[] = [],
    controlRows: Row[] = [],
    readme: Row[] = [];
  const lines = report.totals;
  const info = (topic: string, details: string) => readme.push({ topic, details });
  const note = (topic: string, details: string) => warnings.push({ topic, details });
  const amount = (test: string, value: bigint, date = asOf) =>
    controlRows.push({ test, date, amount_cents: String(value) });
  const suspense = unresolved(books, report);
  const cutover = books
    .query('SELECT cutover_on FROM opening_cutovers WHERE cutover_on<=? ORDER BY cutover_on LIMIT 1', asOf)
    .next().value?.cutover_on;
  const periods = totals(books, lockHistory),
    locked = totals(books, 'SELECT 1 FROM (' + lockHistory + ") WHERE status='locked'");
  const statementCount = totals(books, 'SELECT DISTINCT statement_id FROM (' + reconciliations + ')');
  const approved = totals(
    books,
    'SELECT DISTINCT statement_id FROM (' + reconciliations + ") WHERE status='Approved'",
  );
  const unbilledItems = totals(books, unbilled);
  const invoiceDrafts = totals(books, drafts),
    expenseDrafts = totals(books, unposted),
    supplierDrafts = totals(books, unpostedBills);
  const available = books.inventory.filter((item) => item.status === 'available').length;
  const pending = books.inventory.length - available;
  const missing = books.count(
    'SELECT 1 FROM posted_expenses WHERE receipt_id IS NULL AND incurred_on<=?',
    asOf,
  );
  const business = controls.business.name ?? 'Business ' + root.businessId;
  const attachments = originals ? available : 0;
  info('Business', business);
  info('Business ID', root.businessId);
  info(
    'Period',
    from + ' through ' + through + '. Positions at ' + asOf + '. Amounts in USD. ' + root.timezone + '.',
  );
  info('Basis', bookBasis);
  info(
    'Evidence',
    'Every statement uses this same recorded snapshot. Full financial evidence includes dates outside the period for tracing corrections and settlements.',
  );
  info(
    'Confidentiality',
    'Owner review only. Review all records before sharing. This package can include customer names, financial references and supporting documents.',
  );
  info(
    'Reading the books',
    'Start with Coverage and Controls. Join exact IDs to the evidence tables. Debit-positive running balances are by account. Earnings enter the balance sheet once.',
  );
  info(
    'Precision',
    'Excel shows dollars and exact cents text. Use the CSV for original values including blanks, long notes and control characters. Exclude total rows when summing a statement.',
  );
  info(
    'Accounting status',
    'No tax return, deductibility, reconciliation or completeness certification. Missing records can change results.',
  );
  info('Source', root.exportJobId + ' · ' + root.generationId);
  info('Snapshot', root.observedAt + ' · generated ' + generatedAt);
  info('Release', root.appReleaseId + ' · schema ' + root.sourceSchemaVersion);
  info(
    'File guide',
    'manifest.json lists each logical table, workbook tab, CSV part and file checksum. Ordinals start at the first data row.',
  );
  note(
    'Opening',
    cutover
      ? 'Opening journal effective ' +
          cutover +
          '. Review its approved schedule and any periods before this date.'
      : 'No posted opening by cutoff. Historical profits, balances and obligations may be incomplete.',
  );
  note(
    'Unbilled work',
    unbilledItems + ' completed scope items at cutoff. Unissued amounts are excluded from revenue.',
  );
  note(
    'Drafts at snapshot',
    invoiceDrafts +
      ' invoices, ' +
      expenseDrafts +
      ' expenses and ' +
      supplierDrafts +
      ' supplier bills remain unposted.',
  );
  note(
    'Classification',
    dollars(suspense.outflow) +
      ' in outflows and ' +
      dollars(suspense.inflow) +
      ' in deposits await classification. Review Suspense before relying on income.',
  );
  note(
    'Periods',
    locked +
      ' of ' +
      periods +
      ' recorded periods starting by cutoff are locked. Review exceptions, missing months and reopening history.',
  );
  note(
    'Statements',
    approved +
      ' of ' +
      statementCount +
      ' imported statements starting by cutoff have current approvals. A statement can extend past the cutoff. Inspect gaps and outstanding items separately.',
  );
  note(
    'Cost evidence',
    missing +
      ' posted purchases lack a linked receipt at cutoff. Review the reasons, cost allocations and supplier documents.',
  );
  note(
    'Original files',
    attachments +
      ' of ' +
      available +
      ' available finance originals included. ' +
      pending +
      ' additional uploads remain unresolved. Service and custody photos stay outside this package.',
  );
  note(
    'Assets and prepayments',
    'Recorded equipment and prepaid balances require an approved schedule. Missing lives, residuals and ownership remain unassessed. No automatic depreciation or capitalization.',
  );
  note(
    'Tax and mileage',
    'Review applicable policies, synthetic profiles and remittance evidence. No automatic tax deduction is assumed. Actual and estimated distances stay separate.',
  );
  note(
    'Evidence boundary',
    'Balances include posted events with effective dates through the cutoff, as recorded at the snapshot. Later corrections may change them. Review the separate source manifest for nonfinancial records.',
  );
  amount('Journal debits', lines.periodDebits, through);
  amount('Journal credits', lines.periodCredits, through);
  amount('Journal difference', lines.periodDebits - lines.periodCredits, through);
  amount('Net revenue', lines.revenue, through);
  amount('Expenses', lines.expenses, through);
  amount('Net income', lines.netIncome, through);
  amount('Trial balance debit', lines.asOfDebits);
  amount('Trial balance credit', lines.asOfCredits);
  amount('Assets', lines.assets);
  amount('Liabilities', lines.liabilities);
  amount('Posted equity', lines.equity);
  amount('Cumulative recorded earnings', lines.earnings);
  amount('Accounting equation difference', lines.assets - lines.liabilities - lines.equity - lines.earnings);
  amount('Receivables', positions.ar);
  for (const [bucket, amountCents] of positions.aging) amount('AR · ' + bucket, amountCents);
  amount('Customer funds', positions.funds);
  amount('Payables', positions.ap);
  amount('Unclassified outflows', suspense.outflow);
  amount('Unidentified incoming money', suspense.inflow);
  for (const [kind, value] of report.controls) amount(kind + ' · net debit', value);
  const disclosure = (key: string, title: string, rows: Row[]) =>
    dataset(key, title, 'Status of the selected snapshot', 'topic details', rows);
  return {
    business,
    readme: disclosure('read_me', 'Read Me', readme),
    warnings: disclosure('coverage', 'Coverage', warnings),
    controls: dataset(
      'controls',
      'Controls',
      'Each journal, account and balance check uses exact USD cents.',
      'test date amount_cents',
      controlRows,
    ),
    suspense: dataset(
      'suspense',
      'Suspense',
      'Outstanding balances by original movement at cutoff.',
      'actual_on kind original_cents balance_cents resolution_due_on resolution_reason item_id evidence_id',
      suspense.rows,
    ),
    coverage: {
      cutover: cutover ?? null,
      periods,
      locked,
      statementCount,
      approved,
      invoiceDrafts,
      expenseDrafts,
      supplierDrafts,
      unbilledItems,
      missing,
      available,
      attachments,
      pending,
    },
  };
}
export type Coverage = ReturnType<typeof describeCoverage>;
