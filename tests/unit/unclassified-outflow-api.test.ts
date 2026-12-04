import {expect,it,vi} from 'vitest';
import {createUnclassifiedOutflowApi} from '../../src/client/unclassified-outflow-api';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
import {fixture} from '../support/unclassified-money-fixture';
const setup=()=>{const f=fixture();return {f,context:{businessId:f.input.businessId,recoveryEpoch:f.input.reference.recoveryEpoch,writeState:'ready',binding:'a'.repeat(43),unclassifiedOutflows174:true} as FinanceAccountContext};};
it('requires the advertised capability and exact authenticated owner/options response',async()=>{
 const {f,context}=setup(),post=vi.fn<Parameters<typeof createUnclassifiedOutflowApi>[0]>(async()=>({status:200,value:{businessId:context.businessId,ownerActorId:f.context.ownerActorId,recoveryEpoch:context.recoveryEpoch,writeState:'ready'}})),api=createUnclassifiedOutflowApi(post),signal=new AbortController().signal;
 expect(await api.unclassifiedOutflowOptions(context,signal)).toMatchObject({ownerActorId:f.context.ownerActorId});
 await expect(api.unclassifiedOutflowOptions({...context,unclassifiedOutflows174:false},signal)).rejects.toThrow();expect(post).toHaveBeenCalledTimes(1);
 post.mockResolvedValueOnce({status:200,value:{businessId:context.businessId,ownerActorId:'not-an-owner',recoveryEpoch:context.recoveryEpoch,writeState:'ready'}});await expect(api.unclassifiedOutflowOptions(context,signal)).rejects.toThrow();
});
it('binds the reviewed body to the requested amount and never submits review as a save',async()=>{
 const {f,context}=setup(),{sourceSha256:unused,...draft}=f.input;void unused;
 const post=vi.fn<Parameters<typeof createUnclassifiedOutflowApi>[0]>(async()=>({status:200,value:{request:f.input,review:{sourceSha256:f.input.sourceSha256,postingAuthorized:false,classificationResolved:false}}})),api=createUnclassifiedOutflowApi(post),signal=new AbortController().signal;
 expect(await api.reviewUnclassifiedOutflow(context,f.context.ownerActorId,draft,signal)).toEqual(f.input);expect(post.mock.calls[0]?.[0]).toBe('unclassified-outflow-review');
 post.mockResolvedValueOnce({status:200,value:{request:{...f.input,cents:'9999'},review:{sourceSha256:f.input.sourceSha256,postingAuthorized:false,classificationResolved:false}}});await expect(api.reviewUnclassifiedOutflow(context,f.context.ownerActorId,draft,signal)).rejects.toThrow();
});
it('does not retry a lost save and permits original lookup during a pause',async()=>{
 const {f,context}=setup(),post=vi.fn<Parameters<typeof createUnclassifiedOutflowApi>[0]>(async()=>{throw Error('network');}),api=createUnclassifiedOutflowApi(post),signal=new AbortController().signal;
 await expect(api.saveUnclassifiedOutflow(context,f.context.ownerActorId,f.input,signal)).rejects.toThrow('network');expect(post).toHaveBeenCalledTimes(1);
 const lookup=vi.fn<Parameters<typeof createUnclassifiedOutflowApi>[0]>(async()=>({status:200,value:{state:'absent'}}));expect(await createUnclassifiedOutflowApi(lookup).recoverUnclassifiedOutflow({...context,writeState:'paused',recoveryEpoch:null},f.context.ownerActorId,f.input.reference,signal)).toEqual({state:'absent'});
 expect(lookup.mock.calls[0]?.[1]).toMatchObject({reviewEpoch:f.input.reference.recoveryEpoch,reference:f.input.reference});
});
