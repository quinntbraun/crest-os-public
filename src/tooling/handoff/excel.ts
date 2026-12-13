import ExcelJS from 'exceljs';
import { setImmediate as breathe } from 'node:timers/promises';
import { customerDate } from '../../customer/customer-contract.ts';
import { columnValue, requireHandoff as check, cents } from './model.ts';
import type { Column, Dataset } from './model.ts';
import type { Delivery } from './files.ts';
import { csvBlocks } from './csv.ts';
import type { Block, Section } from './csv.ts';

const styles = {
  cents: '"$"#,##0.00;[Red]("$"#,##0.00);"$"0.00',
  miles: '#,##0.0000',
  date: 'yyyy-mm-dd',
  integer: '#,##0',
  text: '@',
};
const navy = 'FF202326',
  cream = 'FFFFE8B7';
const safeUnits = 999_999_999_999_999n;
function text(value: string, reference: string) {
  if (value.length > 32767 || /(?![\n\t])\p{Cc}|[\uFFFE\uFFFF]/u.test(value)) return reference;
  const escaped = value.replace(/_x[0-9a-f]{4}_/gi, (item) => '_x005F_' + item.slice(1));
  return escaped.length > 32767 ? reference : escaped;
}
function cells(column: Column, value: string | null, part: Block, index: number) {
  const kind = column.kind;
  if (value === null) return kind === 'cents' ? [null, null] : [null];
  const reference = 'See ' + part.portion.csv + ' · row ' + (index + 1) + ' · ' + column.key;
  if (kind === 'cents') {
    const amount = cents(value);
    return [amount > safeUnits || amount < -safeUnits ? reference : Number(amount) / 100, value];
  }
  if (kind === 'integer') {
    const n = cents(value);
    return [n >= -safeUnits && n <= safeUnits ? Number(n) : value];
  }
  if (kind === 'date') {
    check(customerDate(value), 'HANDOFF_DATE_REQUIRED');
    return [value < '1900-03-01' ? value : new Date(value + 'T00:00:00Z')];
  }
  if (kind === 'miles' && /^\d{1,10}(?:\.\d{1,4})?$/.test(value)) return [Number(value)];
  // Plain strings are never formula objects, hyperlinks or rich text.
  return [text(value, reference)];
}

export type SheetLocation = Readonly<{
  file: string;
  sheet: string;
  section: string;
  firstRow: number;
  rows: number;
}>;
export function sheetWriter(book: ExcelJS.Workbook, table: Dataset, part: number) {
  const suffix = part > 1 ? ' ' + part : '';
  const title = table.title.slice(0, 31 - suffix.length) + suffix;
  const sheet = book.addWorksheet(title, {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 1, showGridLines: false }],
    properties: { defaultRowHeight: 19, tabColor: { argb: navy } },
  });
  const columns = table.columns.flatMap((c) =>
    c.kind === 'cents' ? [c, { ...c, kind: 'text' as const, width: 23, label: c.key + ' (exact)' }] : [c],
  );
  sheet.columns = columns.map((c) => ({
    width:c.key==='details'?92:c.key==='topic'?26:c.width,
    style: {
      numFmt: styles[c.kind],
      font: { name: 'Calibri', size: 11, color: { argb: navy } },
      alignment: { vertical: 'middle' },
    },
  }));
  const header = sheet.addRow(columns.map((c) => c.label));
  header.height = 36;
  header.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: navy } };
    cell.font = { name: 'Calibri', bold: true, color: { argb: cream } };
    cell.alignment = { vertical: 'middle', wrapText: true };
  });
  header.commit();
  let count = 0;
  function add(block: Block) {
    for (const [i, row] of block.data.entries()) {
      const values = table.columns.flatMap<ExcelJS.CellValue>((c) =>
        cells(c, columnValue(row, c.key), block, i),
      );
      const item = sheet.addRow(values);
      if (row.section === 'Total') {
        item.eachCell((cell) => {
          cell.font = { bold: true, color: { argb: navy } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cream } };
        });
      }
      if (table.key === 'read_me' || table.key === 'coverage') {
        item.height = 64;
        item.eachCell((cell) => {
          cell.alignment = { wrapText: true, vertical: 'middle' };
        });
      }
      item.commit();
      count++;
    }
  }
  return {
    add,
    finish() {
      sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(count + 1, 1), column: columns.length },
      };
      sheet.commit();
      return { sheet: title, rows: count };
    },
  };
}

// Split well before Excel's sheet limit. The writer never accumulates a shared
// string dictionary of high-cardinality UUIDs or the entire ledger.
export async function writeAnalysis(
  delivery: Delivery,
  readme: Dataset,
  analysis: Dataset[],
  index: Section[],
  cellLimit = 1800000,
) {
  const map: SheetLocation[] = [];
  async function* blocks() {
    for (const table of analysis) yield* csvBlocks(delivery, table, 'reports', index);
  }
  const intro: Block[] = [];
  for await (const block of csvBlocks(delivery, readme, 'reports', index)) intro.push(block);
  const input = blocks();
  let next = await input.next(),
    serial = 0;
  const parts = new Map<string, number>();
  do {
    const file = 'analysis_' + String(++serial).padStart(3, '0') + '.xlsx';
    await delivery.stream(file, async (output) => {
      const book = new ExcelJS.stream.xlsx.WorkbookWriter({
        stream: output,
        useSharedStrings: false,
        useStyles: true,
      });
      book.creator = 'Crest OS';
      const start = sheetWriter(book, readme, 1);
      for (const block of intro) start.add(block);
      map.push({ file, section: readme.key, firstRow: 1, ...start.finish() });
      let budget = 0;
      let current: { key: string; firstRow: number; sheet: ReturnType<typeof sheetWriter> } | undefined;
      function finish() {
        if (current)
          map.push({ file, section: current.key, firstRow: current.firstRow, ...current.sheet.finish() });
        current = undefined;
      }
      while (!next.done) {
        const block = next.value;
        const { key, columns } = block.section;
        const cost = (block.data.length + 1) * columns.length;
        if (current && budget + cost > cellLimit) break;
        if (current?.key !== key) {
          finish();
          const part = (parts.get(key) ?? 0) + 1;
          parts.set(key, part);
          current = { key, firstRow: block.portion.firstRow, sheet: sheetWriter(book, block.section, part) };
        }
        current.sheet.add(block);
        budget += cost;
        await breathe();
        delivery.signal.throwIfAborted();
        next = await input.next();
      }
      finish();
      await book.commit();
    });
  } while (!next.done);
  return map;
}
