import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {expect} from '@playwright/test';

export async function verifyReportCsvDownload(page,directory,name,expected){
 assert(['ledger balances','balance sheet','loaded journal page','income statement','revenue and other income','recorded expenses','listed customer funds','listed receivable balances'].includes(name));
 const labels={'ledger balances':'Download account balances','loaded journal page':'Download this page','listed customer funds':'Download listed funds (CSV)','listed receivable balances':'Download listed balances (CSV)','revenue and other income':'Revenue CSV','recorded expenses':'Expenses CSV'};
 const statuses=[],observe=response=>{if(new URL(response.url()).pathname==='/api/business/finance-accounts/report-download-access')statuses.push(response.status());};
 page.on('response',observe);
 let download;
 try{const button=page.getByRole('button',{name:labels[name]??'Download '+name+' CSV',exact:true});await expect(button).toBeVisible();const pending=page.waitForEvent('download',{timeout:15000});void pending.catch(()=>{});await button.click();download=await pending;}
 finally{page.off('response',observe);}
 assert(statuses.includes(200));assert.match(download.suggestedFilename(),/^crest-[a-z0-9-]+\.csv$/);
 const file=join(directory,download.suggestedFilename());await download.saveAs(file);assert.equal(await download.failure(),null);
 const bytes=await readFile(file),text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);assert(bytes.byteLength>0&&bytes.byteLength<=16777216);assert(text.endsWith('\r\n')&&!text.includes('\0'));
 for(const value of expected)assert(text.includes(value),'CSV must retain its loaded report scope');
 return {report:name,filename:download.suggestedFilename(),bytes:bytes.byteLength,sha256:createHash('sha256').update(bytes).digest('hex'),independentBytesVerified:true};
}

export async function verifyReportCsvHandoffFailures(page){
 const downloads=[],observe=download=>downloads.push(download);page.on('download',observe);
 const target='**/api/business/finance-accounts/report-download-access',button=page.getByRole('button',{name:'Download account balances',exact:true}),status=button.locator('..').getByRole('status');
 try{
  for(const response of [{status:403,body:'{}'},{status:200,body:'{"schemaVersion":1,"state":"pending"}'}]){
   await page.route(target,route=>route.fulfill({contentType:'application/json',...response}),{times:1});
   await button.click();await expect(status).toContainText('Nothing was downloaded.');await expect(button).toBeEnabled();assert.equal(downloads.length,0);
  }
  await page.route(target,route=>route.abort('failed'),{times:1});await button.click();await expect(status).toContainText('Nothing was downloaded.');await expect(button).toBeEnabled();assert.equal(downloads.length,0);
  return {authorizationDenialRefused:true,malformedReceiptRefused:true,networkFailureRefused:true,unauthorizedDownloads:0};
 }finally{await page.unroute(target);page.off('download',observe);}
}
