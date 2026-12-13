import type { Books } from './store.ts';
import { requireHandoff as check, cents, dataset } from './model.ts';
import type { Row } from './model.ts';

// All four cutoffs are independent. In particular a balance **as of** a later
// date must never shift a selected month's income or its GL running balance.
const totals = `WITH current_name AS (
 SELECT account_id,name,active,version,row_number() OVER(PARTITION BY account_id ORDER BY length(version) DESC,version DESC) seq
 FROM account_versions
), lines AS (
 SELECT l.account_id,l.debit_cents dr,l.credit_cents cr,e.effective_on d
 FROM journal_lines l JOIN journal_entries j ON j.id=l.entry_id JOIN financial_events e ON j.event_id=e.id
 WHERE e.effective_on<=:asOf
), amounts AS (
 SELECT account_id,add_cents(dr) a_dr,add_cents(cr) a_cr,
 add_cents(CASE WHEN d<:from THEN dr ELSE '0' END) b_dr,
 add_cents(CASE WHEN d<:from THEN cr ELSE '0' END) b_cr,
 add_cents(CASE WHEN d>=:from AND d<=:through THEN dr ELSE '0' END) p_dr,
 add_cents(CASE WHEN d>=:from AND d<=:through THEN cr ELSE '0' END) p_cr,
 cast(sum(CASE WHEN d>=:from AND d<=:through THEN 1 ELSE 0 END) AS TEXT) line_count
 FROM lines GROUP BY account_id
)
SELECT a.id,a.code,n.name,n.version,n.active,a.account_type,a.normal_side,a.control_kind,a.report_role,
 x.a_dr,x.a_cr,x.b_dr,x.b_cr,x.p_dr,x.p_cr,x.line_count
 FROM accounts a LEFT JOIN current_name n ON a.id=n.account_id AND n.seq=1
 LEFT JOIN amounts x ON a.id=x.account_id ORDER BY a.code,a.id`;
