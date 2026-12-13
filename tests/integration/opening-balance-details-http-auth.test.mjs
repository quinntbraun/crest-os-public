// Held candidate only: actual local MFA/HTTP/SQL and rendered balance reviews.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {test} from 'node:test';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {sourceExportBrowserFixture} from '../support/source-export-browser-fixture.mjs';
import {openingBalanceDetailKinds,normalizeOpeningBalanceDetails} from '../../src/bookkeeping/opening-balance-details-contract.ts';
const document=reference=>({reference,sha256:'a'.repeat(64)});
test('genuine owner reviews held other opening balances privately on phone and desktop',{timeout:300000},async()=>{
 let fixture,browser;
 try{
  fixture=await sourceExportBrowserFixture({product:true,workspace:true,financeAccounts:true,financeMoneyChannels:true,openingWorksheet:true,openingBalanceDetails:true});
  const request=fixture.openingBalanceDetailsRequest,proof=await request('/api/auth/session',{});assert.equal(proof.status,200);
  const headers={'x-crest-csrf':proof.value.csrfToken},context=await request('/api/business/finance-accounts/context',{}, {headers});assert.equal(context.status,200);assert.equal(context.headers['x-crest-opening-balance-details'],'1');
  const epoch=context.value.recoveryEpoch,bound={...headers,'x-crest-edit-binding':context.headers['x-crest-edit-binding']},post=(route,body,options={})=>request('/api/business/finance-accounts/'+route,body,{headers:bound,...options});
  const projection=await post('opening-worksheet-read',{reviewEpoch:epoch,requestedOn:'2026-06-01'});assert.equal(projection.status,200);
  const unknown={state:'unknown',evidence:null,note:'Fictional control remains unreviewed'},draft={cutoverOn:'2026-06-01',cutoverAt:projection.value.cutoverAt,source:document('Fictional opening source'),equityBasis:'Fictional position under review',banks:projection.value.banks.map(bank=>({channelId:bank.channelId,channelVersion:bank.channelVersion,state:'unknown',statementCents:null,bookCents:null,evidence:null,timing:[],note:'Fictional bank remains unknown'})),controls:Object.fromEntries(['receivables','customerFunds','supplierPayables','taxLiabilities','otherLiabilities','cashAndChecks','wallets','otherAssets'].map(key=>[key,unknown]))};
  const worksheet=await post('opening-worksheet-save',{reference:{operationId:randomUUID(),recoveryEpoch:epoch},expectedRevision:'0',draft});assert.equal(worksheet.status,200);const worksheetRevisionId=worksheet.value.receipt.worksheetRevisionId;
  const review={reviewEpoch:epoch,worksheetRevision:'1'},setup=await post('opening-balance-details-context',review);assert.equal(setup.status,200);assert.equal(setup.value.worksheetRevisionId,worksheetRevisionId);
  const counts=async()=>(await fixture.client.query('SELECT (SELECT count(*)::text FROM crest.financial_events) AS events,(SELECT count(*)::text FROM crest.journal_entries) AS journals,(SELECT count(*)::text FROM crest.journal_lines) AS lines')).rows[0],before=await counts();
  assert.equal((await post('opening-balance-details-read',review,{anonymous:true})).status,400);
  assert.equal((await post('opening-balance-details-read',review,{headers:{...bound,'x-crest-edit-binding':'foreign'}})).status,400);
  assert.equal((await post('opening-balance-details-read',{...review,businessId:randomUUID()})).status,400);
  assert.equal((await post('opening-balance-details-read',review)).value.schedule,null);
  const input={schemaVersion:1,reason:'Fictional unknown balance review',items:[],reviews:openingBalanceDetailKinds.map(kind=>({kind,state:'unknown',evidence:null,note:'Still under review'}))};
  const reference={operationId:randomUUID(),recoveryEpoch:epoch},body={reference,worksheetRevisionId,draft:{worksheetRevision:'1',expectedRevision:'0',evidence:normalizeOpeningBalanceDetails(input,{cutoverOn:setup.value.cutoverOn,cutoverAt:setup.value.cutoverAt},setup.value.accounts)}};
  const saved=await post('opening-balance-details-save',body);assert.equal(saved.status,200);assert.equal(saved.value.state,'committed');assert(!('evidence'in saved.value.receipt));
  assert.deepEqual((await post('opening-balance-details-save',body)).value,saved.value);assert.deepEqual((await post('opening-balance-details-lookup',{reference,reviewEpoch:epoch})).value,saved.value);
  const stale=await post('opening-balance-details-save',{...body,reference:{operationId:randomUUID(),recoveryEpoch:epoch}});assert.equal(stale.status,409);assert.equal(stale.value.error,'OPENING_BALANCE_DETAILS_REVISION_CONFLICT');
  const absent={operationId:randomUUID(),recoveryEpoch:epoch};assert.equal((await post('opening-balance-details-lookup',{reference:absent,reviewEpoch:epoch})).value.state,'absent');assert.equal((await post('opening-balance-details-retire',{reference:absent,reviewEpoch:epoch,reason:'Close absent fictional attempt'})).value.state,'retired');
  browser=await chromium.launch(process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{});
  const browserContext=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:950}}),page=await browserContext.newPage();page.setDefaultTimeout(20000);
  await page.goto(fixture.origin+'/sign-in');const credentials=fixture.credentials();await page.getByLabel('Email',{exact:true}).fill(credentials.email);await page.getByLabel('Password',{exact:true}).fill(credentials.password);await page.getByLabel('Authenticator code',{exact:true}).fill(credentials.code);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('status')).toContainText('Signed in');
  await page.goto(fixture.origin+'/settings/accounts');await page.getByRole('button',{name:'Setup',exact:true}).click();await page.getByText('Opening worksheet',{exact:true}).click();await page.getByRole('region',{name:'Fictional opening worksheet'}).getByRole('button',{name:'Load opening worksheet'}).click();
  await page.getByText('Cash, equipment and other opening balances',{exact:true}).click();const balances=page.getByRole('region',{name:'Other opening balances'});await balances.getByRole('button',{name:'Load balance review',exact:true}).click();await expect(balances.getByText('Saved review 1 · 0 itemized balances',{exact:true})).toBeVisible();
  await balances.locator('summary').filter({hasText:'Cash on hand'}).click();
  const cash=balances.getByRole('group',{name:'Cash on hand',exact:true});await cash.getByLabel('Review status',{exact:true}).selectOption('verified_zero');await cash.getByLabel('Review note',{exact:true}).fill('Fictional cash count confirms zero');
  const bytes=Buffer.from('Fictional cash count: no business cash on hand\n');await cash.getByLabel('Cash on hand evidence file',{exact:true}).setInputFiles({name:'cash-count.txt',mimeType:'text/plain',buffer:bytes});await expect(cash.getByRole('status')).toContainText('Document identified');
  await balances.getByLabel('What did you review or change?',{exact:true}).fill('Fictional phone cash review');await balances.getByRole('button',{name:'Save balance review',exact:true}).click();await expect(balances.getByText('Balance review 2 saved. Your books have not been posted.',{exact:true})).toBeVisible();
  const latest=await post('opening-balance-details-read',review);assert.equal(latest.value.schedule.revision,'2');const cashReview=latest.value.schedule.evidence.reviews.find(item=>item.kind==='cash');assert.equal(cashReview.state,'verified_zero');assert.equal(cashReview.evidence.sha256,createHash('sha256').update(bytes).digest('hex'));assert.equal(latest.value.schedule.evidence.unresolvedKinds.length,12);assert.equal(latest.value.schedule.evidence.posted,false);
  await balances.getByText('Saved items and earlier reviews',{exact:true}).click();await balances.getByRole('button',{name:'Browse earlier balance reviews',exact:true}).click();await balances.getByRole('button',{name:/Review 1 ·/}).click();await expect(balances.getByText('Viewing saved review 1. These records retain their original account details.',{exact:true})).toBeVisible();
  const history=await post('opening-balance-details-history',{...review,beforeRevision:null,pageSize:20});assert.deepEqual(history.value.rows.map(row=>row.revision),['2','1']);assert.equal((await post('opening-balance-details-revision',{...review,revision:'1'})).value.evidence.reviews.find(item=>item.kind==='cash').state,'unknown');
  assert((await page.evaluate(()=>Object.values(sessionStorage))).every(value=>!value.includes('cash-count')&&!value.includes('Fictional cash')));
  for(const width of[390,1440]){
   await page.setViewportSize({width,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(width===390){await balances.locator('summary').filter({hasText:'Cash on hand'}).click();assert((await cash.getByLabel('Review note',{exact:true}).boundingBox()).width>=220,'balance fields retain practical phone width');}
   const axe=await new AxeBuilder({page}).include('section[aria-label="Other opening balances"]').analyze();assert.deepEqual(axe.violations.filter(value=>value.impact==='serious'||value.impact==='critical'),[]);
   const directory=process.env.CREST_TEST_EVIDENCE_DIRECTORY??'.local/review';await mkdir(directory,{recursive:true});await page.screenshot({path:join(directory,'opening-other-balances-'+width+'.png'),fullPage:true});
  }
  assert.deepEqual(await counts(),before);await browser.close();browser=undefined;assert.equal((await request('/api/auth/logout',{}, {headers})).status,200);assert((await post('opening-balance-details-read',review)).status>=400);
 }finally{await browser?.close();await fixture?.close();}
});

