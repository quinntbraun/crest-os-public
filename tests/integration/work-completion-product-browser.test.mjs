// Genuine Next/Node/MFA browser acceptance for the isolated completion candidate.
import assert from 'node:assert/strict';
import {reviewRecoveryActionPriority} from '../support/recovery-action-priority.mjs';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {test} from 'node:test';
import {chromium,webkit,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {sourceExportBrowserFixture} from '../support/source-export-browser-fixture.mjs';
import {sessionAdmissionDiagnostic} from '../support/session-admission-diagnostic.mjs';
import {captureDuringAction} from '../support/quote-browser-response.mjs';

const invoiceDrafts=true;
const dollars=cents=>(cents/100n).toString()+'.'+(cents%100n).toString().padStart(2,'0');
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]])test(name+' genuine End Job editor and saved completion',async()=>{
 const fixture=await sourceExportBrowserFixture({product:true,workspace:true,catalog:true,quotes:true,quoteReview:true,
  quoteCommercial:true,scheduling:true,amendments:true,amendmentAcceptance:true,fieldSessions:true,jobCompletion:true,reviewOutcome:true,reviewHistory:true,
  financeAccounts:true,invoicePreparation:true,invoiceDrafts});
 let browser;
 const financeResponses=[],schedulingResponses=[];
 let workspaceFinance;
 try{
  browser=await engine.launch();
  const context=await browser.newContext({ignoreHTTPSErrors:true,acceptDownloads:true,viewport:{width:390,height:844}});
  const page=await context.newPage();
  page.on('response',response=>{
   const path=new URL(response.url()).pathname;
   if(path.startsWith('/api/business/finance-accounts/'))financeResponses.push([path,response.status()]);
   if(path.startsWith('/api/business/scheduling/'))schedulingResponses.push([path,response.status()]);
   if(path==='/api/business/scheduling/workspace'&&response.ok())workspaceFinance=response.headers()['x-crest-finance-accounts'];
  });
  page.setDefaultTimeout(20000);
  const jobId=fixture.bookingRequest.jobId,job='/schedule?job='+jobId;
  const end='/schedule/work/complete?job='+jobId;
  assert.equal((await page.goto(fixture.origin+end))?.status(),200,'The current production build must serve the End Job route.');
  const status=page.locator('.job-change-status');
  await expect(status).toHaveText('Sign in to review completion.');
  await page.getByRole('link',{name:'Sign in to review completion',exact:true}).click();
  const credentials=fixture.credentials();
  await page.getByLabel('Email',{exact:true}).fill(credentials.email);
  await page.getByLabel('Password',{exact:true}).fill(credentials.password);
  await page.getByLabel('Authenticator code',{exact:true}).fill(credentials.code);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Session verified',exact:true})).toBeVisible();
  async function post(path,body){
   return page.evaluate(async({path,body})=>{
    const confirmation=await fetch('/api/auth/session',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
    const proof=await confirmation.json();
    const response=await fetch('/api/business/scheduling/'+path,{method:'POST',
     headers:{'content-type':'application/json','x-crest-csrf':proof.csrfToken},body:JSON.stringify(body)});
    return {status:response.status,value:await response.json()};
   },{path,body});
  }
  const booking=Object.fromEntries(Object.entries(structuredClone(fixture.bookingRequest)).filter(([key])=>key!=='businessId'));
  booking.payload.appointment.contact_snapshot={kind:'phone',value:'+12025550123'};
  const booked=await post('book',booking);
  assert.equal(booked.status,200);
  assert.equal(booked.value.state,'committed');
  await page.goto(fixture.origin+end);
  await expect(status).toContainText('Open a supported active job');
  assert.equal(workspaceFinance,'1','An authenticated workspace advertises its configured finance service');
  const returnToJob=page.getByRole('link',{name:'Open saved job',exact:true});
  await expect(returnToJob).toHaveAttribute('href',job);
  await expect(page.getByRole('button',{name:'Reload saved work',exact:true})).toHaveClass('secondary');
  await returnToJob.click();
  await expect(page).toHaveURL(fixture.origin+job);
  await expect(page.getByRole('heading',{name:'Job',exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Saved visit',exact:true}).locator('.schedule-status')).toContainText('Saved job');
  const drafts=page.getByRole('region',{name:'Invoice drafts',exact:true});
  const draftStatus=drafts.getByRole('status');
  if(invoiceDrafts){
   await page.getByText('Invoice drafts',{exact:true}).click();
   await drafts.getByRole('button',{name:'Load saved drafts',exact:true}).click();
   await expect(draftStatus).toHaveText('No saved invoice drafts found.');
   await drafts.getByRole('button',{name:'New invoice draft',exact:true}).click();
   await expect(drafts.getByLabel('Due date (optional)',{exact:true})).toHaveValue('');
   await page.route('**/api/business/finance-accounts/invoice-draft-save',async route=>{
    const response=await route.fetch();assert.equal(response.status(),200);await route.abort();
   },{times:1});
   await drafts.getByRole('button',{name:'Save invoice draft',exact:true}).click();
   await expect(drafts.getByRole('button',{name:'Check interrupted draft save',exact:true})).toBeEnabled();
   assert.equal(await page.evaluate(()=>{
    const value=JSON.parse(sessionStorage.getItem('crest.invoice-draft.pending-reference.v1')??'null');
    return value&&Object.keys(value.reference).sort().join(',');
   }),'draftId,expectedRevision,jobId,operationId,recoveryEpoch');
   await page.reload();
   await page.getByText('Invoice drafts',{exact:true}).click();
   await drafts.getByRole('button',{name:'Load saved drafts',exact:true}).click();
   await expect(draftStatus).toHaveText('The original invoice draft save was confirmed.');
   await expect(drafts.getByRole('region',{name:'Saved draft',exact:true})).toContainText('Revision 1');
   await drafts.getByRole('button',{name:'Load saved drafts',exact:true}).click();
   await drafts.getByRole('button',{name:'New invoice draft',exact:true}).click();
   await page.route('**/api/business/finance-accounts/invoice-draft-save',route=>route.abort(),{times:1});
   await drafts.getByRole('button',{name:'Save invoice draft',exact:true}).click();
   const checkDraft=drafts.getByRole('button',{name:'Check interrupted draft save',exact:true});
   await expect(checkDraft).toBeEnabled();
   await checkDraft.click();
   await expect(draftStatus).toContainText('No completed draft save was found.');
   await drafts.getByLabel('Reason for closing the interrupted attempt',{exact:true}).fill('Synthetic missing acknowledgement');
   await drafts.getByRole('button',{name:'Close interrupted draft attempt',exact:true}).click();
   await expect(draftStatus).toContainText('The interrupted draft attempt was closed.');
   await drafts.getByRole('button',{name:'Load saved drafts',exact:true}).click();
   await expect(drafts.getByRole('button',{name:'Open invoice draft',exact:true})).toHaveCount(1);
  }
  const recordWorkStatus=page.getByRole('button',{name:'Record departure…',exact:true});
  const jobVehicles=page.getByRole('region',{name:'Vehicles for this job',exact:true});
  const workActionPosition=await recordWorkStatus.boundingBox(),vehiclesPosition=await jobVehicles.boundingBox();
  assert(workActionPosition&&vehiclesPosition&&workActionPosition.height>=44&&workActionPosition.y<vehiclesPosition.y);
  await mkdir('.local/review',{recursive:true});
  await recordWorkStatus.scrollIntoViewIfNeeded();
  await page.screenshot({path:'.local/review/schedule-work-action-'+name+'-390.png'});
  await recordWorkStatus.click();
  await page.getByText('Other ways to start',{exact:true}).click();await page.getByRole('button',{name:'Already here — start without recorded travel',exact:true}).click();
  await page.getByLabel('Why was travel not recorded?',{exact:true}).fill('Synthetic arrival without travel.');
  await page.getByRole('button',{name:'Start work without recorded travel',exact:true}).click();
  await expect(status).toContainText('Work status saved.');
  await page.getByRole('link',{name:'Open updated job in Schedule',exact:true}).click();
  await page.getByRole('link',{name:'Review and end job',exact:true}).click();
  await expect(page.getByRole('heading',{name:'End job',exact:true})).toBeVisible();
  await expect(status).toContainText('Review the assigned work');
  const loaded=await post('completion-context',{jobId});
  assert.equal(loaded.status,200);
  const rows=loaded.value.assignments;
  assert(rows.length>=2);
  const visit=page.locator('.completion-visit-heading');
  await expect(visit.getByRole('heading')).toBeVisible();
  const vehicleScope=page.getByRole('group',{name:'Synthetic lifecycle sedan',exact:true});
  const visitScope=page.getByRole('group',{name:'Entire visit',exact:true});
  await expect(vehicleScope.getByRole('group',{name:/Assigned item/})).toHaveCount(1);
  await expect(visitScope.getByRole('group',{name:/Assigned item/})).toHaveCount(1);
  await expect(vehicleScope).toContainText('0 of 1 ready');
  await expect(visitScope).toContainText('0 of 1 ready');
  const review=page.getByRole('complementary',{name:'Completion review',exact:true});
  await expect(review).toContainText(rows.length+' items need review');
  const firstEditor=page.getByRole('group',{name:'Assigned item 1',exact:true}).locator('details.completion-item-editor');
  const previewFacts=async()=>({jobs:(await fixture.client.query('SELECT to_jsonb(j)::text AS value FROM crest.jobs j WHERE business_id=$1 ORDER BY to_jsonb(j)::text COLLATE "C"',[fixture.business])).rows,audit:(await fixture.client.query('SELECT to_jsonb(a)::text AS value FROM crest_private.audit_events a WHERE business_id=$1 ORDER BY to_jsonb(a)::text COLLATE "C"',[fixture.business])).rows});
  const beforeJump=await previewFacts(),jumpRequests=[],returnChecks=[];const observeJump=request=>{const path=new URL(request.url()).pathname;if(path.startsWith('/api/business/'))jumpRequests.push(request.method()+' '+path);};page.on('request',observeJump);
  try{
   await expect(firstEditor).toHaveJSProperty('open',true);
   await firstEditor.locator(':scope > summary').press('Enter');await expect(page.getByLabel('Outcome for item 1',{exact:true})).toBeHidden();
   await review.getByRole('button',{name:'End job',exact:true}).click();
   await expect(page.getByLabel('Outcome for item 1',{exact:true})).toBeFocused();await expect(firstEditor).toHaveJSProperty('open',true);
   await firstEditor.locator(':scope > summary').press('Enter');
   await review.getByRole('region',{name:'Items needing review',exact:true}).getByRole('button',{name:'Item 1: Needs outcome',exact:true}).press('Enter');
   await expect(page.getByLabel('Outcome for item 1',{exact:true})).toBeFocused();
   await firstEditor.locator(':scope > summary').press('Enter');
   await review.getByRole('button',{name:'Review next required field',exact:true}).press('Enter');
   await expect(page.getByLabel('Outcome for item 1',{exact:true})).toBeFocused();
   for(let index=0;index<rows.length;index++)await expect(page.getByLabel('Outcome for item '+(index+1),{exact:true})).toHaveValue('');
   await expect(page.locator('details.completion-item-editor[open]')).toHaveCount(1);
   await mkdir('.local/review',{recursive:true});
   for(const width of [360,390,768,1100,1440]){
    await page.setViewportSize({width,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual((await new AxeBuilder({page}).analyze()).violations.map(issue=>issue.id),[]);
    await review.screenshot({path:'.local/review/completion-unresolved-'+name+'-'+width+'.png'});
   }
   for(const width of [360,390,430,1440]){
    await page.setViewportSize({width,height:900});
    await page.getByRole('button',{name:'Review completion',exact:true}).press('Enter');
    await expect(review.getByRole('button',{name:'End job',exact:true})).toBeFocused();
    await expect(review.getByRole('button',{name:'End job',exact:true})).toBeInViewport({ratio:1});
    const origin=review.getByRole('region',{name:'Items needing review',exact:true}).getByRole('button',{name:'Item 2: Needs outcome',exact:true});
    await origin.scrollIntoViewIfNeeded();await origin.focus();await page.evaluate(()=>new Promise(requestAnimationFrame));
    const position=await page.evaluate(()=>scrollY);if(width<768)assert(position>0,'Phone return must exercise a genuinely scrolled review');
    await origin.press('Enter');await expect(page.getByLabel('Outcome for item 2',{exact:true})).toBeFocused();
    await page.getByRole('group',{name:'Assigned item 2',exact:true}).getByRole('button',{name:'Back to completion review',exact:true}).press('Enter');
    await expect(origin).toBeFocused();await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(position);
    await expect(firstEditor).toHaveJSProperty('open',true);
    for(let index=0;index<rows.length;index++)await expect(page.getByLabel('Outcome for item '+(index+1),{exact:true})).toHaveValue('');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:'.local/review/completion-review-return-'+name+'-'+width+'.png'});
    returnChecks.push({width,mainActionReachable:true,exactFocusAndScrollReturn:true,nonzeroPhoneScroll:width<768?position>0:null});
   }
   await page.setViewportSize({width:1100,height:600});await review.getByRole('button',{name:'End job',exact:true}).scrollIntoViewIfNeeded();
   await expect(review.getByRole('button',{name:'End job',exact:true})).toBeInViewport({ratio:1});
   assert.deepEqual(await previewFacts(),beforeJump);assert.deepEqual(jumpRequests,[]);
   await writeFile('.local/review/completion-review-return-'+name+'.json',JSON.stringify({engine:name,observations:returnChecks,businessRequests:jumpRequests.length,sourcePreserved:true},null,2)+'\n');
  }finally{page.off('request',observeJump);await page.setViewportSize({width:390,height:844});}
  await review.getByRole('button',{name:'Review next required field',exact:true}).press('Enter');
  await expect(page.getByLabel('Outcome for item 1',{exact:true})).toBeFocused();

  const partial=name==='webkit';
  if(!partial)await page.getByRole('button',{name:'Mark all items fulfilled',exact:true}).click();
  await page.getByLabel('Walkthrough outcome',{exact:true}).selectOption('done');
  let split=null,firstGross=0n;
  if(partial){
   const index=rows.findIndex(row=>BigInt(row.grossInclusiveCents)>1n);
   assert(index>=0);
   const row=rows[index],gross=BigInt(row.grossInclusiveCents),discount=BigInt(row.discountInclusiveCents);
   firstGross=gross/2n;
   const firstDiscount=discount/2n;
   const group=page.getByRole('group',{name:'Assigned item '+(index+1),exact:true});
   const editor=group.locator('details.completion-item-editor');if(!await editor.evaluate(element=>element.open))await editor.locator(':scope > summary').press('Enter');
   await group.getByLabel('Outcome for item '+(index+1),{exact:true}).selectOption('split');
   split=group.getByRole('group',{name:'Portion 1',exact:true,includeHidden:true});
   const deferred=group.getByRole('group',{name:'Portion 2',exact:true,includeHidden:true});
   await split.getByLabel('Work in this portion',{exact:true}).fill('Synthetic interior surfaces fulfilled');
   await deferred.getByLabel('Work in this portion',{exact:true}).fill('Synthetic final pass deferred');
   await split.getByLabel('Gross amount in dollars',{exact:true}).fill(dollars(firstGross));
   await split.getByLabel('Discount in dollars',{exact:true}).fill(dollars(firstDiscount));
   await deferred.getByLabel('Gross amount in dollars',{exact:true}).fill(dollars(gross-firstGross));
   await deferred.getByLabel('Discount in dollars',{exact:true}).fill(dollars(discount-firstDiscount));
   const reason=deferred.getByLabel('Reason for unfinished portion',{exact:true});
   await reason.fill('Synthetic weather interruption.');
   const beforeSwitch=await previewFacts(),switchRequests=[];const observeSwitch=request=>{const path=new URL(request.url()).pathname;if(path.startsWith('/api/business/'))switchRequests.push(request.method()+' '+path);};page.on('request',observeSwitch);
   try{
    const otherIndex=index===0?1:0,otherEditor=page.getByRole('group',{name:'Assigned item '+(otherIndex+1),exact:true}).locator('details.completion-item-editor');
    await otherEditor.locator(':scope > summary').press('Enter');await expect(editor).toHaveJSProperty('open',false);await expect(otherEditor).toHaveJSProperty('open',true);
    await expect(reason).toHaveValue('Synthetic weather interruption.');await expect(split.getByLabel('Gross amount in dollars',{exact:true})).toHaveValue(dollars(firstGross));
    await editor.locator(':scope > summary').press('Enter');await expect(editor).toHaveJSProperty('open',true);await expect(otherEditor).toHaveJSProperty('open',false);
    await expect(reason).toBeVisible();await expect(reason).toHaveValue('Synthetic weather interruption.');await expect(split.getByLabel('Work in this portion',{exact:true})).toHaveValue('Synthetic interior surfaces fulfilled');
    await expect(page.locator('details.completion-item-editor[open]')).toHaveCount(1);
    await page.getByRole('button',{name:'Review completion',exact:true}).press('Enter');
    await expect(review.getByRole('button',{name:'End job',exact:true})).toBeFocused();
    const returnTarget=review.getByRole('region',{name:'Items needing review',exact:true}).getByRole('button',{name:'Item '+(otherIndex+1)+': Needs outcome',exact:true});
    await returnTarget.scrollIntoViewIfNeeded();await returnTarget.focus();await page.evaluate(()=>new Promise(requestAnimationFrame));
    const returnY=await page.evaluate(()=>scrollY);await returnTarget.press('Enter');
    await otherEditor.getByRole('button',{name:'Back to completion review',exact:true}).press('Enter');
    await expect(returnTarget).toBeFocused();await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(returnY);
    await expect(editor).toHaveJSProperty('open',true);await expect(otherEditor).toHaveJSProperty('open',false);
    await expect(reason).toHaveValue('Synthetic weather interruption.');await expect(split.getByLabel('Gross amount in dollars',{exact:true})).toHaveValue(dollars(firstGross));
    assert.deepEqual(await previewFacts(),beforeSwitch);assert.deepEqual(switchRequests,[]);
   }finally{page.off('request',observeSwitch);}
   const outcomes=page.getByRole('group',{name:'Scope outcomes',exact:true});
   await expect(outcomes.getByRole('status')).toContainText(`${rows.length-1} of ${rows.length}`);
   const fillRemaining=outcomes.getByRole('button',{name:'Mark remaining items fulfilled',exact:true});
   await fillRemaining.click();
   await expect(fillRemaining).toBeDisabled();
   await expect(outcomes.getByRole('status')).toHaveText('Every item has an outcome selected.');
   await expect(group.getByLabel('Outcome for item '+(index+1),{exact:true})).toHaveValue('split');
   await expect(reason).toHaveValue('Synthetic weather interruption.');
   await expect(split.getByLabel('Gross amount in dollars',{exact:true})).toHaveValue(dollars(firstGross));
   const description=split.getByLabel('Work in this portion',{exact:true});
   await description.fill(' ');
   await review.getByRole('button',{name:'Review next required field',exact:true}).press('Enter');
   await expect(description).toBeFocused();
   await description.fill('Synthetic interior surfaces fulfilled');
   await reason.fill(' ');
   await review.getByRole('button',{name:'Review next required field',exact:true}).press('Enter');
   await expect(reason).toBeFocused();
   await reason.fill('Synthetic weather interruption.');
   for(let position=0;position<rows.length;position++){
    if(position!==index)await expect(page.getByLabel('Outcome for item '+(position+1),{exact:true})).toHaveValue('completed');
   }
   await page.getByLabel('Walkthrough outcome',{exact:true}).selectOption('unavailable');
   await page.getByLabel('Why was the walkthrough unavailable?',{exact:true}).fill('Synthetic customer departed.');
  }
  await expect(vehicleScope).toContainText('1 of 1 ready');
  await expect(visitScope).toContainText('1 of 1 ready');
  await page.getByText('Completion note and review request',{exact:true}).click();
  await page.getByLabel('HTTPS review link',{exact:true}).fill('https://example.invalid/crest-review');

  async function capture(stage){
   await mkdir('.local/review',{recursive:true});
   for(const width of [320,360,390,768,1440]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0);});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(split&&width>=360&&stage==='editor'){
     const amountInputs=split.locator('.completion-portion-amounts input');
     const grossBox=await amountInputs.nth(0).boundingBox(),discountBox=await amountInputs.nth(1).boundingBox();
     assert(grossBox&&discountBox&&Math.abs(grossBox.y-discountBox.y)<1,'Portion amounts align below wrapped labels');
    }
    const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    assert.deepEqual(audit.violations.map(issue=>issue.id),[]);
    await page.screenshot({path:'.local/review/completion-'+stage+'-'+name+'-'+width+'.png',fullPage:true});
   }
  }
  await capture('editor');
  await page.setViewportSize({width:390,height:844});
  let submissions=0;
  let savedSummaryReads=0;
  await page.route('**/api/business/scheduling/completion-context',async route=>{
   const response=await route.fetch();
   assert.equal(response.status(),200);
   savedSummaryReads++;
   await route.abort('failed');
  },{times:1});
  await page.route('**/api/business/scheduling/complete',async route=>{
   submissions++;
   const response=await route.fetch();
   if(partial)await route.abort('failed');
   else await route.fulfill({response});
  });
  if(split){
   await split.getByLabel('Gross amount in dollars',{exact:true}).fill(dollars(firstGross+1n));
   await page.getByRole('button',{name:'End job',exact:true}).click();
   await expect(page.locator('form').getByRole('alert')).toContainText('Portion amounts must add up');
   await expect(review).toContainText('1 item needs review');
   assert.equal(submissions,0);
   await review.getByRole('button',{name:'Review next required field',exact:true}).press('Enter');
   await expect(split.getByLabel('Gross amount in dollars',{exact:true})).toBeFocused();
   await split.getByLabel('Gross amount in dollars',{exact:true}).fill(dollars(firstGross));
  }
  await page.getByRole('button',{name:'End job',exact:true}).click();
  if(partial){
   await expect(status).toContainText('The save outcome is unknown');
   const pending=await page.evaluate(()=>sessionStorage.getItem('crest.field-completion.pending-reference.v1'));
   assert(pending&&!pending.includes('Synthetic')&&!pending.includes('https:'));
   await page.getByRole('button',{name:'Check original completion',exact:true}).click();
  }
  await expect(status).toHaveText('Job completion saved. Reload to see its saved outcomes and follow-up.');
  assert.equal(savedSummaryReads,1,'The genuine saved completion read failed once after the save was confirmed');
  const completion=page.getByRole('region',{name:'Job completion',exact:true});
  const reloadCompletion=completion.getByRole('button',{name:'Reload saved completion',exact:true});
  await expect(completion.getByRole('link',{name:'Open updated job in Schedule',exact:true})).toHaveClass('primary-action secondary');
  await reviewRecoveryActionPriority(page,completion,reloadCompletion,previewFacts,'completion-reload-'+name);
  await reloadCompletion.press('Enter');
  await expect(status).toHaveText('Saved completion loaded.');
  const summary=page.getByRole('region',{name:'Saved completion',exact:true});
  await expect(summary.getByRole('heading',{name:partial?'Partial completion':'Full completion',exact:true})).toBeVisible();
  await expect(summary).toContainText('Invoice review · Open');
  const preparationReadCount=()=>fixture.requests.filter(request=>request.path==='/api/business/finance-accounts/invoice-preparation').length;
  const beforePreparationJump=preparationReadCount();
  await summary.getByRole('button',{name:'Review completed work',exact:true}).press('Enter');
  await expect(page.getByRole('heading',{name:'Invoice preparation',exact:true})).toBeFocused();
  assert.equal(preparationReadCount(),beforePreparationJump,'The follow-up jump only changes focus; it does not load or write financial records');
  await expect(summary).toContainText('Text draft · Prepared');
  const reviewDraft=summary.getByRole('textbox',{name:'Prepared review draft',exact:true});
  await expect(reviewDraft).toHaveValue(/https:\/\/example\.invalid\/crest-review/);
  const draftText=await reviewDraft.inputValue();
  const copyDraft=summary.getByRole('button',{name:'Copy review draft',exact:true});
  await page.evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{
    throw new DOMException('Synthetic permission denial','NotAllowedError');
   }}});
  });
  await copyDraft.click();
  await expect(summary.getByRole('status')).toHaveText('Copy is unavailable. Select the draft text to copy it manually.');
  await expect(reviewDraft).toHaveValue(draftText);
  await page.evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{
    document.body.dataset.syntheticCopiedDraft=text;
   }}});
  });
  await copyDraft.click();
  await expect(summary.getByRole('status')).toHaveText('Review draft copied.');
  await expect(summary).toContainText('Text draft · Prepared');
  assert.equal(await page.evaluate(()=>document.body.dataset.syntheticCopiedDraft),draftText);
  if(partial){
   await expect(summary).toContainText('Synthetic final pass deferred');
   await expect(summary).toContainText('Commercial resolution · Open');
  }
  assert.equal(submissions,1);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.field-completion.pending-reference.v1')),null);
  await page.reload();
  await expect(status).toHaveText('Saved completion loaded.');
  await expect(reviewDraft).toHaveValue(draftText);
  await expect(summary).toContainText('Text draft · Prepared');
  await capture('saved');
  await page.setViewportSize({width:390,height:844});
  let outcomeSubmissions=0;
  await page.route('**/api/business/scheduling/review-outcome-save',async route=>{
   outcomeSubmissions++;
   const response=await route.fetch();
   if(partial&&outcomeSubmissions===1)await route.abort('failed');
   else await route.fulfill({response});
  });
  await summary.getByText('Record message outcome',{exact:true}).click();
  await summary.getByLabel('Message outcome',{exact:true}).selectOption('failed');
  const saveOutcome=summary.getByRole('button',{name:'Save message outcome',exact:true});
  await expect(saveOutcome).toBeDisabled();
  await summary.getByLabel('Reason',{exact:true}).fill('Synthetic messaging app unavailable');
  await saveOutcome.click();
  const pendingKey='crest.review-message-outcome.pending-reference.v1';
  if(partial){
   await expect(status).toContainText('The save outcome is unknown');
   const pending=await page.evaluate(key=>sessionStorage.getItem(key),pendingKey);
   assert(pending&&!pending.includes('Synthetic')&&!pending.includes('https:'));
   await expect(page.getByRole('link',{name:'Open Save review',exact:true})).toHaveAttribute('href','/save-review?kind=operations.message.record_outcome');
   await page.goto(fixture.origin+'/schedule/work/complete?job='+randomUUID());
   await expect(status).toContainText('different saved job');
   await expect(summary).toHaveCount(0);
   assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey),pending);
   await page.goto(fixture.origin+end);
  }
  await expect(status).toHaveText('Review message outcome saved.');
  await expect(summary).toContainText('Text draft · Failed');
  await expect(summary).toContainText('Synthetic messaging app unavailable');
  await expect(reviewDraft).toHaveValue(draftText);
  assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey),null);
  assert.equal(outcomeSubmissions,1);
  await summary.getByText('Record message outcome',{exact:true}).click();
  await summary.getByLabel('Message outcome',{exact:true}).selectOption('owner_confirmed_sent');
  await saveOutcome.click();
  await expect(status).toHaveText('Review message outcome saved.');
  await expect(summary).toContainText('Text draft · Owner-confirmed Sent');
  await expect(copyDraft).toHaveCount(0);
  await expect(summary.getByText('Record message outcome',{exact:true})).toHaveCount(0);
  assert.equal(outcomeSubmissions,2);
  if(invoiceDrafts)await renewBrowserSession();
  await page.reload();
  await expect(status).toHaveText('Saved completion loaded.');
  await expect(summary).toContainText('Text draft · Owner-confirmed Sent');
  await expect(reviewDraft).toHaveValue(draftText);
  await capture('outcome');
  const historyDisclosure=summary.locator('details').filter({has:page.getByText('Review message history',{exact:true})});
  const historyButton=historyDisclosure.locator(':scope > summary');
  await expect(historyDisclosure.getByRole('listitem')).toHaveCount(0);
  let historyReads=0;
  const countHistoryRequest=request=>{if(request.method()==='POST'&&new URL(request.url()).pathname==='/api/business/scheduling/review-history')historyReads++;};
  page.on('request',countHistoryRequest);
  let rejectedHistoryRead=false;
  await page.route('**/api/business/scheduling/review-history',async route=>{
   if(!rejectedHistoryRead){rejectedHistoryRead=true;await route.abort('failed');}
   else await route.continue();
  });
  await historyButton.focus();
  await historyButton.press('Enter');
  await expect(historyDisclosure.getByRole('alert')).toHaveText('Couldn’t load saved message history.');
  assert.equal(historyReads,1);
  // Buffer the one genuine server response before Chromium can retire its
  // handle. Preserve the intentional failed first read and all source checks.
  const historyResponse=await captureDuringAction(page,'/api/business/scheduling/review-history',()=>historyDisclosure.getByRole('button',{name:'Retry history',exact:true}).click(),{timeoutMs:20000});
  assert.equal(historyResponse.status,200);
  const historySource=historyResponse.body;
  const historyRows=historyDisclosure.getByRole('listitem');
  await expect(historyRows).toHaveCount(3);
  await expect(historyRows.nth(0)).toContainText('Owner-confirmed sent');
  await expect(historyRows.nth(1)).toContainText('Synthetic messaging app unavailable');
  await expect(historyRows.nth(2)).toContainText('Prepared');
  for(let index=0;index<historySource.entries.length;index++){
   const source=historySource.entries[index],row=historyRows.nth(index),times=row.locator('.review-history-time time');
   await expect(times.nth(0)).toHaveAttribute('datetime',source.effectiveAt);
   await expect(times.nth(0)).toHaveAttribute('title',source.effectiveAt);
   const visibleTimes=await times.allTextContents();
   assert.equal(new Set(visibleTimes).size,visibleTimes.length,'The event summary does not repeat an indistinguishable timestamp');
   if(await times.count()===2){
    await expect(times.nth(1)).toHaveAttribute('datetime',source.recordedAt);
    await expect(times.nth(1)).toHaveAttribute('title',source.recordedAt);
   }
   const exact=row.locator('details.review-history-evidence');
   await exact.locator('summary').press('Enter');
   await expect(exact.locator('time').nth(0)).toHaveText(source.effectiveAt);
   await expect(exact.locator('time').nth(1)).toHaveText(source.recordedAt);
   await exact.locator('summary').press('Enter');
  }
  await expect(historyDisclosure).not.toContainText('https://example.invalid/crest-review');
  assert.equal(historyReads,2);
  page.off('request',countHistoryRequest);
  await capture('history');
  await historyButton.click();
  await expect(historyDisclosure.locator('li')).toHaveCount(0);
  await page.unroute('**/api/business/scheduling/review-history');
  const customer=(await fixture.client.query(
   'SELECT c.id,c.display_name FROM crest.customers c JOIN crest.jobs j ON j.business_id=c.business_id AND j.customer_id=c.id WHERE j.id=$1 AND j.business_id=$2',
   [jobId,fixture.business])).rows[0];
  assert(customer);
  const foreignHistory=await post('review-history',{scopeKind:'customer',scopeId:randomUUID(),cursorSource:null,cursorId:null});
  assert.equal(foreignHistory.status,200);
  assert.deepEqual(foreignHistory.value.entries,[]);
  const invalidCursor=await post('review-history',{scopeKind:'customer',scopeId:customer.id,cursorSource:null,cursorId:randomUUID()});
  assert.equal(invalidCursor.status,400);
  await page.goto(fixture.origin+'/customers');
  await page.getByRole('button',{name:customer.display_name,exact:true}).click();
  const customerHistory=page.locator('details').filter({has:page.getByText('Review message history',{exact:true})});
  await customerHistory.locator(':scope > summary').click();
  await expect(customerHistory.getByRole('listitem')).toHaveCount(3);
  await expect(customerHistory.getByRole('listitem').nth(1)).toContainText('Synthetic messaging app unavailable');
  async function renewBrowserSession(){
   // The combined fixture exercises several normally separate operator sessions.
   // Preserve the normal admission limits while reopening via genuine MFA.
   await page.goto(fixture.origin+'/sign-in');
   const logout=page.getByRole('button',{name:'Sign out on this device',exact:true});
   const email=page.getByLabel('Email',{exact:true});
   await expect(logout.or(email)).toBeVisible();
   if(await logout.isVisible())await logout.click();
   const fresh=fixture.credentials();
   await email.fill(fresh.email);
   await page.getByLabel('Password',{exact:true}).fill(fresh.password);
   const freshCode=page.getByLabel('Authenticator code',{exact:true});
   await freshCode.fill(fresh.code);
   assert.deepEqual(await freshCode.evaluate(element=>({sixDigits:/^[0-9]{6}$/.test(element.value),valid:element.validity.valid})),{sixDigits:true,valid:true});
   await expect(freshCode).toBeFocused();
   await page.getByRole('button',{name:'Sign in',exact:true}).click();
   await expect(page.getByRole('heading',{name:'Session verified',exact:true})).toBeVisible();
   await page.goto(fixture.origin+end);
   await expect(status).toHaveText('Saved completion loaded.');
  }
  const jobLink=customerHistory.getByRole('link',{name:'Open job completion',exact:true}).first();
  await expect(jobLink).toHaveAttribute('href',end);
  await jobLink.click();
  await expect(status).toHaveText('Saved completion loaded.');
  await expect(summary.locator('details[open]').filter({has:page.getByText('Review message history',{exact:true})})).toHaveCount(0);
  await page.getByRole('link',{name:'Open updated job in Schedule',exact:true}).click();
  const scheduleStatus=page.getByRole('region',{name:'Saved visit',exact:true}).getByRole('status').first();
  const requestOutcomes=[];
  const scheduleResponse=response=>{
   const path=new URL(response.url()).pathname;
   if(path.startsWith('/api/business/scheduling/')||path==='/api/auth/session')requestOutcomes.push([path,response.status()]);
  };
  page.on('response',scheduleResponse);
  try{
   const savedCompletion=page.getByRole('link',{name:'Review saved completion',exact:true});
   await expect(savedCompletion, 'Schedule should reopen the completed job').toBeVisible({timeout:10000});
   await savedCompletion.click();
  }catch(error){
   assert(error instanceof Error);
   error.message+='\nSchedule status '+(await scheduleStatus.textContent())+' '+JSON.stringify(requestOutcomes.slice(-12));
   throw error;
  }finally{page.off('response',scheduleResponse);}
  await expect(status).toHaveText('Saved completion loaded.');
  const preparation=page.getByRole('region',{name:'Invoice preparation',exact:true});
  const load=preparation.getByRole('button',{name:'Load completed work',exact:true});
  const prepStatus=preparation.getByRole('status');
  await page.route('**/api/business/finance-accounts/invoice-preparation',route=>route.abort(),{times:1});
  await load.click();
  await expect(prepStatus).toHaveText('Crest could not verify the completed work. Try again.');
  await expect(preparation.getByRole('listitem')).toHaveCount(0);
  await load.focus();
  await page.keyboard.press('Enter');
  await expect(prepStatus).toHaveText('Completed work loaded.');
  await expect(preparation.getByRole('listitem')).toHaveCount(2);
  await expect(preparation).toContainText('$0.00 agreed for this portion');
  if(partial){
   await expect(preparation).toContainText('Synthetic interior surfaces fulfilled');
   await expect(preparation).not.toContainText('Synthetic final pass deferred');
  }
  const downloading=page.waitForEvent('download');
  await preparation.getByRole('button',{name:'Download completed work (CSV)',exact:true}).click();
  const downloaded=await downloading;
  assert.equal(downloaded.suggestedFilename(),'crest-completed-work.csv');
  const csv=await readFile(await downloaded.path(),'utf8');
  assert.match(csv,/"grossInclusiveCents","discountInclusiveCents","inclusiveCents"/);
  assert(!csv.includes('Synthetic final pass deferred'));
  for(const width of [360,390,768,1440]){
   await page.setViewportSize({width,height:900});
   await preparation.getByRole('list',{name:'Completed portions',exact:true}).evaluate(element=>
    element.scrollIntoView({block:'center'}));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
   assert.deepEqual(audit.violations.map(issue=>issue.id),[]);
   await page.screenshot({path:'.local/review/completion-invoice-preparation-'+name+'-'+width+'.png'});
  }
  await page.reload();
  await expect(preparation.getByRole('listitem')).toHaveCount(0);
  await load.click();
  await expect(prepStatus).toHaveText('Completed work loaded.');
  if(invoiceDrafts){
   await page.getByRole('link',{name:'Open updated job in Schedule',exact:true}).click();
   await page.getByText('Invoice drafts',{exact:true}).click();
   await drafts.getByRole('button',{name:'Load saved drafts',exact:true}).click();
   await expect(draftStatus,JSON.stringify(financeResponses.slice(-12))).toHaveText('Saved invoice drafts loaded.');
   await drafts.getByRole('button',{name:'Open invoice draft',exact:true}).click();
   await drafts.getByRole('button',{name:'Edit draft',exact:true}).click();
   await drafts.getByLabel('Due date (optional)',{exact:true}).fill('2027-02-09');
   await drafts.getByRole('button',{name:'Load completed portions',exact:true}).click();
   await expect(drafts.getByRole('checkbox')).toHaveCount(2);
   await drafts.getByRole('checkbox').last().check();
   await drafts.getByRole('button',{name:'Save invoice draft',exact:true}).press('Enter');
   const saved=drafts.getByRole('region',{name:'Saved draft',exact:true});
   await expect(draftStatus).toHaveText('Invoice draft saved.');
   await expect(saved).toContainText('Revision 2');
   await expect(saved).toContainText('Due Feb 9, 2027');
   await expect(saved.getByRole('listitem')).toHaveCount(1);
   const exported=page.waitForEvent('download');
   await saved.getByRole('button',{name:'Download draft (CSV)',exact:true}).click();
   const file=await exported;
   assert.equal(file.suggestedFilename(),'crest-invoice-draft.csv');
   assert.match(await readFile(await file.path(),'utf8'),/"2","draft","2027-02-09"/);
   for(const width of [360,390,768,1440]){
    await page.setViewportSize({width,height:900});
    await saved.evaluate(el=>el.scrollIntoView({block:'center'}));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    assert.deepEqual(audit.violations.map(issue=>issue.id),[]);
    await page.screenshot({path:'.local/review/completion-invoice-draft-'+name+'-'+width+'.png'});
   }
   await saved.getByRole('button',{name:'Previous revision',exact:true}).click();
   await expect(saved).toContainText('Revision 1');
   await saved.getByRole('button',{name:'Open current revision',exact:true}).click();
   await expect(saved).toContainText('Revision 2');
   await saved.getByText('Cancel this draft',{exact:true}).click();
   await saved.getByLabel('Reason for cancellation',{exact:true}).fill('Synthetic duplicate draft');
   await saved.getByRole('button',{name:'Confirm draft cancellation',exact:true}).click();
   await expect(draftStatus).toHaveText('Draft cancelled. Its history is retained.');
   await expect(saved).toContainText('Revision 3');
   await page.getByText('Invoice drafts',{exact:true}).click();
   await page.getByText('Invoice drafts',{exact:true}).click();
   await expect(drafts.getByRole('region',{name:'Saved draft',exact:true})).toHaveCount(0);
  }
 }catch(error){
  if(error instanceof Error)error.message+='\nRecent finance responses '+JSON.stringify(financeResponses.slice(-15))
   +'\nRecent scheduling responses '+JSON.stringify(schedulingResponses.slice(-12))
   +'\nSession admission '+JSON.stringify(await sessionAdmissionDiagnostic(fixture));
  throw error;
 }finally{
  await browser?.close();
  await fixture.close();
 }
});
