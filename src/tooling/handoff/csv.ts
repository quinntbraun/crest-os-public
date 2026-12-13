import { formatHandoffCsv } from '../../security/current-business-source-csv.ts';
import type { Dataset, Row } from './model.ts';
import { columnValue, requireHandoff as check } from './model.ts';
import type { Delivery } from './files.ts';
import { json } from './files.ts';

export type Portion = Readonly<{ csv: string; escapeMap: string | null; firstRow: number; rows: number }>;
export type Section = Readonly<
  Pick<Dataset, 'title' | 'key' | 'basis' | 'columns'> & { rows: number; parts: readonly Portion[] }
>;
export type Block = Readonly<{ section: Dataset; data: readonly Row[]; portion: Portion }>;
const maxRows = 6000;
const maxBytes = 6291456;

// Bounded parts feed both writers. No re-read of a mutable source or a
// second live query when an owner chooses more than one output format.
export async function* csvBlocks(
  delivery: Delivery,
  table: Dataset,
  directory: 'reports' | 'evidence',
  index: Section[],
): AsyncGenerator<Block> {
  const { columns, key, title, basis } = table;
  const names = columns.map((c) => c.key);
  const parts: Portion[] = [];
  let count = 0,
    batch: Row[] = [],
    amount = 0;
  async function save(): Promise<Block> {
    delivery.signal.throwIfAborted();
    const base = directory + '/' + key + '_' + String(parts.length + 1).padStart(5, '0');
    const { bytes, escapes } = formatHandoffCsv(names, batch);
    const part = {
      csv: base + '.csv',
      escapeMap: escapes.length ? base + '.escapes.json' : null,
      firstRow: count + 1,
      rows: batch.length,
    };
    await delivery.write(part.csv, bytes);
    if (part.escapeMap) await delivery.write(part.escapeMap, json(escapes));
    count += batch.length;
    parts.push(part);
    const data = batch;
    batch = [];
    amount = 0;
    return { section: table, data, portion: part };
  }
  for (const row of table.rows) {
    const selected: Record<string, string | null> = {};
    let size = names.length * 3;
    for (const name of names) {
      const value = columnValue(row, name);
      selected[name] = value;
      size += value === null ? 2 : Buffer.byteLength(value);
    }
    if (batch.length && (batch.length >= maxRows || amount + size > maxBytes)) yield await save();
    amount += size;
    batch.push(selected);
  }
  if (batch.length || !count) yield await save();
  check(!index.some((s) => s.key === key));
  index.push({ key, title, basis, columns, rows: count, parts });
}
