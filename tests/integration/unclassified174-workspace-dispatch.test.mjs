import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dispatchUnclassifiedOutflow} from '../../src/bookkeeping/unclassified-outflow-workspace.ts';
import {unclassifiedOutflowsAvailable,unclassifiedOutflowSignatures} from '../../src/bookkeeping/unclassified-outflow-capability.ts';
import {readUnclassifiedOutflowDirectory} from '../../src/bookkeeping/unclassified-outflow-directory-command.ts';
import {randomUUID} from 'node:crypto';

assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);assert.equal(process.env.CREST_TEST_UNCLASSIFIED_FORWARD,undefined);
process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');

test('current accounting dispatcher recovers and replays every retained family without a second financial event',{timeout:240000},async()=>{
 await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterWorkflow:async({admin,finance,owner})=>{
  const countsSql="SELECT (SELECT count(*)::integer FROM crest.financial_events) AS events,(SELECT count(*)::integer FROM crest.money_movements) AS movements,(SELECT count(*)::integer FROM crest.journal_entries) AS entries,(SELECT count(*)::integer FROM crest.journal_lines) AS lines,(SELECT count(*)::integer FROM crest_private.audit_events) AS audits,(SELECT count(*)::integer FROM crest_private.operations) AS operations";
  const before=(await admin.query(countsSql)).rows[0];assert.equal(before.events,51);
  async function capability(){await finance.query('BEGIN');try{return await unclassifiedOutflowsAvailable(async(sql,args)=>(await finance.query(sql,args)).rows[0].result);}finally{await finance.query('ROLLBACK');}}
  assert.equal(unclassifiedOutflowSignatures.length,18);assert.equal(await capability(),true);
  await admin.query('GRANT EXECUTE ON FUNCTION '+unclassifiedOutflowSignatures[0]+' TO crest_web');
  try{assert.equal(await capability(),false);}finally{await admin.query('REVOKE EXECUTE ON FUNCTION '+unclassifiedOutflowSignatures[0]+' FROM crest_web');}
  assert.equal(await capability(),true);
  async function directory(after){await finance.query('BEGIN');try{const result=await readUnclassifiedOutflowDirectory(async(sql,args)=>(await finance.query(sql,args)).rows[0].result,owner.auth(),owner.business,after);await finance.query('COMMIT');return result;}catch(error){await finance.query('ROLLBACK');throw error;}}
  const recorded=await directory(null);assert.equal(recorded.rows.length,2);assert.equal(recorded.hasMore,false);
  assert.equal((await directory(recorded.rows[0].itemId)).rows.length,1);assert.equal((await directory(recorded.rows[1].itemId)).rows.length,0);
  let submissions=0,recoveries=0;
  async function call(route,input){
   await finance.query('BEGIN');
   try{
    const result=await dispatchUnclassifiedOutflow(route,async(sql,args)=>(await finance.query(sql,args)).rows[0].result,owner.auth(),owner.business,owner.epoch,{reviewEpoch:owner.epoch,...input},()=>{submissions++;});
    await finance.query('COMMIT');return result;
   }catch(error){await finance.query('ROLLBACK');throw error;}
  }
  const original=(await admin.query('SELECT request FROM crest.unclassified_money_items WHERE business_id=$1 ORDER BY id LIMIT 1',[owner.business])).rows[0].request;
  const lookup=await call('unclassified-outflow-lookup',{reference:original.reference});assert.equal(lookup.state,'committed');assert.deepEqual(lookup.receipt.body,original);recoveries++;
  assert.deepEqual(await call('unclassified-outflow-save',{save:original}),lookup);
  const tables={distribution:'unclassified_owner_distribution_resolutions',expense:'unclassified_expense_resolutions',capital:'unclassified_capital_resolutions',bank_return:'unclassified_bank_returns',payable:'unclassified_payable_resolutions',transfer:'unclassified_transfer_dispatch_resolutions'};
  for(const[family,table]of Object.entries(tables)){
   const save=(await admin.query('SELECT request FROM crest.'+table+' WHERE business_id=$1 ORDER BY id LIMIT 1',[owner.business])).rows[0].request;
   const recovered=await call('unclassified-resolution-lookup',{family,save});assert.equal(recovered.state,'committed');assert.deepEqual(recovered.receipt.body,save);recoveries++;
   assert.deepEqual(await call('unclassified-resolution-save',{family,save}),recovered);
   const history=await call('unclassified-resolution-history',{itemId:save.itemId});assert.equal(history.capacity.itemId,save.itemId);assert(history.capacity.entries.length>0);
  }
  const recognition=(await admin.query('SELECT request FROM crest.capital_recognition_events WHERE business_id=$1 ORDER BY id LIMIT 1',[owner.business])).rows[0].request;
  const recovered=await call('unclassified-capital-recognition-lookup',{save:recognition});assert.equal(recovered.state,'committed');assert.deepEqual(recovered.receipt.body,recognition);recoveries++;
  assert.deepEqual(await call('unclassified-capital-recognition-save',{save:recognition}),recovered);
  const transfer=(await admin.query('SELECT transfer_id FROM crest.unclassified_transfer_dispatch_resolutions WHERE business_id=$1 ORDER BY id LIMIT 1',[owner.business])).rows[0].transfer_id;
  assert.equal((await call('unclassified-transfer-capacity',{transferId:transfer})).capacity.remainingTransitCents,'0');
  assert.equal(submissions,8);assert.equal(recoveries,8);assert.deepEqual((await admin.query(countsSql)).rows[0],before);
  for(let index=0;index<26;index++){
   const draft={...structuredClone(original),reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,itemId:randomUUID(),fundingOriginId:null},externalEvidence:{...original.externalEvidence,envelopeId:randomUUID(),identity:{namespace:'SyntheticDirectory',id:randomUUID()},rawReference:'Synthetic bounded directory record '+index},resolutionTask:{...original.resolutionTask,taskId:randomUUID()}};delete draft.sourceSha256;
   const reviewed=await call('unclassified-outflow-review',{request:draft});assert.equal((await call('unclassified-outflow-save',{save:reviewed.request})).state,'committed');
  }
  const first=await directory(null),second=await directory(first.rows[first.rows.length-1].itemId);assert.equal(first.rows.length,25);assert.equal(first.hasMore,true);assert.equal(second.rows.length,3);assert.equal(second.hasMore,false);
  assert.deepEqual([...first.rows,...second.rows].map(row=>row.itemId),(await admin.query('SELECT id FROM crest.unclassified_money_items WHERE business_id=$1 ORDER BY id',[owner.business])).rows.map(row=>row.id));
  const afterPaging=(await admin.query(countsSql)).rows[0];assert.equal(afterPaging.events,before.events+26);assert.equal(afterPaging.movements,before.movements+26);
  await finance.query('BEGIN');try{const foreign=randomUUID(),authority=owner.auth();authority[7]=foreign;await assert.rejects(readUnclassifiedOutflowDirectory(async(sql,args)=>(await finance.query(sql,args)).rows[0].result,authority,foreign,null),{code:'42501'});}finally{await finance.query('ROLLBACK');}
  assert.deepEqual((await admin.query(countsSql)).rows[0],afterPaging);
  console.log(JSON.stringify({boundedDirectoryPages:[25,3],actualReviewedPagingWithdrawals:26,all28RecordedItemsFoundExactlyOnce:true,foreignBusinessRefused:true,readsChangedFinancialHistory:false}));
  console.log(JSON.stringify({schemaVersion:174,typedResolutionFamilies:6,originalRecoveries:8,exactReplays:8,duplicateFinancialEvents:0,duplicateMovements:0,duplicateAuditOperations:0,actualAuthenticatedDatabaseCommands:true,fullHttpSessionBoundaryTested:false,normalRuntimeAdmission:false,productionActivation:false}));
 }});
});
