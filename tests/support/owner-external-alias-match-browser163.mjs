import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {mkdir} from 'node:fs/promises';
export async function exerciseOwnerExternalAliasMatchBrowser163({origin,credential,identity,portions,reason,aliasReview,directory,reviewChanged=false}){
 await mkdir(directory,{recursive:true});
 const browser=await chromium.launch({headless:true,...process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{}});let page;
 try{
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:1000}});await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Strict'}]);page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/owner-money');await page.getByRole('button',{name:'Load account evidence',exact:true}).click();await page.getByRole('button',{name:'All evidence',exact:true}).click();const record=page.locator('li').filter({hasText:identity}).first();await record.locator(':scope>details>summary').click();await record.getByRole('button',{name:'Match bookkeeping entries',exact:true}).click();
  const panel=page.getByRole('region',{name:'Match account transaction',exact:true});await panel.getByRole('button',{name:'Find matching entries',exact:true}).click();
  if(reviewChanged){
   await expect(panel.getByText('Reference link changed',{exact:true})).toBeVisible();await expect(panel.getByText('A reference link supporting this match changed or was released. Review the original records and explicitly release this match before creating its replacement.',{exact:true})).toBeVisible();
   await panel.getByRole('button',{name:'View matching history',exact:true}).click();await expect(panel.getByRole('region',{name:'Matching history',exact:true})).toBeVisible();
   await panel.screenshot({path:directory+'/alternate-match-changed-390.png'});assert.deepEqual(errors,[]);return {changedReferenceStatusVerified:true,originalHistoryReadable:true};
  }
  const selectionOrder=portions.map((part,index)=>({part,index})).sort((a,b)=>Number(b.part.componentKey.startsWith('receipt_gross:'))-Number(a.part.componentKey.startsWith('receipt_gross:'))||a.index-b.index);
  for(const {part,index} of selectionOrder){await panel.getByRole('combobox',{name:'Entry for business portion '+(index+1)+', line 1',exact:true}).selectOption(part.componentKey);await panel.getByRole('textbox',{name:'Amount for business portion '+(index+1)+', line 1',exact:true}).fill(part.amount);}
  await panel.getByRole('textbox',{name:'Reason for this match',exact:true}).fill(reason);await panel.getByRole('button',{name:'Review match',exact:true}).click();await expect(panel.getByRole('region',{name:'Review bookkeeping match',exact:true})).toBeVisible();await expect(panel.getByText('This match retains 1 reviewed alternate reference link. Changes to those links will require a new review.',{exact:true})).toBeVisible();
  for(const width of[390,1440]){await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const axe=await new AxeBuilder({page}).include('[aria-label="Match account transaction"]').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(row=>row.id),[]);await panel.screenshot({path:directory+'/alternate-match-review-'+width+'.png'});}
  await panel.getByRole('checkbox',{name:'I checked these entries against the source transaction.',exact:true}).check();const posted=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/business/finance-accounts/owner-external-match-save'&&response.request().method()==='POST');await panel.getByRole('button',{name:'Save reviewed match',exact:true}).click();const response=await posted;assert.equal(response.status(),200);const result=await response.json(),sent=response.request().postDataJSON().save;assert.equal(result.state,'committed');assert.deepEqual(sent.aliasReview,aliasReview);assert.deepEqual(result.receipt.body,sent);await expect(panel.getByRole('status')).toContainText('Match saved.');assert.deepEqual(errors,[]);
  return {save:sent,result,actualAlternateMatchHttpBrowserVerified:true,reviewedOriginalLinkShown:true,phoneWidth:390,desktopWidth:1440,axeViolations:0,noHorizontalOverflow:true,physicalPhoneVerified:false,fullNextApplicationVerified:false,productionActivation:false};
 }catch(error){if(page)await page.getByRole('region',{name:'Match account transaction',exact:true}).screenshot({path:directory+'/alternate-match-failed.png'}).catch(()=>{});throw error;}finally{await browser.close();}
}
