import {randomUUID} from 'node:crypto';
import {describe,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {recoverSingleEmbeddedFeeOriginal} from '../../src/bookkeeping/embedded-fee-original.ts';
import {sealSingleEmbeddedFeeIdentity} from '../../src/bookkeeping/embedded-fee-contract.ts';

function fixture(){
 const business=randomUUID(),epoch=randomUUID(),event=randomUUID(),sourceOperation=randomUUID();
 const attribution=sealSingleEmbeddedFeeIdentity({operationId:randomUUID(),componentId:randomUUID(),economicFee:{businessId:business,providerNamespace:'synthetic_original_fee',externalAccountId:randomUUID(),namespace:'ProviderFee',id:'Synthetic-Fee-1',normalizationRule:'exact_case_v1'},feeEvidence:{reference:'Synthetic independently retained fee document',sha256:'a'.repeat(64)},reason:'Synthetic original fee attribution'},business,sourceOperation,'100')!;
 const receipt={schemaVersion:1,businessId:business,componentId:attribution.componentId,eventId:event,journalLineId:randomUUID(),operationId:attribution.operationId,mode:'embedded',cents:'100',sourceSha256:'b'.repeat(64),economicFee:attribution.economicFee,feeEvidence:attribution.feeEvidence,reason:attribution.reason};
 const args:unknown[]=['credential',randomUUID(),randomUUID(),'issuer',randomUUID(),randomUUID(),'2026-12-01T00:00:00.000000Z',business];
 return {business,epoch,event,attribution,receipt,args};
}
describe('retained embedded fee operation',()=>{
 it('returns the unchanged verified original using only the original lookup',async()=>{
  const f=fixture(),calls:string[]=[];
  const result=await recoverSingleEmbeddedFeeOriginal(async(sql,args)=>{calls.push(sql);expect(args.slice(-4)).toEqual([f.epoch,f.attribution.operationId,f.epoch,f.attribution.componentId]);return {state:'committed',receipt:f.receipt};},f.args,f.business,f.epoch,f.event,'100',f.attribution);
  expect(result).toEqual(f.receipt);expect(result!.sourceSha256).toBe('b'.repeat(64));expect(calls).toHaveLength(1);expect(calls[0]).toContain('lookup_fictional_fee_attribution_original');expect(calls[0]).not.toContain('attribute_fictional_embedded_fee');
 });
 it('reports absence without submitting a save',async()=>{
  const f=fixture();expect(await recoverSingleEmbeddedFeeOriginal(async()=>({state:'absent'}),f.args,f.business,f.epoch,f.event,'100',f.attribution)).toBeNull();
 });
 it.each(['event','amount','reason','evidenceReference','evidenceHash','economicIdentity'])('rejects changed %s in a purported original',async change=>{
  const f=fixture(),receipt=structuredClone(f.receipt);
  if(change==='event')receipt.eventId=randomUUID();if(change==='amount')receipt.cents='99';if(change==='reason')receipt.reason='Synthetic changed reason';if(change==='evidenceReference')receipt.feeEvidence={...receipt.feeEvidence,reference:'Synthetic changed document'};if(change==='evidenceHash')receipt.feeEvidence={...receipt.feeEvidence,sha256:'c'.repeat(64)};if(change==='economicIdentity')receipt.economicFee={...receipt.economicFee,id:'Synthetic-Fee-2'};
  await expect(recoverSingleEmbeddedFeeOriginal(async()=>({state:'committed',receipt}),f.args,f.business,f.epoch,f.event,'100',f.attribution)).rejects.toThrow();
 });
 it('refuses a conflicting original rather than treating it as absent',async()=>{
  const f=fixture();await expect(recoverSingleEmbeddedFeeOriginal(async()=>({state:'conflict',reason:'operation'}),f.args,f.business,f.epoch,f.event,'100',f.attribution)).rejects.toThrow();
 });
 it('refuses a retired original rather than creating a new attribution',async()=>{
  const f=fixture();await expect(recoverSingleEmbeddedFeeOriginal(async()=>({state:'retired',receipt:{schemaVersion:1,state:'retired',businessId:f.business,operationId:f.attribution.operationId,originalEpoch:f.epoch,reviewEpoch:f.epoch,componentId:f.attribution.componentId,auditEventId:randomUUID()}}),f.args,f.business,f.epoch,f.event,'100',f.attribution)).rejects.toThrow();
 });
 it('refuses a foreign business before querying',async()=>{
  const f=fixture();let calls=0;await expect(recoverSingleEmbeddedFeeOriginal(async()=>{calls++;return {state:'absent'};},f.args,randomUUID(),f.epoch,f.event,'100',f.attribution)).rejects.toThrow();expect(calls).toBe(0);
 });
});
