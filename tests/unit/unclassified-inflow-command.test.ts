import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {saveUnclassifiedInflow as save,recoverUnclassifiedInflow as recover} from '../../src/bookkeeping/unclassified-inflow-command.ts';
import {fixture,id} from '../support/unclassified-money-fixture.ts';

function setup(){
 const f=fixture('inflow'),args=[Buffer.alloc(32),id(),f.context.ownerActorId,'https://synthetic.invalid',id(),id(),'2026-02-01T00:00:00Z',f.input.businessId];
 const receipt={schemaVersion:1,businessId:f.input.businessId,itemId:f.input.reference.itemId,fundingOriginId:f.input.reference.fundingOriginId,operationId:f.input.reference.operationId,eventId:id(),moneyMovementId:id(),body:structuredClone(f.input),classificationResolved:false,cleanCloseEligible:false};
 return {f,args,receipt};
}
it('seals the incoming request and keeps the original unknown-money root and evidence',async()=>{
 const {f,args,receipt}=setup(),reason=f.input.reason;
 const query=vi.fn(async(sql:string,values:unknown[])=>{
  expect(sql).toContain('record_fictional_unclassified_inflow');expect(values.slice(0,8)).toEqual(args);expect(values.slice(8,10)).toEqual([f.context.recoveryEpoch,f.input.reference.operationId]);expect(JSON.parse(values[10] as string)).toEqual(receipt.body);
  f.input.reason='Synthetic caller edit during submission';f.input.externalEvidence.identity.id='Changed';return {state:'committed',receipt};
 });
 const result=await save(query,args,f.input.businessId,f.context.recoveryEpoch,f.input);expect(result.state).toBe('committed');
 if(result.state==='committed'){expect(result.receipt.body.reason).toBe(reason);expect(result.receipt.fundingOriginId).toBe(receipt.fundingOriginId);expect(result.receipt.body.externalEvidence.identity.id).toBe('Txn-Aa01');expect(Object.isFrozen(result.receipt.body.reference)).toBe(true);}
 expect(query).toHaveBeenCalledOnce();
});
it('keeps signed64-bit cents exact without inventing a customer',async()=>{
 const {f,args,receipt}=setup();f.input.cents='9223372036854775807';f.input.externalEvidence.signedCents=f.input.cents;receipt.body=structuredClone(f.input);
 const result=await save(async()=>({state:'committed',receipt}),args,f.input.businessId,f.context.recoveryEpoch,f.input);
 expect(result.state).toBe('committed');if(result.state==='committed'){expect(result.receipt.body.cents).toBe(f.input.cents);expect(result.receipt.body).not.toHaveProperty('customerId');}
});
it.each(['outflow','missingRoot','wrongEpoch','wrongOwner','negativeMoney','arbitraryJournal','fakeCustomer'])('refuses %s before database I/O',async change=>{
 const {f,args}=setup(),input:Record<string,unknown>=structuredClone(f.input);
 if(change==='outflow')input.kind='outflow';if(change==='missingRoot')input.reference={...f.input.reference,fundingOriginId:null};if(change==='wrongEpoch')input.reference={...f.input.reference,recoveryEpoch:id()};if(change==='wrongOwner')input.approval={...f.input.approval,actorId:id()};if(change==='negativeMoney')input.externalEvidence={...f.input.externalEvidence,signedCents:'-1000'};if(change==='arbitraryJournal')input.journal=[];if(change==='fakeCustomer')input.customerId=id();
 const query=vi.fn(async()=>({state:'conflict',reason:'operation'}));await expect(save(query,args,f.input.businessId,f.context.recoveryEpoch,input)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
it.each(['root','bodyRoot','event','resolved','cleanClose','owner','business'])('refuses a purported committed receipt with altered %s',async change=>{
 const {f,args,receipt}=setup();
 if(change==='root')receipt.fundingOriginId=id();if(change==='bodyRoot')receipt.body.reference.fundingOriginId=id();if(change==='event')receipt.eventId='not-an-event';if(change==='resolved')receipt.classificationResolved=true;if(change==='cleanClose')receipt.cleanCloseEligible=true;if(change==='owner')receipt.body.approval.actorId=id();if(change==='business')receipt.businessId=id();
 await expect(save(async()=>({state:'committed',receipt}),args,f.input.businessId,f.context.recoveryEpoch,f.input)).rejects.toThrow();
});
it('never retries a submitted request when its outcome is unknown',async()=>{
 const {f,args}=setup(),query=vi.fn(async()=>{throw Error('SYNTHETIC_INFLOW_REPLY_LOST');});await expect(save(query,args,f.input.businessId,f.context.recoveryEpoch,f.input)).rejects.toThrow('SYNTHETIC_INFLOW_REPLY_LOST');expect(query).toHaveBeenCalledOnce();
});
it('does not turn absent or review-required save replies into successful postings',async()=>{
 const {f,args}=setup();for(const state of ['absent','review_required'])await expect(save(async()=>({state}),args,f.input.businessId,f.context.recoveryEpoch,f.input)).rejects.toThrow();
});
it('looks up the exact original root and keeps stale-epoch absence distinct',async()=>{
 const {f,args}=setup(),reference=f.input.reference;
 const query=vi.fn(async(sql:string,values:unknown[])=>{expect(sql).toContain('lookup_fictional_unclassified_inflow_original');expect(values.slice(8)).toEqual([f.context.recoveryEpoch,reference.operationId,reference.recoveryEpoch,reference.itemId,reference.fundingOriginId]);return {state:'absent'};});
 expect(await recover(query,args,f.input.businessId,f.context.recoveryEpoch,reference)).toEqual({state:'absent'});
 const later=id();expect(await recover(async()=>({state:'review_required'}),args,f.input.businessId,later,reference)).toEqual({state:'review_required'});
 await expect(recover(async()=>({state:'absent'}),args,f.input.businessId,later,reference)).rejects.toThrow();
});
it('recovers an old committed body under a newly reviewed epoch without changing its origin',async()=>{
 const {f,args,receipt}=setup(),later=id();const result=await recover(async()=>({state:'committed',receipt}),args,f.input.businessId,later,f.input.reference);expect(result.state).toBe('committed');if(result.state==='committed'){expect(result.receipt.body.reference.recoveryEpoch).toBe(f.context.recoveryEpoch);expect(result.receipt.fundingOriginId).toBe(f.input.reference.fundingOriginId);}
});
it('requires retirement to preserve its recorded epoch and exact original root',async()=>{
 const {f,args}=setup(),later=id(),receipt={schemaVersion:1,state:'retired',businessId:f.input.businessId,operationId:f.input.reference.operationId,originalEpoch:f.context.recoveryEpoch,reviewEpoch:later,itemId:f.input.reference.itemId,fundingOriginId:f.input.reference.fundingOriginId,auditEventId:id()};
 const query=vi.fn(async(sql:string,values:unknown[])=>{expect(sql).toContain('retire_fictional_unclassified_inflow_original');expect(values.slice(8)).toEqual([later,f.input.reference.operationId,f.context.recoveryEpoch,f.input.reference.itemId,f.input.reference.fundingOriginId,'Synthetic explicitly reviewed absent inflow']);return {state:'retired',receipt};});
 expect((await recover(query,args,f.input.businessId,later,f.input.reference,'Synthetic explicitly reviewed absent inflow')).state).toBe('retired');
 for(const change of [{reviewEpoch:'invalid'},{fundingOriginId:id()},{originalEpoch:id()}])await expect(recover(async()=>({state:'retired',receipt:{...receipt,...change}}),args,f.input.businessId,later,f.input.reference,'Synthetic reviewed absence')).rejects.toThrow();
});
it('refuses foreign authority, malformed references and empty retirement reasons before I/O',async()=>{
 const {f,args}=setup(),query=vi.fn(async()=>({state:'absent'}));
 await expect(recover(query,args,id(),f.context.recoveryEpoch,f.input.reference)).rejects.toThrow();await expect(recover(query,args,f.input.businessId,f.context.recoveryEpoch,{...f.input.reference,fundingOriginId:f.input.reference.itemId})).rejects.toThrow();await expect(recover(query,args,f.input.businessId,f.context.recoveryEpoch,f.input.reference,'')).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
