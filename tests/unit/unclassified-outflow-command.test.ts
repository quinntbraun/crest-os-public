import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {saveUnclassifiedOutflow as save,recoverUnclassifiedOutflow as recover} from '../../src/bookkeeping/unclassified-outflow-command';
import {fixture,id} from '../support/unclassified-money-fixture';
function setup(){
 const f=fixture(),args=[Buffer.alloc(32),id(),f.context.ownerActorId,'https://synthetic.invalid',id(),id(),'2026-02-01T00:00:00Z',f.input.businessId],receipt={schemaVersion:1,businessId:f.input.businessId,itemId:f.input.reference.itemId,operationId:f.input.reference.operationId,eventId:id(),moneyMovementId:id(),body:structuredClone(f.input),classificationResolved:false,cleanCloseEligible:false};
 return {f,args,receipt};
}
it('submits one sealed request and returns only its exact matching original receipt',async()=>{
 const {f,args,receipt}=setup(),original=f.input.reason,query=vi.fn(async(_sql:string,values:unknown[])=>{expect(values.slice(0,8)).toEqual(args);expect(values[8]).toBe(f.context.recoveryEpoch);expect(values[9]).toBe(f.input.reference.operationId);expect(JSON.parse(values[10] as string)).toEqual(receipt.body);f.input.reason='Changed while SQL was pending';return {state:'committed',receipt};});
 const result=await save(query,args,f.input.businessId,f.context.recoveryEpoch,f.input);expect(result.state).toBe('committed');if(result.state==='committed'){expect(result.receipt.body.reason).toBe(original);expect(Object.isFrozen(result.receipt.body.externalEvidence.identity)).toBe(true);}expect(query).toHaveBeenCalledOnce();expect(query.mock.calls[0]![0]).toContain('record_fictional_unclassified_outflow');
});
it('refuses a changed but structurally valid receipt and fabricated completeness claims',async()=>{
 for(const edit of [{...setup().receipt,cleanCloseEligible:true},{...setup().receipt,classificationResolved:true}]){const {f,args,receipt}=setup();await expect(save(async()=>({state:'committed',receipt:{...receipt,cleanCloseEligible:edit.cleanCloseEligible,classificationResolved:edit.classificationResolved}}),args,f.input.businessId,f.context.recoveryEpoch,f.input)).rejects.toThrow();}
 const {f,args,receipt}=setup();receipt.body.reason='Different retained reason';await expect(save(async()=>({state:'committed',receipt}),args,f.input.businessId,f.context.recoveryEpoch,f.input)).rejects.toThrow('UNCLASSIFIED_OUTFLOW_COMMAND_REVIEW_REQUIRED');
});
it('rejects wrong business, epoch, inflow, missing approval and caller journals before I/O',async()=>{
 const {f,args}=setup(),query=vi.fn(async()=>({state:'conflict',reason:'operation'}));
 for(const input of [{...f.input,businessId:id()},{...f.input,reference:{...f.input.reference,recoveryEpoch:id()}},{...f.input,kind:'inflow',reference:{...f.input.reference,fundingOriginId:id()},externalEvidence:{...f.input.externalEvidence,signedCents:'1000'}},{...f.input,approval:{actorId:id(),evidence:f.input.approval.evidence}},{...f.input,journal:[]}])await expect(save(query,args,f.input.businessId,f.context.recoveryEpoch,input)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
it('preserves unknown outcomes without retrying or turning them into an absent operation',async()=>{
 const {f,args}=setup(),query=vi.fn(async()=>{throw Error('SYNTHETIC_REPLY_LOST');});await expect(save(query,args,f.input.businessId,f.context.recoveryEpoch,f.input)).rejects.toThrow('SYNTHETIC_REPLY_LOST');expect(query).toHaveBeenCalledOnce();
 await expect(save(async()=>({state:'absent'}),args,f.input.businessId,f.context.recoveryEpoch,f.input)).rejects.toThrow();
});
it('requires current-epoch absence or cross-epoch review, while preserving operation conflicts',async()=>{
 const {f,args}=setup(),operation=f.input.reference,business=f.input.businessId,epoch=f.context.recoveryEpoch;
 expect(await recover(async()=>({state:'absent'}),args,business,epoch,operation)).toEqual({state:'absent'});expect(await recover(async()=>({state:'review_required'}),args,business,id(),operation)).toEqual({state:'review_required'});
 await expect(recover(async()=>({state:'absent'}),args,business,id(),operation)).rejects.toThrow();expect(await recover(async()=>({state:'conflict',reason:'operation'}),args,business,epoch,operation)).toEqual({state:'conflict',reason:'operation'});
});
it('recovers the original old-epoch request with detached historical values',async()=>{
 const {f,args,receipt}=setup(),newEpoch=id(),query=vi.fn(async(_sql:string,values:unknown[])=>{expect(values.slice(8)).toEqual([newEpoch,f.input.reference.operationId,f.input.reference.recoveryEpoch,f.input.reference.itemId]);return {state:'committed',receipt};}),result=await recover(query,args,f.input.businessId,newEpoch,f.input.reference);receipt.body.externalEvidence.rawReference='Changed adapter result';expect(result.state).toBe('committed');if(result.state==='committed')expect(result.receipt.body.externalEvidence.rawReference).not.toBe('Changed adapter result');expect(query).toHaveBeenCalledOnce();
});
it('retires only through the explicit reason path and keeps original retirement identity',async()=>{
 const {f,args}=setup(),operation=f.input.reference,receipt={schemaVersion:1,state:'retired',businessId:f.input.businessId,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:f.context.recoveryEpoch,itemId:operation.itemId,auditEventId:id()},query=vi.fn(async(_sql:string,values:unknown[])=>{expect(values.slice(8)).toEqual([f.context.recoveryEpoch,operation.operationId,operation.recoveryEpoch,operation.itemId,'Reviewed the confirmed absent original attempt']);return {state:'retired',receipt};});
 expect(await recover(query,args,f.input.businessId,f.context.recoveryEpoch,operation,'Reviewed the confirmed absent original attempt')).toEqual({state:'retired',receipt});expect(query).toHaveBeenCalledOnce();expect(query.mock.calls[0]![0]).toContain('retire_fictional_unclassified_outflow_original');
 expect(await recover(async()=>({state:'retired',receipt}),args,f.input.businessId,id(),operation)).toEqual({state:'retired',receipt});
});
it('refuses absent retirement replies, foreign retirement receipts and empty reasons',async()=>{
 const {f,args}=setup(),operation=f.input.reference,receipt={schemaVersion:1,state:'retired',businessId:f.input.businessId,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:f.context.recoveryEpoch,itemId:operation.itemId,auditEventId:id()},query=vi.fn(async()=>({state:'retired',receipt}));
 await expect(recover(query,args,f.input.businessId,f.context.recoveryEpoch,operation,'')).rejects.toThrow();expect(query).not.toHaveBeenCalled();
 for(const edit of [{businessId:id()},{originalEpoch:id()},{itemId:id()},{extra:true}])await expect(recover(async()=>({state:'retired',receipt:{...receipt,...edit}}),args,f.input.businessId,f.context.recoveryEpoch,operation)).rejects.toThrow();
 await expect(recover(async()=>({state:'absent'}),args,f.input.businessId,f.context.recoveryEpoch,operation,'Owner explicitly reviewed absence')).rejects.toThrow();await expect(save(async()=>({state:'retired',receipt}),args,f.input.businessId,f.context.recoveryEpoch,f.input)).rejects.toThrow();
});
