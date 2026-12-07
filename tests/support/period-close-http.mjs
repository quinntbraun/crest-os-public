// Actual normal HTTP routes with the parent's genuine local provider/MFA session.
// No disposable SQL authority is substituted for this owner journey.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function exercisePeriodCloseHttp({admin,owner,run,financeRequest}){
 assert.equal((await financeRequest('context',{})).headers.get('X-Crest-Period-Close-Controls'),'1');
 const auth=()=>[...owner.auth(),owner.epoch],cash=randomUUID(),channel=randomUUID();
 await run('save_finance_account',[...auth(),randomUUID(),1,cash,'0',{identity:{code:'1010',accountType:'asset',normalSide:'debit',controlKind:'cash',reportRole:'money'},name:'Synthetic HTTP counted cash',active:true,reason:null}]);
 await run('save_money_channel',[...auth(),randomUUID(),channel,'0',{identity:{accountId:cash,kind:'cash',ownershipScope:'physical_business_cash',providerNamespace:null,maskedSuffix:null},label:'Synthetic cash box',effectiveFrom:'2026-06-01',ownershipEvidence:'Synthetic physical ownership',openingState:'verified_zero',openingOn:'2026-06-01',openingCents:'0',openingEvidence:'Synthetic empty new cash box',active:true,reason:'Synthetic zero cash evidence'}]);
 const workspace=async()=>{const response=await financeRequest('period-close-workspace',{requestedOn:'2026-06-15'});assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);const value=await response.json();assert.equal(value.state,'review');assert.equal(value.lockPerformed,false);return value;};
 const before=await workspace(),account=before.balances.rows.find(row=>row.accountId===cash);assert(account);assert.equal(account.bookCents,'0');assert.equal(before.review.basis.checks.find(row=>row.requirement==='cash_and_checks').state,'needs_review');
 const operation={operationId:randomUUID(),recoveryEpoch:owner.epoch,periodId:before.period.id,accountId:cash};
 const save={operation,expectedRevision:'0',count:{schemaVersion:1,businessId:owner.business,periodId:before.period.id,periodGeneration:before.period.generation,accountId:cash,sourceSha256:before.balances.sourceSha256,asOfOn:'2026-06-30',observedAt:'2026-06-30T12:00:00.000000Z',reason:"Synthetic witnessed empty cash box · café \"quoted\" \\N counted",evidence:{reference:'Synthetic original count sheet',sha256:'e'.repeat(64)},detail:{kind:'cash_count',locations:[{itemId:randomUUID(),location:'Synthetic cash box',amountCents:'0'}]}}};
 const denied=await financeRequest('period-close-count-save',{reviewEpoch:owner.epoch,save},{'x-crest-csrf':''});assert.equal(denied.status,400);
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.period_close_physical_counts WHERE business_id=$1',[owner.business])).rows[0].n,0);
 const savedResponse=await financeRequest('period-close-count-save',{reviewEpoch:owner.epoch,save});assert.equal(savedResponse.status,200);const saved=await savedResponse.json();assert.equal(saved.state,'committed');assert.equal(saved.receipt.operationId,operation.operationId);assert.equal(saved.receipt.reviewState,'review_ready');
 const recovered=await financeRequest('period-close-count-lookup',{reviewEpoch:owner.epoch,operation});assert.equal(recovered.status,200);assert.deepEqual(await recovered.json(),saved);
 const after=await workspace();assert.equal(after.physicalCounts.physicalEvidenceReviewed,true);assert.equal(after.review.basis.checks.find(row=>row.requirement==='cash_and_checks').state,'verified');assert.equal(after.review.lockAuthorized,false);assert.equal(after.review.state,'needs_review');
 const history=await financeRequest('period-close-count-history',{requestedOn:'2026-06-15',periodId:before.period.id,periodGeneration:before.period.generation,accountId:cash,beforeRevision:null,pageSize:10,latestRevision:null});assert.equal(history.status,200);assert.equal((await history.json()).rows[0].receipt.countId,saved.receipt.countId);
 const interrupted={...operation,operationId:randomUUID()};const retired=await financeRequest('period-close-count-retire',{reviewEpoch:owner.epoch,operation:interrupted,reason:'Synthetic explicit replacement decision'});assert.equal(retired.status,200);assert.equal((await retired.json()).state,'retired');
 const late=await financeRequest('period-close-count-save',{reviewEpoch:owner.epoch,save:{...save,operation:interrupted,expectedRevision:'1'}});assert.equal(late.status,409);assert.equal((await late.json()).state,'conflict');
 const stale=await financeRequest('period-close-count-save',{reviewEpoch:owner.epoch,save:{...save,operation:{...operation,operationId:randomUUID()},expectedRevision:'1',count:{...save.count,sourceSha256:'0'.repeat(64)}}});assert.equal(stale.status,409);
 const olderRevision=await financeRequest('period-close-count-save',{reviewEpoch:owner.epoch,save:{...save,operation:{...operation,operationId:randomUUID()},expectedRevision:'0'}});assert.equal(olderRevision.status,409);assert.equal((await olderRevision.json()).error,'PERIOD_CLOSE_COUNT_REVISION_CONFLICT');
 // Changing runtime access must withdraw availability on the same running server.
 const signature='crest_commands.read_fictional_period_close_balance_controls(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)';
 await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_web');try{assert.equal((await financeRequest('period-close-workspace',{requestedOn:'2026-06-15'})).status,404);}finally{await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_web');}
 assert.equal((await financeRequest('period-close-workspace',{requestedOn:'2026-06-15'})).status,200);
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.period_close_physical_counts WHERE business_id=$1',[owner.business])).rows[0].n,1);

 if(process.env.CREST_TEST_PERIOD_CLOSE_LIVE_BROWSER==='1'){
  const checkAccount=randomUUID();await run('save_finance_account',[...auth(),randomUUID(),1,checkAccount,'0',{identity:{code:'1020',accountType:'asset',normalSide:'debit',controlKind:'checks',reportRole:'money'},name:'Synthetic browser checks',active:true,reason:null}]);
  await run('save_money_channel',[...auth(),randomUUID(),randomUUID(),'0',{identity:{accountId:checkAccount,kind:'checks',ownershipScope:'check_custody',providerNamespace:null,maskedSuffix:null},label:'Synthetic check custody',effectiveFrom:'2026-06-01',ownershipEvidence:'Synthetic owner check custody',openingState:'verified_zero',openingOn:'2026-06-01',openingCents:'0',openingEvidence:'Synthetic empty check custody',active:true,reason:'Synthetic typed check count browser fixture'}]);
 }
 if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-http.json'),JSON.stringify({held:true,registered:false,genuineProviderMfaHttp:true,normalServerRoutes:true,missingCsrfNoWrite:true,saveRecoveryHistory:true,onlyPhysicalGroupCleared:true,cancelledLateSaveRefused:true,staleSourceRefused:true,excessWebGrantWithdrawsAvailability:true,normalAvailabilityRestored:true,lockPerformed:false},null,2)+'\n');
}
