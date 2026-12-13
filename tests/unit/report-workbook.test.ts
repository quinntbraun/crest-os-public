import {expect, it} from 'vitest';
import {strFromU8, unzipSync} from 'fflate';
import {reportWorkbook} from '../../src/reports/report-workbook';
import type {ReportSheet} from '../../src/reports/report-workbook';
import {ownerPeriod} from '../../src/client/owner-period';

const sheet: ReportSheet = {
  name: 'Ledger & balances',
  columns: [{label: 'Source', width: 32}, {label: 'Value', width: 18, unit: 'cents'},
    {label: 'Distance', width: 15, unit: 'distance'}],
  rows: [['=HYPERLINK("x")', -95n, 100123n], [' +123 & open\n_x0041_', 123456789012345678901n, null]],
};
const signal = new AbortController().signal;

it('uses unambiguous inline strings, numeric styles, exact decimals, frozen headers and filters', async () => {
  const files = unzipSync(await reportWorkbook([sheet], signal));
  const xml = strFromU8(files['xl/worksheets/sheet1.xml']!);
  expect(strFromU8(files['xl/workbook.xml']!)).toContain('Ledger &amp; balances');
  expect(xml).not.toContain('<f>');
  expect(xml).toContain('=HYPERLINK(&quot;x&quot;)');
  expect(xml).toContain(' +123 &amp; open\n_x005F_x0041_');
  expect(xml).toContain('<c r="B2" s="2"><v>-0.95</v>');
  expect(xml).toContain('<c r="C2" s="3"><v>10.0123</v>');
  expect(xml).toContain('<c r="B3" s="4" t="inlineStr"><is><t xml:space="preserve">1234567890123456789.01</t>');
  expect(xml).toContain('state="frozen"');
  expect(xml).toContain('<autoFilter ref="A1:C3"/>');
});

it('streams a large document and aborts without releasing partial bytes', async () => {
  const big = {...sheet, rows: Array.from({length:2000}, (_, i) => ['Record ' + i, BigInt(i), null])};
  const files = unzipSync(await reportWorkbook([big], signal));
  expect(strFromU8(files['xl/worksheets/sheet1.xml']!)).toContain('Record 1999');
  const controller = new AbortController();
  const pending = reportWorkbook([big], controller.signal);
  controller.abort();
  await expect(pending).rejects.toThrow();
});

it('refuses oversized cells, invalid dimensions and duplicate sheet labels', async () => {
  await expect(reportWorkbook([sheet, sheet], signal)).rejects.toThrow();
  await expect(reportWorkbook([{...sheet, rows: [['short']]}], signal)).rejects.toThrow();
  await expect(reportWorkbook([{...sheet, rows: [['x'.repeat(32768), null, null]]}], signal)).rejects.toThrow();
});

it('keeps the complete operational week and month with a year-to-date accounting period', () => {
  expect(ownerPeriod('week', '2026-03-08')).toMatchObject({fromOn:'2026-03-02', throughOn:'2026-03-08'});
  expect(ownerPeriod('week', '2026-12-31')).toMatchObject({fromOn:'2026-12-28', throughOn:'2027-01-03'});
  expect(ownerPeriod('month', '2024-02-03')).toMatchObject({fromOn:'2024-02-01', throughOn:'2024-02-29'});
  expect(ownerPeriod('year', '2026-12-03')).toMatchObject({fromOn:'2026-01-01', throughOn:'2026-12-03'});
});
