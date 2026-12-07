import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {dispatchUnclassifiedOutflow as dispatch} from '../../src/bookkeeping/unclassified-outflow-workspace';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb';
import {fixture,id} from '../support/unclassified-money-fixture';
function setup(){
 const f=fixture(),args=[Buffer.alloc(32),id(),f.context.ownerActorId,'https://synthetic.invalid',id(),id(),'2026-02-01T00:00:00Z',f.input.businessId];
 const {sourceSha256:ignored,...material}=f.context;void ignored;
 const context={...material,sourceSha256:createHash('sha256').update(postgresJsonb(material)).digest('hex')};
 return {f,args,context,submitted:vi.fn()};
}
it('returns the exact sealed review request without submitting a financial command',async()=>{
 const {f,args,context,submitted}=setup(),{sourceSha256:ignored,...draft}=f.input;void ignored;
 const result=await dispatch('unclassified-outflow-review',async()=>context,args,f.input.businessId,f.context.recoveryEpoch,{reviewEpoch:f.context.recoveryEpoch,request:draft},submitted);
 expect(result).toMatchObject({request:{...draft,sourceSha256:context.sourceSha256},review:{kind:'outflow',template:'P33',postingAuthorized:false,classificationResolved:false,cleanCloseEligible:false}});
 expect(submitted).not.toHaveBeenCalled();expect(Object.isFrozen(result)).toBe(true);
});
it('pins draft and actor across asynchronous review rather than rereading caller mutations',async()=>{
 const {f,args,context,submitted}=setup(),{sourceSha256:ignored,...draft}=f.input;void ignored;
 let release!:(value:typeof context)=>void;
 const pending=dispatch('unclassified-outflow-review',()=>new Promise(resolve=>{release=resolve;}),args,f.input.businessId,f.context.recoveryEpoch,{reviewEpoch:f.context.recoveryEpoch,request:draft},submitted),reason=draft.reason;
 draft.reason='Changed after submission';args[2]=id();release(context);
 expect(await pending).toMatchObject({request:{reason,approval:{actorId:f.context.ownerActorId}},review:{reason}});
});
it('marks a validated write immediately before its sole database call and preserves uncertain outcomes',async()=>{
 const {f,args,submitted}=setup(),query=vi.fn(async()=>{expect(submitted).toHaveBeenCalledOnce();throw Error('SYNTHETIC_REPLY_LOST');});
 await expect(dispatch('unclassified-outflow-save',query,args,f.input.businessId,f.context.recoveryEpoch,{reviewEpoch:f.context.recoveryEpoch,save:f.input},submitted)).rejects.toThrow('SYNTHETIC_REPLY_LOST');
 expect(query).toHaveBeenCalledOnce();expect(submitted).toHaveBeenCalledOnce();
});
it('refuses foreign/stale write scopes and injected journals before database or submission',async()=>{
 const {f,args,submitted}=setup(),query=vi.fn(async()=>({state:'absent'}));
 for(const input of [{reviewEpoch:id(),save:f.input},{reviewEpoch:f.context.recoveryEpoch,save:{...f.input,businessId:id()}},{reviewEpoch:f.context.recoveryEpoch,save:{...f.input,reference:{...f.input.reference,recoveryEpoch:id()}}},{reviewEpoch:f.context.recoveryEpoch,save:{...f.input,journal:[]}},{reviewEpoch:f.context.recoveryEpoch,save:f.input,journal:[]}]){
  await expect(dispatch('unclassified-outflow-save',query,args,f.input.businessId,f.context.recoveryEpoch,input,submitted)).rejects.toThrow();
 }
 expect(query).not.toHaveBeenCalled();expect(submitted).not.toHaveBeenCalled();
});
it('keeps original lookup read-only and distinguishes an old epoch from an absent current attempt',async()=>{
 const {f,args,submitted}=setup(),input={reviewEpoch:f.context.recoveryEpoch,reference:f.input.reference};
 expect(await dispatch('unclassified-outflow-lookup',async()=>({state:'absent'}),args,f.input.businessId,f.context.recoveryEpoch,input,submitted)).toEqual({state:'absent'});
 const old={...input,reference:{...input.reference,recoveryEpoch:id()}};
 expect(await dispatch('unclassified-outflow-lookup',async()=>({state:'review_required'}),args,f.input.businessId,f.context.recoveryEpoch,old,submitted)).toEqual({state:'review_required'});
 await expect(dispatch('unclassified-outflow-lookup',async()=>({state:'absent'}),args,f.input.businessId,f.context.recoveryEpoch,old,submitted)).rejects.toThrow();expect(submitted).not.toHaveBeenCalled();
});
it('rejects unknown routes, inherited family names, malformed families and invalid retirement before I/O',async()=>{
 const {f,args,submitted}=setup(),query=vi.fn(async()=>({state:'absent'}));
 for(const route of ['__proto__','constructor','unclassified-outflow-unknown'])await expect(dispatch(route,query,args,f.input.businessId,f.context.recoveryEpoch,{},submitted)).rejects.toThrow();
 for(const family of ['__proto__','constructor','distribution','expense','capital','bank_return','payable','transfer'])await expect(dispatch('unclassified-resolution-save',query,args,f.input.businessId,f.context.recoveryEpoch,{reviewEpoch:f.context.recoveryEpoch,family,save:{}},submitted)).rejects.toThrow();
 await expect(dispatch('unclassified-outflow-retire',query,args,f.input.businessId,f.context.recoveryEpoch,{reviewEpoch:f.context.recoveryEpoch,reference:f.input.reference,reason:''},submitted)).rejects.toThrow();expect(query).not.toHaveBeenCalled();expect(submitted).not.toHaveBeenCalled();
});
it('rejects stale, foreign and unknown resolution-source requests before I/O or submission',async()=>{
 const {f,args,submitted}=setup(),query=vi.fn();
 for(const input of [{reviewEpoch:id(),family:'payable',targetId:id()},{reviewEpoch:f.context.recoveryEpoch,family:'__proto__',targetId:id()},{reviewEpoch:f.context.recoveryEpoch,family:'payable',targetId:'invalid'},{reviewEpoch:f.context.recoveryEpoch,family:'payable',targetId:id(),businessId:id()}])await expect(dispatch('unclassified-resolution-source',query,args,f.input.businessId,f.context.recoveryEpoch,input,submitted)).rejects.toThrow();
 expect(query).not.toHaveBeenCalled();expect(submitted).not.toHaveBeenCalled();
});
