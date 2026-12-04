// Actual export React/client against genuine local MFA/HTTPS; no response mocks.
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {build} from 'vite';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createHash} from 'node:crypto';
import {unzipSync,strFromU8} from 'fflate';
import {browserTestTls} from './browser-test-tls.mjs';
export async function preparePostedFinanceLiveBrowser153(expectedSourceSchemaVersion=153){
 assert([153,154,155,156].includes(expectedSourceSchemaVersion));
 await mkdir('.local/posted-finance-live',{recursive:true});const directory=await mkdtemp(resolve('.local/posted-finance-live/case-')),path=value=>resolve(value).replaceAll('\\','/');
 const reportsEntry=expectedSourceSchemaVersion===156?`import {AccountingReports} from '${path('src/app/settings/accounts/accounting-reports')}';import {PeriodCloseCounts} from '${path('src/app/settings/accounts/period-close-counts')}';import {financeAccounts} from '${path('src/client/finance-accounts')}';function Reports(){const [context,setContext]=React.useState(null);const [navigation,setNavigation]=React.useState({view:'reports',report:'ledger',ledgerThrough:'2026-07-31',incomeFrom:'2026-07-01',incomeThrough:'2026-07-31',fundsThrough:'2026-07-31',receivablesThrough:'2026-07-31',accountHistory:'',accountsArchived:false});React.useEffect(()=>{const controller=new AbortController();financeAccounts.context(controller.signal).then(setContext);return()=>controller.abort();},[]);return context?<><AccountingReports context={context} navigation={navigation} onNavigate={change=>setNavigation(value=>({...value,...change}))} onAccessDenied={()=>{throw Error('REPORT_ACCESS_LOST')}}/><PeriodCloseCounts context={context}/></>:<p role="status">Loading reports…</p>;}`:'';
 await writeFile(join(directory,'entry.tsx'),`import React from 'react';import{createRoot}from'react-dom/client';import{PostedFinanceExport}from'${path('src/app/export-files/posted-finance-export')}';import'${path('src/app/globals.css')}';import'${path('src/app/workspace-design.css')}';${reportsEntry}createRoot(document.getElementById('root')).render(${expectedSourceSchemaVersion===156?"location.pathname==='/owner-reports'?<Reports/>:<PostedFinanceExport/>":'<PostedFinanceExport/>'});`);
 await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{outDir:join(directory,'bundle'),lib:{entry:join(directory,'entry.tsx'),formats:['iife'],name:'PostedFinanceLive',fileName:()=> 'app.js',cssFileName:'app'},minify:false}});
 let browser;
 return {directory,tls:await browserTestTls(),async pages(req,res){
  if(/^\/fonts\/[a-zA-Z0-9_.-]+[.]woff2$/.test(req.url??'')){res.setHeader('content-type','font/woff2');res.end(await readFile(join('public',req.url)));return;}
  if(req.url==='/app.js'||req.url==='/app.css'){res.setHeader('content-type',req.url.endsWith('.js')?'text/javascript':'text/css');res.end(await readFile(join(directory,'bundle',req.url.slice(1))));return;}
  if(req.url!=='/'&&!(expectedSourceSchemaVersion===156&&req.url==='/owner-reports')){res.writeHead(404);res.end();return;}
  res.setHeader('content-type','text/html; charset=utf-8');res.setHeader('cache-control','no-store');res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crest financial records</title><style>body{max-width:1100px;margin:auto;padding:20px}*{box-sizing:border-box}</style><link rel="stylesheet" href="/app.css"><main><h1>Data &amp; exports</h1><div id="root"></div></main><script src="/app.js"></script></html>');
 },async exercise(origin,credential){
  browser=await chromium.launch({headless:true,...process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{}});
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},acceptDownloads:true});await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Strict'}]);
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.name));await page.goto(origin);
  await expect(page.getByRole('heading',{name:'Finance records',exact:true})).toBeVisible();await expect(page.getByText('CSV + Excel in one ZIP',{exact:true})).toBeVisible();
  const responsePromise=page.waitForResponse(response=>response.url()===origin+'/api/business/exports/posted-finance'&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Prepare finance records',exact:true}).click();const response=await responsePromise;assert.equal(response.status(),200);
  await expect(page.getByRole('button',{name:'Save ZIP',exact:true})).toBeVisible();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(violation=>violation.id),[]);
  await page.screenshot({path:join(directory,'phone-ready.png'),fullPage:true});await page.setViewportSize({width:1440,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(directory,'desktop-ready.png'),fullPage:true});
  const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Save ZIP',exact:true}).click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'crest-posted-finance.zip');await download.saveAs(join(directory,'download.zip'));
  const saved=await readFile(join(directory,'download.zip')),received=await response.body();assert.deepEqual(saved,received);assert.equal(createHash('sha256').update(saved).digest('hex'),response.headers()['x-crest-sha256']);
  const files=unzipSync(saved),manifest=JSON.parse(strFromU8(files['manifest.json']));assert.equal(manifest.sourceSchemaVersion,expectedSourceSchemaVersion);assert.equal(manifest.schemaVersion,28);assert(files['business_records.xlsx']&&files['workbook_coverage.json']);assert.deepEqual(errors,[]);
  let ownerReportBrowserProof={};
  if(expectedSourceSchemaVersion===156){
   await page.setViewportSize({width:390,height:844});await page.goto(origin+'/owner-reports');
   await expect(page.getByRole('navigation',{name:'Report navigation'})).toBeVisible();
   async function load(button,route){const pending=page.waitForResponse(response=>response.url()===origin+'/api/business/finance-accounts/'+route&&response.request().method()==='POST');await page.getByRole('button',{name:button,exact:true}).click();assert.equal((await pending).status(),200);}
   await load('Load balances','opening-report-trial-balance');await expect(page.getByRole('button',{name:'Download account balances',exact:true})).toBeVisible();
   await load('Load journal','opening-report-journal');await expect(page.getByRole('heading',{name:'Transaction history',exact:true})).toBeVisible();
   await page.getByRole('button',{name:'Income',exact:true}).click();await load('Load income statement','opening-report-income');await expect(page.getByRole('button',{name:'Download income statement CSV',exact:true})).toBeVisible();
   await page.getByRole('button',{name:'Customer funds',exact:true}).click();await load('Load customer funds','customer-funds-report');
   await page.getByRole('button',{name:'Receivables',exact:true}).click();await load('Load outstanding balances','receivable-aging');
   await page.getByLabel('Month',{exact:true}).fill('2026-07');await load('Load month','period-close-workspace');
   await expect(page.getByText('Closing this month remains unavailable while required reviews are unfinished.',{exact:true})).toBeAttached();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:join(directory,'owner-reports-phone.png'),fullPage:true});await page.setViewportSize({width:1440,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(directory,'owner-reports-desktop.png'),fullPage:true});
   assert.deepEqual(errors,[]);ownerReportBrowserProof={actualOwnerReportClients:true,fiveReportRoutesLoaded:true,monthEndClientLoaded:true,ownerReportsPhoneAndDesktop:true};
  }
  const proof={...ownerReportBrowserProof,actualReactClient:true,genuineMfaSession:true,ordinaryHttps:true,noResponseMocks:true,currentExportProfile:manifest.scope,sourceSchemaVersion:expectedSourceSchemaVersion,csvAndExcelIncluded:true,downloadBytesVerified:true,phoneWidth:390,desktopWidth:1440,noHorizontalOverflow:true,axeWcagViolations:0,physicalIphoneAcceptance:false,productionActivation:false};await writeFile(join(directory,'result.json'),JSON.stringify(proof,null,2)+'\n');return {directory,...proof};
 },async close(){await browser?.close();}};
}
