import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
// Real private HTTP calls: lookup works while paused; a new retirement record
// requires active posting authority and never reverses a committed payment.
export async function exerciseAuthenticatedOwnerRetirement({admin,owner,call,committed,paused=true,absentReferences}){
 const epoch=owner.epoch,reason='Synthetic fresh review confirms this original attempt was never recorded';
 const count=async()=>(await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n,before=await count();
 const common=()=>({operationId:randomUUID(),recoveryEpoch:epoch});
 const absent=absentReferences??[
  {family:'repayment',reference:{...common(),settlementId:randomUUID()}},
  {family:'capital-return',reference:{...common(),settlementId:randomUUID()}},
  {family:'funding-edit',reference:{direction:'contribution_to_obligation',reference:{...common(),correctionId:randomUUID(),obligationId:randomUUID()}}},
  {family:'funding-edit',reference:{direction:'obligation_to_contribution',reference:{...common(),correctionId:randomUUID(),contributionId:null}}},
  {family:'return-reversal',reference:{...common(),reversalId:randomUUID()}},
 ];
 for(const original of absent){
  const payload={reviewEpoch:epoch,reference:original.reference},lookup=await call('owner-money-'+original.family+'-lookup',payload);assert.equal(lookup.status,200);assert.deepEqual(await lookup.json(),{state:'absent'});
  const retired=await call('owner-money-'+original.family+'-retire',{...payload,reason});
  if(paused){assert.equal(retired.status,409);assert.deepEqual(await retired.json(),{error:'OWNER_MONEY_RECOVERY_PAUSED'});continue;}
  assert.equal(retired.status,200);const saved=await retired.json();assert.equal(saved.state,'retired');
  const repeated=await call('owner-money-'+original.family+'-retire',{...payload,reason:'Synthetic repeated review must retain the original recorded reason'});assert.equal(repeated.status,200);assert.deepEqual(await repeated.json(),saved);
  const confirmed=await call('owner-money-'+original.family+'-lookup',payload);assert.equal(confirmed.status,200);assert.deepEqual(await confirmed.json(),saved);
 }
 for(const original of committed){const result=await call('owner-money-'+original.family+'-retire',{reviewEpoch:epoch,reference:original.reference,reason});assert.equal(result.status,200);assert.deepEqual(await result.json(),original.saved);}
 assert.equal(await count(),before);
 return {absentReferences:absent,proof:{absentOriginalsRetired:paused?0:absent.length,committedOriginalsPreserved:committed.length,financialEventCountUnchanged:true,...paused?{newRetirementRefusedWhilePaused:true}:{activeRetirementPassed:true,retirementReplayPreservesOriginalReason:true}}};
}
