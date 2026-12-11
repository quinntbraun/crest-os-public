import {expect,it,vi} from 'vitest';
import {createUnclassifiedOutflowApi} from '../../src/client/unclassified-outflow-api';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
import {id} from '../support/unclassified-money-fixture';
const business=id(),epoch=id(),payable=id();
const context={businessId:business,recoveryEpoch:epoch,writeState:'ready',binding:'a'.repeat(43),unclassifiedOutflows174:true,unclassifiedResolutionReferences176:true,unclassifiedResolutionSources176:true} as FinanceAccountContext;
const source={schemaVersion:1,businessId:business,recoveryEpoch:epoch,family:'payable',payableId:payable,sourceSha256:'a'.repeat(64),originalCents:'41',remainingCents:'41',originEffectiveOn:'2026-11-01',originIncurredOn:'2026-11-01',postingAuthorized:false};
it('sends a bound read request and validates its exact response without posting',async()=>{
 const post=vi.fn<Parameters<typeof createUnclassifiedOutflowApi>[0]>(async()=>({status:200,value:source})),signal=AbortSignal.timeout(1000);
 expect(await createUnclassifiedOutflowApi(post).unclassifiedPayableSource(context,payable,signal)).toEqual(source);expect(post).toHaveBeenCalledExactlyOnceWith('unclassified-resolution-source',{reviewEpoch:epoch,family:'payable',targetId:payable},signal,context.binding);
});
it.each([{unclassifiedResolutionSources176:false},{unclassifiedResolutionReferences176:false},{unclassifiedOutflows174:false},{writeState:'paused'},{recoveryEpoch:null}])('refuses unavailable or paused source preparation before transport: %j',async change=>{
 const post=vi.fn();await expect(createUnclassifiedOutflowApi(post).unclassifiedPayableSource({...context,...change} as FinanceAccountContext,payable,AbortSignal.timeout(1000))).rejects.toThrow();expect(post).not.toHaveBeenCalled();
});
it('rejects foreign responses and never retries a failed source read',async()=>{
 const post=vi.fn<Parameters<typeof createUnclassifiedOutflowApi>[0]>(async()=>({status:200,value:{...source,payableId:id()}})),api=createUnclassifiedOutflowApi(post);await expect(api.unclassifiedPayableSource(context,payable,AbortSignal.timeout(1000))).rejects.toThrow();post.mockRejectedValueOnce(Error('SYNTHETIC_LOST_REPLY'));await expect(api.unclassifiedPayableSource(context,payable,AbortSignal.timeout(1000))).rejects.toThrow('SYNTHETIC_LOST_REPLY');expect(post).toHaveBeenCalledTimes(2);
});
