import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
export async function exerciseAuthenticatedStatementReconciliation({admin,owner,call}){
 const eventCount=async()=> (await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n;
 const before=await eventCount(),bank=(await admin.query("SELECT channel_id::text AS id,version::text FROM crest.money_channel_versions WHERE business_id=$1 AND ownership_scope='dedicated_business' AND kind='bank' ORDER BY version DESC LIMIT 1",[owner.business])).rows[0];assert(bank);
 const rows=[{id:randomUUID(),statementOn:'2026-06-02',signedCents:'300'},{id:randomUUID(),statementOn:'2026-06-03',signedCents:'-100'}];
 const reference={operationId:randomUUID(),recoveryEpoch:owner.epoch,statementId:randomUUID()};
 const draft={channelId:bank.id,channelVersion:bank.version,startsOn:'2026-06-01',endsOn:'2026-06-30',openingCents:'9800',closingCents:'10000',fileSha256:'b'.repeat(64),dateConvention:'Synthetic bank posting dates',completenessEvidence:'Synthetic complete June business statement reviewed',rows};
 const stage=await call('statement-staging-save',{reference,draft});assert.equal(stage.status,200);const staged=await stage.json();assert.equal(staged.state,'committed');
 const lookup=await call('statement-staging-lookup',{reference});assert.equal(lookup.status,200);assert.deepEqual(await lookup.json(),staged);
 const replay=await call('statement-staging-save',{reference,draft});assert.equal(replay.status,200);assert.deepEqual(await replay.json(),staged);
 const duplicate=await call('statement-staging-save',{reference:{...reference,operationId:randomUUID(),statementId:randomUUID()},draft});assert.equal(duplicate.status,409);assert.deepEqual(await duplicate.json(),{error:'STATEMENT_IMPORT_FILE_ALREADY_RETAINED'});
 const snapshot=await call('statement-match-review',{statementId:reference.statementId,fromOn:'2026-06-01'});assert.equal(snapshot.status,200);assert.equal((await snapshot.json()).statementDifferenceCents,'0');
 const matchDraft={statementId:reference.statementId,recoveryEpoch:owner.epoch,operationId:randomUUID(),expectedRevision:'0',reason:'Synthetic opening timing sources require explicit separate allocation',allocations:[],movementFromOn:'2026-06-01'};
 const saved=await call('statement-match-draft-save',{draft:matchDraft});assert.equal(saved.status,200);const savedDraft=await saved.json();assert.equal(savedDraft.state,'committed');assert.equal(savedDraft.receipt.revision,'1');
 const savedReplay=await call('statement-match-draft-save',{draft:matchDraft});assert.equal(savedReplay.status,200);assert.deepEqual(await savedReplay.json(),savedDraft);
 const readDraft=await call('statement-match-draft-read',{statementId:reference.statementId,revision:null});assert.equal(readDraft.status,200);assert.deepEqual((await readDraft.json()).draft,savedDraft.receipt);
 const review={statementId:reference.statementId,draftRevision:'1',previousReconciliationId:null,openingAllocations:[
  {statementRowId:rows[0].id,reference:'Synthetic opening uncleared deposit',sha256:'a'.repeat(64),signedCents:'300'},
  {statementRowId:rows[1].id,reference:'Synthetic opening uncleared withdrawal',sha256:'a'.repeat(64),signedCents:'-100'}
 ],timingEvidence:[]};
 const reviewed=await call('statement-reconciliation-review',{review});assert.equal(reviewed.status,200);const plan=await reviewed.json();assert.equal(plan.readyForApprovalReview,true);assert.equal(plan.bookDifferenceCents,'0');assert.equal(plan.bookCents,'10000');
 const approval={reference:{operationId:randomUUID(),reconciliationId:randomUUID(),statementId:reference.statementId,recoveryEpoch:owner.epoch},review,expectedGeneration:'0',planSha256:plan.planSha256,reason:'Synthetic complete dedicated bank statement approval'};
 const stale=await call('statement-reconciliation-approve',{approval:{...approval,reference:{...approval.reference,operationId:randomUUID(),reconciliationId:randomUUID()},planSha256:'0'.repeat(64)}});assert.equal(stale.status,409);assert.deepEqual(await stale.json(),{error:'STATEMENT_RECONCILIATION_PLAN_CHANGED'});
 const absent=await call('statement-reconciliation-current',{statementId:reference.statementId});assert.equal(absent.status,200);assert.deepEqual(await absent.json(),{state:'absent'});
 const approved=await call('statement-reconciliation-approve',{approval});assert.equal(approved.status,200);const receipt=await approved.json();assert.equal(receipt.state,'committed');assert.equal(receipt.receipt.planSha256,plan.planSha256);
 const original=await call('statement-reconciliation-lookup',{reference:approval.reference});assert.equal(original.status,200);assert.deepEqual(await original.json(),receipt);
 const approvedReplay=await call('statement-reconciliation-approve',{approval});assert.equal(approvedReplay.status,200);assert.deepEqual(await approvedReplay.json(),receipt);
 const current=await call('statement-reconciliation-current',{statementId:reference.statementId});assert.equal(current.status,200);assert.equal((await current.json()).state,'current');
 assert.equal(await eventCount(),before);
 return {statementId:reference.statementId,proof:{genuineStatementStaging:true,duplicateStatementFileRefused:true,genuineStatementDraftReplay:true,staleReconciliationPlanRefused:true,genuineInitialStatementReconciliationApproval:true,originalReconciliationLookupReplay:true,reconciliationCurrentVerified:true,openingTimingSourcesClearedExactly:true,reconciliationAddedFinancialEvents:false}};
}

