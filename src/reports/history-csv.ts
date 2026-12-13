import {csvRows} from '../customer/legacy-contact-import-preview.ts';
import {exactCustomerObject as exact} from '../customer/customer-contract.ts';

// Keep unused CSV columns and the original document on the owner's device.
// The file hash covers its original bytes, including any BOM and line breaks.
export const historyColumns = {
  kind: 'Type (job, quote, invoice or payment)',
  occurredOn: 'Date (YYYY-MM-DD)',
  customer: 'Customer',
  description: 'Work or description',
  status: 'Status',
  amountCents: 'Amount',
  externalId: 'Unique source ID',
  relatedId: 'Related record ID',
} as const;
export type HistoryField = keyof typeof historyColumns;
export const fields = Object.keys(historyColumns) as HistoryField[];
export const requiredFields = new Set<HistoryField>(['kind', 'occurredOn', 'customer', 'description']);
export type ColumnMap = Readonly<Record<HistoryField, string | null>>;
export type HistoryRow = Readonly<Record<HistoryField | 'row', string>>;
export type StageData = Readonly<{
  source: string; fileSha256: string; mapping: ColumnMap; amountUnit: 'dollars' | 'cents'; rows: readonly HistoryRow[];
}>;
export type HistoryFile = Readonly<{bytes: Uint8Array; headers: readonly string[]; fileSha256: string; count: number}>;
export const emptyMapping: ColumnMap = {
  kind: null, occurredOn: null, customer: null, description: null, status: null, amountCents: null,
  externalId: null, relatedId: null,
};
const encoder = new TextEncoder();
export const maxHistoryBytes = 5 * 1024 * 1024;
const batchLimit = 34_000;
const hashPattern = /^[a-f0-9]{64}$/;

export function safeHistoryText(value: unknown, maximum = 1024): value is string {
  return typeof value === 'string' && value.length <= maximum && value.trim() === value &&
    !/[\p{Cc}\p{Cs}]/u.test(value) && !/\b(?:\d[ -]?){12,18}\d\b/.test(value);
}
function check(value: unknown): asserts value {
  if (!value) throw Error('HISTORY_MAPPING_REQUIRED');
}
export function parseMapping(value: unknown): ColumnMap {
  check(exact(value, fields));
  const seen = new Set<string>();
  for (const key of fields) {
    const column = value[key];
    if (!requiredFields.has(key) && column === null) continue;
    check(safeHistoryText(column, 120) && column.length > 0 && !seen.has(column.toLowerCase()));
    seen.add(column.toLowerCase());
  }
  return value as ColumnMap;
}
export function parseStageData(value: unknown): StageData {
  check(exact(value, ['source','fileSha256','mapping','amountUnit','rows']) &&
    safeHistoryText(value.source, 80) && value.source && typeof value.fileSha256 === 'string' &&
    hashPattern.test(value.fileSha256) && (value.amountUnit === 'dollars' || value.amountUnit === 'cents') &&
    Array.isArray(value.rows) && value.rows.length >= 1 && value.rows.length <= 64 &&
    encoder.encode(JSON.stringify(value)).byteLength <= batchLimit);
  const mapping = parseMapping(value.mapping);
  let previous = 1;
  for (const row of value.rows) {
    check(exact(row, ['row', ...fields]) && typeof row.row === 'string' && /^[1-9]\d{0,6}$/.test(row.row) &&
      Number(row.row) > previous);
    previous = Number(row.row);
    for (const key of fields) {
      check(safeHistoryText(row[key], 2048) && (mapping[key] !== null || row[key] === ''));
    }
  }
  return value as StageData;
}

export async function inspectHistoryFile(file: Uint8Array): Promise<HistoryFile> {
  check(file.byteLength > 0 && file.byteLength <= maxHistoryBytes);
  const bytes = new Uint8Array(file);
  const {headers, rows} = csvRows(bytes);
  check(headers.length <= 100 && headers.every(header => safeHistoryText(header,120) && header.length) &&
    new Set(headers.map(value => value.toLowerCase())).size === headers.length);
  let count = 0;
  for (const row of rows) {
    if (row.length) count++;
  }
  check(count > 0);
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  const fileSha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return {bytes,headers,fileSha256,count};
}

// Exact cents conversion. Invalid syntax reaches the preview as a rejected
// row, rather than being guessed, rounded or silently dropped.
export function historyCents(input: string, unit: StageData['amountUnit']) {
  if (!input) return '';
  const match = (unit === 'dollars' ? /^(-?)(\d{1,13})(?:\.(\d{1,2}))?$/ : /^(-?)(\d{1,15})$/).exec(input);
  if (!match) return 'Invalid amount';
  const amount = unit === 'cents' ? match[2]! : match[2]! + (match[3] ?? '').padEnd(2, '0');
  return String(BigInt(match[1] + amount));
}

export function mapHistory(file: HistoryFile, mapping: ColumnMap, source: string,
  amountUnit: StageData['amountUnit']): readonly StageData[] {
  parseMapping(mapping);
  const {headers, rows} = csvRows(file.bytes);
  const indices = new Map<HistoryField,number>();
  for (const key of fields) {
    if (mapping[key] === null) continue;
    const index = headers.indexOf(mapping[key]!);
    check(index !== -1);
    indices.set(key, index);
  }
  const base = {source:source.trim(), fileSha256:file.fileSha256, mapping, amountUnit};
  const batches: StageData[] = [];
  const baseSize = encoder.encode(JSON.stringify({...base,rows:[]})).byteLength;
  let size = baseSize;
  let group: HistoryRow[] = [];
  let number = 1;
  const flush = () => {
    if (group.length) batches.push(parseStageData({...base,rows:group}));
    group = [];
    size = baseSize;
  };
  for (const row of rows) {
    const item = {row:String(++number)} as Record<HistoryField|'row',string>;
    for (const key of fields) {
      const index = indices.get(key);
      const raw = index === undefined ? '' : row[index]!.trim().normalize('NFC').replace(/[\r\n\t]+/g,' ');
      if (!safeHistoryText(raw,2048)) throw Error('HISTORY_RESTRICTED_ROW_' + number);
      item[key] = key === 'amountCents' ? historyCents(raw,amountUnit) : key === 'kind' ? raw.toLowerCase() : raw;
    }
    const added = encoder.encode(JSON.stringify(item)).byteLength + 1;
    if (group.length >= 64 || size + added > batchLimit) flush();
    group.push(item);
    size += added;
  }
  flush();
  check(number === file.count + 1);
  return batches;
}
