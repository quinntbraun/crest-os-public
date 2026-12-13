import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {id} from '../support/unclassified-money-fixture.ts';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb.ts';
import {saveUnclassifiedInflowReturn as save,recoverUnclassifiedInflowReturn as recover} from '../../src/bookkeeping/unclassified-inflow-return-command.ts';

function setup(){
 const business=id(),actor=id(),epoch=id(),ranges=[{offsetCents:'0',cents:'300'}],evidence={reference:'Synthetic owner-reviewed bank record',sha256:'a'.repeat(64)};
 const body={schemaVersion:1,businessId:business,reference:{operationId:id(),recoveryEpoch:epoch,returnId:id(),moneyMovementId:id()},itemId:id(),fundingOriginId:id(),action:'return',cents:'300',effectiveOn:'2026-01-15',channel:{channelId:id(),version:'1'},expectedRevision:'0',sourceSha256:'b'.repeat(64),rangeSelectionSha256:createHash('sha256').update(postgresJsonb(ranges)).digest('hex'),reversesId:null as string|null,originalSourceSha256:null as string|null,externalEvidence:{envelopeId:id(),identity:{namespace:'BankTransaction',id:'Case-Sensitive-A'},rawReference:'Synthetic original confirmed bank return',confirmedOn:'2026-01-15',signedCents:'-300',providerStatus:'confirmed',evidence},confirmation:{kind:'mistaken_incoming',confirmed:true,evidence},approval:{actorId:actor,evidence},reason:'Synthetic reviewed mistaken deposit return'};
 const args=[Buffer.alloc(32),id(),actor,'https://synthetic.invalid',id(),id(),'2026-02-01T00:00:00Z',business];
 const receipt={schemaVersion:1,businessId:business,returnId:body.reference.returnId,itemId:body.itemId,fundingOriginId:body.fundingOriginId,operationId:body.reference.operationId,eventId:id(),moneyMovementId:body.reference.moneyMovementId,externalEvidenceId:body.externalEvidence.envelopeId,body:structuredClone(body),ranges,revision:'1',unidentifiedCents:'700',sourceSha256:'c'.repeat(64)};
 return {business,actor,epoch,body,args,receipt};
}
it('submits one exact reviewed return and preserves the immutable body',async()=>{
 const f=setup(),query=vi.fn(async(sql:string,args:unknown[])=>{expect(sql).toContain('record_fictional_unclassified_inflow_return');expect(args.slice(8)).toEqual([f.epoch,f.body.reference.operationId,JSON.stringify(f.body)]);return {state:'committed',receipt:f.receipt};});
 const saved=await save(query,f.args,f.business,f.epoch,f.body);expect(saved.state).toBe('committed');if(saved.state==='committed'){expect(saved.receipt.body).toEqual(f.body);expect(Object.isFrozen(saved.receipt.body.reference)).toBe(true);}expect(query).toHaveBeenCalledOnce();
});
it.each(['sign','actor','epoch','zero','sameReference','unknownField','unlinkedRecredit','badDate','overflow','badRangeHash'])('refuses invalid %s before I/O',async change=>{
 const f=setup(),body=structuredClone(f.body) as Record<string,unknown>;
 if(change==='sign')body.externalEvidence={...f.body.externalEvidence,signedCents:'300'};
 if(change==='actor')body.approval={...f.body.approval,actorId:id()};if(change==='epoch')body.reference={...f.body.reference,recoveryEpoch:id()};if(change==='zero')body.cents='0';if(change==='sameReference')body.reference={...f.body.reference,moneyMovementId:f.body.reference.returnId};if(change==='unknownField')body.journal=[];if(change==='unlinkedRecredit')body.action='bank_recredit';if(change==='badDate')body.effectiveOn='2026-02-30';if(change==='overflow')body.cents='9223372036854775808';if(change==='badRangeHash')body.rangeSelectionSha256='not-a-hash';
 const query=vi.fn();await expect(save(query,f.args,f.business,f.epoch,body)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
it.each(['body','root','event','ranges','overlap','overflow','revision','movement'])('refuses inconsistent committed %s',async change=>{
 const f=setup(),receipt=structuredClone(f.receipt) as Record<string,unknown>;
 if(change==='body')receipt.body={...f.body,reason:'Synthetic silently altered reason'};if(change==='root')receipt.fundingOriginId=id();if(change==='event')receipt.eventId='invalid';if(change==='ranges')receipt.ranges=[{offsetCents:'1',cents:'300'}];if(change==='overlap')receipt.ranges=[{offsetCents:'0',cents:'200'},{offsetCents:'100',cents:'100'}];if(change==='overflow')receipt.ranges=[{offsetCents:'9223372036854775807',cents:'300'}];if(change==='revision')receipt.revision='2';if(change==='movement')receipt.moneyMovementId=id();
 await expect(save(async()=>({state:'committed',receipt}),f.args,f.business,f.epoch,f.body)).rejects.toThrow();
});
it('preserves exact int64 cents and fragmented ranges',async()=>{
 const f=setup();f.body.cents='9223372036854775807';f.body.externalEvidence.signedCents='-'+f.body.cents;f.receipt.ranges=[{offsetCents:'0',cents:f.body.cents}];f.body.rangeSelectionSha256=createHash('sha256').update(postgresJsonb(f.receipt.ranges)).digest('hex');f.receipt.body=structuredClone(f.body);f.receipt.unidentifiedCents='0';expect((await save(async()=>({state:'committed',receipt:f.receipt}),f.args,f.business,f.epoch,f.body)).state).toBe('committed');
});
it('requires a matching original parent hash and actual positive bank recredit',async()=>{
 const f=setup();f.body.action='bank_recredit';f.body.reversesId=id();f.body.originalSourceSha256='d'.repeat(64);f.body.externalEvidence.signedCents=f.body.cents;f.body.confirmation.kind='linked_bank_recredit';f.receipt.body=structuredClone(f.body);f.receipt.unidentifiedCents='1000';expect((await save(async()=>({state:'committed',receipt:f.receipt}),f.args,f.business,f.epoch,f.body)).state).toBe('committed');
});
it('does not retry a lost submission or treat absence as a completed return',async()=>{
 const f=setup(),query=vi.fn(async()=>{throw Error('SYNTHETIC_LOST_RETURN_REPLY');});await expect(save(query,f.args,f.business,f.epoch,f.body)).rejects.toThrow('SYNTHETIC_LOST_RETURN_REPLY');expect(query).toHaveBeenCalledOnce();await expect(save(async()=>({state:'absent'}),f.args,f.business,f.epoch,f.body)).rejects.toThrow();
});
it('distinguishes current absence, stale review and an immutable older receipt',async()=>{
 const f=setup(),later=id();expect(await recover(async()=>({state:'absent'}),f.args,f.business,f.epoch,f.body)).toEqual({state:'absent'});expect(await recover(async()=>({state:'review_required'}),f.args,f.business,later,f.body)).toEqual({state:'review_required'});await expect(recover(async()=>({state:'absent'}),f.args,f.business,later,f.body)).rejects.toThrow();expect((await recover(async()=>({state:'committed',receipt:f.receipt}),f.args,f.business,later,f.body)).state).toBe('committed');
});
