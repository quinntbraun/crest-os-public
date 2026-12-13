import { it, expect, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import {
  formatCurrentBusinessCsv,
  readCurrentBusinessCsv,
  formatSourceCsvRows,
} from '../../src/security/current-business-source-csv';
import { currentBusinessSourceInventory } from '../../src/security/current-business-source-inventory';
import type { CurrentBusinessRows } from '../../src/security/current-business-source';
it('encodes null, literal null markers, formulas, quotes and Unicode without changing their values', () => {
  const rows = [
    { value: null },
    { value: '' },
    { value: '\\N' },
    { value: "=1+1 O'Brien café 🚗" },
    { value: 'line\r\n"two"\\' },
  ];
  const result = formatSourceCsvRows(['value'], rows);
  expect(result.escapes).toEqual([{ row: 4, column: 'value' }]);
  expect(readCurrentBusinessCsv(result.bytes.toString('utf8'), ['value'], result.escapes)).toEqual(rows);
});
it('keeps long backslash runs reversible and rejects an odd run anywhere in a field', () => {
  const slashes = '\\'.repeat(65537);
  const rows = [{ value: '=a' + slashes + '🚗\\N"\\\r\n' + slashes }, { value: '\\N' }, { value: null }];
  const { bytes, escapes } = formatSourceCsvRows(['value'], rows);
  const csv = bytes.toString('utf8');
  expect(csv).toContain(slashes + slashes + '🚗');
  expect(readCurrentBusinessCsv(csv, ['value'], escapes)).toEqual(rows);
  for (const value of ['\\start', 'mid\\\\\\dle', 'end\\', 'a' + slashes + 'b', '\\N\\N']) {
    expect(() => readCurrentBusinessCsv('"value"\r\n"' + value + '"\r\n', ['value'], [])).toThrow();
  }
});
it('keeps composite source columns, exact cents, null, quoted newlines and formula text reversible', () => {
  const sources = currentBusinessSourceInventory.map((source) => ({
    ...source,
    primaryKey: ['id'],
    types: Object.fromEntries(source.columns.map((column) => [column, 'text'])),
    rows: [],
  }));
  const capture = {
    schemaVersion: 1,
    profile: 'crest.current-business-rows.v1',
    businessId: '11111111-1111-4111-8111-111111111111',
    snapshotToken: 'a'.repeat(64),
    observedAt: '2026-11-22T20:00:00.000000Z',
    sources,
    recordCount: 0,
    completePortableExport: false,
    completeBackup: false,
  } as CurrentBusinessRows;
  const bundle = formatCurrentBusinessCsv(capture),
    manifest = JSON.parse(bundle.manifest);
  expect(manifest.files).toHaveLength(currentBusinessSourceInventory.length + 2);
  expect(manifest.completePortableExport).toBe(false);
  const columns = ['business_id', 'sequence', 'value'],
    csv =
      '"business_id","sequence","value"\r\n"exact","9007199254740993","\' =SUM(1,2)"\r\n"exact","2","\\N"\r\n"exact","3","\\\\N"\r\n"exact","4","line\r\n""two"""\r\n';
  expect(readCurrentBusinessCsv(csv, columns, [{ row: 1, column: 'value' }])).toEqual([
    { business_id: 'exact', sequence: '9007199254740993', value: ' =SUM(1,2)' },
    { business_id: 'exact', sequence: '2', value: null },
    { business_id: 'exact', sequence: '3', value: '\\N' },
    { business_id: 'exact', sequence: '4', value: 'line\r\n"two"' },
  ]);
  expect(() => readCurrentBusinessCsv(csv, columns, [])).toThrow('CURRENT_BUSINESS_CSV_REVIEW_REQUIRED');
  expect(() =>
    readCurrentBusinessCsv(csv, columns, [
      { row: 1, column: 'value' },
      { row: 1, column: 'value' },
    ]),
  ).toThrow('CURRENT_BUSINESS_CSV_REVIEW_REQUIRED');
  expect(() => readCurrentBusinessCsv(csv.slice(0, -2), columns, [{ row: 1, column: 'value' }])).toThrow(
    'CURRENT_BUSINESS_CSV_REVIEW_REQUIRED',
  );
});

it('preserves dense JSON, punctuation, markers and column identities in the one-pass decoder', () => {
  const columns = ['__proto__', 'constructor', 'id', 'x'];
  const values = [
    '',
    '\n\r\t',
    '"',
    '""',
    '"""" \r\n"next",',
    '\\\\',
    '\\N',
    '\\n',
    null,
    '=1+1',
    "'lead",
    ' @text',
    ' -950',
    '＋100',
    '💼',
    '{}',
  ];
  const rows = Array.from({ length: 1000 }, (_, i) =>
    Object.fromEntries(columns.map((name, j) => [name, values[(i + j) % values.length]!])),
  );
  rows.push(Object.fromEntries(columns.map((name) => [name, JSON.stringify(rows.slice(0, 180))])));
  const { bytes, escapes } = formatSourceCsvRows(columns, rows);
  const decoded = readCurrentBusinessCsv(bytes.toString('utf8'), columns, [...escapes].reverse());
  expect(decoded).toEqual(rows);
  expect(Object.getPrototypeOf(decoded[0]!)).toBe(Object.prototype);
  expect(Object.hasOwn(decoded[0]!, '__proto__')).toBe(true);
});

it.each([
  '',
  '"item"',
  '"item"\n',
  '"item"\r\n"hi"\r',
  '"item"\r\n"""\r\n',
  '"item"\r\n"hi","hi"\r\n',
  '"item"\r\n"\0"\r\n',
  '"item"\r\n"\ud845"\r\n',
  '"item"\r\n"unpaired\\escape"\r\n',
  '"item"\r\n"=1"\r\n',
])('denies a malformed source file, including a final partial row (%#)', (csv) => {
  expect(() => readCurrentBusinessCsv(csv, ['item'], [])).toThrow('CURRENT_BUSINESS_CSV_REVIEW_REQUIRED');
});
