import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setImmediate as breathe } from 'node:timers/promises';
import { readHandoffCsv } from '../../security/current-business-source-csv.ts';
import { cents, dollars, columnValue, requireHandoff as check } from './model.ts';
import type { Row } from './model.ts';
import { palette, writePdf } from './pdf-page.ts';
import type { PrintContext } from './pdf-page.ts';
import type { Delivery } from './files.ts';
import type { Section } from './csv.ts';

type Field = readonly [title: string, key: string, width: number, kind?: 'money' | 'distance'];
type Layout = Readonly<{ title: string; fields: readonly Field[] }>;
const date = ['Effective', 'effective_on', 73] as const;
const account = ['Code', 'account_code', 50] as const;
const name = ['Account', 'account_name', 154] as const;
const purpose = ['Source', 'purpose', 130] as const;
const amount = ['Amount', 'amount_cents', 112, 'money'] as const;
const detail: Readonly<Record<string, Layout>> = {
  reviewed_entries: {
    title: 'Reviewed entries',
    fields: [
      date,
      ['Entry', 'kind', 140],
      ['Plan', 'template', 50],
      ['Reference', 'item_reference', 148],
      ['Review', 'reason', 152],
      ['Input', 'amount_cents', 104, 'money'],
    ],
  },
  trial_balance: {
    title: 'Trial balance',
    fields: [
      account,
      name,
      ['Opening DR', 'opening_net_debit_cents', 92, 'money'],
      ['Debits', 'debit_cents', 93, 'money'],
      ['Credits', 'credit_cents', 93, 'money'],
      ['As of DR', 'as_of_debit_cents', 94, 'money'],
      ['As of CR', 'as_of_credit_cents', 94, 'money'],
    ],
  },
  general_ledger: {
    title: 'General ledger',
    fields: [
      date,
      account,
      ['Account', 'account_name', 115],
      ['Source', 'purpose', 125],
      ['Debit', 'debit_cents', 99, 'money'],
      ['Credit', 'credit_cents', 99, 'money'],
      ['Running DR', 'running_net_debit_cents', 109, 'money'],
    ],
  },
  revenue: {
    title: 'Revenue',
    fields: [date, account, name, purpose, ['Invoice', 'invoice_number', 140], amount],
  },
  expenses: { title: 'Expenses', fields: [date, account, name, purpose, ['Vendor', 'vendor', 140], amount] },
  mileage: {
    title: 'Mileage log',
    fields: [
      ['Trip date', 'trip_on', 76],
      ['Purpose', 'purpose', 133],
      ['Trip type', 'movement_kind', 107],
      ['State', 'status', 71],
      ['Evidence', 'source', 108],
      ['Actual mi', 'actual_miles', 86, 'distance'],
      ['Est. mi', 'estimate_miles', 80, 'distance'],
    ],
  },
  ar_aging: {
    title: 'Receivables',
    fields: [
      ['Due', 'due_on', 73],
      ['Customer', 'customer', 167],
      ['Invoice', 'invoice_number', 118],
      ['Age', 'bucket', 80],
      ['Original', 'original_cents', 112, 'money'],
      ['Open', 'balance_cents', 115, 'money'],
    ],
  },
  customer_funds: {
    title: 'Customer funds',
    fields: [
      ['Available from', 'first_on', 93],
      ['Customer', 'customer', 168],
      ['Lot', 'fund_lot_id', 168],
      ['Original', 'original_cents', 116, 'money'],
      ['Held', 'balance_cents', 116, 'money'],
    ],
  },
  payables: {
    title: 'Supplier payables',
    fields: [
      ['Due', 'due_on', 76],
      ['Supplier', 'vendor', 168],
      ['Bill', 'payable_id', 165],
      ['Original', 'original_cents', 121, 'money'],
      ['Open', 'balance_cents', 121, 'money'],
    ],
  },
};
const sum = (rows: readonly Row[], key: string) =>
  rows.reduce((a, row) => a + cents(columnValue(row, key)), 0n);
