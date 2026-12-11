import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
export async function exerciseOwnerExternalAliasHttp163(context,input,request){
 const {admin,owner,post}=context;await context.restartRegisteredApplication(162);const response=await context.refreshFinanceContext();assert.equal(response.status,200);assert.equal(response.headers['x-crest-owner-external-aliases'],'1');const state=await response.json(),epoch=state.recoveryEpoch,binding={'x-crest-edit-binding':response.headers['x-crest-edit-binding']};
 const save={...structuredClone(input),reference:{operationId:randomUUID(),recoveryEpoch:epoch,actionId:randomUUID()}},ref={...save.reference,actionKind:save.actionKind},body={reviewEpoch:epoch,save};
 const before=Number((await admin.query('SELECT count(*)::integer AS count FROM crest.owner_external_alias_actions WHERE business_id=$1',[owner.business])).rows[0].count);
 for(const headers of [{'x-crest-csrf':'x'.repeat(43)},{origin:'https://unrelated.invalid'},{'x-crest-edit-binding':'x'.repeat(43)}])assert.notEqual((await post('owner-external-alias-save',body,{...binding,...headers})).status,200);
 assert.notEqual((await post('owner-external-alias-save',{...body,reviewEpoch:randomUUID()},binding)).status,200);
 const inventory=await post('owner-custody-interval-aliases',request,binding);assert.equal(inventory.status,200);assert.equal((await inventory.json()).schemaVersion,5);
 const recorded=await post('owner-external-alias-save',body,binding);assert.equal(recorded.status,200);const result=await recorded.json();assert.equal(result.state,'committed');assert.deepEqual(await(await post('owner-external-alias-save',body,binding)).json(),result);
 assert.deepEqual(await(await post('owner-external-alias-lookup',ref,binding)).json(),result);
 const aliasSourceRefused=await post('owner-external-alias-save',{reviewEpoch:epoch,save:{...save,reference:{operationId:randomUUID(),recoveryEpoch:epoch,actionId:randomUUID()}}},binding);assert.equal(aliasSourceRefused.status,409);assert.equal((await aliasSourceRefused.json()).error,'OWNER_EXTERNAL_ALIAS_CHAIN_REQUIRED');
 const absent={operationId:randomUUID(),recoveryEpoch:epoch,actionId:randomUUID(),actionKind:'link'};assert.equal((await(await post('owner-external-alias-lookup',absent,binding)).json()).state,'absent');
 const retired=await post('owner-external-alias-retire',{reviewEpoch:epoch,reference:absent,reason:'Synthetic original was checked and never saved'},binding);assert.equal(retired.status,200);const tombstone=await retired.json();assert.equal(tombstone.state,'retired');assert.deepEqual(await(await post('owner-external-alias-lookup',absent,binding)).json(),tombstone);
 const delayed={...save,reference:{operationId:absent.operationId,recoveryEpoch:absent.recoveryEpoch,actionId:absent.actionId}};const refusal=await post('owner-external-alias-save',{reviewEpoch:epoch,save:delayed},binding);assert.equal(refusal.status,409);assert.equal((await refusal.json()).state,'conflict');
 const nextEpoch=randomUUID();await admin.query('UPDATE crest_private.business_recovery_authorities SET active_epoch=$2,writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business,nextEpoch]);
 try{
  const paused=await context.refreshFinanceContext();assert.equal(paused.status,200);assert.equal(paused.headers['x-crest-owner-external-aliases'],'1');assert.equal((await paused.json()).recoveryEpoch,null);
  assert.deepEqual(await(await post('owner-external-alias-lookup',ref,binding)).json(),result);assert.deepEqual(await(await post('owner-external-alias-lookup',absent,binding)).json(),tombstone);
  assert.equal((await post('owner-custody-interval-aliases',request,binding)).status,200);
  assert.notEqual((await post('owner-external-alias-save',{reviewEpoch:nextEpoch,save:{...save,reference:{operationId:randomUUID(),recoveryEpoch:nextEpoch,actionId:randomUUID()}}},binding)).status,200);
  assert.notEqual((await post('owner-external-alias-retire',{reviewEpoch:nextEpoch,reference:{operationId:randomUUID(),recoveryEpoch:nextEpoch,actionId:randomUUID(),actionKind:'link'},reason:'Synthetic paused retirement must refuse'},binding)).status,200);
 }finally{await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);}
 assert.equal(Number((await admin.query('SELECT count(*)::integer AS count FROM crest.owner_external_alias_actions WHERE business_id=$1',[owner.business])).rows[0].count),before+1);
 return {genuineMfaHttpsSaveReplayAndLookupVerified:true,capabilityAndWire5InventoryVerified:true,csrfOriginBindingAndStaleEpochRefused:true,exactKnownRefusalAfterRollbackVerified:true,absentRetirementAndDelayedSaveRefusalVerified:true,pausedAfterEpochRotationOriginalAndRetiredReadsVerified:true,pausedWritesRefused:true,newAliasActions:1,browserUiVerified:false,responseLossTransportVerified:false,productionActivation:false};
}
