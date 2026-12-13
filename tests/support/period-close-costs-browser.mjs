import {build} from 'vite';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
export async function exercisePeriodCloseCostsBrowser({inventory,directory,reviews=null,suspense=null,costDuplicates=null,duplicateReviews=null}){
 const entry=resolve(directory,'closing-costs-entry.tsx'),path=value=>resolve(value).replaceAll('\\','/');
 await writeFile(entry,"import React from 'react';import {createRoot} from 'react-dom/client';import {PeriodCloseCosts} from '"+path('src/app/settings/accounts/period-close-costs.tsx')+"';import {PeriodCloseSuspense} from '"+path('src/app/settings/accounts/period-close-suspense.tsx')+"';import {PeriodCloseCostDuplicates} from '"+path('src/app/settings/accounts/period-close-cost-duplicates.tsx')+"';import styles from '"+path('src/app/settings/accounts/period-close-counts.module.css')+"';const duplicateReviews="+JSON.stringify(duplicateReviews)+";const costDuplicates="+JSON.stringify(costDuplicates)+";const suspense="+JSON.stringify(suspense)+";const inventory="+JSON.stringify(inventory)+";const reviews="+JSON.stringify(reviews)+";createRoot(document.getElementById('root')).render(<main className={styles.workspace}><h1>Accounting</h1><h2>Month-end review</h2><h3>Recorded sources</h3><PeriodCloseCosts inventory={inventory} reviews={reviews}/>{suspense&&<PeriodCloseSuspense inventory={suspense}/>} {costDuplicates&&<PeriodCloseCostDuplicates inventory={costDuplicates} reviews={duplicateReviews}/>}</main>);");
 await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{outDir:resolve(directory,'cost-bundle'),lib:{entry,formats:['iife'],name:'ClosingCostsPreview',fileName:()=> 'app.js',cssFileName:'app'},minify:false}});
 const html=resolve(directory,'closing-costs-preview.html');await writeFile(html,'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Crest closing cost review</title><link rel="stylesheet" href="./cost-bundle/app.css"><style>body{margin:0;font-family:system-ui,sans-serif;color:#15273b;background:#f8f9fb}main{box-sizing:border-box;width:min(100%,1100px);margin:auto;padding:24px}button{font:inherit;border:1px solid #aab6c5;border-radius:8px;padding:8px 12px;background:white;color:#15273b}a{color:#204d78}</style></head><body><div id="root"></div><script src="./cost-bundle/app.js"></script></body></html>');
 const browser=await chromium.launch({headless:true,...process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{}}),errors=[];
 try{
  const context=await browser.newContext({viewport:{width:390,height:1000}}),page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.goto(pathToFileURL(html).toString());const panel=page.getByRole('region',{name:'Unfinished costs',exact:true});await expect(panel).toBeVisible();
  if(costDuplicates)await expect(page.getByRole('region',{name:'Possible duplicate costs',exact:true})).toBeVisible();
  if(duplicateReviews?.rows.some(row=>row.distinctApproved))await expect(page.getByText('Reviewed as separate costs',{exact:true}).first()).toBeVisible();
  if(suspense)await expect(page.getByRole('region',{name:'Unclassified money',exact:true})).toBeVisible();
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:1000});await panel.getByRole('button',{name:/^Expenses \(/}).click();await expect(panel.getByRole('link',{name:'Review expenses',exact:true})).toHaveAttribute('href','/expenses?view=purchases');if(inventory.pendingExpenses.length)await expect(panel.getByText(inventory.pendingExpenses[0].payload.description,{exact:true}).first()).toBeVisible();
   if(reviews?.rows.some(row=>row.itemKind==='expense_draft'&&row.disclosureApproved))await expect(panel.getByText('Approved disclosure · Qualified month only',{exact:false}).first()).toBeVisible();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await panel.screenshot({path:directory+'/closing-costs-expenses-'+width+'.png'});
   await panel.getByRole('button',{name:/^Supplier bills \(/}).click();await expect(panel.getByRole('link',{name:'Review supplier bills',exact:true})).toHaveAttribute('href','/expenses?view=suppliers');if(inventory.pendingBills.length)await expect(panel.getByText(inventory.pendingBills[0].payload.purpose,{exact:true}).first()).toBeVisible();
   if(reviews?.rows.some(row=>row.itemKind==='supplier_bill_draft'&&row.disclosureApproved))await expect(panel.getByText('Approved disclosure · Qualified month only',{exact:false}).first()).toBeVisible();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const axe=await new AxeBuilder({page}).include('main').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(row=>row.id),[]);await panel.screenshot({path:directory+'/closing-costs-bills-'+width+'.png'});
  }
  assert.deepEqual(errors,[]);return {actualReactComponent:true,actualValidatedDatabaseCosts:true,standaloneComponentOnly:true,viewportWidths:[390,1440],filtersAndExistingExpenseLinks:true,noHorizontalOverflow:true,axeViolations:0,authenticatedHttpComposition:false,physicalPhoneVerified:false};
 }finally{await browser.close();}
}
