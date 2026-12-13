import {exerciseExternalEvidenceBrowser158} from './owner-external-evidence-browser158.mjs';
import {verifyReportPdfDownload} from './report-pdf-download.mjs';
import {verifyReportCsvDownload,verifyReportCsvHandoffFailures} from './report-csv-download.mjs';
import {verifyIncomeDetailCsvReconciliation} from './income-detail-csv-reconciliation.mjs';
import {clickBufferedJsonResponse} from './click-buffered-json-response.mjs';
// Actual export React/client against genuine local MFA/HTTPS; no response mocks.
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {build} from 'vite';
import {chromium,webkit,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {createHash} from 'node:crypto';
import {unzipSync,strFromU8} from 'fflate';
import {browserTestTls} from './browser-test-tls.mjs';
export async function preparePostedFinanceLiveBrowser157(expectedSourceSchemaVersion=157,browserEngine='chromium'){
 assert([157,158].includes(expectedSourceSchemaVersion));
 assert(['chromium','webkit'].includes(browserEngine));
 await mkdir('.local/posted-finance-live',{recursive:true});const directory=await mkdtemp(resolve('.local/posted-finance-live/case-')),path=value=>resolve(value).replaceAll('\\','/');
 const reportsEntry=[157,158].includes(expectedSourceSchemaVersion)?`import {AccountingReports} from '${path('src/app/settings/accounts/accounting-reports')}';import {PeriodCloseCounts} from '${path('src/app/settings/accounts/period-close-counts')}';import {financeAccounts} from '${path('src/client/finance-accounts')}';import {OwnerMoney} from '${path('src/app/settings/accounts/owner-money')}';function OwnerWorkspace(){const [context,setContext]=React.useState(null);React.useEffect(()=>{const c=new AbortController();financeAccounts.context(c.signal).then(setContext);return()=>c.abort();},[]);return context?<OwnerMoney context={context} onAccessDenied={()=>{throw Error('OWNER_ACCESS_LOST')}}/>:<p role="status">Loading owner money…</p>;}function Reports(){const [context,setContext]=React.useState(null);const [navigation,setNavigation]=React.useState({view:'reports',report:'ledger',ledgerThrough:'2026-07-31',incomeFrom:'2026-07-01',incomeThrough:'2026-07-31',fundsThrough:'2026-07-31',receivablesThrough:'2026-07-31',accountHistory:'',accountsArchived:false});React.useEffect(()=>{const controller=new AbortController();financeAccounts.context(controller.signal).then(setContext);return()=>controller.abort();},[]);return context?<><AccountingReports context={context} navigation={navigation} onNavigate={change=>setNavigation(value=>({...value,...change}))} onAccessDenied={()=>{throw Error('REPORT_ACCESS_LOST')}}/><PeriodCloseCounts context={context}/></>:<p role="status">Loading reports…</p>;}`:'';
 await writeFile(join(directory,'entry.tsx'),`import React from 'react';import{createRoot}from'react-dom/client';import{PostedFinanceExport}from'${path('src/app/export-files/posted-finance-export')}';import'${path('src/app/globals.css')}';import'${path('src/app/workspace-design.css')}';${reportsEntry}createRoot(document.getElementById('root')).render(${[157,158].includes(expectedSourceSchemaVersion)?"location.pathname==='/owner-money'?<OwnerWorkspace/>:location.pathname==='/owner-reports'?<Reports/>:<PostedFinanceExport/>":'<PostedFinanceExport/>'});`);
 await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{outDir:join(directory,'bundle'),lib:{entry:join(directory,'entry.tsx'),formats:['es'],fileName:()=> 'app.js',cssFileName:'app'},minify:false}});
 let browser;
 return {directory,tls:await browserTestTls(),async pages(req,res){
  if(/^\/fonts\/[a-zA-Z0-9_.-]+[.]woff2$/.test(req.url??'')||/^\/fonts\/CrestReportSans-(Regular|SemiBold)[.]ttf$/.test(req.url??'')){res.setHeader('content-type',req.url.endsWith('.ttf')?'font/ttf':'font/woff2');res.end(await readFile(join('public',req.url)));return;}
  if(/^\/[a-zA-Z0-9_.-]+[.]js$/.test(req.url??'')||req.url==='/app.css'){res.setHeader('content-type',req.url.endsWith('.js')?'text/javascript':'text/css');res.end(await readFile(join(directory,'bundle',req.url.slice(1))));return;}
  if(req.url!=='/'&&!([157,158].includes(expectedSourceSchemaVersion)&&(req.url==='/owner-reports'||req.url==='/owner-money'))){res.writeHead(404);res.end();return;}
  res.setHeader('content-type','text/html; charset=utf-8');res.setHeader('cache-control','no-store');res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crest financial records</title><style>body{max-width:1100px;margin:auto;padding:20px}*{box-sizing:border-box}</style><link rel="stylesheet" href="/app.css"><main><h1>Data &amp; exports</h1><div id="root"></div></main><script type="module" src="/app.js"></script></html>');
 },async exercise(origin,credential,ownerAction,preparePdfAccess,prepareEvidenceAccess,populatedReportScope=null){
  browser=await (browserEngine==='webkit'?webkit:chromium).launch({headless:true,...browserEngine==='chromium'&&process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{}});
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},acceptDownloads:true});await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Strict'}]);
  const page=await context.newPage(),errors=[],refusals=[];page.on('pageerror',error=>errors.push(error.name));page.on('response',response=>{if(response.status()>=400&&refusals.length<30){const path=new URL(response.url()).pathname;if(/^\/api\/[a-z/-]+$/.test(path))refusals.push({path,status:response.status()});}});await page.goto(origin);
  await expect(page.getByRole('heading',{name:'Finance records',exact:true})).toBeVisible();await expect(page.getByText('CSV + Excel in one ZIP',{exact:true})).toBeVisible();
  const responsePromise=page.waitForResponse(response=>response.url()===origin+'/api/business/exports/posted-finance'&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Prepare finance records',exact:true}).click();const response=await responsePromise;assert.equal(response.status(),200);
  // Save ZIP can release Chromium's network buffer. Capture the original
  // response first so we can still compare every byte of the saved download.
  const received = await response.body();
  await expect(page.getByRole('button',{name:'Save ZIP',exact:true})).toBeVisible();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(violation=>violation.id),[]);
  await page.screenshot({path:join(directory,'phone-ready.png'),fullPage:true});await page.setViewportSize({width:1440,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(directory,'desktop-ready.png'),fullPage:true});
  const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Save ZIP',exact:true}).click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'crest-posted-finance.zip');await download.saveAs(join(directory,'download.zip'));
  const saved = await readFile(join(directory, 'download.zip'));
  assert.deepEqual(saved, received);
  assert.equal(createHash('sha256').update(saved).digest('hex'), response.headers()['x-crest-sha256']);
  const files=unzipSync(saved),manifest=JSON.parse(strFromU8(files['manifest.json']));assert.equal(manifest.sourceSchemaVersion,expectedSourceSchemaVersion);assert.equal(manifest.schemaVersion,expectedSourceSchemaVersion===158?30:29);assert(files['business_records.xlsx']&&files['workbook_coverage.json']);assert.deepEqual(errors,[]);
  let ownerReportBrowserProof={};
  if([157,158].includes(expectedSourceSchemaVersion)){
   assert.equal(typeof preparePdfAccess,'function');const verifyPdfAccess=await preparePdfAccess();
   await page.setViewportSize({width:390,height:844});await page.goto(origin+'/owner-reports');
   await expect(page.getByRole('navigation',{name:'Report navigation'})).toBeVisible();
   async function load(button,route){try{const pending=page.waitForResponse(response=>response.url()===origin+'/api/business/finance-accounts/'+route&&response.request().method()==='POST',{timeout:10000});await page.getByRole('button',{name:button,exact:true}).click();assert.equal((await pending).status(),200);}catch(error){await page.screenshot({path:join(directory,'report-load-failed.png'),fullPage:true});await writeFile(join(directory,'report-load-failed.json'),JSON.stringify({route,errors,refusals,snapshot:await page.locator('main').ariaSnapshot()},null,2));throw error;}}
   await load('Load balances','opening-report-trial-balance');await expect(page.getByRole('button',{name:'Download account balances',exact:true})).toBeVisible();
   const csvFailures=await verifyReportCsvHandoffFailures(page),csvs=[];csvs.push(await verifyReportCsvDownload(page,directory,'ledger balances',['2026-07-31','USD']));
   const pdfs=[];pdfs.push(await verifyReportPdfDownload(page,directory,'ledger balances',['Ledger balances','2026-07-31','Reconciliation remains unverified',...await page.locator('[aria-label="Recorded account balances"] strong').allTextContents()]));
   await page.getByText('Balance sheet',{exact:true}).click();pdfs.push(await verifyReportPdfDownload(page,directory,'balance sheet',['Balance sheet','2026-07-31','Total liabilities and equity']));
   csvs.push(await verifyReportCsvDownload(page,directory,'balance sheet',['2026-07-31','USD']));
   await load('Load journal','opening-report-journal');await expect(page.getByRole('heading',{name:'Transaction history',exact:true})).toBeVisible();
   pdfs.push(await verifyReportPdfDownload(page,directory,'loaded journal page',['Journal entries','Only the loaded journal page','2026-07-31']));
   csvs.push(await verifyReportCsvDownload(page,directory,'loaded journal page',['2026-07-31','USD']));
   await page.getByRole('button',{name:'Income',exact:true}).click();const incomeSource=await clickBufferedJsonResponse(page,origin+'/api/business/finance-accounts/opening-report-income',()=>page.getByRole('button',{name:'Load income statement',exact:true}).click());assert.equal(incomeSource.response.status(),200);await expect(page.getByRole('button',{name:'Download income statement CSV',exact:true})).toBeVisible();
   const netIncome=await page.getByRole('region',{name:'Income and expense totals'}).locator('tfoot td').innerText();
   pdfs.push(await verifyReportPdfDownload(page,directory,'income statement',['Income statement','Recorded-book net income',netIncome]));
   pdfs.push(await verifyReportPdfDownload(page,directory,'revenue and other income',['Revenue and other income','2026-07-01 to 2026-07-31']));
   pdfs.push(await verifyReportPdfDownload(page,directory,'recorded expenses',['Recorded expenses','2026-07-01 to 2026-07-31']));
   csvs.push(await verifyReportCsvDownload(page,directory,'income statement',['2026-07-01','2026-07-31','USD']));
   csvs.push(await verifyReportCsvDownload(page,directory,'revenue and other income',['2026-07-01','2026-07-31','USD','Total revenue and other income']));
   csvs.push(await verifyReportCsvDownload(page,directory,'recorded expenses',['2026-07-01','2026-07-31','USD','Total recorded expenses']));
   let incomeCsvProof=await verifyIncomeDetailCsvReconciliation(directory,csvs,incomeSource.body);
   if(populatedReportScope){
    await page.getByLabel('From date',{exact:true}).fill(populatedReportScope.fromOn);await page.getByLabel('Through date',{exact:true}).fill(populatedReportScope.throughOn);
    const loaded=await clickBufferedJsonResponse(page,origin+'/api/business/finance-accounts/opening-report-income',()=>page.getByRole('button',{name:'Load income statement',exact:true}).click());assert.equal(loaded.response.status(),200);assert.equal(loaded.body.netIncomeCents,populatedReportScope.netIncomeCents);
    const details=[];for(const name of ['revenue and other income','recorded expenses'])details.push(await verifyReportCsvDownload(page,directory,name,[populatedReportScope.fromOn,populatedReportScope.throughOn,'USD']));
    incomeCsvProof=await verifyIncomeDetailCsvReconciliation(directory,details,loaded.body);assert.equal(incomeCsvProof.revenueCents,populatedReportScope.revenueCents);assert.equal(incomeCsvProof.expenseCents,populatedReportScope.expenseCents);csvs.push(...details);
    pdfs.push(await verifyReportPdfDownload(page,directory,'revenue and other income',['Revenue and other income','$250.00']));pdfs.push(await verifyReportPdfDownload(page,directory,'recorded expenses',['Recorded expenses','$7.89']));
    const statement = page.getByRole('region', {name:'Recorded income statement', exact:true});
    const disclosure = statement.locator('summary').filter({hasText:'Account details'});
    const accounts = statement.getByRole('region', {name:'Contributing accounts'});
    const reads = [];
    const observe = request => {
      if (request.url().endsWith('/opening-report-income')) reads.push(request.method());
    };
    page.on('request', observe);
    try {
      await expect(statement).toContainText('Net service revenue $250.00');
      await expect(statement.getByRole('row', {name:'Recorded-book net income $242.11'})).toBeVisible();
      await disclosure.press('Enter');
      await expect(accounts.locator('li')).toHaveCount(loaded.body.rows.length);
      const category = statement.getByLabel('Income statement category');
      await category.selectOption('expense');
      await expect(accounts.locator('li')).toHaveCount(loaded.body.rows.filter(row => row.section === 'expense').length);
      await expect(accounts.locator('li').filter({hasText:'5998'}).locator('dd')).toHaveText(['-$7.89','$7.89','$0.00']);
      const postings = accounts.getByRole('region', {name:'Journal entries for 5998'});
      const check = accounts.getByRole('button', {name:'Check postings for 5998'});
      const journal = await clickBufferedJsonResponse(page, origin + '/api/business/finance-accounts/opening-report-journal',
        () => check.click());
      assert.equal(journal.response.status(), 200);
      const expense = loaded.body.rows.find(row => row.code === '5998');
      const matching = journal.body.rows.filter(row => row.accountId === expense.accountId
        && row.effectiveOn >= loaded.body.fromOn && row.effectiveOn <= loaded.body.throughOn);
      assert(matching.length > 0);
      await expect(postings.locator('article')).toHaveCount(matching.length);
      await expect(postings).toContainText('Debit $7.89');
      await expect(postings).toContainText(matching[0].source.id);
      await expect(accounts).toContainText('Debits and credits match this account for the selected dates.');
      for (const width of [360, 1440]) {
        await page.setViewportSize({width, height:900});
        await accounts.scrollIntoViewIfNeeded();
        assert((await disclosure.boundingBox()).height >= 44);
        assert(await accounts.evaluate(node => node.scrollWidth <= node.clientWidth));
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual((await new AxeBuilder({page}).include('[aria-label="Recorded income statement"]').analyze()).violations, []);
        await page.screenshot({path:join(directory, 'income-accounts-' + width + '.png')});
      }
      await category.selectOption('service_revenue');
      await expect(postings).toHaveCount(0);
      await expect(accounts).toContainText('$250.00');
      await expect(accounts).not.toContainText('5998');
      await disclosure.press('Space');
      await expect(accounts).toHaveCount(0);
      assert.deepEqual(reads, []);
    } finally {
      page.off('request', observe);
    }
   }

   for(const [label,width,height]of [['narrow-phone',360,780],['phone',390,844],['tablet',768,1024],['desktop',1440,1000]]){
    await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const font=await page.evaluate(async()=>{await document.fonts.ready;return {family:getComputedStyle(document.querySelector('button')).fontFamily,loaded:document.fonts.check('16px "IBM Plex Sans"')};});assert(font.loaded&&font.family.includes('IBM Plex Sans'));
    await page.screenshot({path:join(directory,'income-'+label+'-top.png')});
    await page.getByRole('button',{name:'Income PDF',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:join(directory,'income-'+label+'-actions.png')});
    for(const name of ['Revenue CSV','Expenses CSV']){const button=page.getByRole('button',{name,exact:true});await button.scrollIntoViewIfNeeded();const box=await button.boundingBox();assert(box&&box.width>=44&&box.height>=44&&box.x>=0&&box.x+box.width<=width);}
    await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:join(directory,'income-'+label+'-full.png'),fullPage:true});
   }
   const reportAxe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(reportAxe.violations.map(violation=>violation.id),[]);
   if (populatedReportScope) {
    const statement = page.getByRole('region', {name:'Recorded income statement', exact:true});
    const date = statement.getByLabel('From date', {exact:true});
    await date.fill('2026-01-01');
    await expect(statement.getByText(/Account details/)).toHaveCount(0);
    // The additional journal and preset reads can exhaust the real test session
    // before the remaining downloads. Wait for its rolling window, without
    // changing admission policy or retrying a financial request.
    await prepareEvidenceAccess();
    const range = await clickBufferedJsonResponse(page, origin + '/api/business/finance-accounts/opening-report-income',
      () => statement.getByRole('button', {name:'Year to date',exact:true}).press('Enter'));
    assert.equal(range.response.status(), 200);
    const today = new Intl.DateTimeFormat('sv-SE', {timeZone:range.body.timeZone}).format(new Date(range.body.observedAt));
    assert.equal(range.body.fromOn, today.slice(0,4) + '-01-01');
    assert.equal(range.body.throughOn, today);
    await expect(date).toHaveValue(range.body.fromOn);
    await expect(statement.getByLabel('Through date', {exact:true})).toHaveValue(today);
    await expect(statement.getByText('Coverage incomplete', {exact:true})).toBeVisible();
   }
   await page.setViewportSize({width:390,height:844});
   await page.getByRole('button',{name:'Customer funds',exact:true}).click();await load('Load customer funds','customer-funds-report');csvs.push(await verifyReportCsvDownload(page,directory,'listed customer funds',['2026-07-31','USD']));
   await page.getByRole('button',{name:'Receivables',exact:true}).click();await load('Load outstanding balances','receivable-aging');csvs.push(await verifyReportCsvDownload(page,directory,'listed receivable balances',['2026-07-31','USD']));await verifyPdfAccess(pdfs,csvs);
   await page.getByLabel('Month',{exact:true}).fill('2026-07');await load('Load month','period-close-workspace');
   await expect(page.getByText('Closing this month remains unavailable while required reviews are unfinished.',{exact:true})).toBeAttached();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:join(directory,'owner-reports-phone.png'),fullPage:true});await page.setViewportSize({width:1440,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(directory,'owner-reports-desktop.png'),fullPage:true});
   assert.deepEqual(errors,[]);ownerReportBrowserProof={actualOwnerReportClients:true,fiveReportRoutesLoaded:true,monthEndClientLoaded:true,ownerReportsPhoneAndDesktop:true,pdfDownloads:pdfs,csvDownloads:csvs,csvFailureChecks:csvFailures,incomeCsvProof,pdfBrowserEngine:browserEngine,pdfReportAxeViolations:0,pdfReportWidths:[360,390,768,1440]};
  }
  let receiptBrowserProof={};
  if(ownerAction){
   if(populatedReportScope){assert.equal(typeof prepareEvidenceAccess,'function');await prepareEvidenceAccess();}
   await page.setViewportSize({width:390,height:844});await page.goto(origin+'/owner-money');await expect(page.getByRole('heading',{name:'Owner money',exact:true})).toBeVisible();
   await page.getByLabel('Through date',{exact:true}).fill('2026-07-01');await page.getByRole('button',{name:'Your contributions',exact:true}).click();
   const activity=page.locator('#owner-activity-button-'+ownerAction.rootId),record=page.locator('li').filter({has:activity});await record.locator(':scope > details > summary').click();await activity.click();
   await page.locator('#owner-receive-return-button-'+ownerAction.eventId).click();await expect(page.getByRole('heading',{name:'Money received back',exact:true})).toBeVisible();
   try{await expect(page.getByLabel('Amount received ($)',{exact:true})).toBeVisible();}catch(error){await page.screenshot({path:join(directory,'actual-receipt-unavailable.png'),fullPage:true});const snapshot=await page.locator('main').ariaSnapshot();assert(snapshot.length<100000);await writeFile(join(directory,'actual-receipt-unavailable.json'),JSON.stringify({refusals,errors,snapshot},null,2)+'\n');throw error;}
   await page.getByLabel('Amount received ($)',{exact:true}).fill('0.01');await page.getByRole('combobox',{name:'Received into',exact:true}).selectOption(ownerAction.channelId);await page.getByLabel('Bank or payment provider',{exact:true}).fill('BrowserReceipt');await page.getByLabel('Incoming transaction ID',{exact:true}).fill(ownerAction.transactionId);await page.getByLabel('Transaction reference',{exact:true}).fill('Synthetic browser-confirmed incoming receipt');await page.getByLabel('Supporting record',{exact:true}).setInputFiles({name:'synthetic-incoming-record.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic incoming receipt evidence')});await page.getByRole('combobox',{name:'Treat this receipt as',exact:true}).selectOption('contribution');await page.getByLabel('Receipt and contribution explanation',{exact:true}).fill('Synthetic explicit new contribution from the received capital');await page.getByRole('button',{name:'Review incoming receipt',exact:true}).click();
   const save=page.getByRole('button',{name:'Record received contribution',exact:true});await expect(save).toBeDisabled();await page.getByLabel('I verified that this money was actually received on the recorded date.',{exact:true}).check();await expect(save).toBeDisabled();await page.getByLabel('I explicitly elect to record it as a new owner contribution.',{exact:true}).check();await expect(save).toBeEnabled();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const receiptAxe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(receiptAxe.violations.map(row=>row.id),[]);await page.screenshot({path:join(directory,'actual-receipt-phone-review.png'),fullPage:true});await page.setViewportSize({width:1440,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(directory,'actual-receipt-desktop-review.png'),fullPage:true});
   const {response:result,body:receipt}=await clickBufferedJsonResponse(page,origin+'/api/business/finance-accounts/owner-money-actual-return-save',()=>save.click());assert.equal(result.status(),200);assert.equal(receipt.state,'committed');assert.equal(receipt.receipt.cents,'1');await expect(page.getByText('Confirmed receipt:',{exact:false})).toBeVisible();await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(directory,'actual-receipt-phone-saved.png'),fullPage:true});assert.deepEqual(errors,[]);receiptBrowserProof={actualReceiptEditorSaved:true,independentReceiptConfirmationsEnforced:true,ownerReceiptPhoneAndDesktop:true};
  }
  if(expectedSourceSchemaVersion===158){assert.equal(typeof prepareEvidenceAccess,'function');await prepareEvidenceAccess();}
  const evidenceBrowserProof=expectedSourceSchemaVersion===158?await exerciseExternalEvidenceBrowser158({page,origin,directory,context}).catch(async error=>{await page.screenshot({path:join(directory,'evidence-failed.png'),fullPage:true});await writeFile(join(directory,'evidence-failed.json'),JSON.stringify({errors,refusals,snapshot:await page.locator('main').ariaSnapshot()},null,2));throw error;}):{};
  const proof={...evidenceBrowserProof,...receiptBrowserProof,...ownerReportBrowserProof,actualReactClient:true,genuineMfaSession:true,ordinaryHttps:true,noResponseMocks:true,currentExportProfile:manifest.scope,sourceSchemaVersion:expectedSourceSchemaVersion,csvAndExcelIncluded:true,downloadBytesVerified:true,phoneWidth:390,desktopWidth:1440,noHorizontalOverflow:true,axeWcagViolations:0,physicalIphoneAcceptance:false,productionActivation:false};await writeFile(join(directory,'result.json'),JSON.stringify(proof,null,2)+'\n');return {directory,...proof};
 },async close(){await browser?.close();}};
}
