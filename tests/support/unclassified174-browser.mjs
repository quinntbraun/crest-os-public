import {exerciseUnclassifiedBankReversal176} from './unclassified-bank-reversal-browser176.mjs';
import {exerciseUnclassifiedTransferCorrection176} from './unclassified-transfer-correction-browser176.mjs';
import {exerciseUnclassifiedPayableCorrection176} from './unclassified-payable-correction-browser176.mjs';
import {exerciseUnclassifiedExpenseCorrection176} from './unclassified-expense-correction-browser176.mjs';
import {exerciseUnclassifiedDistributionCorrection176} from './unclassified-distribution-correction-browser176.mjs';
import {exerciseUnclassifiedTransfer176} from './unclassified-transfer-browser176.mjs';
import {exerciseUnclassifiedPayable176} from './unclassified-payable-browser176.mjs';
import {exerciseUnclassifiedCapital176} from './unclassified-capital-browser176.mjs';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {build} from 'vite';
import {chromium,webkit,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {randomUUID} from 'node:crypto';
import {exerciseUnclassifiedBankReturn176} from './unclassified-bank-return-browser176.mjs';
import {exerciseUnclassifiedExpense176} from './unclassified-expense-browser176.mjs';

export async function buildUnclassified174Browser(directory,{reports176=false,ownerActivity=false}={}){
 assert.equal(process.env.CREST_ENV,'test');await mkdir(directory,{recursive:true});
 const built=await build({configFile:false,root:process.cwd(),publicDir:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production'),'process.env':'{}'},build:{outDir:resolve(directory),emptyOutDir:false,lib:{entry:resolve(ownerActivity?'tests/support/owner-activity177-entry.tsx':reports176?'tests/support/unclassified176-report-browser-entry.tsx':'tests/support/unclassified174-browser-entry.tsx'),formats:[reports176?'es':'iife'],name:'CrestAccountingAcceptance',fileName:()=> 'workspace.js',cssFileName:'workspace'},sourcemap:false,minify:true,reportCompressedSize:false,rolldownOptions:{onwarn(w){if(w.code!=='MODULE_LEVEL_DIRECTIVE')throw Error('WORKSPACE_BUILD_FAILED:'+w.code);}}}});
 const js=await readFile(join(directory,'workspace.js')),css=reports176?await readFile(join(directory,'workspace.css')):Buffer.concat([await readFile('src/app/globals.css'),await readFile('src/app/workspace-design.css'),await readFile(join(directory,'workspace.css'))]);
 assert(js.length<=2097152);assert(css.length<=262144);for(const text of ['crest_commands.','AUTHENTICATION_RUNTIME_PRIVATE','CREST_TEST_DATABASE_URL'])assert(!js.includes(text));
 const chunks=new Map();if(reports176){const outputs=Array.isArray(built)?built:[built];for(const output of outputs)for(const file of output.output){if(file.type!=='chunk'||file.fileName==='workspace.js')continue;assert(/^[a-zA-Z0-9_-]+\.js$/.test(file.fileName));const bytes=Buffer.from(file.code);assert(bytes.length<=2097152);for(const text of ['crest_commands.','AUTHENTICATION_RUNTIME_PRIVATE','CREST_TEST_DATABASE_URL'])assert(!bytes.includes(text));chunks.set('/'+file.fileName,bytes);}assert(chunks.size<=8);}
 return {js,css,chunks,html:Buffer.from('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Crest OS accounting acceptance</title><link rel="stylesheet" href="/workspace.css"></head><body><div id="review-root"></div><script'+(reports176?' type="module"':'')+' src="/workspace.js" defer></script></body></html>')};
}

export async function exerciseUnclassified174Browser({origin,credential,original,directory,counts,classifyOwnerDistribution=false,classificationDropCount,prepareExpenseAccess,prepareOwnerAccess,prepareCorrectionAccess,classifyBankReturn=false,classifyCapital=false,recognizeCapital=false,correctCapital=false,correctDistribution=false,correctExpense=false,correctPayable=false,correctTransfer=false,reverseBankReturn=false,classifyPayable=false,openingPayable=false,classifyTransfer=false,verifyReports}){
 const results=[];
 for(const [name,engine,width,height]of [['chromium',chromium,1365,1000],['webkit',webkit,390,844]]){
  if(classifyOwnerDistribution||classifyBankReturn||classifyCapital||classifyPayable||classifyTransfer){assert.equal(typeof prepareOwnerAccess,'function');await prepareOwnerAccess();}
  const browser=await engine.launch({headless:true}),observations={responses:[],errors:[]};
  try{
   const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height},reducedMotion:'reduce'});
   await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
   const page=await context.newPage(),errors=observations.errors,responses=observations.responses;page.on('pageerror',error=>errors.push(error.name));
   page.on('response',response=>{const path=new URL(response.url()).pathname;if(path.startsWith('/api/'))responses.push({path,status:response.status()});});
   await page.goto(origin+'/accounting-acceptance');await expect(page.getByRole('heading',{name:'Unclassified money',exact:true})).toBeVisible();
   await page.screenshot({path:join(directory,name+'-initial-viewport.png'),fullPage:false});
   await page.getByRole('button',{name:'Load accounts',exact:true}).click();
   try{await expect(page.getByLabel('Business account',{exact:true})).toBeVisible();}catch(error){await page.screenshot({path:join(directory,name+'-load-failure.png'),fullPage:true});console.log(JSON.stringify({browserStage:'account-list',engine:name,responses,errors}));throw error;}
   await page.screenshot({path:join(directory,name+'-loaded-viewport.png'),fullPage:false});
   await page.getByLabel('Business account',{exact:true}).selectOption(original.channel.channelId);
   await page.getByLabel('Transaction date',{exact:true}).fill(original.actualOn);await page.getByLabel('Amount withdrawn ($)',{exact:true}).fill('12.34');
   const reference='Synthetic '+name+' statement '+randomUUID();await page.getByLabel('Statement transaction reference',{exact:true}).fill(reference);
   await page.getByLabel('Supporting statement or notice',{exact:true}).setInputFiles({name:'synthetic-statement.txt',mimeType:'text/plain',buffer:Buffer.from('Fictional reviewed bank evidence '+name)});
   await expect(page.getByText('Document identified.',{exact:true})).toBeVisible();
   await page.getByLabel('What is still unknown?',{exact:true}).fill('Investigate the purpose of this synthetic withdrawal');
   await page.getByLabel('Review by',{exact:true}).fill(original.resolutionTask.dueOn);await page.getByLabel('Next action',{exact:true}).fill('Check the fictional supplier invoice');
   await page.screenshot({path:join(directory,name+'-entry.png'),fullPage:true});
   const reviewResponse=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/unclassified-outflow-review'),{timeout:10000}).catch(()=>null);
   await page.getByRole('button',{name:'Review withdrawal',exact:true}).click();
   try{await expect(page.getByRole('heading',{name:'Review before recording',exact:true})).toBeVisible();}catch(error){
    const response=await reviewResponse;if(response)await writeFile(join(directory,name+'-review-response.json'),JSON.stringify({status:response.status(),request:response.request().postDataJSON(),response:await response.json()},null,2)+'\n');
    await page.screenshot({path:join(directory,name+'-review-failure.png'),fullPage:true});
    console.log(JSON.stringify({browserStage:'review',engine:name,responses,errors,invalidFields:await page.locator('form input,form textarea,form select').evaluateAll(inputs=>inputs.filter(input=>!input.checkValidity()).map(input=>input.name))}));throw error;
   }
   await expect(page.getByRole('heading',{name:'Review before recording',exact:true})).toBeFocused();
   await expect(page.getByRole('button',{name:'Record withdrawal',exact:true})).toBeDisabled();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const violations=(await new AxeBuilder({page}).analyze()).violations;assert.deepEqual(violations.map(v=>({id:v.id,impact:v.impact})),[]);
   const reviewBox=await page.getByRole('heading',{name:'Review before recording',exact:true}).boundingBox(),recordBox=await page.getByRole('button',{name:'Record withdrawal',exact:true}).boundingBox(),ackBox=await page.getByRole('checkbox').boundingBox();assert(reviewBox&&reviewBox.y>=0&&recordBox&&recordBox.y+recordBox.height<=height&&ackBox&&ackBox.y>=0&&ackBox.y+ackBox.height<=height);
   await page.screenshot({path:join(directory,name+'-viewport.png'),fullPage:false});await page.screenshot({path:join(directory,name+'-review.png'),fullPage:true});
   await page.getByRole('button',{name:'Back to details',exact:true}).focus();await page.keyboard.press('Enter');
   const accountField=page.getByLabel('Business account',{exact:true});await expect(accountField).toBeFocused();await expect(accountField).toHaveValue(original.channel.channelId);await expect(page.getByLabel('Amount withdrawn ($)',{exact:true})).toHaveValue('12.34');await expect(page.getByLabel('Transaction date',{exact:true})).toHaveValue(original.actualOn);await expect(page.getByText('Document identified.',{exact:true})).toBeVisible();
   const detailsBox=await accountField.boundingBox();assert(detailsBox&&detailsBox.y>=0&&detailsBox.y+detailsBox.height<=height);await page.screenshot({path:join(directory,name+'-back-details-viewport.png'),fullPage:false});
   await page.getByRole('button',{name:'Review withdrawal',exact:true}).click();await expect(page.getByRole('heading',{name:'Review before recording',exact:true})).toBeFocused();await expect(page.getByRole('button',{name:'Record withdrawal',exact:true})).toBeDisabled();
   const before=await counts();await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Record withdrawal',exact:true}).click();
   await expect(page.getByRole('heading',{name:'Withdrawal recorded',exact:true})).toBeVisible();const after=await counts();assert.equal(after.events,before.events+1);assert.equal(after.movements,before.movements+1);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.unclassified-outflow.pending-reference.v1')),null);
   await page.getByRole('button',{name:'Load recorded withdrawals',exact:true}).click();
   await expect(page.getByRole('button',{name:'View history for '+reference,exact:true})).toBeVisible();
   await page.getByRole('button',{name:'View history for '+reference,exact:true}).click();
   await expect(page.getByRole('heading',{name:'Classification history',exact:true})).toBeVisible();await expect(page.getByText('No classification has been recorded yet.',{exact:true})).toBeVisible();
   assert.deepEqual(await counts(),after);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await expect(page.getByRole('heading',{name:'Classification history',exact:true})).toBeFocused();const historyBox=await page.getByRole('heading',{name:'Classification history',exact:true}).boundingBox(),historyStatusBox=await page.getByText('Classification totals alone do not establish that the period is ready to close.',{exact:true}).boundingBox();if(!(historyBox&&historyBox.y>=0&&historyStatusBox&&historyStatusBox.y+historyStatusBox.height<=height)){await page.screenshot({path:join(directory,name+'-history-layout-failure.png'),fullPage:false});console.log(JSON.stringify({historyLayoutEngine:name,height,historyY:historyBox?.y,statusBottom:historyStatusBox?historyStatusBox.y+historyStatusBox.height:null}));}assert(historyBox&&historyBox.y>=0&&historyStatusBox&&historyStatusBox.y+historyStatusBox.height<=height);
   await page.screenshot({path:join(directory,name+'-history-viewport.png'),fullPage:false});await page.screenshot({path:join(directory,name+'-history.png'),fullPage:true});
   let finalCounts=after;
   if(classifyOwnerDistribution){
    await expect(page.getByRole('heading',{name:'Record an owner distribution',exact:true})).toBeVisible();
    await page.getByLabel('Personal-use amount ($)',{exact:true}).fill(correctDistribution?'12.34':'1.23');await page.getByLabel('Classification date',{exact:true}).fill(original.actualOn);
    await page.getByLabel('Why was this a personal withdrawal?',{exact:true}).fill('Synthetic owner confirms this portion was for personal use');
    await page.getByLabel('Supporting file',{exact:true}).setInputFiles({name:'synthetic-owner-distribution.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic personal-use evidence '+name)});
    await page.screenshot({path:join(directory,name+'-classification-entry.png'),fullPage:true});
    await page.getByRole('button',{name:'Review owner distribution',exact:true}).click();
    try{await expect(page.getByRole('heading',{name:'Review owner distribution',exact:true})).toBeFocused();await expect(page.getByRole('button',{name:'Record owner distribution',exact:true})).toBeDisabled();}catch(error){await page.screenshot({path:join(directory,name+'-owner-review-failure.png'),fullPage:false});console.log(JSON.stringify({browserStage:'owner-classification-review',engine:name,responses:observations.responses.slice(-12),errors:observations.errors}));throw error;}
    const classificationHeading=await page.getByRole('heading',{name:'Review owner distribution',exact:true}).boundingBox(),classificationButton=await page.getByRole('button',{name:'Record owner distribution',exact:true}).boundingBox(),classificationAcknowledgment=await page.getByRole('checkbox',{name:'I confirm this was for my personal use and the amount is correct.',exact:true}).boundingBox();assert(classificationHeading&&classificationHeading.y>=0&&classificationButton&&classificationButton.y+classificationButton.height<=height&&classificationAcknowledgment&&classificationAcknowledgment.y+classificationAcknowledgment.height<=height);
    assert.deepEqual((await new AxeBuilder({page}).analyze()).violations.map(v=>({id:v.id,impact:v.impact})),[]);
    await page.screenshot({path:join(directory,name+'-classification-review.png'),fullPage:true});await page.screenshot({path:join(directory,name+'-classification-review-viewport.png'),fullPage:false});
    await page.getByRole('button',{name:'Back to distribution details',exact:true}).click();await expect(page.getByLabel('Personal-use amount ($)',{exact:true})).toBeFocused();await expect(page.getByLabel('Personal-use amount ($)',{exact:true})).toHaveValue(correctDistribution?'12.34':'1.23');
    await expect(page.getByLabel('Why was this a personal withdrawal?',{exact:true})).toHaveValue('Synthetic owner confirms this portion was for personal use');
    await page.getByRole('button',{name:'Review owner distribution',exact:true}).click();await expect(page.getByRole('heading',{name:'Review owner distribution',exact:true})).toBeFocused();
    await page.getByRole('checkbox',{name:'I confirm this was for my personal use and the amount is correct.',exact:true}).check();
    assert.equal(typeof classificationDropCount,'function');const beforeDropped=classificationDropCount();
    await page.getByRole('button',{name:'Record owner distribution',exact:true}).click();await expect(page.getByRole('heading',{name:'Check interrupted classification',exact:true})).toBeVisible();
    await expect(page.getByText('The result is not confirmed. Check the original classification below before recording anything else.',{exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:'Check classification result',exact:true})).toBeEnabled();
    finalCounts=await counts();assert.equal(finalCounts.events,after.events+1);assert.equal(finalCounts.movements,after.movements);assert.equal(classificationDropCount(),beforeDropped+1);
    const pending=await page.evaluate(()=>sessionStorage.getItem('crest.unclassified-resolution.pending-reference.v1'));assert(pending);for(const privateField of ['cents','evidence','reason','Synthetic owner'])assert(!pending.includes(privateField));
    await page.screenshot({path:join(directory,name+'-classification-interrupted.png'),fullPage:true});
    await page.reload();await page.getByRole('button',{name:'Load accounts',exact:true}).click();await expect(page.getByRole('heading',{name:'Check interrupted classification',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Check classification result',exact:true}).click();await expect(page.getByText('The original classification was recorded. No replacement was submitted.',{exact:true})).toBeVisible();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.unclassified-resolution.pending-reference.v1')),null);assert.deepEqual(await counts(),finalCounts);
    await page.screenshot({path:join(directory,name+'-classification-recovered.png'),fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual((await new AxeBuilder({page}).analyze()).violations.map(v=>({id:v.id,impact:v.impact})),[]);
   }
   if(correctDistribution)finalCounts=await exerciseUnclassifiedDistributionCorrection176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height,prepareAccess:prepareOwnerAccess});
   if(classifyOwnerDistribution&&!correctDistribution){assert.equal(typeof prepareExpenseAccess,'function');await prepareExpenseAccess();finalCounts=await exerciseUnclassifiedExpense176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height});}
   if(correctExpense)finalCounts=await exerciseUnclassifiedExpenseCorrection176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height,prepareAccess:prepareOwnerAccess,prepareSmallAccess:prepareCorrectionAccess});
   if(classifyBankReturn)finalCounts=await exerciseUnclassifiedBankReturn176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height});
   if(reverseBankReturn)finalCounts=await exerciseUnclassifiedBankReversal176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height,prepareAccess:prepareCorrectionAccess});
   if(classifyCapital)finalCounts=await exerciseUnclassifiedCapital176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height,prepareAccess:prepareExpenseAccess,prepareCorrectionAccess,correct:correctCapital,recognize:recognizeCapital});
   if(classifyPayable)finalCounts=await exerciseUnclassifiedPayable176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height,prepareAccess:prepareOwnerAccess,correct:correctPayable,opening:openingPayable});
   if(correctPayable)finalCounts=await exerciseUnclassifiedPayableCorrection176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height,prepareAccess:prepareCorrectionAccess,opening:openingPayable});
   if(classifyTransfer)finalCounts=await exerciseUnclassifiedTransfer176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height,prepareAccess:prepareExpenseAccess});
   if(correctTransfer)finalCounts=await exerciseUnclassifiedTransferCorrection176({page,reference,original,name,directory,counts,before:finalCounts,classificationDropCount,height,prepareAccess:prepareCorrectionAccess});
   const retained=await page.evaluate(()=>Object.fromEntries(Object.keys(sessionStorage).map(key=>[key,sessionStorage.getItem(key)])));assert(!JSON.stringify(retained).includes(reference));
   await page.reload();await expect(page.getByRole('heading',{name:'Unclassified money',exact:true})).toBeVisible();assert.deepEqual(await counts(),finalCounts);assert.deepEqual(errors,[]);
   const reportProof=verifyReports?await verifyReports({page,name,directory,counts,height}):null;
   results.push({...reportProof,engine:name,viewport:{width,height},actualProductComponent:true,genuineMfaAndHttp:true,reviewBeforeSave:true,keyboardReturnToDetails:true,returnPreservesDraft:true,newFinancialEvents:1,newMoneyMovements:1,...(reverseBankReturn?{confirmedBankReversalDebits:1,bankReversalSignedAmountVerified:true,bankReversalLostReplyAndReloadRecovered:true}:{}),...(correctTransfer?{transferCorrectionEvents:1,onlyUnreceivedPrincipalCorrected:true,transferCorrectionHasNoMoneyOrFee:true,transferCorrectionLostReplyAndReloadRecovered:true}:{}),...(correctPayable?{payableCorrectionEvents:1,fullyPaidBillReopened:!openingPayable,...(openingPayable?{openingPayableBalanceRestored:true}:{}),correctionDoesNotRepeatCashOrExpense:true,payableCorrectionLostReplyAndReloadRecovered:true}:{}),...(correctExpense?{expenseCorrectionEvents:name==='webkit'?2:1,originalCostCategoryTaxAndVendorPreserved:true,expenseCorrectionLostReplyAndReloadRecovered:true}:{}),...(correctDistribution?{ownerDistributionCorrectionEvents:1,fullyClassifiedCorrectionAvailable:true,originalOwnerAccountPreserved:true,correctionLostReplyAndReloadRecovered:true}:{}),...(classifyOwnerDistribution&&!correctDistribution?{ownerDistributionEvents:1,businessExpenseEvents:correctExpense&&name==='webkit'?2:1,purchaseTaxInsideGross:true,classificationDoesNotRepeatWithdrawal:true,classificationLostReplyAndReloadRecovered:true,classificationOpaqueReferenceOnly:true}:{}),...(classifyBankReturn?{bankReturnEvents:1,confirmedIncomingBankReturnMovements:1,bankReturnLostReplyAndReloadRecovered:true}:{}),...(classifyCapital?{equipmentAndPrepaidEvents:recognizeCapital?1:correctCapital&&name==='webkit'?3:2,capitalDoesNotRepeatPayment:true,capitalLostReplyAndReloadRecovered:true,capitalEvidenceAndPolicyRetained:true,noAutomaticDepreciationOrRelease:true,...(recognizeCapital?{manualRecognitionEvents:2,reviewedRecognitionAndExactCorrection:true,recognitionOpaqueReferenceOnly:true,recognitionLostReplyAndReloadRecovered:true,recognitionHasNoMoneyMovement:true}:{})}:{}),...(classifyPayable?{vendorBillApplicationEvents:1,payableDoesNotRepeatPayment:true,payableOverpaymentRefused:true,payableLostReplyAndReloadRecovered:true}:{}),...(classifyTransfer?{transferIdentificationEvents:1,noRepeatedWithdrawalOrInferredArrival:true,transferLostReplyAndReloadRecovered:true}:{}),...(correctCapital?{equipmentAndPrepaidCorrectionEvents:name==='webkit'?3:2,originalPolicyAndCostPreserved:true,correctionLostReplyAndReloadRecovered:true}:{}),directoryAndClassificationHistory:true,reloadDoesNotRepeatSave:true,horizontalOverflow:false,axeViolations:0,fullApplicationComposition:false});
   await context.close();
  }catch(error){console.log(JSON.stringify({browserFailureStage:classifyBankReturn?'bank-return':'existing-classification',engine:name,responses:observations.responses.slice(-12),errors:observations.errors}));throw error;}finally{await browser.close();}
 }
 return results;
}
