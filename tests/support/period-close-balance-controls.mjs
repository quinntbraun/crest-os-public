// Held balance collector: actual restricted opening commands, synthetic data only.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {command} from './invoice-outstanding-fixture.mjs';
import {seedPostedOpeningRecovery} from './posted-opening-recovery-fixture.mjs';
import {parsePeriodCloseBalanceControls,balanceControlRequirements} from '../../src/bookkeeping/period-close-balance-contract.ts';
import {parsePeriodClosePhysicalCounts,parsePeriodClosePhysicalCountHistory} from '../../src/bookkeeping/period-close-saved-count-contract.ts';
import {savePeriodClosePhysicalCount,recoverPeriodClosePhysicalCount} from '../../src/bookkeeping/period-close-count-command.ts';
import {parsePeriodCloseCountOutcome} from '../../src/bookkeeping/period-close-count-command-contract.ts';
import {readPeriodCloseWorkspace} from '../../src/bookkeeping/period-close-workspace.ts';
async function transaction(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exercisePeriodCloseBalanceControls({sandbox,admin,web,finance,owner,seed}){
 await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/20270408180000_period_close_balance_controls.sql',import.meta.url),'utf8'));
 const run=(name,args)=>transaction(finance,()=>command(finance,name,args));
 const setup=await run('read_fictional_invoice_setup',[...owner.auth(),'2026-06-15']);
 const empty=await run('read_fictional_period_close_balance_controls',[...owner.auth(),setup.period.id,setup.period.generation]);
 assert.equal(empty.rows.length,0,'bank-only opening must not fabricate other stock');
 await assert.rejects(run('read_fictional_period_close_balance_controls',[...owner.auth(),setup.period.id,'2']),{code:'40001'});
 await assert.rejects(run('read_fictional_period_close_balance_controls',[...owner.auth(),randomUUID(),'0']),{code:'42501'});
 await assert.rejects(transaction(web,()=>command(web,'read_fictional_period_close_balance_controls',[...owner.auth(),setup.period.id,'0'])),{code:'42501'});
 // This second principal is a disposable SQL authority fixture, not provider MFA.
 const stockOwner=await seed();await seedPostedOpeningRecovery({admin,web,finance,owner:stockOwner});
 const stockSetup=await run('read_fictional_invoice_setup',[...stockOwner.auth(),'2026-06-15']),p=stockSetup.period;
 const binding={businessId:stockOwner.business,periodId:p.id,generation:p.generation,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone,state:p.state};
 const wire=await run('read_fictional_period_close_balance_controls',[...stockOwner.auth(),p.id,p.generation]);
 const parsed=parsePeriodCloseBalanceControls(wire,binding);assert.equal(parsed.rows.length,12);
 assert.deepEqual(new Set(parsed.rows.map(row=>row.requirement)),new Set(balanceControlRequirements));
 assert(parsed.rows.every(row=>row.sourceState==='matched'||row.sourceState==='kernel_verified'));
 assert(parsed.rows.every(row=>row.evidenceRequired));assert(parsed.groups.every(row=>row.state==='needs_review'));
 assert(parsed.rows.some(row=>row.controlKind==='accumulated_depreciation'&&row.normalSide==='credit'));
 assert(parsed.rows.some(row=>row.controlKind==='debt'&&BigInt(row.bookCents)<0n));
 for(const mutate of[value=>{const row=value.rows.find(row=>row.controlKind!=='tax_payable');assert(row);row.openingCents=(BigInt(row.openingCents)+1n).toString();},value=>{value.physicalEvidenceVerified=true;},value=>{value.businessId=owner.business;}]){const changed=structuredClone(wire);mutate(changed);assert.throws(()=>parsePeriodCloseBalanceControls(changed,binding));}
 const review=await transaction(finance,()=>readPeriodCloseWorkspace(async(sql,values)=>(await finance.query(sql,values)).rows[0].result,stockOwner.auth(),stockOwner.business,'2026-06-15',{balances:(id,generation)=>command(finance,'read_fictional_period_close_balance_controls',[...stockOwner.auth(),id,generation])}));
 assert.equal(review.state,'needs_review');assert.equal(review.lockAuthorized,false);assert.equal(review.completeBooks,false);
 for(const requirement of balanceControlRequirements)assert.equal(review.basis.checks.find(row=>row.requirement===requirement).state,'needs_review');
 assert.equal(review.basis.checks.find(row=>row.requirement==='source_inventory').state,'unavailable');

 if(process.env.CREST_TEST_PERIOD_CLOSE_COUNTS==='1'){
  await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/20270409180000_period_close_physical_counts.sql',import.meta.url),'utf8'));
  const evidence={reference:'Synthetic witnessed count only',sha256:'f'.repeat(64)},cash=parsed.rows.find(row=>row.controlKind==='cash'),checks=parsed.rows.find(row=>row.controlKind==='checks');assert(cash);assert(checks);
  const base=account=>({schemaVersion:1,businessId:stockOwner.business,periodId:p.id,periodGeneration:p.generation,accountId:account.accountId,sourceSha256:parsed.sourceSha256,asOfOn:parsed.asOfOn,observedAt:'2026-06-30T12:00:00.000000Z',reason:'Synthetic period-end evidence',evidence});
  const cashBody={...base(cash),detail:{kind:'cash_count',locations:[{itemId:randomUUID(),location:'Synthetic locked cash box',amountCents:(BigInt(cash.bookCents)-1n).toString()}]}};
  const operation=randomUUID(),save=async(op,revision,body)=>{try{return await run('save_fictional_period_close_physical_count',[...stockOwner.auth(),stockOwner.epoch,op,revision,body]);}catch(error){if(error.code==='22P02')error.message+=' '+JSON.stringify({detail:error.detail,where:error.where});throw error;}};
  const before=(await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[stockOwner.business])).rows[0].n;
  const difference=await save(operation,'0',cashBody);assert.equal(difference.state,'committed');assert.equal(difference.receipt.differenceCents,'-1');assert.equal(difference.receipt.reviewState,'needs_review');
  assert.deepEqual(await save(operation,'0',cashBody),difference);
  assert.deepEqual(await run('lookup_fictional_period_close_physical_count',[...stockOwner.auth(),stockOwner.epoch,operation,stockOwner.epoch]),difference);
  assert.equal((await save(operation,'0',{...cashBody,reason:'Changed original payload'})).state,'conflict');
  await assert.rejects(save(randomUUID(),'0',cashBody),{code:'40001'});
  const matchedBody=structuredClone(cashBody);matchedBody.detail.locations[0].amountCents=cash.bookCents;
  const matched=await save(randomUUID(),'1',matchedBody);assert.equal(matched.receipt.reviewState,'review_ready');assert.equal(matched.receipt.revision,'2');assert.equal(matched.receipt.lockPerformed,false);
  await assert.rejects(save(randomUUID(),'2',{...matchedBody,sourceSha256:'0'.repeat(64)}),{code:'40001'});
  const checkBody={...base(checks),detail:{kind:'check_inventory',checks:[{itemId:randomUUID(),sourceNamespace:'synthetic.checks',externalId:'COUNTED-CHECK',payer:'Synthetic payer',receivedOn:'2026-06-29',datedOn:'2026-06-29',amountCents:checks.bookCents,evidence}]}};
  const checkCount=await save(randomUUID(),'0',checkBody);assert.equal(checkCount.receipt.reviewState,'review_ready');
  const postdated=structuredClone(checkBody);postdated.detail.checks[0].datedOn='2026-07-02';assert.equal((await save(randomUUID(),'1',postdated)).receipt.reviewState,'needs_review');
  await assert.rejects(transaction(web,()=>command(web,'save_fictional_period_close_physical_count',[...stockOwner.auth(),stockOwner.epoch,randomUUID(),'2',matchedBody])),{code:'42501'});
  await assert.rejects(transaction(admin,()=>admin.query('DELETE FROM crest.period_close_physical_counts WHERE business_id=$1',[stockOwner.business])));
  await assert.rejects(transaction(admin,()=>admin.query('INSERT INTO crest.period_close_cash_count_locations(business_id,count_id,sequence,item_id,location,amount_cents) VALUES($1,$2,2,$3,$4,1)',[stockOwner.business,matched.receipt.countId,randomUUID(),'Synthetic forbidden late item'])),{code:'23514'});
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.period_close_physical_counts WHERE business_id=$1',[stockOwner.business])).rows[0].n,4);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[stockOwner.business])).rows[0].n,before);

  if(process.env.CREST_TEST_PERIOD_CLOSE_COUNT_READS==='1'){
   await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/20270410180000_period_close_physical_count_reads.sql',import.meta.url),'utf8'));
   const readCounts=()=>run('read_fictional_period_close_physical_counts',[...stockOwner.auth(),p.id,p.generation]);
   const currentWire=await readCounts(),current=parsePeriodClosePhysicalCounts(currentWire,parsed);
   assert.equal(current.rows.length,2);assert.equal(current.physicalEvidenceReviewed,false);assert(current.unresolvedAccountIds.includes(checks.accountId));assert(current.verifiedAccountIds.includes(cash.accountId));
   const staleContext={...parsed,sourceSha256:'0'.repeat(64)};const staleWire={...currentWire,sourceSha256:'0'.repeat(64),rows:currentWire.rows.map(row=>({...row,sourceCurrent:false}))};assert.equal(parsePeriodClosePhysicalCounts(staleWire,staleContext).physicalEvidenceReviewed,false);
   const firstRequest={accountId:cash.accountId,beforeRevision:null,pageSize:1};
   const firstWire=await run('read_fictional_period_close_physical_count_history',[...stockOwner.auth(),p.id,p.generation,cash.accountId,null,1]);
   const first=parsePeriodClosePhysicalCountHistory(firstWire,parsed,firstRequest);assert.equal(first.rows[0].receipt.revision,'2');assert.equal(first.hasMore,true);
   const nextRequest={accountId:cash.accountId,beforeRevision:first.nextBeforeRevision,pageSize:1,latestRevision:first.latestRevision};
   const nextWire=await run('read_fictional_period_close_physical_count_history',[...stockOwner.auth(),p.id,p.generation,cash.accountId,nextRequest.beforeRevision,1]);
   const next=parsePeriodClosePhysicalCountHistory(nextWire,parsed,nextRequest);assert.equal(next.rows[0].receipt.differenceCents,'-1');assert.equal(next.hasMore,false);
   const callbacks={balances:(id,generation)=>command(finance,'read_fictional_period_close_balance_controls',[...stockOwner.auth(),id,generation]),physicalCounts:(id,generation)=>command(finance,'read_fictional_period_close_physical_counts',[...stockOwner.auth(),id,generation])};
   const workspace=()=>transaction(finance,()=>readPeriodCloseWorkspace(async(sql,values)=>(await finance.query(sql,values)).rows[0].result,stockOwner.auth(),stockOwner.business,'2026-06-15',callbacks));
   const unresolved=await workspace();assert.equal(unresolved.basis.checks.find(row=>row.requirement==='cash_and_checks').state,'needs_review');
   const final=await save(randomUUID(),'2',checkBody);assert.equal(final.receipt.reviewState,'review_ready');
   const complete=await workspace();assert.equal(complete.basis.checks.find(row=>row.requirement==='cash_and_checks').state,'verified');assert.equal(complete.state,'needs_review');assert.equal(complete.lockAuthorized,false);assert.equal(complete.basis.checks.find(row=>row.requirement==='owner_custody').state,'needs_review');
   assert.notEqual(complete.reviewSha256,unresolved.reviewSha256);
   await assert.rejects(transaction(web,()=>command(web,'read_fictional_period_close_physical_counts',[...stockOwner.auth(),p.id,p.generation])),{code:'42501'});
   await assert.rejects(run('read_fictional_period_close_physical_count_history',[...stockOwner.auth(),p.id,p.generation,randomUUID(),null,1]),{code:'42501'});
   for(const change of[value=>{value.rows[0].sourceCurrent=false;},value=>{value.rows[0].receipt.countedCents='1';},value=>{value.rows[0].detail={kind:'cash_count',locations:[]};}]){const changed=structuredClone(currentWire);change(changed);assert.throws(()=>parsePeriodClosePhysicalCounts(changed,parsed));}

   await run('save_finance_account',[...stockOwner.auth(),stockOwner.epoch,randomUUID(),1,cash.accountId,'1',{identity:null,name:'Synthetic cash source review changed',active:true,reason:'Synthetic retained source change invalidates old count basis'}]);
   const changedInventory=parsePeriodCloseBalanceControls(await run('read_fictional_period_close_balance_controls',[...stockOwner.auth(),p.id,p.generation]),binding);
   assert.notEqual(changedInventory.sourceSha256,parsed.sourceSha256);
   const staleActual=parsePeriodClosePhysicalCounts(await readCounts(),changedInventory);assert.equal(staleActual.physicalEvidenceReviewed,false);assert.equal(staleActual.staleAccountIds.length,2);
   const staleWorkspace=await workspace();assert.equal(staleWorkspace.basis.checks.find(row=>row.requirement==='cash_and_checks').state,'needs_review');
   if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-count-reads.json'),JSON.stringify({held:true,registered:false,actualRestrictedReaders:true,latestUnresolvedSupersedesMatching:true,historyPages:2,originalDiscrepancyPreserved:true,typedStaleProofCannotClear:true,actualRecordedSourceChangeInvalidatesCounts:true,physicalGroupVerifiedOnlyAfterBothLatestMatching:true,otherControlsRemainUnresolved:true,webAndForeignAccountRefused:true,lockPerformed:false},null,2)+'\n');
  }

  if(process.env.CREST_TEST_PERIOD_CLOSE_COUNT_RETIREMENT==='1'){
   await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/20270411180000_period_close_count_retirement.sql',import.meta.url),'utf8'));
   const missing=randomUUID(),oldEpoch=randomUUID(),lookup=(op,epoch=stockOwner.epoch)=>run('lookup_fictional_period_close_physical_count',[...stockOwner.auth(),stockOwner.epoch,op,epoch]);
   const retire=(op,epoch=stockOwner.epoch,account=cash.accountId)=>run('retire_fictional_period_close_physical_count',[...stockOwner.auth(),stockOwner.epoch,op,epoch,p.id,account,'Synthetic explicit retirement before replacement']);
   assert.equal((await lookup(missing)).state,'absent');assert.equal((await lookup(missing,oldEpoch)).state,'review_required');
   const retired=await retire(missing);assert.equal(retired.state,'retired');assert.equal(retired.receipt.operationId,missing);assert.deepEqual(await retire(missing),retired);assert.deepEqual(await lookup(missing),retired);
   assert.equal((await save(missing,'2',matchedBody)).state,'conflict','delayed original cannot revive a retired operation');
   assert.equal((await retire(missing,stockOwner.epoch,checks.accountId)).state,'conflict');assert.equal((await lookup(missing,oldEpoch)).state,'conflict');
   assert.deepEqual(await retire(operation),difference,'retirement must recover an already committed count instead of removing it');
   const oldOperation=randomUUID(),oldRetirement=await retire(oldOperation,oldEpoch);assert.equal(oldRetirement.state,'retired');assert.deepEqual(await lookup(oldOperation,oldEpoch),oldRetirement);
   assert.equal((await save(oldOperation,'2',matchedBody)).state,'conflict');
   await assert.rejects(retire(randomUUID(),stockOwner.epoch,randomUUID()),{code:'42501'});
   await assert.rejects(transaction(web,()=>command(web,'retire_fictional_period_close_physical_count',[...stockOwner.auth(),stockOwner.epoch,randomUUID(),stockOwner.epoch,p.id,cash.accountId,'Synthetic denied retirement'])),{code:'42501'});

   if(process.env.CREST_TEST_PERIOD_CLOSE_COUNT_APPLICATION==='1'){
    const query=async(sql,values)=>(await finance.query(sql,values)).rows[0].result;
    const current=await run('read_fictional_period_close_balance_controls',[...stockOwner.auth(),p.id,p.generation]);
    const applicationBody={...matchedBody,sourceSha256:current.sourceSha256},applicationOperation={operationId:randomUUID(),recoveryEpoch:stockOwner.epoch,periodId:p.id,accountId:cash.accountId};
    const application=await transaction(finance,()=>savePeriodClosePhysicalCount(query,stockOwner.auth(),stockOwner.business,stockOwner.epoch,{operation:applicationOperation,expectedRevision:'2',count:applicationBody}));
    assert.equal(application.state,'committed');assert.equal(application.receipt.operationId,applicationOperation.operationId);assert.equal(application.receipt.recoveryEpoch,stockOwner.epoch);assert.equal(application.receipt.revision,'3');
    assert.deepEqual(await transaction(finance,()=>recoverPeriodClosePhysicalCount(query,stockOwner.auth(),stockOwner.business,stockOwner.epoch,applicationOperation)),application);
    const cancelledOperation={...applicationOperation,operationId:randomUUID()};
    const cancelled=await transaction(finance,()=>recoverPeriodClosePhysicalCount(query,stockOwner.auth(),stockOwner.business,stockOwner.epoch,cancelledOperation,'Synthetic application cancellation'));
    assert.equal(cancelled.state,'retired');assert.deepEqual(await transaction(finance,()=>recoverPeriodClosePhysicalCount(query,stockOwner.auth(),stockOwner.business,stockOwner.epoch,cancelledOperation)),cancelled);
    assert.equal((await transaction(finance,()=>savePeriodClosePhysicalCount(query,stockOwner.auth(),stockOwner.business,stockOwner.epoch,{operation:cancelledOperation,expectedRevision:'3',count:applicationBody}))).state,'conflict');
    const changed=structuredClone(application);changed.receipt.operationId=randomUUID();assert.throws(()=>parsePeriodCloseCountOutcome(changed,stockOwner.business,applicationOperation,stockOwner.epoch,'lookup'));
    if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-count-application.json'),JSON.stringify({held:true,registered:false,realApplicationQueryHelpers:true,actualSaveAndOriginalRecovery:true,receiptBindsOperationAndEpoch:true,actualRetirementAndLateSaveRefusal:true,changedOriginalReceiptRefused:true,lockPerformed:false},null,2)+'\n');
   }
   if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-count-retirement.json'),JSON.stringify({held:true,registered:false,actualRestrictedCommands:true,absentNotRetired:true,originalEpochReviewed:true,retirementReplayAndLookup:true,delayedSaveRefused:true,committedOriginalRecovered:true,wrongReferenceAndWebRefused:true,noCountsRemoved:true,lockPerformed:false},null,2)+'\n');
  }
  if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-physical-counts.json'),JSON.stringify({held:true,registered:false,actualRestrictedCommands:true,retainedCounts:4,differencePreserved:true,matchedRevisionRetainsOriginal:true,postdatedReviewRequired:true,originalReplayAndLookup:true,changedOperationAndSourceRefused:true,typedLateItemAndDeletionRefused:true,noFinancialEventsAdded:true,lockPerformed:false},null,2)+'\n');
 }
 if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-balance-controls.json'),JSON.stringify({held:true,registered:false,actualRestrictedOpeningCommands:true,stockPrincipalAuthority:'disposable SQL fixture; not genuine MFA',originalPrincipalGenuineMfa:true,nonzeroBalanceAccounts:parsed.rows.length,groups:parsed.groups.map(row=>({requirement:row.requirement,state:row.state})),missingEvidenceNotWaived:true,staleForeignAndWebRefused:true,lockPerformed:false},null,2)+'\n');
}
