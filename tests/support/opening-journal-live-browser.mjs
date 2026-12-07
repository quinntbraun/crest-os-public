// Actual React review and browser client against genuine authenticated HTTPS/SQL.
// Only the committed posting response is deliberately dropped at the browser boundary.
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {build} from 'vite';
import {chromium,expect,request} from '@playwright/test';
import {browserTestTls} from './browser-test-tls.mjs';

export async function prepareOpeningJournalLiveBrowser(){
 await mkdir('.local/opening-live-browser',{recursive:true});const directory=await mkdtemp(resolve('.local/opening-live-browser/case-'));
 const path=p=>resolve(p).replaceAll('\\','/');
 await writeFile(join(directory,'entry.tsx'),`import React,{useEffect,useState}from'react';import{createRoot}from'react-dom/client';import{OpeningJournalReview}from'${path('src/app/settings/accounts/opening-journal-review')}';import{financeAccounts}from'${path('src/client/finance-accounts')}';import'${path('src/app/globals.css')}';function App(){const[context,setContext]=useState(null);useEffect(()=>{const c=new AbortController();financeAccounts.context(c.signal).then(setContext).catch(()=>document.getElementById('failure').textContent='Context unavailable');return()=>c.abort();},[]);return context?<OpeningJournalReview context={context}/>:<p id="failure">Loading workspace…</p>;}createRoot(document.getElementById('root')).render(<App/>);`);
 await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{outDir:join(directory,'bundle'),lib:{entry:join(directory,'entry.tsx'),formats:['iife'],name:'OpeningLive',fileName:()=> 'app.js',cssFileName:'app'},minify:false}});
 const tls=await browserTestTls(),http=await request.newContext({ignoreHTTPSErrors:true});let browser;
 return {tls,directory,
  async fetch(url,options){options.signal?.throwIfAborted();const response=await http.fetch(url,{method:options.method,headers:options.headers,data:options.body,timeout:60000});return new Response(await response.body(),{status:response.status(),headers:response.headers()});},
  async pages(req,res){if(req.url==='/app.js'||req.url==='/app.css'){res.setHeader('content-type',req.url.endsWith('.js')?'text/javascript':'text/css');res.end(await readFile(join(directory,'bundle',req.url.slice(1))));return;}if(req.url!=='/'){res.writeHead(404);res.end();return;}res.setHeader('cache-control','no-store');res.setHeader('content-type','text/html; charset=utf-8');res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Crest opening balances</title><style>body{padding:20px;max-width:1120px;margin:auto}*{box-sizing:border-box}</style><link rel="stylesheet" href="/app.css"><main id="root"></main><script src="/app.js"></script></html>');},
  async exercise(origin,credential){
   browser=await chromium.launch({...process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{},headless:true});
   const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Strict'}]);
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));let posting,posted;
   await page.route('**/opening-journal-post',async route=>{posting=route.request().postDataJSON().posting;const response=await route.fetch();assert.equal(response.status(),200);posted=await response.json();await route.abort('connectionreset');});
   await page.goto(origin);await page.getByRole('button',{name:'Load saved balances',exact:true}).click();await expect(page.getByLabel('Review status')).toHaveCount(1);
   await page.getByLabel('Review status').selectOption('verified');await page.getByLabel('Reviewed net debit (USD)').fill('500.00');
   const evidence=page.getByRole('group',{name:'Supporting records',exact:true});await evidence.getByText('Use an existing document fingerprint',{exact:true}).click();await evidence.getByLabel('Document reference',{exact:true}).fill('Synthetic independent bank statement');await evidence.getByLabel('Document SHA-256 checksum').fill('a'.repeat(64));
   await page.getByRole('button',{name:'Prepare opening journal',exact:true}).click();await expect(page.getByText('Your prepared opening journal',{exact:true})).toBeVisible();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(directory,'phone-prepared.png'),fullPage:true});
   await page.getByLabel('I verified the accounts',{exact:false}).check();await page.getByLabel('I approve the exact cutover',{exact:false}).check();
   const approval=page.getByRole('group',{name:'Owner approval',exact:true});await approval.getByText('Use an existing document fingerprint',{exact:true}).click();await approval.getByLabel('Document reference',{exact:true}).fill('Synthetic approved opening evidence');await approval.getByLabel('Document SHA-256 checksum').fill('a'.repeat(64));await approval.getByLabel('Approval note',{exact:true}).fill('Synthetic independently checked opening');
   // Capture the genuine response before releasing it to the page. Chromium can
   // discard a response body as the UI advances, even after waitForResponse.
   let approved;
   await page.route('**/opening-journal-approve',async route=>{
    const response=await route.fetch();assert.equal(response.status(),200);
    approved=await response.json();await route.fulfill({response});
   });
   await page.getByRole('button',{name:'Approve this opening plan',exact:true}).click();
   await page.getByLabel('I reviewed this exact journal',{exact:false}).check();await page.getByLabel('Posting note',{exact:true}).fill('Record the synthetic reviewed opening');await page.getByRole('button',{name:'Record opening balances',exact:true}).click();
   await expect(page.getByText('Posting could not be confirmed.',{exact:false})).toBeVisible();await expect(page.getByRole('button',{name:'Record opening balances',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Start a fresh review',exact:true})).toHaveCount(0);
   const pending=await page.evaluate(()=>sessionStorage.getItem('crest.opening-journal.pending-reference.v1'));assert(pending);assert.equal(JSON.parse(pending).operation.kind,'posting');assert(!/50000|Synthetic|reason|planSha256/.test(pending));
   await page.reload();await expect(page.getByText('already recorded',{exact:false})).toBeVisible();await page.getByRole('button',{name:'Check original request',exact:true}).click();await expect(page.getByText('Opening balances recorded.',{exact:false})).toBeVisible();
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.opening-journal.pending-reference.v1')),null);await expect(page.getByText('Debits $500.00 · Credits $500.00',{exact:true})).toBeVisible();
   await page.setViewportSize({width:1440,height:1000});assert((await page.getByRole('heading',{name:'Start with a clear picture.',exact:true}).boundingBox()).width>=320,'Desktop heading must retain readable width beside its action');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(directory,'desktop-recovered.png'),fullPage:true});assert.deepEqual(errors,[]);
   await writeFile(join(directory,'result.json'),JSON.stringify({passed:true,scope:'Actual React review, real browser client and genuine Auth/MFA HTTPS/SQL; explicit account review, approval, committed response loss, reload/status/original recovery, one posting, Chrome390/1440. Controlled browser response-loss boundary; not physical iPhone or whole Next application acceptance.'},null,2)+'\n');
   console.log('Opening live browser evidence: '+directory);
   return {posting,result:posted,approved};
  },async close(){await browser?.close();await http.dispose();}
 };
}
