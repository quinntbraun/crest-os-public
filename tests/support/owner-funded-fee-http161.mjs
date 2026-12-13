import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
export async function exerciseOwnerFundedFeeHttp161({post,admin,owner,fixture}){
 const context=await post('context',{});assert.equal(context.status,200);assert.equal(context.headers['x-crest-owner-funded-fees'],'1');const binding={'x-crest-edit-binding':context.headers['x-crest-edit-binding']},call=(route,body)=>post(route,body,binding),epoch=fixture.epoch;
 for(const [fundingMode,save,expected] of [['mixed',fixture.mixed,fixture.mixedResult],['custody',fixture.custody,fixture.custodyResult]]){const response=await call('owner-fee-lookup',{fundingMode,reviewEpoch:epoch,operation:save.operation});assert.equal(response.status,200);assert.deepEqual(await response.json(),expected);}
 const stale=await call('owner-fee-lookup',{fundingMode:'mixed',reviewEpoch:fixture.mixed.operation.recoveryEpoch,operation:fixture.mixed.operation});assert.notEqual(stale.status,200);
 const eventCount=()=>admin.query('SELECT count(*)::integer AS count FROM crest.financial_events WHERE business_id=$1',[owner.business]);const before=(await eventCount()).rows[0].count;
 await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);
 try{
  const paused=await post('context',{});assert.equal(paused.status,200);assert.equal((await paused.json()).writeState,'paused');
  for(const [route,fundingMode,operation,expected] of [['owner-fee-lookup','mixed',fixture.mixed.operation,fixture.mixedResult],['owner-fee-lookup','custody',fixture.custody.operation,fixture.custodyResult],['money-account-fee-lookup',undefined,fixture.bank.operation,fixture.bankResult]]){const response=await call(route,{...fundingMode?{fundingMode}:{},reviewEpoch:epoch,operation});assert.equal(response.status,200);assert.deepEqual(await response.json(),expected);}
  const denied=await call('owner-fee-save',{fundingMode:'mixed',reviewEpoch:epoch,save:fixture.mixed});assert.notEqual(denied.status,200);assert.equal((await eventCount()).rows[0].count,before);
 }finally{await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);}
 const feeId=randomUUID(),componentId=randomUUID(),sent={operation:{operationId:randomUUID(),recoveryEpoch:epoch,feeId,componentId},body:{...fixture.mixed.body,feeId,componentId,selectedSlices:[],economicFee:{...fixture.mixed.body.economicFee,id:randomUUID()},debitEvidence:{...fixture.mixed.body.debitEvidence,id:randomUUID()},personalFunding:{...fixture.mixed.body.personalFunding,cents:fixture.mixed.body.cents}}};
 const saved=await call('owner-fee-save',{fundingMode:'mixed',reviewEpoch:epoch,save:sent});assert.equal(saved.status,200);const result=await saved.json();assert.equal(result.state,'committed');assert.equal(result.receipt.custody.cents,'0');assert.equal(result.receipt.personalFunding.cents,sent.body.cents);
 const original=await call('owner-fee-lookup',{fundingMode:'mixed',reviewEpoch:epoch,operation:sent.operation});assert.equal(original.status,200);assert.deepEqual(await original.json(),result);
 const operation={operationId:randomUUID(),recoveryEpoch:epoch,feeId:randomUUID(),componentId:randomUUID()},absent=await call('owner-fee-lookup',{fundingMode:'mixed',reviewEpoch:epoch,operation});assert.equal(absent.status,200);assert.equal((await absent.json()).state,'absent');
 const retired=await call('owner-fee-retire',{fundingMode:'mixed',reviewEpoch:epoch,operation,reason:'Synthetic explicit HTTP absence review'});assert.equal(retired.status,200);assert.equal((await retired.json()).state,'retired');
 const directory=await call('money-account-fee-directory',{beforeSequence:null});assert.equal(directory.status,200);assert((await directory.json()).rows.some(row=>row.receipt.feeId===feeId));
 return {genuineMfaHttpSaveAndOriginalLookup:true,pausedMixedCustodyAndDedicatedOriginalReads:true,pausedSaveAndStaleReviewRefused:true,entirelyPersonalFeeDoesNotInventCustody:true,httpAbsentReviewAndRetirement:true,existingDirectoryIncludesOwnerFundedFees:true};
}
