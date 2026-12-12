import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash} from 'node:crypto';
import {reviewUnclassifiedMoney as review} from '../../src/bookkeeping/unclassified-money-source';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb';
import {fixture,id} from '../support/unclassified-money-fixture';
function setup(){
 const f=fixture(),{sourceSha256:oldHash,...material}=f.context;void oldHash;const context={...material,sourceSha256:createHash('sha256').update(postgresJsonb(material)).digest('hex')};
 const {sourceSha256:ignored,...draft}=f.input;void ignored;const args=[Buffer.alloc(32),id(),f.context.ownerActorId,'https://synthetic.invalid',id(),id(),'2026-02-01T00:00:00Z',f.input.businessId];
 return {f,draft,context,args};
}
it('binds the authorized source fingerprint, actor, epoch, channel and date into the review',async()=>{
 const {f,draft,context,args}=setup(),query=vi.fn(async()=>context),result=await review(query,args,f.input.businessId,f.context.recoveryEpoch,draft);expect(result.sourceSha256).toBe(context.sourceSha256);expect(result.template).toBe('P33');expect(result.postingAuthorized).toBe(false);expect(query).toHaveBeenCalledOnce();expect(query.mock.calls[0]).toEqual([expect.stringContaining('read_fictional_unclassified_money_context'),[...args,f.context.recoveryEpoch,'outflow',draft.channel.channelId,draft.actualOn]]);
});
it('rejects rehashed foreign scopes and changed source material before returning a review',async()=>{
 for(const change of [{businessId:id()},{ownerActorId:id()},{recoveryEpoch:id()}]){const {f,draft,context,args}=setup(),{sourceSha256,...material}={...context,...change};void sourceSha256;const foreign={...material,sourceSha256:createHash('sha256').update(postgresJsonb(material)).digest('hex')};await expect(review(async()=>foreign,args,f.input.businessId,f.context.recoveryEpoch,draft)).rejects.toThrow('UNCLASSIFIED_MONEY_SOURCE_REQUIRED');}
 const {f,draft,context,args}=setup();context.businessOn='2026-02-02';await expect(review(async()=>context,args,f.input.businessId,f.context.recoveryEpoch,draft)).rejects.toThrow('UNCLASSIFIED_MONEY_SOURCE_REQUIRED');
});
it('seals the submitted draft before I/O and detaches the returned source values',async()=>{
 const {f,draft,context,args}=setup();let release!:(value:typeof context)=>void;const pending=review(()=>new Promise(resolve=>{release=resolve;}),args,f.input.businessId,f.context.recoveryEpoch,draft),original=draft.reason;draft.reason='Changed while source query was pending';release(context);const result=await pending;context.externalEvidence.push({});context.channel.channel.label='Changed adapter result';expect(result.reason).toBe(original);expect(result.channel.channel.label).not.toBe('Changed adapter result');expect(Object.isFrozen(result.channel.channel)).toBe(true);
});
it('refuses caller supplied source hashes and oversized drafts before querying',async()=>{
 const {f,draft,context,args}=setup(),query=vi.fn(async()=>context);await expect(review(query,args,f.input.businessId,f.context.recoveryEpoch,{...draft,sourceSha256:'a'.repeat(64)})).rejects.toThrow();await expect(review(query,args,f.input.businessId,f.context.recoveryEpoch,{...draft,reason:'x'.repeat(131073)})).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
