import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash} from 'node:crypto';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb';
import {readUnclassifiedOutflowResolutionPreparation as read} from '../../src/bookkeeping/unclassified-outflow-resolution-source';
import {id} from '../support/unclassified-money-fixture';
function setup(){const businessId=id(),epoch=id(),itemId=id(),args=[Buffer.alloc(32),id(),id(),'https://synthetic.invalid',id(),id(),'2026-02-01T00:00:00Z',businessId],body={profile:'crest.unclassified-outflow-resolution-preparation.v1',recoveryEpoch:epoch,binding:{businessId,itemId,originalCents:'31',actualOn:'2026-01-01',groupSequence:'2',asOfOn:'2026-02-01'},entries:[] as unknown[],knownEmptyResolutionHistory:true,typedResolutionPostingSupported:false,postingAuthorized:false,cleanCloseEligible:false};const seal=(value:typeof body)=>({...value,sourceSha256:createHash('sha256').update(postgresJsonb(value)).digest('hex')});return{businessId,epoch,itemId,args,body,seal};}
it('uses the exact authorized original amount without authorizing classification or close',async()=>{
 const {businessId,epoch,itemId,args,body,seal}=setup(),query=vi.fn(async()=>seal(body)),result=await read(query,args,businessId,epoch,itemId);expect(query).toHaveBeenCalledOnce();expect(query.mock.calls[0]).toEqual([expect.stringContaining('read_fictional_unclassified_outflow_resolution_preparation'),[...args,epoch,itemId]]);expect(result.capacity.unresolvedCents).toBe('31');expect(result.capacity.classifiedCents).toBe('0');expect(result.postingAuthorized).toBe(false);expect(result.cleanCloseEligible).toBe(false);body.binding.originalCents='100';expect(result.capacity.originalCents).toBe('31');
});
it('refuses rehashed foreign scopes, epochs, unsupported entries and authority flags',async()=>{
 for(const change of ['business','item','epoch','entries','supported','posting','close'] as const){const {businessId,epoch,itemId,args,body,seal}=setup();if(change==='business')body.binding.businessId=id();if(change==='item')body.binding.itemId=id();if(change==='epoch')body.recoveryEpoch=id();if(change==='entries')body.entries=[{}];if(change==='supported')body.typedResolutionPostingSupported=true;if(change==='posting')body.postingAuthorized=true;if(change==='close')body.cleanCloseEligible=true;await expect(read(async()=>seal(body),args,businessId,epoch,itemId)).rejects.toThrow('UNCLASSIFIED_OUTFLOW_RESOLUTION_SOURCE_REQUIRED');}
});
it('refuses changed source bytes and invalid request scope',async()=>{
 const {businessId,epoch,itemId,args,body,seal}=setup(),wire=seal(body);wire.binding.originalCents='32';await expect(read(async()=>wire,args,businessId,epoch,itemId)).rejects.toThrow();const query=vi.fn(async()=>seal(body));await expect(read(query,args,id(),epoch,itemId)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
