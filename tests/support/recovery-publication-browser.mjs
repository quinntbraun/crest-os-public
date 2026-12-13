import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {directoryReturnSignIn} from './record-directory-return.mjs';

export async function checkRecoveryScreen(f,name){
 const browser=await ({chromium,webkit})[name].launch();
 try{
   const context=await browser.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:true,hasTouch:true,isMobile:true});
   const page=await context.newPage();
   await directoryReturnSignIn(page,f);
   await page.goto(f.origin+'/settings');
   const status=page.waitForResponse(r=>r.url().endsWith('/api/business/recovery-status'));
   await page.getByRole('link',{name:'Backup status',exact:true}).last().click();
   const response=await status;
   await expect(page).toHaveURL(f.origin + '/settings/backup-status');
   assert.equal(response.status(),200);assert.match(response.headers()['cache-control'],/no-store/);
   const body=await response.json();
   assert.equal(body.lastAttempt.state,'failed');
   assert.equal(body.lastComplete.objects,'1');
   assert(!/pointId|manifest|versionId|secret|sha256|issuer|credential/i.test(JSON.stringify(body)));
   await expect(page.getByRole('heading',{name:'Check the backup history'})).toBeVisible();
   await expect(page.getByText('The latest backup failed.',{exact:false})).toBeVisible();
   await mkdir('.local/review',{recursive:true});
   for(const width of [320,390,768,1440]){
     await page.setViewportSize({width,height:844});
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     if(width===390||width===1440){
       const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
       assert.deepEqual(result.violations.map(v=>[v.id,v.nodes[0]?.target]),[]);
       await page.screenshot({path:'.local/review/backup-'+name+'-'+width+'.png',fullPage:true});
     }
   }
   await page.route('**/api/business/recovery-status',route=>route.fulfill({json:body,headers:{'cache-control':'no-store','x-crest-edit-binding':'foreign'}}));
   await page.getByRole('button',{name:'Refresh status'}).click();
   await expect(page.getByRole('status').filter({hasText:'Could not verify the backup record'})).toBeVisible();
   await expect(page.locator('.protection-summary')).toHaveCount(0);
   await page.unroute('**/api/business/recovery-status');
   await page.goto(f.origin+'/');
   const check=page.getByRole('complementary',{name:'Recovery warning'});
   await expect(check).toContainText('Last complete backup');
   await expect(check).toContainText('The latest backup failed.');
   await expect(page.getByText('Workspace access verified.',{exact:true})).toBeVisible();
 }finally{await browser.close();}
}
