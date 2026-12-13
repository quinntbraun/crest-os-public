import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {fixture,id} from '../support/unclassified-money-fixture.ts';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb.ts';
import {readUnclassifiedInflowReturnPreparation as review} from '../../src/bookkeeping/unclassified-inflow-return-source.ts';
const hash=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');
function seal<T extends Record<string,unknown>>(value:T){const {sourceSha256,...material}=value;void sourceSha256;return {...material,sourceSha256:hash(material)};}
function setup(){
 const f=fixture('inflow'),business=f.input.businessId,epoch=f.context.recoveryEpoch,actor=f.context.ownerActorId;
 const args=[Buffer.alloc(32),id(),actor,'https://synthetic.invalid',id(),id(),'2026-02-01T00:00:00Z',business];
 const input={itemId:f.input.reference.itemId,fundingOriginId:f.input.reference.fundingOriginId!,channelId:f.input.channel.channelId,effectiveOn:f.input.actualOn,action:'return',cents:'300',reversesId:null as string|null};
 const ranges=[{offsetCents:'0',cents:'300'}];
 const raw=seal({profile:'crest.unclassified-inflow-return-context.v1',businessId:business,ownerActorId:actor,recoveryEpoch:epoch,businessOn:f.context.businessOn,root:{itemId:input.itemId,fundingOriginId:input.fundingOriginId,originalCents:'1000',actualOn:f.input.actualOn,initialEventId:id(),groupSequence:'1',originalEvidenceSha256:'d'.repeat(64)},action:'return',cents:'300',effectiveOn:input.effectiveOn,banking:seal(f.context),history:[] as unknown[],revision:'0',unidentifiedCents:'1000',availableRanges:[{offsetCents:'0',cents:'1000'}],parent:null as unknown,selection:{cents:'300',ranges,sha256:hash(ranges)}});
 return {business,epoch,args,input,raw};
}
it('returns a detached immutable non-posting review with exact cent selection',async()=>{
 const f=setup(),query=vi.fn(async(sql:string,args:unknown[])=>{expect(sql).toContain('read_fictional_unclassified_inflow_return_context');expect(args.slice(8)).toEqual([f.epoch,f.input.itemId,f.input.channelId,f.input.effectiveOn,'return','300',null]);return f.raw;});
 const result=await review(query,f.args,f.business,f.epoch,f.input);expect(result.postingAuthorized).toBe(false);expect(result.selection).toEqual(f.raw.selection);expect(Object.isFrozen(result.selection)).toBe(true);f.raw.selection.ranges[0]!.cents='10';expect((result.selection as {ranges:unknown[]}).ranges).toEqual([{offsetCents:'0',cents:'300'}]);expect(query).toHaveBeenCalledOnce();
});
it.each(['business','actor','epoch','root','date','cents','hash','bankHash','selection','revision','balance','parent'])('refuses altered %s even when an outer digest is supplied',async change=>{
 const f=setup();let raw:Record<string,unknown>=structuredClone(f.raw);
 if(change==='business')raw.businessId=id();if(change==='actor')raw.ownerActorId=id();if(change==='epoch')raw.recoveryEpoch=id();if(change==='root')raw.root={...f.raw.root,fundingOriginId:id()};if(change==='date')raw.effectiveOn='2026-01-16';if(change==='cents')raw.cents='301';if(change==='bankHash')raw.banking={...f.raw.banking,sourceSha256:'0'.repeat(64)};if(change==='selection'){const ranges=[{offsetCents:'1',cents:'300'}];raw.selection={cents:'300',ranges,sha256:hash(ranges)};}if(change==='revision')raw.revision='1';if(change==='balance')raw.unidentifiedCents='999';if(change==='parent')raw.parent={returnId:id(),effectiveOn:f.input.effectiveOn,sourceSha256:'a'.repeat(64)};
 raw=seal(raw);if(change==='hash')raw.sourceSha256='0'.repeat(64);await expect(review(async()=>raw,f.args,f.business,f.epoch,f.input)).rejects.toThrow();
});
it.each(['foreignAuthority','foreignEpoch','unknownField','zero','parent','date'])('refuses malformed %s before I/O',async change=>{
 const f=setup(),input:Record<string,unknown>={...f.input},query=vi.fn();let business=f.business,epoch=f.epoch;
 if(change==='foreignAuthority')business=id();if(change==='foreignEpoch')epoch='invalid';if(change==='unknownField')input.journal=[];if(change==='zero')input.cents='0';if(change==='parent')input.reversesId=id();if(change==='date')input.effectiveOn='2026-02-30';await expect(review(query,f.args,business,epoch,input)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
});
