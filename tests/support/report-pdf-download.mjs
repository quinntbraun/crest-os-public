import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {PDFiumLibrary} from '@hyzyla/pdfium';
import {expect} from '@playwright/test';

export async function verifyReportPdfDownload(page,directory,name,expected){
 assert(['income statement','revenue and other income','recorded expenses','balance sheet','ledger balances','loaded journal page','loaded mileage history'].includes(name));
 const labels={'income statement':'Income PDF','revenue and other income':'Revenue PDF','recorded expenses':'Expenses PDF'};
 const failures=[],statuses=[];const consoleFailure=message=>{const text=message.text();if(/^REPORT_PDF_DOWNLOAD_FAILED [a-z]+ [A-Za-z]+$/.test(text))failures.push(text);};
 const responseStatus=response=>{if(new URL(response.url()).pathname==='/api/business/finance-accounts/report-download-access')statuses.push(response.status());};
 page.on('console',consoleFailure);page.on('response',responseStatus);
 let download;try{const button=page.getByRole('button',{name:labels[name]??'Download '+name+' PDF',exact:true});await expect(button).toBeVisible({timeout:10000});const pending=page.waitForEvent('download',{timeout:30000});void pending.catch(()=>{});await button.click();download=await pending;}catch(error){await page.screenshot({path:join(directory,'pdf-download-failed.png'),fullPage:true});await writeFile(join(directory,'pdf-download-failed.json'),JSON.stringify({name,failures,statuses,snapshot:await page.locator('main').ariaSnapshot()},null,2));throw error;}finally{page.off('console',consoleFailure);page.off('response',responseStatus);}
 assert.match(download.suggestedFilename(),/^crest-[a-z0-9-]+\.pdf$/);
 const file=join(directory,download.suggestedFilename());await download.saveAs(file);assert.equal(await download.failure(),null);
 const bytes=await readFile(file);assert(bytes.length>1000&&bytes.length<=16777216);assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
 const engine=await PDFiumLibrary.init({wasmBinary:await readFile(new URL(import.meta.resolve('@hyzyla/pdfium/pdfium.wasm')))});
 let document;
 try{
  document=await engine.loadDocument(bytes);assert(document.getPageCount()>0&&document.getPageCount()<=200);let text='';
  for(let i=0;i<document.getPageCount();i++){const page=document.getPage(i);try{text+=page.getText();}finally{page.close();}}
  for(const value of expected)assert(text.includes(value),'Downloaded report must preserve its visible snapshot');
  return {report:name,bytes:bytes.length,pages:document.getPageCount(),sha256:createHash('sha256').update(bytes).digest('hex'),independentTextVerified:true};
 }finally{document?.destroy();engine.destroy();}
}
