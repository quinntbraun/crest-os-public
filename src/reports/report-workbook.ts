import {strToU8, Zip, ZipDeflate} from 'fflate';
import {spreadsheetText, workbookColumn} from './spreadsheet-xml.ts';

export type WorkbookCell = string | bigint | null;
export type WorkbookColumn = Readonly<{label: string; width: number; unit?: 'cents' | 'distance' | 'integer'}>;
export type ReportSheet = Readonly<{
  name: string;
  columns: readonly WorkbookColumn[];
  rows: readonly (readonly WorkbookCell[])[];
}>;

const maxSourceBytes = 96 * 1024 * 1024;
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const book = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rels = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
const relation = (id: number, kind: string, target: string) =>
  '<Relationship Id="rId' + id + '" Type="' + rels + '/' + kind + '" Target="' + target + '"/>';
const styles = `<styleSheet xmlns="${book}">
<numFmts count="2">
  <numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00;[Red](&quot;$&quot;#,##0.00);&quot;$&quot;0.00"/>
  <numFmt numFmtId="165" formatCode="#,##0.0000"/>
</numFmts>
<fonts count="2">
  <font><sz val="11"/><color rgb="FF202326"/><name val="Calibri"/></font>
  <font><b/><sz val="11"/><color rgb="FFF8E6BE"/><name val="Calibri"/></font>
</fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
  <fill><patternFill patternType="solid"><fgColor rgb="FF202326"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
  <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
  <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  <xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  <xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function cell(address: string, value: WorkbookCell, column: WorkbookColumn, header = false) {
  if (value === null) return '';
  if (typeof value === 'bigint') {
    const scale = column.unit === 'cents' ? 2 : column.unit === 'distance' ? 4 : 0;
    const style = scale === 2 ? 2 : scale === 4 ? 3 : 0;
    const digits = String(value < 0n ? -value : value).padStart(scale + 1, '0');
    const literal = (value < 0n ? '-' : '') + (scale ? digits.slice(0, -scale) + '.' + digits.slice(-scale) : digits);
    // Excel loses digits on longer numbers. In that case the exact decimal
    // remains text, as do every ID, date, reference and customer-supplied cell.
    if (digits.length <= 15) return '<c r="' + address + '" s="' + style + '"><v>' + literal + '</v></c>';
    value = literal;
  }
  if (typeof value !== 'string' || value.length > 32767 || /[\uD800-\uDFFF]/u.test(value)) throw Error('REPORT_CELL_LIMIT');
  return '<c r="' + address + '" s="' + (header ? 1 : 4) +
    '" t="inlineStr"><is><t xml:space="preserve">' + spreadsheetText(value) + '</t></is></c>';
}

function* sheetXml(sheet: ReportSheet, signal: AbortSignal) {
  const {columns, rows} = sheet;
  if (!columns.length || columns.length > 256 || rows.length > 100000) throw Error('REPORT_SIZE_LIMIT');
  const names = columns.map((_, index) => workbookColumn(index));
  const area = 'A1:' + names.at(-1) + (rows.length + 1);
  const cols = columns.map(({width}, index) => {
    if (!Number.isSafeInteger(width) || width < 1 || width > 255) throw Error('REPORT_COLUMNS_REQUIRED');
    const n = index + 1;
    return '<col min="' + n + '" max="' + n + '" width="' + width + '" customWidth="1"/>';
  }).join('');

  yield `<worksheet xmlns="${book}"><dimension ref="${area}"/>
    <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    <sheetFormatPr defaultRowHeight="17"/><cols>${cols}</cols><sheetData><row r="1" ht="32" customHeight="1">` +
    columns.map((col, i) => cell(names[i] + '1', col.label, col, true)).join('') + '</row>';
  let content = '';
  for (const [i, row] of rows.entries()) {
    if (i % 128 === 0) signal.throwIfAborted();
    if (row.length !== columns.length) throw Error('REPORT_COLUMNS_REQUIRED');
    content += '<row r="' + (i + 2) + '">' +
      row.map((value, j) => cell(names[j]! + (i + 2), value, columns[j]!)).join('') + '</row>';
    if (content.length >= 65536) {
      yield content;
      content = '';
    }
  }
  yield content + `</sheetData><autoFilter ref="${area}"/><pageSetup orientation="landscape"
    fitToWidth="1" fitToHeight="0"/></worksheet>`;
}

export async function reportWorkbook(sheets: readonly ReportSheet[], signal: AbortSignal): Promise<Uint8Array> {
  signal.throwIfAborted();
  if (!sheets.length || sheets.length > 64) throw Error('REPORT_SHEETS_REQUIRED');
  const used = new Set<string>();
  const output: Uint8Array[] = [];
  let bytes = 0;
  let compressed = 0;
  let complete = false;
  // Use bounded synchronous deflate chunks. The private workspace disallows
  // blob workers and must remain interruptible even for the full ledger.
  const archive = new Zip((error, chunk, final) => {
    if (error) throw error;
    compressed += chunk.length;
    if (compressed > 16_777_216) throw Error('REPORT_SIZE_LIMIT');
    output.push(chunk);
    complete = final;
  });
  let lastYield = performance.now();
  async function add(path: string, xml: string | Iterable<string>) {
    signal.throwIfAborted();
    const file = new ZipDeflate(path, {level: 3});
    archive.add(file);
    file.push(strToU8(declaration));
    for (const part of typeof xml === 'string' ? [xml] : xml) {
      const data = strToU8(part);
      bytes += data.byteLength;
      if (bytes > maxSourceBytes) throw Error('REPORT_SIZE_LIMIT');
      file.push(data);
      if (performance.now() - lastYield > 14) {
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        signal.throwIfAborted();
        lastYield = performance.now();
      }
    }
    file.push(new Uint8Array(0), true);
  }
  const tabs: string[] = [], links: string[] = [], content: string[] = [];
  for (const [index, sheet] of sheets.entries()) {
    signal.throwIfAborted();
    if (!/^[A-Za-z0-9][A-Za-z0-9 &-]{0,30}$/.test(sheet.name) || used.has(sheet.name.toLowerCase())) {
      throw Error('REPORT_SHEET_NAME_REQUIRED');
    }
    used.add(sheet.name.toLowerCase());
    const id = index + 1;
    const path = 'worksheets/sheet' + id + '.xml';
    tabs.push('<sheet name="' + spreadsheetText(sheet.name) + '" sheetId="' + id + '" r:id="rId' + id + '"/>');
    links.push(relation(id, 'worksheet', path));
    content.push('<Override PartName="/xl/' + path + '" ContentType="' + mime + 'worksheet+xml"/>');
    await add('xl/' + path, sheetXml(sheet, signal));
  }
  await add('xl/styles.xml', styles);
  await add('_rels/.rels', '<Relationships xmlns="' + pkg + '">' + relation(1, 'officeDocument', 'xl/workbook.xml') + '</Relationships>');
  await add('xl/workbook.xml', '<workbook xmlns="' + book + '" xmlns:r="' + rels + '"><sheets>' + tabs.join('') + '</sheets></workbook>');
  await add('xl/_rels/workbook.xml.rels', '<Relationships xmlns="' + pkg + '">' + links.join('') +
    relation(sheets.length + 1, 'styles', 'styles.xml') + '</Relationships>');
  await add('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    <Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/>
    <Override PartName="/xl/styles.xml" ContentType="${mime}styles+xml"/>${content.join('')}</Types>`);
  signal.throwIfAborted();
  archive.end();
  if (!complete) throw Error('REPORT_WORKBOOK_INCOMPLETE');
  const result = new Uint8Array(compressed);
  let offset = 0;
  for (const part of output) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}
