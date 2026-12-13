import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Same real provider identity/session, separate empty synthetic business. No
// provider session is fabricated and no existing business facts are reset.
export async function authenticatedClosingOwner168(admin,original){
 const actor=original.actor;
 await admin.query('BEGIN');try{
 const business=(await admin.query("INSERT INTO crest.businesses(legal_name,timezone,created_by,updated_by,origin) VALUES('Synthetic authenticated closing business','UTC',$1,$1,'manual') RETURNING id",[actor])).rows[0].id;
 await admin.query("INSERT INTO crest.memberships(business_id,actor_id,role,created_by,updated_by,origin) VALUES($1,$2,'owner',$2,$2,'manual')",[business,actor]);
 const epoch=(await admin.query("INSERT INTO crest_private.business_recovery_authorities(business_id,writes_enabled,created_by,updated_by,origin) VALUES($1,true,$2,$2,'manual') RETURNING active_epoch",[business,actor])).rows[0].active_epoch;
 await admin.query('COMMIT');
 return{...original,business,epoch,auth:()=>[...original.auth().slice(0,7),business]};
 }catch(error){await admin.query('ROLLBACK');throw error;}
}
export async function exercisePeriodClosingBrowser168({origin,credential,directory,binding}){
 const browser=await chromium.launch({headless:true,...process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{}}),context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:1000},reducedMotion:'reduce'});
 await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Strict'}]);const page=await context.newPage(),errors=[];page.on('pageerror',()=>errors.push('BROWSER_PAGE_ERROR'));
 const key='crest.period-closing.pending-reference.v1',endpoint=origin+'/api/business/finance-accounts/period-closing-save';let body,closed,entry;
 try{
  await page.goto(origin+'/close-cost-reviews?month='+binding.startsOn.slice(0,7));await page.bringToFront();await page.getByRole('button',{name:'Load month',exact:true}).click();
  const editor=page.getByRole('region',{name:'Close with confidence',exact:true});await editor.getByRole('button',{name:'Review closing',exact:true}).click();await editor.getByLabel('Records reviewed',{exact:true}).fill('Synthetic owner reviewed complete month records');await editor.getByLabel('Closing note',{exact:true}).fill('Synthetic authenticated month closing with original evidence retained');await editor.getByRole('checkbox',{name:'I have included and reviewed all business records for this month, including activity outside Crest OS.',exact:true}).check();await editor.getByRole('button',{name:'Prepare closing',exact:true}).click();
  await expect(editor.getByRole('heading',{name:'Confirm month closing',exact:true})).toBeVisible();await editor.getByRole('checkbox',{name:'Close this month using the reviewed records and retained disclosures.',exact:true}).check();
  for(const width of[390,1440]){await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const axe=await new AxeBuilder({page}).include('main').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(row=>row.id),[]);await editor.screenshot({path:directory+'/closing-confirm-'+width+'.png'});}
  await page.route(endpoint,async route=>{body=route.request().postDataJSON().save;const response=await route.fetch();assert.equal(response.status(),200);closed=await response.json();assert.equal(closed.state,'committed');await route.abort('failed');});
  const lost=page.waitForEvent('requestfailed',{predicate:request=>request.url()===endpoint});await editor.getByRole('button',{name:'Close month',exact:true}).click();await lost;await expect(editor.getByRole('status')).toContainText('could not be confirmed');
  entry=JSON.parse(await page.evaluate(key=>sessionStorage.getItem(key),key));assert.deepEqual(entry.reference,body.reference);assert.deepEqual(Object.keys(entry),['schemaVersion','businessId','binding','reference']);assert(!/Synthetic|reason|evidence|credential|cookie/i.test(JSON.stringify(entry)));await page.unroute(endpoint);await page.reload();
  const recovered=page.waitForResponse(response=>response.url().endsWith('/period-closing-lookup'));await editor.getByRole('button',{name:'Check original closing',exact:true}).click();assert.deepEqual(await(await recovered).json(),closed);await expect.poll(()=>page.evaluate(key=>sessionStorage.getItem(key),key)).toBe(null);
  const absent={...entry,reference:{...entry.reference,operationId:randomUUID(),closingId:randomUUID()}};await page.evaluate(({key,entry})=>sessionStorage.setItem(key,JSON.stringify(entry)),{key,entry:absent});await page.reload();await editor.getByRole('button',{name:'Check original closing',exact:true}).click();await expect(editor.getByRole('status')).toContainText('No completed close');await editor.getByLabel('Reason for cancelling this attempt',{exact:true}).fill('Synthetic explicit cancellation after original absence review');await editor.getByRole('checkbox',{name:'Cancel only this unresolved request.',exact:true}).check();const retired=page.waitForResponse(response=>response.url().endsWith('/period-closing-retire'));await editor.getByRole('button',{name:'Cancel unresolved closing',exact:true}).click();assert.equal((await(await retired).json()).state,'retired');await expect.poll(()=>page.evaluate(key=>sessionStorage.getItem(key),key)).toBe(null);assert.deepEqual(errors,[]);
  const proof={actualReactAndClient:true,actualAuthenticatedHttps:true,genuineProviderSession:true,committedLostResponseRecovered:true,absentAttemptExplicitlyRetired:true,opaqueReferenceOnly:true,noAutomaticResend:true,viewportWidths:[390,1440],noHorizontalOverflow:true,axeViolations:0,reducedMotion:true,physicalIPhone:false,productionActivation:false};await writeFile(directory+'/closing-browser-proof.json',JSON.stringify(proof,null,2)+'\n');return{body,closed,proof};
 }catch(error){await page.screenshot({path:directory+'/closing-browser-failure.png',fullPage:true});throw error;}finally{await browser.close();}
}
