import { it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { unzipSync, strFromU8 } from 'fflate';
import { handoffCommand, AccountantHandoff } from '../../src/app/export-files/accountant-handoff.tsx';
import { formatHandoffCsv, readHandoffCsv } from '../../src/security/current-business-source-csv.ts';
import { checkDates, cents, dataset, dateAt, dollars } from '../../src/tooling/handoff/model.ts';
import { newDelivery, verifyHandoff } from '../../src/tooling/handoff/files.ts';
import { writeAnalysis } from '../../src/tooling/handoff/excel.ts';
import { agingBucket } from '../../src/tooling/handoff/subledgers.ts';
import { selectedColumns, financialOriginal } from '../../src/tooling/handoff/sources.ts';
import type { Section } from '../../src/tooling/handoff/csv.ts';
vi.mock('server-only', () => ({}));
const pin = 'd'.repeat(64),
  start = '2026-03-01',
  end = '2026-03-31';
const signal = new AbortController().signal;

it('uses an explicit period and cutoff without interpolating owner-entered shell text', () => {
  expect(handoffCommand(pin, start, end, end, false)).toBe(
    'npm run reports:handoff -- build ../crest-private/records ' +
      pin +
      ' ../crest-private/accountant-2026-03-31 2026-03-01 2026-03-31 2026-03-31 --originals ../crest-private/originals',
  );
  expect(handoffCommand(pin, start, end, '2026-05-31', true)).toMatch(/ --records-only$/);
  expect(renderToStaticMarkup(createElement(AccountantHandoff, { pin }))).toContain(
    'Prepare an accountant package',
  );
  expect(renderToStaticMarkup(createElement(AccountantHandoff, { pin: pin + ';' }))).toBe('');
  for (const value of ['2026-02-29', '2026-02-30', '2026-01-00', '2026-03-01 & echo hi', '2026-01-01\n', ''])
    expect(handoffCommand(pin, value, end, end, false)).toBeNull();
  expect(handoffCommand(pin + ';echo', start, end, end, false)).toBeNull();
  expect(handoffCommand(pin, end, start, end, true)).toBeNull();
  expect(handoffCommand(pin, start, end, start, true)).toBeNull();
  expect(() => checkDates({ from: start, through: end, asOf: start })).toThrow(/DATES/);
  expect(dateAt('America/Indiana/Indianapolis')('2026-11-01T03:59:59.999999Z')).toBe('2026-10-31');
  expect(dateAt('America/Indiana/Indianapolis')('2026-11-01T04:00:00.000000Z')).toBe('2026-11-01');
});

it('keeps opening AR aging and cents exact through leap days and late boundaries', () => {
  for (const [days, bucket] of [
    [-1, 'Current'],
    [0, 'Current'],
    [1, '1–30'],
    [30, '1–30'],
    [31, '31–60'],
    [60, '31–60'],
    [61, '61–90'],
    [90, '61–90'],
    [91, '91+'],
  ] as const) {
    const date = new Date(Date.UTC(2028, 2, 1) - days * 86400000).toISOString().slice(0, 10);
    expect(agingBucket('2028-03-01', date)).toEqual({ bucket, days_overdue: String(Math.max(0, days)) });
  }
  expect(dollars(cents('-9223372036854775808'))).toBe('−$92,233,720,368,547,758.08');
  for (const bad of ['-0', '\t1', '1e3', '1.0', 12, null]) expect(() => cents(bad)).toThrow();
});

it('keeps marked formulas reversible at control, apostrophe, null and slash boundaries', () => {
  const values = ["'Q", '=1+1', '\u0001+4', '\u200b -4', '\t@x', null, '', '\\N', '\\\\N', 'a,\r\n"b"'];
  const rows = values.map((value) => ({ value }));
  const { bytes, escapes } = formatHandoffCsv(['value'], rows);
  expect(escapes.map((x) => x.row)).toEqual([1, 2, 3, 4, 5]);
  expect(readHandoffCsv(bytes.toString(), ['value'], escapes)).toEqual(rows);
  expect(() => readHandoffCsv(bytes.toString(), ['value'], [])).toThrow();
});

it('selects only finance documents and limits private dimensions to specific fields', () => {
  expect(
    ['supplier_document', 'service_photo', 'condition_photo', 'expense_receipt'].filter(financialOriginal),
  ).toEqual(['supplier_document', 'expense_receipt']);
  expect(selectedColumns('crest.customers', ['phone', 'email'])).toEqual([
    'business_id',
    'id',
    'display_name',
  ]);
  for (const name of [
    'crest_private.app_sessions',
    'crest_private.journal_lines',
    'crest.future_payments',
    'crest.messages',
    'crest.service_photo_attempts',
    'crest.google_calendar_credentials',
  ])
    expect(selectedColumns(name, ['id'])).toBeNull();
});

it('streams typed sheets and exact CSVs, repeats setup after a split and refuses changed files', async () => {
  const path = await mkdtemp(join(tmpdir(), 'crest-ledger-')),
    folder = join(path, 'delivery');
  try {
    const out = await newDelivery(folder, signal);
    const readme = dataset('read_me', 'Read Me', 'Test', 'topic details', [
      { topic: 'Instructions', details: 'Test only' },
    ]);
    const source = [
      {
        id: '010',
        description: '=HYPERLINK("http://invalid.test")',
        date: '2024-02-29',
        amount_cents: '-125',
      },
      { id: '002', description: 'a'.repeat(35000), date: '2026-12-31', amount_cents: '9223372036854775807' },
      { id: '007', description: '_x0041_', date: '1900-01-01', amount_cents: null },
    ];
    const index: Section[] = [];
    const series = [
      dataset('ledger', 'GL', 'Posting', 'id description date amount_cents', source),
      dataset('other', 'Other', 'Notes', 'id', [{ id: 'b' }]),
    ];
    const sheets = await writeAnalysis(out, readme, series, index, 15);
    expect(sheets.map((x) => x.sheet)).toEqual(['Read Me', 'GL', 'Read Me', 'Other']);
    const { sha256, files } = await out.seal({ index, sheets });
    expect(await verifyHandoff(folder, sha256, signal)).toEqual({ verified: true, files, sha256 });
    const workbook = new ExcelJS.Workbook(),
      book = join(folder, sheets[0]!.file);
    await workbook.xlsx.readFile(book);
    const sheet = workbook.getWorksheet('GL')!;
    expect(sheet.views[0]!.state).toBe('frozen');
    expect(sheet.autoFilter).toBe('A1:E4');
    expect(sheet.getCell('A2').value).toBe('010');
    expect(sheet.getCell('B2').value).toBe(source[0]!.description);
    expect(sheet.getCell('C2').value).toEqual(new Date('2024-02-29'));
    expect(sheet.getCell('D2').value).toBe(-1.25);
    expect(sheet.getCell('E2').value).toBe('-125');
    expect(sheet.getCell('E3').value).toBe('9223372036854775807');
    expect(sheet.getCell('B3').value).toContain('reports/ledger_00001.csv');
    expect(sheet.getCell('D3').value).toContain('amount_cents');
    const zip = unzipSync(await readFile(book));
    expect(strFromU8(zip['xl/worksheets/sheet2.xml']!)).not.toMatch(/<f[ >]|<hyperlink/);
    expect(Object.keys(zip).some((n) => /externalLinks|\.bin$/.test(n))).toBe(false);
    const part = index[1]!.parts[0]!;
    const decoded = readHandoffCsv(
      await readFile(join(folder, part.csv), 'utf8'),
      index[1]!.columns.map((c) => c.key),
      JSON.parse(await readFile(join(folder, part.escapeMap!), 'utf8')),
    );
    expect(decoded).toEqual(source);
    await expect(newDelivery(folder, signal)).rejects.toMatchObject({ code: 'EEXIST' });
    await expect(verifyHandoff(folder, '0'.repeat(64), signal)).rejects.toThrow(/PIN/);
    await writeFile(book, 'corrupted');
    await expect(verifyHandoff(folder, sha256, signal)).rejects.toThrow();
  } finally {
    await rm(path, { recursive: true, force: true });
  }
});
it('refuses ambiguous paths, duplicates and partial output', async () => {
  const path = await mkdtemp(join(tmpdir(), 'crest-ledger-'));
  try {
    const folder = join(path, 'delivery');
    const out = await newDelivery(folder, signal);
    await expect(out.write('../secret', 'private')).rejects.toThrow();
    await expect(out.write('manifest.json', 'unsafe')).rejects.toThrow();
    await out.write('reports/ledger.csv', 'Ledger');
    await expect(out.write('reports/LEDGER.csv', 'Second')).rejects.toThrow();
    await expect(verifyHandoff(folder, pin, signal)).rejects.toThrow();
  } finally {
    await rm(path, { recursive: true, force: true });
  }
});