const nonnegative = (value: bigint) => (value > 0n ? value : 0n);
export function statements(books: Books) {
  const chart: Row[] = [],
    trial: Row[] = [],
    income: Row[] = [],
    balance: Row[] = [];
  const accounts = new Map<
    string,
    { name: string; code: string; opening: bigint; closing: bigint; side: string; type: string }
  >();
  const controls = new Map<string, bigint>();
  let assets = 0n,
    liabilities = 0n,
    equity = 0n,
    earnings = 0n,
    revenue = 0n,
    expenses = 0n;
  let openingNet = 0n,
    periodDebits = 0n,
    periodCredits = 0n,
    asOfDebits = 0n,
    asOfCredits = 0n,
    lines = 0n,
    closingNet = 0n;
  for (const r of books.dated(totals)) {
    const { id, code, name, account_type: type, normal_side: side } = r;
    check(id && code && name && type && side && !accounts.has(id));
    const opening = cents(r.b_dr ?? '0') - cents(r.b_cr ?? '0');
    const debit = cents(r.p_dr ?? '0'),
      credit = cents(r.p_cr ?? '0'),
      change = debit - credit;
    const closing = opening + change,
      amount = cents(r.a_dr ?? '0') - cents(r.a_cr ?? '0');
    const n = cents(r.line_count ?? '0');
    accounts.set(id, { name, code, opening, closing, side, type });
    openingNet += opening;
    periodDebits += debit;
    periodCredits += credit;
    lines += n;
    closingNet += closing;
    asOfDebits += nonnegative(amount);
    asOfCredits += nonnegative(-amount);
    if (r.control_kind) controls.set(r.control_kind, (controls.get(r.control_kind) ?? 0n) + amount);
    const subject = { account_code: code, account_name: name, account_id: id, account_type: type };
    chart.push({
      ...subject,
      version: r.version!,
      active: r.active!,
      normal_side: side,
      control_kind: r.control_kind!,
      report_role: r.report_role!,
    });
    trial.push({
      ...subject,
      opening_net_debit_cents: String(opening),
      debit_cents: String(debit),
      credit_cents: String(credit),
      closing_net_debit_cents: String(closing),
      as_of_debit_cents: String(nonnegative(amount)),
      as_of_credit_cents: String(nonnegative(-amount)),
      line_count: String(n),
    });
    if (['revenue', 'contra_revenue', 'expense'].includes(type)) {
      earnings -= amount;
      if (type === 'expense') expenses += change;
      else revenue -= change;
      income.push({
        ...subject,
        section: type === 'expense' ? 'Expenses' : 'Revenue',
        amount_cents: String(type === 'expense' ? change : -change),
        income_effect_cents: String(-change),
      });
    } else {
      if (type === 'asset') assets += amount;
      else if (type === 'liability') liabilities -= amount;
      else {
        check(type === 'equity');
        equity -= amount;
      }
      balance.push({
        ...subject,
        section: type === 'asset' ? 'Assets' : type === 'liability' ? 'Liabilities' : 'Equity',
        amount_cents: String(type === 'asset' ? amount : -amount),
      });
    }
  }
  const netIncome = revenue - expenses;
  check(
    books.controls.accounts.length === accounts.size &&
      openingNet === 0n &&
      periodDebits === periodCredits &&
      closingNet === 0n &&
      asOfDebits === asOfCredits &&
      assets === liabilities + equity + earnings,
    'HANDOFF_LEDGER_UNBALANCED',
  );
  const summary = (section: string, account_name: string, amount: bigint) => ({
    section,
    account_name,
    account_id: null,
    account_code: null,
    account_type: null,
    amount_cents: String(amount),
  });
  income.push(
    { ...summary('Total', 'Net revenue', revenue), income_effect_cents: null },
    { ...summary('Total', 'Expenses', expenses), income_effect_cents: null },
    { ...summary('Total', 'Net income', netIncome), income_effect_cents: String(netIncome) },
  );
  balance.push(
    summary('Equity', 'Cumulative recorded earnings', earnings),
    summary('Total', 'Assets', assets),
    summary('Total', 'Liabilities', liabilities),
    summary('Total', 'Equity including earnings', equity + earnings),
    summary('Total', 'Liabilities and equity', liabilities + equity + earnings),
  );
  return {
    chart,
    trial,
    income,
    balance,
    accounts,
    controls,
    totals: {
      assets,
      liabilities,
      equity,
      earnings,
      revenue,
      expenses,
      netIncome,
      periodDebits,
      periodCredits,
      asOfDebits,
      asOfCredits,
      lines,
    },
  };
}
export type Statements = ReturnType<typeof statements>;

export function statementTables(books: Books, report: Statements) {
  const { from, through, asOf } = books.dates;
  return [
    dataset(
      'chart',
      'Chart',
      'Current account names and settings in this snapshot',
      'account_code account_name account_type normal_side control_kind report_role active version account_id',
      report.chart,
    ),
    dataset(
      'trial_balance',
      'Trial Balance',
      'Net debit opening before ' + from + ', activity to ' + through + ' and separate balances at ' + asOf,
      'account_code account_name opening_net_debit_cents debit_cents credit_cents closing_net_debit_cents as_of_debit_cents as_of_credit_cents line_count account_id account_type',
      report.trial,
    ),
    dataset(
      'income',
      'P&L',
      from +
        ' to ' +
        through +
        '. Revenue is credit positive, expenses are debit positive. Totals are separate.',
      'section account_code account_name amount_cents income_effect_cents account_type account_id',
      report.income,
    ),
    dataset(
      'balance_sheet',
      'Balance Sheet',
      'At ' +
        asOf +
        '. Assets are debit positive. Liabilities and equity are credit positive. Earnings are included once.',
      'section account_code account_name amount_cents account_type account_id',
      report.balance,
    ),
  ];
}
