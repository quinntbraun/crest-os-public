import { customerDate } from '../../customer/customer-contract.ts';
import type { VolumeManifest } from '../../export/volume-manifest.ts';

export type Row = Readonly<Record<string, string | null>>;
export type Dates = Readonly<{ from: string; through: string; asOf: string }>;
export type Parameters = Readonly<{
  records: string;
  manifestSha256: string;
  output: string;
  dates: Dates;
  evidence: { originals: string } | { recordsOnly: true };
}>;
export type Column = Readonly<{
  key: string;
  label: string;
  kind: 'text' | 'cents' | 'date' | 'integer' | 'miles';
  width: number;
}>;
export type Dataset = Readonly<{
  title: string;
  key: string;
  basis: string;
  columns: readonly Column[];
  rows: Iterable<Row>;
}>;
export type FileInfo = Readonly<{ path: string; byteSize: number; sha256: string }>;

export function requireHandoff(ok: unknown, code = 'HANDOFF_DATA_REQUIRED'): asserts ok {
  if (!ok) throw Error(code);
}
export function dateAt(zone: string) {
  const format = new Intl.DateTimeFormat('en-CA', {
    calendar: 'iso8601',
    numberingSystem: 'latn',
    timeZone: zone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return (instant: string) => {
    const fields = Object.fromEntries(
      format.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]),
    );
    const date = fields.year!.padStart(4, '0') + '-' + fields.month + '-' + fields.day;
    requireHandoff(customerDate(date));
    return date;
  };
}
export function checkDates(dates: Dates, root?: VolumeManifest) {
  const { from, through, asOf } = dates;
  requireHandoff(
    [from, through, asOf].every(customerDate) &&
      from >= '1900-01-01' &&
      from <= through &&
      through <= asOf &&
      (!root || asOf <= dateAt(root.timezone)(root.observedAt)),
    'HANDOFF_DATES_REQUIRED',
  );
}
export function cents(text: unknown) {
  requireHandoff(
    typeof text === 'string' && /^(?:0|-?[1-9][0-9]{0,69})$/.test(text),
    'HANDOFF_AMOUNT_REQUIRED',
  );
  return BigInt(text);
}
export function dollars(value: bigint) {
  const positive = value < 0n ? -value : value;
  return (
    (value < 0n ? '−$' : '$') +
    (positive / 100n).toLocaleString('en-US') +
    '.' +
    String(positive % 100n).padStart(2, '0')
  );
}
export function column(key: string): Column {
  requireHandoff(/^[a-z][a-z0-9_]*$/.test(key));
  const label = key
    .replaceAll('_', ' ')
    .replace(/^[a-z]/, (v) => v.toUpperCase())
    .replace(/\bid\b/gi, 'ID');
  if (key === 'cents' || key.endsWith('_cents'))
    return { key, label: label.replace(/ cents$/, '') + ' (USD)', kind: 'cents', width: 22 };
  if (key.endsWith('_on') || key === 'date') return { key, label, kind: 'date', width: 17 };
  if (key.endsWith('_miles')) return { key, label, kind: 'miles', width: 18 };
  if (/^(items|rows|days_overdue|line_count|entry_count|open_items)$/.test(key))
    return { key, label, kind: 'integer', width: 16 };
  const width =
    key.endsWith('_id') || key === 'id'
      ? 40
      : key.endsWith('_at')
        ? 30
        : /details?|basis|notes?|finding|explanation|status|source|account_name/.test(key)
          ? 49
          : Math.max(21, label.length + 4);
  return { key, label, kind: 'text', width: Math.min(width, 65) };
}
export function dataset(
  key: string,
  title: string,
  basis: string,
  keys: string | readonly string[],
  rows: Iterable<Row>,
): Dataset {
  const list = typeof keys === 'string' ? keys.split(' ') : keys;
  requireHandoff(new Set(list).size === list.length && list.length > 0 && list.length <= 256);
  return { key, title, basis, columns: list.map(column), rows };
}
export function columnValue(row: Row, key: string) {
  const value = row[key];
  requireHandoff(value === null || typeof value === 'string');
  return value;
}
export const bookBasis =
  'Operational books - invoice-issued recognition; not full accrual financial statements.';
