import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {id} from '../support/unclassified-money-fixture.ts';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb.ts';
import {parseUnclassifiedInflowReturnAttempt as parse,reviewUnclassifiedInflowReturnAttempt as review,retireUnclassifiedInflowReturnAttempt as retire} from '../../src/bookkeeping/unclassified-inflow-return-attempt.ts';
function setup(){
 const business=id(),actor=id(),epoch=id(),attempt={operationId:id(),recoveryEpoch:epoch,returnId:id(),moneyMovementId:id(),itemId:id(),fundingOriginId:id()},args=[Buffer.alloc(32),id(),actor,'https://synthetic.invalid',id(),id(),'2026-02-01T00:00:00Z',business];
 const receipt={schemaVersion:1,state:'retired',businessId:business,actorId:actor,operationId:attempt.operationId,originalEpoch:epoch,reviewEpoch:epoch,returnId:attempt.returnId,moneyMovementId:attempt.moneyMovementId,itemId:attempt.itemId,fundingOriginId:attempt.fundingOriginId,auditEventId:id()};
 const envelope=(outcome:unknown,reviewEpoch=epoch)=>({schemaVersion:1,purpose:'unclassified_inflow_return.original.read',businessId:business,attempt,reviewEpoch,outcome});
 return {business,actor,epoch,attempt,args,receipt,envelope};
}
it('keeps only six opaque IDs and derives the current review epoch on the server',async()=>{
 const f=setup(),query=vi.fn(async(sql:string,args:unknown[])=>{expect(sql).toContain('read_fictional_unclassified_inflow_return_attempt');expect(args.slice(8)).toEqual([JSON.stringify(f.attempt)]);return f.envelope({state:'absent'});});const result=await review(query,f.args,f.business,f.attempt);expect(result.outcome).toEqual({state:'absent'});expect(Object.isFrozen(result.attempt)).toBe(true);expect(query).toHaveBeenCalledOnce();
});
it.each(['extra','missing','invalid','sameMovement','sameRoot','wrongBusiness'])('refuses %s before lookup I/O',async change=>{
 const f=setup(),attempt:Record<string,unknown>={...f.attempt},query=vi.fn();if(change==='extra')attempt.cents='300';if(change==='missing')delete attempt.itemId;if(change==='invalid')attempt.recoveryEpoch='invalid';if(change==='sameMovement')attempt.moneyMovementId=f.attempt.returnId;if(change==='sameRoot')attempt.fundingOriginId=f.attempt.itemId;
 await expect(review(query,f.args,change==='wrongBusiness'?id():f.business,attempt)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
it('does not invent distinctness rules between IDs from different source domains',()=>{
 const f=setup();expect(parse({...f.attempt,itemId:f.attempt.operationId})).toEqual({...f.attempt,itemId:f.attempt.operationId});
});
it('keeps stale absence pending and refuses a misleading current-absence reply',async()=>{
 const f=setup(),later=id();expect((await review(async()=>f.envelope({state:'review_required'},later),f.args,f.business,f.attempt)).outcome.state).toBe('review_required');await expect(review(async()=>f.envelope({state:'absent'},later),f.args,f.business,f.attempt)).rejects.toThrow();
});
it('retains the original retirement epoch during a later authorized review',async()=>{
 const f=setup(),later=id();const result=await review(async()=>f.envelope({state:'retired',receipt:f.receipt},later),f.args,f.business,f.attempt);expect(result.reviewEpoch).toBe(later);expect(result.outcome.state).toBe('retired');if(result.outcome.state==='retired')expect(result.outcome.receipt.reviewEpoch).toBe(f.epoch);
 expect(await retire(async()=>({state:'retired',receipt:f.receipt}),f.args,f.business,later,f.attempt,'Synthetic explicit duplicate retirement review')).toEqual(result.outcome);
});
it.each(['actor','root','movement','audit','originalEpoch','extra'])('refuses an altered retired %s',async change=>{
 const f=setup(),receipt:Record<string,unknown>={...f.receipt};if(change==='actor')receipt.actorId=id();if(change==='root')receipt.fundingOriginId=id();if(change==='movement')receipt.moneyMovementId=id();if(change==='audit')receipt.auditEventId='invalid';if(change==='originalEpoch')receipt.originalEpoch=id();if(change==='extra')receipt.cents='300';await expect(review(async()=>f.envelope({state:'retired',receipt}),f.args,f.business,f.attempt)).rejects.toThrow();
});
it('never turns an absent or review-required retirement response into a closed attempt',async()=>{
 const f=setup();for(const state of ['absent','review_required'])await expect(retire(async()=>({state}),f.args,f.business,f.epoch,f.attempt,'Synthetic explicit retirement')).rejects.toThrow();
});
it.each(['reason','epoch','business'])('refuses an invalid retirement %s before I/O',async change=>{
 const f=setup(),query=vi.fn();await expect(retire(query,f.args,change==='business'?id():f.business,change==='epoch'?'invalid':f.epoch,f.attempt,change==='reason'?'':'Synthetic reviewed absence')).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
it('does not retry a lost retirement reply and preserves an operation conflict',async()=>{
 const f=setup(),query=vi.fn(async()=>{throw Error('SYNTHETIC_LOST_RETIREMENT_REPLY');});await expect(retire(query,f.args,f.business,f.epoch,f.attempt,'Synthetic reviewed absence')).rejects.toThrow('SYNTHETIC_LOST_RETIREMENT_REPLY');expect(query).toHaveBeenCalledOnce();expect(await retire(async()=>({state:'conflict',reason:'operation'}),f.args,f.business,f.epoch,f.attempt,'Synthetic reviewed absence')).toEqual({state:'conflict',reason:'operation'});
});
it('recovers a posted original from opaque IDs without requiring the lost draft',async()=>{
 const f=setup(),ranges=[{offsetCents:'0',cents:'300'}],evidence={reference:'Synthetic owner-reviewed bank evidence',sha256:'a'.repeat(64)};
 const body={schemaVersion:1,businessId:f.business,reference:{operationId:f.attempt.operationId,recoveryEpoch:f.epoch,returnId:f.attempt.returnId,moneyMovementId:f.attempt.moneyMovementId},itemId:f.attempt.itemId,fundingOriginId:f.attempt.fundingOriginId,action:'return',cents:'300',effectiveOn:'2026-01-15',channel:{channelId:id(),version:'1'},expectedRevision:'0',sourceSha256:'b'.repeat(64),rangeSelectionSha256:createHash('sha256').update(postgresJsonb(ranges)).digest('hex'),reversesId:null,originalSourceSha256:null,externalEvidence:{envelopeId:id(),identity:{namespace:'BankTxn',id:'Synthetic-Txn-1'},rawReference:'Synthetic independently confirmed outgoing return',confirmedOn:'2026-01-15',signedCents:'-300',providerStatus:'confirmed',evidence},confirmation:{kind:'mistaken_incoming',confirmed:true,evidence},approval:{actorId:f.actor,evidence},reason:'Synthetic owner reviewed actual return'};
 const receipt={schemaVersion:1,businessId:f.business,returnId:f.attempt.returnId,itemId:f.attempt.itemId,fundingOriginId:f.attempt.fundingOriginId,operationId:f.attempt.operationId,eventId:id(),moneyMovementId:f.attempt.moneyMovementId,externalEvidenceId:body.externalEvidence.envelopeId,body,ranges,revision:'1',unidentifiedCents:'700',sourceSha256:'c'.repeat(64)},raw={state:'committed',receipt};
 const reviewed=await review(async()=>f.envelope(raw,id()),f.args,f.business,f.attempt);expect(reviewed.outcome.state).toBe('committed');expect(await retire(async()=>raw,f.args,f.business,f.epoch,f.attempt,'Synthetic cannot retire an already posted return')).toEqual(reviewed.outcome);
 await expect(review(async()=>f.envelope(raw),f.args,f.business,{...f.attempt,itemId:id()})).rejects.toThrow();
});
