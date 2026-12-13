import { reportWorkbook } from '../reports/report-workbook.ts';
import type { ReportSheet, WorkbookCell, WorkbookColumn } from '../reports/report-workbook.ts';
import type { BusinessBatch, BusinessStreamRow } from '../security/business-source-stream.ts';
import type { VolumeControls } from './volume-controls.ts';
import type { VolumeTable } from '../security/source-volume-records.ts';

// Each operational tab names the corresponding canonical source. Rows are in
// CSV order so an accountant can locate the full evidence by source ordinal.
const tabs: Readonly<Record<string, string>> = Object.freeze({
  customers: 'Customers',
  addresses: 'Addresses',
  vehicles: 'Vehicles',
  customer_vehicles: 'Customer vehicles',
  leads: 'Leads',
  lead_events: 'Lead history',
  lead_conversions: 'Conversions',
  lead_sources: 'Lead sources',
  services: 'Services',
  service_versions: 'Price history',
  quote_revisions: 'Quote versions',
  quote_items: 'Quote items',
  quote_acceptances: 'Acceptances',
  jobs: 'Jobs',
  job_vehicles: 'Job vehicles',
  appointments: 'Appointments',
  job_events: 'Job history',
  work_intervals: 'Work time',
  travel_legs: 'Travel',
  mileage_evidence: 'Mileage',
  leg_job_allocations: 'Trip allocations',
  custody_cases: 'Custody',
  custody_events: 'Custody history',
  messages: 'Outreach',
  follow_up_tasks: 'Follow-ups',
  review_requests: 'Reviews',
  journal_lines: 'Ledger',
  journal_entries: 'Entries',
  financial_events: 'Posting events',
  receivable_items: 'AR',
  invoices: 'Invoices',
  invoice_items: 'Invoice items',
  invoice_credits: 'Credits',
  payments: 'Receipts',
  allocation_events: 'Allocations',
  allocation_unapplications: 'Unapplications',
  tip_realizations: 'Tips',
  tip_returns: 'Tip returns',
  customer_fund_lots: 'Funds',
  customer_fund_applications: 'Fund applications',
  service_credit_refunds: 'Refunds',
  excess_receipt_returns: 'Excess returned',
  money_movements: 'Money movement',
  money_account_fees: 'Fees',
  posted_expenses: 'Expenses',
  expense_revisions: 'Expense revisions',
  owner_funding_splits: 'Funding splits',
  supplier_payables: 'Supplier bills',
  supplier_payable_settlements: 'Bill settlements',
  owner_obligations: 'Owner obligations',
  owner_settlements: 'Owner settlements',
  owner_custody_lots: 'Custody lots',
  statement_reconciliations: 'Reconciliations',
  statement_reconciliation_allocations: 'Reconciled splits',
  unclassified_money_items: 'Suspense',
  clearing_decisions: 'Resolutions',
  capital_recognition_events: 'Asset costs',
  accounting_period_closes: 'Closes',
  accounting_period_reopenings: 'Reopenings',
});
const omit = new Set([
  'business_id',
  'created_by',
  'updated_by',
  'import_row_id',
  'origin',
  'updated_at',
  'operation_id',
]);
const select: Record<string, string[]> = {
  journal_lines: ['entry_id', 'account_id', 'debit_cents', 'credit_cents', 'purpose', 'id'],
  journal_entries: ['entry_sequence', 'id', 'event_id'],
  financial_events: [
    'event_sequence',
    'effective_on',
    'posted_at',
    'time_zone',
    'template',
    'template_version',
    'zero_effect_reason',
    'id',
    'group_id',
  ],
  posted_expenses: [
    'paid_on',
    'incurred_on',
    'gross_cents',
    'purchase_tax_cents',
    'purchase_tax_treatment',
    'expense_account_id',
    'money_account_id',
    'expense_id',
    'expense_revision',
    'receipt_id',
    'id',
  ],
  quote_revisions: [
    'family_id',
    'sequence',
    'state',
    'kind',
    'total_cents',
    'expiry_at',
    'timezone',
    'tax_readiness',
    'created_at',
    'id',
  ],
};
const readable = (field: string) =>
  field
    .replace(/_cents$/, '_usd')
    .replaceAll('_', ' ')
    .replace(/^./, (letter) => letter.toUpperCase())
    .replace(/\b(id|usd)\b/g, (s) => s.toUpperCase());