function miles(rows: readonly Row[], key: string) {
  const total = rows.reduce((n, row) => {
    const v = columnValue(row, key);
    if (v === null) return n;
    check(/^\d+(?:\.\d{1,4})?$/.test(v));
    const [whole, frac = ''] = v.split('.');
    return n + BigInt(whole! + frac.padEnd(4, '0'));
  }, 0n);
  return String(total / 10000n) + '.' + String(total % 10000n).padStart(4, '0');
}
function control(key: string, rows: readonly Row[]) {
  if (key === 'reviewed_entries')
    return rows.length + ' entries on this page   ·   See the journal for posted debits and credits';
  if (key === 'mileage')
    return (
      'Actual ' +
      miles(rows, 'actual_miles') +
      ' mi   ·   Estimated ' +
      miles(rows, 'estimate_miles') +
      ' mi   ·   No deduction calculated'
    );
  if (key === 'general_ledger' || key === 'trial_balance')
    return (
      'Debits ' +
      dollars(sum(rows, 'debit_cents')) +
      '   ·   Credits ' +
      dollars(sum(rows, 'credit_cents')) +
      '   ·   DR balances are debit positive'
    );
  return (
    'Total ' + dollars(sum(rows, key === 'expenses' || key === 'revenue' ? 'amount_cents' : 'balance_cents'))
  );
}

export async function printTables(out: Delivery, context: PrintContext, sections: readonly Section[]) {
  const files = [];
  for (const section of sections) {
    if (!Object.hasOwn(detail, section.key)) continue;
    const { fields, title } = detail[section.key]!;
    check(fields.reduce((n, f) => n + f[2], 46) <= 716);
    for (const [partNo, part] of section.parts.entries()) {
      out.signal.throwIfAborted();
      const csv = await readFile(join(out.folder, part.csv), 'utf8');
      const escapes = part.escapeMap
        ? JSON.parse(await readFile(join(out.folder, part.escapeMap), 'utf8'))
        : [];
      const rows = readHandoffCsv(
        csv,
        section.columns.map((c) => c.key),
        escapes,
      );
      check(rows.length === part.rows);
      const prefix =
        'Part ' +
        (partNo + 1) +
        ' of ' +
        section.parts.length +
        '   ·   ' +
        part.rows +
        ' of ' +
        section.rows +
        ' rows   ·   ';
      const footer = prefix + control(section.key, rows);
      const file = part.csv.replace('.csv', '.pdf');
      const pdf = await writePdf(out, context, file, title, true, async (p) => {
        let y = 0;
        function header() {
          p.page(section.basis, footer);
          p.rectangle(38, 134, 716, 23, palette.ink);
          p.label('Row', 43, 139, 39, 9, palette.gold, true);
          let x = 84;
          for (const [label, , width, kind] of fields) {
            p.label(label, x + 4, 139, width - 8, 9, palette.gold, true, kind ? 'right' : 'left');
            x += width;
          }
          y = 158;
        }
        if (!rows.length) {
          header();
          p.label('No recorded items for this selection.', 44, y + 14, 480, 11, palette.muted);
        }
        for (const [i, row] of rows.entries()) {
          if (!y || y > 513) {
            out.signal.throwIfAborted();
            await breathe();
            header();
          }
          if (i % 2 === 0) p.rectangle(38, y, 716, 17, palette.light);
          p.label(String(part.firstRow + i), 43, y + 3, 39, 8, palette.muted, false, 'left', true);
          let x = 84;
          for (const [, key, width, kind] of fields) {
            const cell = columnValue(row, key);
            const value =
              cell === null
                ? '—'
                : kind === 'money'
                  ? dollars(cents(cell))
                  : key === 'purpose' || key === 'source' || key === 'movement_kind'
                    ? cell.replaceAll('_', ' ')
                    : cell;
            p.label(
              value,
              x + 4,
              y + 2.7,
              width - 8,
              9,
              palette.ink,
              !!kind,
              kind ? 'right' : 'left',
              !!kind,
            );
            x += width;
          }
          y += 18;
        }
      });
      files.push({ ...pdf, source: part.csv, firstRow: part.firstRow, rows: part.rows });
    }
  }
  return files;
}
