import {incomeSections} from '../bookkeeping/recorded-income-statement';
import {expenseDollars} from '../bookkeeping/expenses/expense-contract';
import type {financeAccounts} from './finance-accounts';
import type {ReportPdf} from './report-pdf';
import {reportPeriod} from './report-pdf-model';
import {unresolvedReportWarning} from './unclassified-report-warning';

export type IncomeReport = Awaited<ReturnType<typeof financeAccounts.readRecordedIncomeStatement>>;
type Account = IncomeReport['rows'][number];
type SectionKey = keyof typeof incomeSections;
export type IncomeKind = 'income' | 'revenue' | 'expenses';

const titles = {
  income: 'Income statement',
  revenue: 'Revenue and other income',
  expenses: 'Recorded expenses',
};

export function incomeDollars(cents: bigint) {
  return cents < 0n ? '-$' + expenseDollars(String(-cents)) : '$' + expenseDollars(String(cents));
}

function coverageFor(report: IncomeReport) {
  const coverage = 'openingBalancesIncluded' in report
    ? (report.openingBalancesIncluded
      ? 'Opening balances are covered but do not count as income. '
      : 'No effective opening entry through this date. ') +
      'Recorded income and expenses; reconciliation remains unverified.'
    : 'Fictional posted records only. Opening balances, reconciliations and some costs are incomplete.';
  return [coverage, unresolvedReportWarning(report)].filter(Boolean).join(' ');
}

// Upstream parsers verify each posting, account identity and the ledger controls.
// Group once when a report arrives. Every view keeps the same observation time.
export function summarizeIncome(report: IncomeReport) {
  const keys = Object.keys(incomeSections) as SectionKey[];
  const sections = keys.map(key => ({
    key, label: incomeSections[key], rows: [] as Account[], total: 0n,
  }));
  const byKey = new Map(sections.map(section => [section.key, section]));
  for (const row of report.rows) {
    const section = byKey.get(row.section);
    if (!section) throw Error('INCOME_SECTION_REQUIRED');
    section.rows.push(row);
    section.total += BigInt(row.incomeCents);
  }

  // BR14 keeps tips, other income and unrelated reductions out of service sales.
  const amount = (key: SectionKey) => byKey.get(key)!.total;
  const netService = amount('service_revenue') + amount('discounts') + amount('returns');
  const revenue = netService + amount('tips_revenue') + amount('other_income') + amount('other_contra_revenue');
  const expenses = -amount('expense');
  const netIncome = BigInt(report.netIncomeCents);
  if (revenue - expenses !== netIncome) throw Error('INCOME_TOTAL_REVIEW_REQUIRED');

  const basis = report.schemaVersion >= 2
    ? 'Operational books · revenue at invoice issue and supplier costs when incurred'
    : 'Operational books · invoice-issued recognition';
  const coverage = coverageFor(report);
  const period = reportPeriod(report.fromOn, report.throughOn);
  return {report, sections, netService, revenue, expenses, netIncome, basis, coverage, period};
}

export type IncomeSummary = ReturnType<typeof summarizeIncome>;

export function selectIncome(summary: IncomeSummary, kind: IncomeKind) {
  const {report, period, sections, netIncome, expenses, revenue} = summary;
  const {businessId, observedAt, timeZone, fromOn, throughOn} = report;
  const selected = kind === 'income' ? sections
    : sections.filter(section => (section.key === 'expense') === (kind === 'expenses'));
  const total = kind === 'income' ? netIncome : kind === 'expenses' ? expenses : revenue;
  const title = titles[kind];
  const totalLabel = kind === 'income' ? 'Recorded-book net income' : 'Total ' + title.toLowerCase();
  // Expense reports present costs as positive. The ledger contribution stays signed.
  const present = (contribution: bigint) => kind === 'expenses' ? -contribution : contribution;
  const filename = 'crest-' + kind + '-' + fromOn + '-to-' + throughOn;
  const scope = {businessId, kind, period, observedAt, timeZone, units: 'USD' as const};
  return {scope, filename, title, selected, present, total, totalLabel};
}

export function incomePdf(summary: IncomeSummary, kind: IncomeKind): ReportPdf {
  const {scope, filename, title, selected, present, total, totalLabel} = selectIncome(summary, kind);
  return {
    ...scope, filename: filename + '.pdf', title, basis: summary.basis, coverage: summary.coverage,
    columns: [
      {label: 'Account', weight: 5},
      {label: kind === 'income' ? 'Income contribution' : 'Amount', weight: 2, numeric: true},
    ],
    rows: [
      ...selected.flatMap(section => [
        ...section.rows.map(row => ({cells: [
          row.code + ' · ' + row.name + (row.active ? '' : ' (Archived)'),
          incomeDollars(present(BigInt(row.incomeCents))),
        ]})),
        {cells: [section.label + ' subtotal', incomeDollars(present(section.total))], emphasis: true},
      ]),
      {cells: [totalLabel, incomeDollars(total)], emphasis: true},
    ],
  };
}