function column(key: string): WorkbookColumn {
  const cents = key === 'cents' || key.endsWith('_cents');
  return {
    label: key === 'cents' ? 'Amount USD' : readable(key),
    width: key.endsWith('id') ? 39 : cents ? 17 : 25,
    ...(cents ? { unit: 'cents' } : {}),
  };
}
type Page = {
  name: string;
  source: string;
  firstRow: number;
  columns: readonly WorkbookColumn[];
  rows: WorkbookCell[][];
};
export type WorkbookRange = Readonly<{
  workbook: string;
  sheet: string;
  source: string;
  firstRow: number;
  records: number;
}>;

export function createBusinessWorkbooks(
  signal: AbortSignal,
  save: (name: string, bytes: Uint8Array) => Promise<void>,
) {
  let pages: Page[] = [],
    page: Page | undefined,
    keys: string[] = [],
    size = 0,
    book = 0;
  const splits: WorkbookRange[] = [];
  async function write() {
    if (!pages.length) return;
    const name = 'business_' + String(++book).padStart(5, '0') + '.xlsx';
    const bytes = await reportWorkbook(pages, signal);
    try {
      await save(name, bytes);
    } finally {
      bytes.fill(0);
    }
    for (const part of pages)
      splits.push(
        Object.freeze({
          workbook: name,
          sheet: part.name,
          source: part.source,
          firstRow: part.firstRow,
          records: part.rows.length,
        }),
      );
    pages = [];
    page = undefined;
    size = 0;
  }
  function cell(row: BusinessStreamRow, key: string, ordinal: number): WorkbookCell {
    const raw = row[key];
    if (raw === null) return null;
    if (typeof raw !== 'string') throw Error('WORKBOOK_SOURCE_REQUIRED');
    if ((key === 'cents' || key.endsWith('_cents')) && /^-?[0-9]+$/.test(raw)) return BigInt(raw);
    return raw.length <= 550 ? raw : 'See CSV row ' + ordinal + ', ' + key;
  }
  return Object.freeze({
    async batch({ table, offset, rows, complete }: BusinessBatch) {
      const source = table.source,
        short = source.slice('crest.'.length),
        name = tabs[short];
      if (!source.startsWith('crest.') || !name) return;
      if (offset === 0) {
        keys = select[short] ?? table.columns.filter((key) => !omit.has(key));
        if (keys.some((key) => !table.columns.includes(key))) throw Error('WORKBOOK_FIELDS_REQUIRED');
      }
      const start = (firstRow: number) => {
        page = {
          source,
          name,
          firstRow,
          columns: [{ label: 'CSV row', width: 13, unit: 'integer' }, ...keys.map(column)],
          rows: [],
        };
        pages.push(page);
      };
      if (!page) start(1 + offset);
      for (const [index, row] of rows.entries()) {
        const ordinal = offset + index + 1;
        const cells = [BigInt(ordinal), ...keys.map((key) => cell(row, key, ordinal))];
        if (size > 9_000_000 || page!.rows.length >= 18000) {
          await write();
          start(ordinal);
        }
        page!.rows.push(cells);
        for (const value of cells)
          size += value === null ? 8 : typeof value === 'string' ? 90 + value.length : 52;
      }
      if (complete) {
        page = undefined;
        if (pages.length >= 32 || size >= 8_000_000) await write();
      }
    },
    async finish(
      controls: VolumeControls,
      tables: readonly VolumeTable[],
      observedAt: string,
      originals: { availableCount: number; pendingCount: number },
    ) {
      await write();
      const money: WorkbookColumn = { label: 'Debit USD', width: 23, unit: 'cents' };
      const textColumn = (label: string, width = 28): WorkbookColumn => ({ label, width });
      const whole = (label: string): WorkbookColumn => ({ label, width: 16, unit: 'integer' });
      const trial: ReportSheet = {
        name: 'Trial balance',
        columns: [
          textColumn('Code', 13),
          textColumn('Account'),
          textColumn('Type', 18),
          textColumn('Role'),
          whole('Lines'),
          money,
          { ...money, label: 'Credit USD' },
          { ...money, label: 'Net debit USD' },
          textColumn('Account ID', 39),
        ],
        rows: controls.accounts.map((a) => [
          a.code,
          a.name,
          a.type,
          a.role,
          BigInt(a.lines),
          BigInt(a.debitCents),
          BigInt(a.creditCents),
          BigInt(a.debitCents) - BigInt(a.creditCents),
          a.accountId,
        ]),
      };
      const overview: ReportSheet = {
        name: 'Controls',
        columns: [textColumn('Measure'), textColumn('Value', 55)],
        rows: [
          ['Business', controls.business.name],
          ['Snapshot UTC', observedAt],
          ['Time zone', controls.business.timezone],
          ['Currency', 'USD'],
          ['Entries', controls.entries],
          ['Lines', controls.lines],
          ['Debits in cents', controls.debitCents],
          ['Credits in cents', controls.creditCents],
          ['Available originals', String(originals.availableCount)],
          ['Reserved originals', String(originals.pendingCount)],
        ],
      };
      const coverage: ReportSheet = {
        name: 'Coverage',
        columns: [textColumn('Basis'), textColumn('How to use this export', 110)],
        rows: [
          ['Books', 'Invoice-issued operational books. Includes posted entries up to the snapshot.'],
          [
            'Dates',
            'Use Posting events for effective dates. Actual cash dates and scheduled dates can differ.',
          ],
          ['Scope', 'All retained versions, including cancellations and reversals. Count effects only once.'],
          [
            'Cutover',
            'Check openings and coverage before combining periods. Missing historical records are unknown.',
          ],
          [
            'Unbilled jobs',
            'Completed work can be unbilled. Compare Jobs to Invoices before treating it as revenue.',
          ],
          ['Job costs', 'Unallocated costs and missing labor or travel data do not establish zero cost.'],
          [
            'Suspense',
            'Resolve remaining suspense and unallocated funds before relying on income or customer balances.',
          ],
          ['Reference data', 'Imported reference history does not post to the books.'],
          ['Lineage', 'Match account, entry and event IDs. Source CSV ordinals start at 1 after the header.'],
          [
            'Precision',
            'Long cells link to the full source CSV. Exact cents and original IDs are preserved in CSV.',
          ],
          ['Attachments', 'Save and verify originals separately. Pending evidence has no confirmed bytes.'],
        ],
      };
      const ranges: ReportSheet = {
        name: 'Find a sheet',
        columns: [
          textColumn('Workbook'),
          textColumn('Sheet'),
          textColumn('Source', 51),
          whole('First CSV row'),
          whole('Records'),
        ],
        rows: splits.map((r) => [r.workbook, r.sheet, r.source, BigInt(r.firstRow), BigInt(r.records)]),
      };
      const inventory: ReportSheet = {
        name: 'Source counts',
        columns: [textColumn('Source', 55), whole('Records'), whole('CSV files')],
        rows: tables.map((t) => [t.source, BigInt(t.records), BigInt(t.files.length)]),
      };
      const index = await reportWorkbook([overview, coverage, trial, ranges, inventory], signal);
      try {
        await save('controls.xlsx', index);
      } finally {
        index.fill(0);
      }
      return Object.freeze(splits);
    },
  });
}
