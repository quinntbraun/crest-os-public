import { writePdf, palette } from './pdf-page.ts';
import type { PrintContext, Page } from './pdf-page.ts';
import type { Delivery } from './files.ts';
import type { Statements } from './books.ts';
import type { Positions } from './subledgers.ts';
import type { Coverage } from './coverage.ts';
import { dollars, cents } from './model.ts';
import type { Row } from './model.ts';
const { ink, gold, cream, muted, light, accent } = palette;
export async function printSummary(
  out: Delivery,
  context: PrintContext,
  report: Statements,
  positions: Positions,
  summary: Coverage,
) {
  const t = report.totals;
  return writePdf(out, context, 'statements.pdf', 'Financial statements', false, (p) => {
    p.page(
      'Recorded income and balances',
      'Reconciled to ' +
        t.lines +
        ' journal lines   ·   Period debits and credits ' +
        dollars(t.periodDebits) +
        ' each',
    );
    p.rectangle(38, 138, 536, 110, ink);
    p.label('NET INCOME', 54, 152, 230, 10, gold, true);
    p.label(dollars(t.netIncome), 54, 169, 238, 29, '#FFFFFF', true, 'left', true);
    p.label('Revenue', 320, 162, 92, 11, '#FFFFFF');
    p.label('Expenses', 320, 193, 92, 11, '#FFFFFF');
    p.label(dollars(t.revenue), 400, 160, 155, 14, '#FFFFFF', true, 'right', true);
    p.label(dollars(t.expenses), 400, 191, 155, 14, '#FFFFFF', true, 'right', true);
    p.label('Effective dates in the selected period', 54, 219, 244, 9, gold);
    p.label('Positions at cutoff', 38, 269, 300, 15, ink, true);
    const pairs = [
      ['Assets', t.assets],
      ['Liabilities', t.liabilities],
      ['Posted equity', t.equity],
      ['Cumulative recorded earnings', t.earnings],
      ['Liabilities and equity', t.liabilities + t.equity + t.earnings],
      ['Accounts receivable', positions.ar],
      ['Customer funds held separately', positions.funds],
      ['Supplier payables', positions.ap],
    ] as const;
    for (const [index, [label, value]] of pairs.entries()) {
      const y = 298 + index * 30;
      p.rectangle(38, y, 536, 29, index === 4 ? cream : index % 2 ? '#FFFFFF' : light);
      p.label(label, 46, y + 7, 317, 11, ink, index === 4);
      p.label(dollars(value), 363, y + 6, 201, 12, ink, true, 'right', true);
    }
    p.label('Review before relying on these figures', 38, 563, 535, 14, ink, true);
    const c = summary.coverage;
    const notes = [
      c.cutover
        ? 'Opening posted ' + c.cutover + '. Review the supporting schedules and any earlier periods.'
        : 'No opening journal by cutoff. The balances can omit earlier assets and obligations.',
      c.unbilledItems +
        ' unbilled work items   ·   ' +
        c.invoiceDrafts +
        ' draft invoices   ·   ' +
        (c.expenseDrafts + c.supplierDrafts) +
        ' unposted costs at snapshot.',
      c.approved +
        ' of ' +
        c.statementCount +
        ' statements have current approvals. See Coverage for outstanding work and missing costs.',
      'These are recorded operating books. Check tax, asset and mileage decisions with your adviser.',
      'Review private documents and recipient scope before sharing. No tax return has been prepared.',
    ];
    notes.forEach((text, i) => p.label(text, 38, 592 + i * 20, 536, 10, muted, false, 'left', true));
    statement(
      p,
      'Profit and loss',
      'Revenue is credit positive. Expenses are debit positive. Totals follow the accounts.',
      'Period net income ' + dollars(t.netIncome),
      report.income,
    );
    statement(
      p,
      'Balance sheet',
      'Assets are debit positive. Liabilities and equity are credit positive.',
      'Assets ' +
        dollars(t.assets) +
        '   =   Liabilities ' +
        dollars(t.liabilities) +
        '   +   Equity including earnings ' +
        dollars(t.equity + t.earnings),
      report.balance,
    );
    aging(p, positions);
  });
}
function statement(p: Page, title: string, detail: string, control: string, rows: Row[]) {
  let y = 0;
  for (const [index, r] of rows.entries()) {
    if (!y || y > 683) {
      p.page(title + '   /   ' + detail, control);
      p.rectangle(38, 139, 536, 25, ink);
      p.label('Code', 46, 145, 66, 10, gold, true);
      p.label('Account', 113, 145, 217, 10, gold, true);
      p.label('Section', 343, 145, 76, 10, gold, true);
      p.label('USD', 425, 145, 138, 10, gold, true, 'right');
      y = 165;
    }
    const total = r.section === 'Total';
    p.rectangle(38, y, 536, 22, total ? cream : index % 2 ? '#FFFFFF' : light);
    p.label(r.account_code ?? '', 46, y + 4, 61, 9, muted, true);
    p.label(r.account_name!, 113, y + 4, 225, 10, ink, total);
    p.label(r.section!, 343, y + 4, 78, 9, total ? accent : muted, total);
    p.label(dollars(cents(r.amount_cents)), 423, y + 4, 141, 10, ink, true, 'right', true);
    y += 23;
  }
}
function aging(p: Page, positions: Positions) {
  p.page(
    'Customer balances and supplier obligations',
    'Open receivables ' +
      dollars(positions.ar) +
      '   ·   Funds ' +
      dollars(positions.funds) +
      '   ·   Supplier payables ' +
      dollars(positions.ap),
  );
  p.label('Receivables by days past due', 38, 139, 536, 17, ink, true);
  const max = [...positions.aging.values()].reduce((a, b) => (a > b ? a : b), 0n);
  let y = 185;
  for (const [bucket, value] of positions.aging) {
    p.label(bucket, 38, y, 103, 11, ink, true);
    p.rectangle(138, y + 3, 260, 10, light);
    if (value > 0n)
      p.rectangle(138, y + 3, Number((value * 26000n) / max) / 100, 10, bucket === 'Current' ? ink : accent);
    p.label(dollars(value), 404, y - 1, 163, 12, ink, true, 'right', true);
    y += 38;
  }
  p.label('Trace the balances', 38, 412, 536, 15, ink, true);
  const labels = [
    ['AR Aging', 'Open charges by invoice or opening record, due date and billing customer.'],
    ['Customer Funds', 'Unspent lots. Payment is only applied to a charge by a separate action.'],
    ['Payables', 'Unsettled supplier bills with dates, including recorded opening items.'],
  ] as const;
  labels.forEach(([label, text], i) => {
    p.label(label + '   ·   ' + positions.counts[i] + ' items', 38, 456 + 70 * i, 536, 11, accent, true);
    p.label(text, 38, 476 + 70 * i, 536, 10, muted, false, 'left', true);
  });
}
