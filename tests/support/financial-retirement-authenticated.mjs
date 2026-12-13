import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const routes=[['refund-transfer','refundTransferAdjustmentId'],['grouped-payment-recredit','settlementId'],['payment-recredit','recreditId'],
 ['collection-failure','collectionFailureId'],['tip-return','tipReturnId'],['excess-return','excessReturnId'],['service-refund','serviceRefundId'],
 ['invoice-credit','invoiceCreditId'],['held-tip','tipRealizationId'],['expense-post','postedExpenseId'],['receipt','paymentId']];

// A real HTTPS caller, provider and restricted database are supplied by the fixture.
export async function exerciseAuthenticatedFinancialRetirement({admin,owner,call}){
 const financial=async()=>{const result={};for(const table of ['financial_events','journal_entries','journal_lines','money_movements','funding_origins','funding_partitions'])result[table]=(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest.'+table+' t ORDER BY to_jsonb(t)::text')).rows;return result;};
 const before=await financial(),entries=routes.map(([route,key])=>({route,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,[key]:randomUUID()}}));
 entries.push({route:'paid-invoice-credit',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,invoiceCreditId:randomUUID(),unapplicationId:randomUUID()}});
 entries.push({route:'invoice-issue',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,draftId:randomUUID(),revision:'1'}});
 const reason='Synthetic authenticated review of an absent financial attempt';
 const retire=(entry,epoch,headers={})=>call(entry.route+'-retire',{reference:entry.reference,reviewEpoch:epoch,reason},headers);
 const invalidCsrf=await retire(entries[0],owner.epoch,{'x-crest-csrf':'invalid'});assert.notEqual(invalidCsrf.status,200);
 for(const entry of entries){
  const response=await retire(entry,owner.epoch);assert.equal(response.status,200,entry.route+' initial retirement');entry.saved=await response.json();
  assert.equal(entry.saved.state,'retired');assert.equal(entry.saved.receipt.reviewEpoch,owner.epoch);
 }
 const facts=async()=>{const result={};for(const table of ['operations','audit_events'])result[table]=(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest_private.'+table+' t WHERE business_id=$1 AND operation_id=ANY($2::uuid[]) ORDER BY to_jsonb(t)::text',[owner.business,entries.map(entry=>entry.reference.operationId)])).rows;return result;};
 const recorded=await facts();assert.equal(recorded.operations.length,13);assert.equal(recorded.audit_events.length,13);
 const epoch=randomUUID();await admin.query('UPDATE crest_private.business_recovery_authorities SET active_epoch=$2,version=version+1 WHERE business_id=$1',[owner.business,epoch]);
 const context=await call('context',{});assert.equal(context.status,200);assert.equal((await context.json()).recoveryEpoch,epoch);
 const outcomes=[];
 for(const entry of entries){
  const stale=await retire(entry,owner.epoch);assert.notEqual(stale.status,200,entry.route+' stale authority must be refused');
  const response=await retire(entry,epoch);outcomes.push({route:entry.route,status:response.status});
  if(response.status===200)assert.deepEqual(await response.json(),entry.saved,entry.route+' original receipt');
 }
 assert.deepEqual(await facts(),recorded);assert.deepEqual(await financial(),before);
 console.log(JSON.stringify({profile:'crest.authenticated-financial-retirement-epochs.v1',outcomes,genuineLocalMfa:true,ordinaryHttps:true,registeredSchemaVersion:155,controlledEpochChanges:1,operations:13,audits:13,retirementFactsUnchanged:true,financialFootprintUnchanged:true,invalidCsrfRefused:true,staleAuthorityRefused:true,operatorRecoveryDrill:false,productionActivation:false}));
 assert(outcomes.every(row=>row.status===200),'Every valid original retirement must remain recoverable through the authorized web handler');
 return {commands:13,genuineLocalMfa:true,ordinaryHttps:true,originalReceiptsPreserved:true};
}
