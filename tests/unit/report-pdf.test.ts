import {describe,it,expect} from 'vitest';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {PDFiumLibrary} from '@hyzyla/pdfium';
import sharp from 'sharp';
import {renderReportPdf,sealReportPdf,type ReportPdf} from '../../src/client/report-pdf';
import {reportPeriod} from '../../src/client/report-pdf-model';

const fixture=():ReportPdf=>({businessId:'d337a71c-414f-430c-99f4-cb118116ce45',kind:'income',title:'Income statement',period:'2026-11-01 to 2026-11-30',observedAt:'2026-12-04T15:00:00.000000Z',timeZone:'America/Indiana/Indianapolis',coverage:'Recorded books only. Reconciliation remains unverified.',basis:'Revenue at invoice issue; supplier costs when incurred.',units:'USD',filename:'crest-income-2026-11.pdf',columns:[{label:'Account',weight:5},{label:'Income contribution',weight:2,numeric:true}],rows:[{cells:['4100 · Élite detailing','−$12,345.67'],emphasis:true}]});
async function fonts(){return {regular:new Uint8Array(await readFile('public/fonts/CrestReportSans-Regular.ttf')),semibold:new Uint8Array(await readFile('public/fonts/CrestReportSans-SemiBold.ttf'))};}
describe('private report PDF',()=>{
 it('seals a snapshot and refuses missing columns, controls, path injection and reversed dates',()=>{
  const report=fixture(),sealed=sealReportPdf(report);report.rows[0]!.cells=['Changed','$0.00'];expect(sealed.rows[0]!.cells[0]).toContain('Élite');
  expect(()=>sealReportPdf({...fixture(),filename:'../customer.pdf'})).toThrow('REPORT_PDF_REVIEW_REQUIRED');
  expect(()=>sealReportPdf({...fixture(),rows:[{cells:['Only one']}]})).toThrow();
  expect(()=>sealReportPdf({...fixture(),title:'Unsafe\u0000title'})).toThrow();
  expect(()=>reportPeriod('2026-12-04','2026-12-03')).toThrow();expect(reportPeriod('2026-12-04','2026-12-04')).toBe('2026-12-04');
 });
 it('independently decodes every paginated row, Unicode amounts, coverage and page numbering',async()=>{
  const report=fixture();report.rows=[...Array.from({length:180},(_,i)=>({cells:['Account '+String(i).padStart(3,'0')+' · Élite detailing with a deliberately long account description that must wrap without losing the next account',i%2?'$123.45':'−$123.45']})),...report.rows];
  const bytes=await renderReportPdf(report,await fonts(),new AbortController().signal);expect(new TextDecoder().decode(bytes.subarray(0,5))).toBe('%PDF-');
  const wasmBinary=await readFile(new URL(import.meta.resolve('@hyzyla/pdfium/pdfium.wasm'))),engine=await PDFiumLibrary.init({wasmBinary});
  const document=await engine.loadDocument(bytes);let text='';await mkdir('.local/report-pdf-acceptance',{recursive:true});await writeFile('.local/report-pdf-acceptance/income-long.pdf',bytes);
  try{
   expect(document.getPageCount()).toBeGreaterThan(2);
   for(let i=0;i<document.getPageCount();i++){const page=document.getPage(i);try{const own=page.getText();expect(own).toContain('Reconciliation remains unverified');expect(own).toContain((i+1)+' / '+document.getPageCount());text+=own;
    if(i===0||i===document.getPageCount()-1){const raster=await page.render({scale:1,colorSpace:'RGBA',transparent:false});await sharp(raster.data,{raw:{width:raster.width,height:raster.height,channels:4}}).png().toFile('.local/report-pdf-acceptance/income-page-'+(i+1)+'.png');}
   }finally{page.close();}}
   for(let i=0;i<180;i++)expect(text.split('Account '+String(i).padStart(3,'0')).length-1).toBe(1);
   expect(text).toContain('Élite');expect(text).toContain('−$12,345.67');
  }finally{document.destroy();engine.destroy();}
 },30000);
 it('refuses unsupported glyphs rather than silently deleting source text, and respects cancellation',async()=>{
  const font=await fonts();await expect(renderReportPdf({...fixture(),title:'帳簿'},font,new AbortController().signal)).rejects.toThrow('REPORT_PDF_FONT_COVERAGE_REQUIRED');
  const controller=new AbortController();controller.abort();await expect(renderReportPdf(fixture(),font,controller.signal)).rejects.toThrow();
 });
 it('keeps very large signed amounts on one line in a wide ledger without rounding',async()=>{
  const report=fixture(),amount='−$9999999999999999999999999999.99';report.kind='ledger_balances';report.title='Ledger balances';report.columns=[{label:'Account',weight:4},{label:'Debits',weight:3,numeric:true},{label:'Credits',weight:3,numeric:true},{label:'Balance',weight:3,numeric:true}];report.rows=[{cells:['1030 · Bank',amount,'$0.00',amount]}];
  const bytes=await renderReportPdf(report,await fonts(),new AbortController().signal),engine=await PDFiumLibrary.init({wasmBinary:await readFile(new URL(import.meta.resolve('@hyzyla/pdfium/pdfium.wasm')))}),document=await engine.loadDocument(bytes);
  try{expect(document.getPageCount()).toBe(1);const page=document.getPage(0);try{expect(page.getOriginalSize().originalWidth).toBeGreaterThan(page.getOriginalSize().originalHeight);expect(page.getText().split(amount).length-1).toBe(2);const raster=await page.render({scale:1,colorSpace:'RGBA',transparent:false});await sharp(raster.data,{raw:{width:raster.width,height:raster.height,channels:4}}).png().toFile('.local/report-pdf-acceptance/ledger-wide.png');}finally{page.close();}}finally{document.destroy();engine.destroy();}
 });
});