test('genuine owner adds and edits all thirteen opening balance item types through guided forms',{timeout:300000},async()=>{
 let fixture,browser;
 const dollars=cents=>{const n=BigInt(cents),a=n<0n?-n:n;return `${n<0n?'-':''}${a/100n}.${String(a%100n).padStart(2,'0')}`;};
 const labels={wallet:'Business wallets',cash:'Cash on hand',checks:'Checks awaiting deposit',transfer_transit:'Transfers in transit',owner_custody:'Business money held personally',tax_liability:'Taxes owed',debt:'Loan principal',due_owner:'Amounts owed to you',equipment_cost:'Equipment cost',accumulated_depreciation:'Equipment depreciation',prepaid:'Prepaid costs',other_asset:'Other assets',other_liability:'Other liabilities'};
 try{
  fixture=await sourceExportBrowserFixture({product:true,workspace:true,financeAccounts:true,financeMoneyChannels:true,catalog:true,financeTaxProfiles:true,openingWorksheet:true,openingBalanceDetails:true});
  const request=fixture.openingBalanceDetailsRequest,proof=await request('/api/auth/session',{}),headers={'x-crest-csrf':proof.value.csrfToken},context=await request('/api/business/finance-accounts/context',{}, {headers}),epoch=context.value.recoveryEpoch;
  const bound={...headers,'x-crest-edit-binding':context.headers['x-crest-edit-binding']},post=(route,body)=>request('/api/business/finance-accounts/'+route,body,{headers:bound});
  const projection=await post('opening-worksheet-read',{reviewEpoch:epoch,requestedOn:'2026-06-01'}),unknown={state:'unknown',evidence:null,note:'Fictional controls under review'};
  const draft={cutoverOn:'2026-06-01',cutoverAt:projection.value.cutoverAt,source:document('Fictional complete item review'),equityBasis:'Fictional position under review',banks:projection.value.banks.map(bank=>({channelId:bank.channelId,channelVersion:bank.channelVersion,state:'unknown',statementCents:null,bookCents:null,evidence:null,timing:[],note:'Unknown bank position'})),controls:Object.fromEntries(['receivables','customerFunds','supplierPayables','taxLiabilities','otherLiabilities','cashAndChecks','wallets','otherAssets'].map(key=>[key,unknown]))};
  assert.equal((await post('opening-worksheet-save',{reference:{operationId:randomUUID(),recoveryEpoch:epoch},expectedRevision:'0',draft})).status,200);
  const prepared=await fixture.prepareOpeningBalanceItems();
  browser=await chromium.launch(process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{});const browserContext=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:950}}),page=await browserContext.newPage();page.setDefaultTimeout(20000);
  await page.goto(fixture.origin+'/sign-in');const credentials=fixture.credentials();await page.getByLabel('Email',{exact:true}).fill(credentials.email);await page.getByLabel('Password',{exact:true}).fill(credentials.password);await page.getByLabel('Authenticator code',{exact:true}).fill(credentials.code);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('status')).toContainText('Signed in');
  await page.goto(fixture.origin+'/settings/accounts');await page.getByRole('button',{name:'Setup',exact:true}).click();await page.getByText('Opening worksheet',{exact:true}).click();await page.getByRole('region',{name:'Fictional opening worksheet'}).getByRole('button',{name:'Load opening worksheet'}).click();await page.getByText('Cash, equipment and other opening balances',{exact:true}).click();
  const balances=page.getByRole('region',{name:'Other opening balances'});await balances.getByRole('button',{name:'Load balance review',exact:true}).click();await expect(balances.getByText('No review saved for this worksheet yet.',{exact:true})).toBeVisible();
  const originalBytes=Buffer.from('Retained fictional opening balance evidence\n'),fingerprint=createHash('sha256').update(originalBytes).digest('hex');
  for(const item of prepared.evidence.items){
   await balances.getByLabel('Balance to add',{exact:true}).selectOption(item.kind);await balances.getByRole('button',{name:'Add balance item',exact:true}).click();const form=balances.getByRole('form',{name:labels[item.kind]+' item',exact:true});
   if(item.kind==='accumulated_depreciation')await form.locator('#balance-item-cost').selectOption({label:'Fictional equipment · equipment_cost'});
   else await form.getByLabel('Original reference',{exact:true}).fill(item.externalId);
   if(item.kind==='wallet'||item.kind==='owner_custody')await form.locator('#balance-item-channel').selectOption(item.detail.channelId);else await form.getByLabel('Account',{exact:true}).selectOption(item.accountId);
   await form.locator('#balance-item-amount').fill(dollars(item.amountCents));
   if(item.kind==='due_owner')await form.getByLabel('Who is owed this amount?',{exact:true}).selectOption({label:'You'});
   for(const [key,raw]of Object.entries(item.detail)){
    const control=form.locator('#balance-item-'+key);if(typeof raw!=='string'||await control.count()===0)continue;
    if(await control.evaluate(element=>element.tagName==='SELECT'))await control.selectOption(raw);
    else await control.fill(key.endsWith('Cents')?dollars(raw):(await control.getAttribute('type'))==='datetime-local'?raw.slice(0,19).replace(/:00$/,''):raw);
   }
   if(item.kind==='tax_liability'){await form.locator('summary').filter({hasText:'Link a configured tax profile'}).click();await form.getByRole('button',{name:'Find profile at cutover',exact:true}).click();await expect(form.getByText('The configured profile for this cutover is linked. Its classification evidence still needs review.',{exact:true})).toBeVisible();}
   if(item.kind==='transfer_transit'){
    await form.locator('#balance-item-amount').fill('6.90');await form.getByRole('button',{name:'Add earlier transfer fee',exact:true}).click();const fee=form.getByRole('group',{name:'Earlier transfer fee 1',exact:true});await fee.getByLabel('Fee reference',{exact:true}).fill('FEE-001');await fee.getByLabel('Fee charged at (UTC)',{exact:true}).fill('2026-05-31T17:00');await fee.getByLabel('Fee amount (USD)',{exact:true}).fill('0.10');
   }
   for(const box of await form.getByRole('checkbox').all())await box.check();
   for(const file of await form.locator('input[type="file"]').all())await file.setInputFiles({name:'opening-evidence.txt',mimeType:'text/plain',buffer:originalBytes});
   for(const hash of await form.locator('input[type="hidden"][name$="-sha256"]').all())await expect(hash).toHaveValue(fingerprint);
   await form.getByRole('button',{name:'Keep balance item',exact:true}).click();await expect(form).toHaveCount(0);
  }
  await balances.getByLabel('What did you review or change?',{exact:true}).fill('Fictional all-kind phone item entry');await balances.getByRole('button',{name:'Save balance review',exact:true}).click();await expect(balances.getByText('Balance review 1 saved. Your books have not been posted.',{exact:true})).toBeVisible();
  const read={reviewEpoch:epoch,worksheetRevision:'1'},saved=await post('opening-balance-details-read',read);assert.equal(saved.status,200);const evidence=saved.value.schedule.evidence;assert.equal(evidence.items.length,13);assert.equal(evidence.items.find(item=>item.kind==='wallet').amountCents,'-9007199254740993');assert(evidence.items.every(item=>item.evidence.sha256===fingerprint));
  const equipment=evidence.items.find(item=>item.kind==='equipment_cost'),depreciation=evidence.items.find(item=>item.kind==='accumulated_depreciation');assert.equal(depreciation.detail.costItemId,equipment.itemId);assert.equal(depreciation.detail.assetId,equipment.detail.assetId);assert.equal(depreciation.externalId,equipment.externalId);assert.equal(evidence.posted,false);assert.equal(evidence.unresolvedKinds.length,13);
  const transit=evidence.items.find(item=>item.kind==='transfer_transit');assert.equal(transit.amountCents,'690');assert.equal(transit.detail.feesBeforeCutover[0].amountCents,'10');
  for(const item of evidence.items){
   const buttons=balances.getByRole('button',{name:'Edit '+item.externalId,exact:true});await buttons.nth(item.kind==='accumulated_depreciation'?1:0).click();const form=balances.getByRole('form',{name:labels[item.kind]+' item',exact:true});
   if(item.kind!=='accumulated_depreciation')await expect(form.getByLabel('Original reference',{exact:true})).toHaveAttribute('readonly','');
   await form.getByRole('button',{name:'Keep balance item',exact:true}).click();await expect(form).toHaveCount(0);
  }
  await balances.getByLabel('What did you review or change?',{exact:true}).fill('Fictional retained identity review');await balances.getByRole('button',{name:'Save balance review',exact:true}).click();await expect(balances.getByText('Balance review 2 saved. Your books have not been posted.',{exact:true})).toBeVisible();
  const edited=await post('opening-balance-details-read',read);assert.deepEqual(edited.value.schedule.evidence.items,evidence.items);
  await balances.getByRole('button',{name:'Remove equipment_cost from review',exact:true}).first().click();await expect(balances.getByText('Remove the linked depreciation from this review before removing its equipment cost.',{exact:true})).toBeVisible();
  await balances.getByRole('button',{name:'Edit '+transit.externalId,exact:true}).click();const transferForm=balances.getByRole('form',{name:'Transfers in transit item',exact:true});
  for(const width of[390,1440]){
   await page.setViewportSize({width,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);const axe=await new AxeBuilder({page}).include('section[aria-label="Other opening balances"]').analyze();assert.deepEqual(axe.violations.filter(value=>value.impact==='serious'||value.impact==='critical'),[]);
   if(width===390){assert((await transferForm.getByLabel('Account',{exact:true}).boundingBox()).width>=220);assert((await transferForm.getByLabel('Fee amount (USD)',{exact:true}).boundingBox()).width>=220);}
   const directory=process.env.CREST_TEST_EVIDENCE_DIRECTORY??'.local/review';await mkdir(directory,{recursive:true});await transferForm.screenshot({path:join(directory,'opening-balance-item-form-'+width+'.png')});
  }
  await transferForm.getByRole('button',{name:'Cancel item changes',exact:true}).click();
  const revisedProjection=await post('opening-worksheet-read',{reviewEpoch:epoch,requestedOn:'2026-06-02'}),revisedDraft={...draft,cutoverOn:'2026-06-02',cutoverAt:revisedProjection.value.cutoverAt};
  assert.equal((await post('opening-worksheet-save',{reference:{operationId:randomUUID(),recoveryEpoch:epoch},expectedRevision:'1',draft:revisedDraft})).status,200);
  await page.setViewportSize({width:390,height:1000});await page.reload();await page.getByRole('button',{name:'Setup',exact:true}).click();await page.getByText('Opening worksheet',{exact:true}).click();await page.getByRole('region',{name:'Fictional opening worksheet'}).getByRole('button',{name:'Load opening worksheet'}).click();await page.getByText('Cash, equipment and other opening balances',{exact:true}).click();await balances.getByRole('button',{name:'Load balance review',exact:true}).click();await expect(balances.getByText('No review saved for this worksheet yet.',{exact:true})).toBeVisible();
  await balances.getByText('Reuse items from earlier worksheets',{exact:true}).click();await balances.getByRole('button',{name:'Load previous worksheet review',exact:true}).click();await expect(balances.getByText('Worksheet 1 · cutover 2026-06-01 · review 2',{exact:true})).toBeVisible();
  for(const item of evidence.items){
   await balances.getByRole('button',{name:'Review saved '+labels[item.kind].toLowerCase()+' · '+item.externalId,exact:true}).click();const form=balances.getByRole('form',{name:labels[item.kind]+' item',exact:true});
   if(item.kind!=='accumulated_depreciation')await expect(form.getByLabel('Original reference',{exact:true})).toHaveAttribute('readonly','');
   await form.getByRole('button',{name:'Keep balance item',exact:true}).click();await expect(form).toHaveCount(0);await expect(balances.getByRole('button',{name:'Review saved '+labels[item.kind].toLowerCase()+' · '+item.externalId+' · already included',exact:true})).toBeDisabled();
  }
  await balances.getByLabel('What did you review or change?',{exact:true}).fill('Review the same original items at the revised cutover');await balances.getByRole('button',{name:'Save balance review',exact:true}).click();await expect(balances.getByText('Balance review 1 saved. Your books have not been posted.',{exact:true})).toBeVisible();
  const carried=await post('opening-balance-details-read',{reviewEpoch:epoch,worksheetRevision:'2'});assert.equal(carried.status,200);assert.equal(carried.value.schedule.evidence.cutoverOn,'2026-06-02');assert.deepEqual(carried.value.schedule.evidence.items,evidence.items);assert.notEqual(carried.value.worksheetRevisionId,saved.value.worksheetRevisionId);
  assert.equal((await fixture.client.query('SELECT count(*)::int AS n FROM crest.opening_balance_details_items WHERE business_id=$1',[context.value.businessId])).rows[0].n,13);
  assert.equal((await fixture.client.query('SELECT count(*)::int AS n FROM crest.opening_balance_details_origins WHERE business_id=$1',[context.value.businessId])).rows[0].n,12);
  assert.deepEqual((await post('opening-balance-details-read',read)).value.schedule.evidence.items,evidence.items);
 }finally{await browser?.close();await fixture?.close();}
});
