import {reviewFinancialSaveNotice} from '../support/financial-save-notice.mjs';
import assert from 'node:assert/strict';
import {reviewMappingNavigation} from '../support/mapping-navigation-review.mjs';
import {reviewRecoveryActionPriority} from '../support/recovery-action-priority.mjs';
import {reviewFinancialRecovery} from '../support/financial-recovery-layout.mjs';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile} from 'node:fs/promises';
import {test} from 'node:test';
import AxeBuilder from '@axe-core/playwright';
import {chromium,expect,webkit} from '@playwright/test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {sourceExportBrowserFixture} from '../support/source-export-browser-fixture.mjs';
import {mappingBusinessSource,reviewApprovalEntry,reviewApprovalHistory,reviewMappingRecordingCsv,verifyMappingSignIn,assertMappingLayout} from '../support/mapping-workbench.mjs';

for(const engine of [chromium,webkit]){
 test(engine.name()+' reopens the account mapping applicable on a date and its approved history',{timeout:240000},async()=>{
  const previous=process.env.CREST_TEST_DATABASE_URL,cluster=previous?null:await recoveryCluster();
  if(cluster)process.env.CREST_TEST_DATABASE_URL=cluster.testDatabaseUrl;
  let fixture,browser;
  try{
   fixture=await sourceExportBrowserFixture({product:true,workspace:true,financeAccounts:true,financeMappings:true,financeMappingHistory:true});
   browser=await engine.launch();
   const context=await browser.newContext({ignoreHTTPSErrors:true,acceptDownloads:true,viewport:{width:390,height:900}});
   const page=await context.newPage();page.setDefaultTimeout(20000);
   const anonymous=await page.request.post(fixture.origin+'/api/business/finance-accounts/mapping-history',
    {data:{purpose:'service_revenue',beforeVersion:null}});
   assert.equal(anonymous.status(),400);
   assert(!('rows' in await anonymous.json()));
   await page.goto(fixture.origin+'/sign-in');
   const credentials=fixture.credentials();
   await page.getByLabel('Email',{exact:true}).fill(credentials.email);
   await page.getByLabel('Password',{exact:true}).fill(credentials.password);
   await page.getByLabel('Authenticator code',{exact:true}).fill(credentials.code);
   await page.getByRole('button',{name:'Sign in',exact:true}).click();
   await verifyMappingSignIn(page,fixture);
   await page.goto(fixture.origin+'/settings');
   await page.getByRole('link',{name:'Fictional account setup',exact:true}).click();
   await page.getByRole('button',{name:'Setup',exact:true}).click();
   await expect(page.getByRole('link',{name:'Expense category mappings',exact:true})).toHaveCount(0);
   await page.getByRole('link',{name:'Dated account mappings',exact:true}).click();

   const view=page.getByRole('region',{name:'Account mapping lookup',exact:true});
   const status=view.getByRole('status'),purpose=view.getByLabel('Purpose',{exact:true}),date=view.getByLabel('Effective date',{exact:true});
   const check=view.getByRole('button',{name:'Check account',exact:true});
   const approvals=view.getByRole('button',{name:'View approval history',exact:true});
   const history=view.getByRole('region',{name:'Saved mapping history',exact:true});
   const sourceBeforeLookup=await mappingBusinessSource(fixture);
   await expect(check).toBeDisabled();
   await purpose.selectOption('service_revenue');
   await date.fill('2026-03-31');
   await check.press('Enter');
   await expect(status).toHaveText('Approved mapping found.');
   await expect(view.getByRole('heading',{name:'Account on Mar 31, 2026',exact:true})).toBeVisible();
   const approved=view.getByRole('region',{name:'Approved account',exact:true});
   await expect(approved.getByText('Detailing service revenue',{exact:true})).toBeVisible();
   await expect(approved.getByText('4000',{exact:true})).toBeVisible();
   await expect(view.getByText('Version 1 · Effective Jan 1, 2026. Next version starts Apr 1, 2026.',{exact:true})).toBeVisible();
   await mkdir('.local/review',{recursive:true});
   await page.screenshot({path:'.local/review/finance-mapping-lookup-'+engine.name()+'-390.png',animations:'disabled'});
   await date.fill('2026-04-01');
   await check.click();
   await expect(view.getByText('Fictional approval renewed',{exact:true})).toBeVisible();
   await date.fill('2026-10-01');
   await check.click();
   await expect(status).toHaveText('No usable account mapping applies on that date.');
   await expect(view.getByRole('region',{name:'Approved account',exact:true})).toHaveCount(0);

   await page.route('**/api/business/finance-accounts/mapping-history',route=>route.abort(),{times:1});
   await approvals.click();
   await expect(status).toHaveText('The mapping could not be verified. Try again.');
   await approvals.click();
   await expect(status).toHaveText('Saved mapping history loaded.');
   await expect(history.getByText('Version 3 · Closed',{exact:true})).toBeVisible();
   await expect(history.locator('.mapping-history-coverage')).toContainText('Versions 3 through 1 loaded.');
   await expect(history.locator('.mapping-history-boundary')).toContainText('before Jan 1, 2026');
   await expect(history.getByText('No posting account assigned by this version',{exact:true})).toBeVisible();
   await history.getByText('Version 1 · Account 4000',{exact:true}).click();
   await expect(history.getByText('=Fictional initial approval',{exact:true})).toBeVisible();
   const download=page.waitForEvent('download');
   await history.getByRole('button',{name:'Download loaded approvals (CSV)',exact:true}).click();
   const file=await download;
   assert.equal(file.suggestedFilename(),'crest-mapping-approvals.csv');
   const csv=await readFile(await file.path(),'utf8');
    await reviewMappingRecordingCsv(csv,fixture,'service_revenue');
   assert.match(csv,/"3","2026-10-01","Closed","","Fictional mapping closed"/);
   assert.match(csv,/"1","2026-01-01","Approved","4000","'=Fictional initial approval"/);
   for(const width of [360,390,768,1100,1440]){
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual((await new AxeBuilder({page}).analyze()).violations,[]);
    await page.evaluate(()=>window.scrollTo(0,0));
    await assertMappingLayout(page,width);
    await page.screenshot({path:'.local/review/finance-mapping-history-'+engine.name()+'-'+width+'.png',animations:'disabled',fullPage:true});
   }
   assert.deepEqual(await mappingBusinessSource(fixture),sourceBeforeLookup,'lookup/history/CSV must not change retained financial source');
   await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
   await expect(history).toHaveCount(0);
   await expect(purpose).toHaveValue('service_revenue');
   await expect(date).toHaveValue('2026-10-01');
   await expect(view.getByRole('region',{name:'Approved account',exact:true})).toHaveCount(0);
   await page.reload();
   await purpose.selectOption('tips_revenue');
   await approvals.click();
   await expect(status).toHaveText('No approved versions for this purpose.');
   await page.goBack();
   await expect(page.getByRole('heading',{name:'Accounting',level:1,exact:true})).toBeVisible();

   const epoch=(await fixture.client.query('SELECT active_epoch FROM crest_private.business_recovery_authorities')).rows[0].active_epoch;
   const accountId=(await fixture.client.query("SELECT id FROM crest.accounts WHERE code='4000'")).rows[0].id;
   const reference={operationId:randomUUID(),recoveryEpoch:epoch,purpose:'service_revenue',expectedVersion:'3'};
   const approval={accountId,effectiveFrom:'2026-11-01',reason:'Fictional mapping reapproved'};
   const send=(action,data,invalidBinding=false)=>page.evaluate(async({action,data,invalidBinding})=>{
    const post=(path,body,headers={})=>fetch(path,{method:'POST',credentials:'same-origin',cache:'no-store',
     headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
    const proof=await post('/api/auth/session',{});
    if(!proof.ok)throw Error('GENUINE_SESSION_REQUIRED');
    const {'csrfToken':csrf}=await proof.json();
    const prefix='/api/business/finance-accounts/';
    const context=await post(prefix+'context',{}, {'x-crest-csrf':csrf});
    if(!context.ok||context.headers.get('x-crest-finance-fixed-mappings')!=='1')throw Error('MAPPING_CONTEXT_REQUIRED');
    const binding=context.headers.get('x-crest-edit-binding');
    const response=await post(prefix+action,data,{'x-crest-csrf':csrf,'x-crest-edit-binding':invalidBinding?'invalid':binding});
    return {status:response.status,body:await response.json()};
   },{action,data,invalidBinding});
   const disabledCategories=await send('mapping-category-accounts',{purpose:'category_fuel',afterCode:null});
   assert.equal(disabledCategories.status,400);assert(!('rows' in disabledCategories.body));
   assert.equal((await send('mapping-approve',{reference,approval},true)).status,400);
   assert.deepEqual((await send('mapping-operation',reference)).body,{state:'absent'});
   let savedStatus;
   await page.route('**/api/business/finance-accounts/mapping-approve',async route=>{
    const response=await route.fetch();savedStatus=response.status();await route.abort();
   },{times:1});
   await assert.rejects(send('mapping-approve',{reference,approval}));
   assert.equal(savedStatus,200);
   await page.reload();
   const original=await send('mapping-operation',reference);
   assert.equal(original.body.state,'committed');
   assert.equal(original.body.receipt.version,'4');
   assert.equal(original.body.receipt.effectiveFrom,approval.effectiveFrom);
   assert.equal(original.body.receipt.reason,approval.reason);
   const abandoned={...reference,operationId:randomUUID(),expectedVersion:'4'};
   const decision=await send('mapping-retire',{reference:abandoned,reviewEpoch:epoch,reason:'Fictional review closed the attempt'});
   assert.equal(decision.status,200);
   assert.equal(decision.body.state,'retired');
   assert.deepEqual((await send('mapping-operation',abandoned)).body,decision.body);
   assert.equal((await send('mapping-approve',{reference:abandoned,approval:{...approval,effectiveFrom:'2026-12-01'}})).status,409);
   assert.equal((await fixture.client.query('SELECT count(*)::integer n FROM crest.account_mapping_versions')).rows[0].n,4);

   await page.goto(fixture.origin+'/settings/accounts/mappings');
   await page.getByRole('link',{name:'Manage approvals',exact:true}).click();
   const editor=page.getByRole('region',{name:'Mapping approvals',exact:true}),editorStatus=editor.getByRole('status');
   const selectPurpose=editor.getByLabel('Purpose',{exact:true});
   const loadSettings=editor.getByRole('button',{name:'Load approval settings',exact:true});
   const review=editor.getByRole('button',{name:'Review interrupted approval',exact:true});
   const pendingKey='crest.finance-mapping.pending-reference.v1';
   await reviewApprovalEntry(page,engine.name(),'mapping');
   await review.click();
   await expect(editorStatus).toHaveText('There is no interrupted approval in this tab.');await expect(editorStatus).toHaveAttribute('data-confirmed','false');
   await selectPurpose.selectOption('service_revenue');
   await loadSettings.press('Enter');
   await expect(editorStatus).toHaveText('Approval settings loaded.');await expect(editorStatus).toHaveAttribute('data-confirmed','false');
   await expect(editor.getByText('Version 4 · Approved · Effective Nov 1, 2026',{exact:true})).toBeVisible();
   await expect(editor.getByText('4000 · Fictional service revenue',{exact:true})).toBeVisible();
   await editor.getByRole('button',{name:'Close mapping',exact:true}).press('Enter');
   await expect(editor.getByRole('heading',{name:'Close mapping',exact:true})).toBeFocused();
   await expect(loadSettings).toHaveCount(0);
   const effective=editor.getByLabel('Effective from',{exact:true}),saveClosure=editor.getByRole('button',{name:'Save closure',exact:true});
   await effective.fill('2026-11-01');
   await editor.getByLabel('Closure reason',{exact:true}).fill('Fictional owner closed this mapping');
   const savedRule=editor.getByRole('region',{name:'Latest saved rule',exact:true});
   const proposed=editor.getByRole('region',{name:'Proposed rule',exact:true});
   await expect(savedRule).toContainText('4000');
   await expect(proposed).toContainText('No posting account from this date');
   await expect(proposed).toContainText('Fictional owner closed this mapping');
   await expect(saveClosure).toBeDisabled();
   await effective.fill('2026-12-01');
   await expect(savedRule).toContainText('Before Dec 1, 2026 if saved');
   const embedded=editor.getByRole('region',{name:'Saved mapping history',exact:true});
   await expect(embedded.getByText('Version 3 · Closed',{exact:true})).toBeVisible();
   await embedded.getByText('Version 1 · Account 4000',{exact:true}).click();
   await expect(embedded.getByText('=Fictional initial approval',{exact:true})).toBeVisible();
   const beforeEditorHistory=await mappingBusinessSource(fixture);
   await reviewApprovalHistory(page,engine.name(),'mapping-proposed-closure',4,fixture);
   assert.deepEqual(await mappingBusinessSource(fixture),beforeEditorHistory);
   for(const width of [360,390,768,1440]){
    await page.setViewportSize({width,height:900});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual((await new AxeBuilder({page}).analyze()).violations,[]);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:'.local/review/finance-mapping-manage-'+engine.name()+'-'+width+'.png',animations:'disabled'});
    if(width===390||width===1440)await editor.locator('.mapping-rule-comparison').screenshot({path:'.local/review/finance-mapping-comparison-'+engine.name()+'-'+width+'.png'});
   }
   let closureStatus;
   await page.route('**/api/business/finance-accounts/mapping-approve',async route=>{
    const response=await route.fetch();closureStatus=response.status();await route.abort();
   },{times:1});
   await saveClosure.press('Enter');
   await expect(editorStatus).toContainText('The approval could not be confirmed');
   assert.equal(closureStatus,200);
   const retained=await page.evaluate(key=>sessionStorage.getItem(key),pendingKey);
   assert(retained&&!retained.includes('Fictional')&&!retained.includes('2026-12-01')&&!retained.includes(accountId));
   assert.deepEqual(Object.keys(JSON.parse(retained).reference).sort(),['expectedVersion','operationId','purpose','recoveryEpoch']);
   await reviewFinancialRecovery(page,fixture,engine.name(),'mapping',editor.getByRole('region',{name:'Interrupted mapping approval',exact:true}));
   await page.reload();
   await review.click();
   await expect(editorStatus).toHaveText('The original approval was confirmed.');await expect(editorStatus).toHaveAttribute('data-confirmed','true');await reviewFinancialSaveNotice(page,editorStatus,'mapping');
   await expect(editor.getByText('Version 5 · Closed · Effective Dec 1, 2026',{exact:true})).toBeVisible();
   await expect(editor.getByRole('region',{name:'Saved mapping change',exact:true})).toContainText('Mapping closure recorded');
   assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey),null);

   const approveButton=editor.getByRole('button',{name:'Approve mapping',exact:true});
   await expect(loadSettings).toHaveClass('secondary');
   await reviewRecoveryActionPriority(page,editor,approveButton,()=>mappingBusinessSource(fixture),'mapping-loaded-'+engine.name());
   const saveApproval=editor.getByRole('button',{name:'Save approval',exact:true});
   const approvalReason=editor.getByLabel('Approval reason',{exact:true});
   await approveButton.click();
   await expect(editor.getByRole('heading',{name:'Approve mapping',exact:true})).toBeFocused();
   await editor.getByRole('button',{name:'Cancel',exact:true}).press('Enter');
   await expect(editorStatus).toBeFocused();
   await expect(loadSettings).toBeVisible();
   await approveButton.click();
   await effective.fill('2027-01-01');
   await approvalReason.fill('Fictional approval interrupted before reaching Crest');
   await page.route('**/api/business/finance-accounts/mapping-approve',route=>route.abort(),{times:1});
   await saveApproval.click();
   await expect(editorStatus).toContainText('The approval could not be confirmed');
   const unsent=JSON.parse(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey)).reference;
   await page.reload();
   await review.click();
   await expect(editorStatus).toContainText('No completed approval was found');
   await expect(editor.getByRole('button',{name:'Retry original approval',exact:true})).toHaveCount(0);
   const closeAttempt=editor.getByRole('button',{name:'Close interrupted attempt',exact:true});
   await expect(closeAttempt).toBeDisabled();
   await editor.getByLabel('Reason for closing the attempt',{exact:true}).fill('Fictional owner reviewed the interruption');
   let retiredStatus;
   await page.route('**/api/business/finance-accounts/mapping-retire',async route=>{
    const response=await route.fetch();retiredStatus=response.status();await route.abort();
   },{times:1});
   await closeAttempt.press('Enter');
   await expect(editorStatus).toContainText('The review could not be confirmed');
   assert.equal(retiredStatus,200);
   await page.reload();
   await review.click();
   await expect(editorStatus).toHaveText('The interrupted approval was closed. You can start a new change.');await expect(editorStatus).toHaveAttribute('data-confirmed','false');
   assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingKey),null);
   assert.equal((await send('mapping-approve',{reference:unsent,approval:{...approval,effectiveFrom:'2027-01-01'}})).status,409);
   await approveButton.click();
   await effective.fill('2027-01-01');
   await approvalReason.fill('Fictional mapping approved again');
   await saveApproval.press('Enter');
   await expect(editorStatus).toHaveText('Mapping approval saved.');await expect(editorStatus).toHaveAttribute('data-confirmed','true');
   await expect(editor.getByText('Version 6 · Approved · Effective Jan 1, 2027',{exact:true})).toBeVisible();
   await expect(embedded.getByText('Version 5 · Closed',{exact:true})).toBeVisible();
   await expect(embedded.getByText('From Dec 1, 2026 · Before Jan 1, 2027',{exact:true})).toBeVisible();
   await selectPurpose.selectOption('tips_revenue');
   await loadSettings.click();
   const prerequisite = editor.getByText(
    'Add or activate 4100 · Tip revenue in the chart of accounts before approving this purpose.',
    {exact:true},
   );
   await expect(prerequisite).toBeVisible();
   await expect(prerequisite.getByRole('link',{name:'chart of accounts',exact:true}))
    .toHaveAttribute('href','/settings/accounts?view=accounts');
   await expect(approveButton).toHaveCount(0);
   await expect(editor.getByRole('button',{name:'Close mapping',exact:true})).toHaveCount(0);
   // Populate real retained versions with the fixture's approved command,
   // then exercise the bounded reader through genuine browser requests.
   await fixture.seedRetainedMappingHistory();
   await selectPurpose.selectOption('service_revenue');await loadSettings.click();
   await expect(editorStatus).toHaveText('Approval settings loaded.');await expect(editorStatus).toHaveAttribute('data-confirmed','false');
   await expect(embedded.getByRole('listitem')).toHaveCount(25);
   await expect(embedded.locator('.mapping-history-coverage')).toContainText('Versions 30 through 6 loaded.');
   await approveButton.click();await effective.fill('2027-02-01');await approvalReason.fill('Fictional proposal retained while reading older approvals');
   const beforePaging=await mappingBusinessSource(fixture);
   const older=embedded.getByRole('button',{name:'Load older approvals',exact:true});
   await page.route('**/api/business/finance-accounts/mapping-history',route=>route.abort(),{times:1});
   await older.click();
   await expect(editorStatus).toHaveText('Older approvals could not be loaded. The loaded history is still available.');await expect(editorStatus).toHaveAttribute('data-confirmed','false');
   await expect(embedded.getByRole('listitem')).toHaveCount(25);
   await older.click();await expect(editorStatus).toHaveText('Older approvals loaded.');await expect(editorStatus).toHaveAttribute('data-confirmed','false');
   await expect(embedded.locator('.mapping-history-coverage')).toContainText('Versions 30 through 1 loaded.');
   await expect(older).toHaveCount(0);await expect(effective).toHaveValue('2027-02-01');
   await expect(approvalReason).toHaveValue('Fictional proposal retained while reading older approvals');
   await expect(editor.getByRole('region',{name:'Latest saved rule',exact:true})).toContainText('Fictional retained approval 30');
   await reviewApprovalHistory(page,engine.name(),'mapping-paginated-proposal',30,fixture);
   const pagedDownload=page.waitForEvent('download');await embedded.getByRole('button',{name:'Download loaded approvals (CSV)',exact:true}).click();
   const pagedCsv=await readFile(await (await pagedDownload).path(),'utf8');
   await reviewMappingRecordingCsv(pagedCsv,fixture,'service_revenue');
   assert.equal(pagedCsv.trim().split('\n').length,31);
   assert.match(pagedCsv,/"30","2027-01-25","Approved","4000","Fictional retained approval 30"/);
   assert.match(pagedCsv,/"1","2026-01-01","Approved","4000","'=Fictional initial approval"/);
   assert.deepEqual(await mappingBusinessSource(fixture),beforePaging,'paging and CSV do not change approved history or post the proposal');
   await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
   await expect(embedded).toHaveCount(0);await expect(selectPurpose).toHaveValue('');
   await reviewMappingNavigation(page,fixture,engine.name(),false,reference);
  }finally{
   try{await browser?.close();}finally{
    try{await fixture?.close();}finally{
     if(previous===undefined)delete process.env.CREST_TEST_DATABASE_URL;
     else process.env.CREST_TEST_DATABASE_URL=previous;
     await cluster?.close();
    }
   }
  }
 });
}
