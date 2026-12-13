import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {mapUnclassifiedCustomerOriginRanges as map,planUnclassifiedCustomerAttribution as attribute,planUnclassifiedCustomerCorrection as correct} from '../../src/bookkeeping/unclassified-inflow-customer-lineage.ts';
import {replayUnclassifiedInflowRanges as replay} from '../../src/bookkeeping/unclassified-inflow-ranges.ts';
const fixture=()=>{
 const binding={businessId:randomUUID(),itemId:randomUUID(),fundingOriginId:randomUUID(),originalCents:'1000',actualOn:'2026-01-01',groupSequence:'1',asOfOn:'2026-01-31'};
 const customerId=randomUUID(),fundLotId=randomUUID();
 const row={id:randomUUID(),businessId:binding.businessId,itemId:binding.itemId,fundingOriginId:binding.fundingOriginId,operationId:randomUUID(),eventId:randomUUID(),groupSequence:'2',eventSequence:1,componentSequence:1,action:'classify',cause:'customer_payment',cents:'500',effectiveOn:'2026-01-02',ranges:[{offsetCents:'100',cents:'200'},{offsetCents:'700',cents:'300'}],reversesId:null,originalSourceSha256:null,sourceSha256:'a'.repeat(64)};
 const attribution={businessId:binding.businessId,itemId:binding.itemId,fundingOriginId:binding.fundingOriginId,classificationId:row.id,customerId,fundLotId,effectiveOn:row.effectiveOn,cents:row.cents,ranges:row.ranges,sourceSha256:row.sourceSha256};
 const availability={businessId:binding.businessId,customerId,fundLotId,effectiveOn:'2026-01-03',availableRanges:[{firstCent:'201',lastCent:'400'}]};
 return {binding,row,attribution,availability,input:{effectiveOn:availability.effectiveOn,cents:'100'}};
};
it('attributes only still-unidentified portions without another cash leg or root',()=>{
 const f=fixture(),plan=attribute(f.binding,[f.row],{classificationId:randomUUID(),customerId:randomUUID(),fundLotId:randomUUID(),effectiveOn:'2026-01-03',cents:'200'});
 expect(plan.ranges).toEqual([{offsetCents:'0',cents:'100'},{offsetCents:'300',cents:'100'}]);
 expect([plan.unidentifiedBefore,plan.unidentifiedAfter,plan.moneyMovementCents,plan.newFundingOrigin,plan.postingAuthorized]).toEqual(['500','300','0',false,false]);
 expect(plan.journal).toEqual([{purpose:'unidentified_inflow',debitCents:'200',creditCents:'0'},{purpose:'customer_funds',debitCents:'0',creditCents:'200'}]);
 expect(Object.isFrozen(plan.ranges)).toBe(true);expect(Object.isFrozen(plan.journal[0])).toBe(true);
});
it('maps contiguous local customer cents back across disjoint original portions',()=>{
 const f=fixture();expect(map('1000',f.row.ranges,[{firstCent:'151',lastCent:'250'}])).toEqual([{offsetCents:'250',cents:'50'},{offsetCents:'700',cents:'50'}]);
 expect(map('1000',f.row.ranges,[{firstCent:'1',lastCent:'10'},{firstCent:'201',lastCent:'205'}])).toEqual([{offsetCents:'100',cents:'10'},{offsetCents:'700',cents:'5'}]);
});
it('corrects only currently available customer descendants and reverses the liability classification',()=>{
 const f=fixture(),result=correct(f.binding,[f.row],f.attribution,f.availability,f.input);
 expect(result.ranges).toEqual([{offsetCents:'700',cents:'100'}]);expect(result.reversesId).toBe(f.row.id);expect(result.originalSourceSha256).toBe(f.row.sourceSha256);
 expect([result.unidentifiedBefore,result.unidentifiedAfter,result.moneyMovementCents,result.newFundingOrigin,result.postingAuthorized]).toEqual(['500','600','0',false,false]);
 expect(result.journal).toEqual([{purpose:'unidentified_inflow',debitCents:'0',creditCents:'100'},{purpose:'customer_funds',debitCents:'100',creditCents:'0'}]);
 expect(()=>correct(f.binding,[f.row],f.attribution,f.availability,{...f.input,cents:'201'})).toThrow();
});
it('keeps linked partial corrections disjoint and refuses stale availability after a correction',()=>{
 const f=fixture(),first=correct(f.binding,[f.row],f.attribution,f.availability,f.input);
 const reversal={...f.row,id:randomUUID(),operationId:randomUUID(),eventId:randomUUID(),groupSequence:'3',action:'reverse',effectiveOn:f.input.effectiveOn,cents:first.cents,ranges:first.ranges,reversesId:f.row.id,originalSourceSha256:f.row.sourceSha256,sourceSha256:'b'.repeat(64)};
 expect(replay(f.binding,[f.row,reversal]).unidentifiedCents).toBe('600');
 expect(()=>correct(f.binding,[f.row,reversal],f.attribution,f.availability,f.input)).toThrow();
 const next=correct(f.binding,[f.row,reversal],f.attribution,{...f.availability,availableRanges:[{firstCent:'301',lastCent:'400'}]},f.input);
 expect(next.ranges).toEqual([{offsetCents:'800',cents:'100'}]);expect(next.unidentifiedAfter).toBe('700');
});
it.each(['businessId','itemId','fundingOriginId','classificationId','sourceSha256','cents','ranges','effectiveOn'])('refuses mismatched attribution %s',field=>{
 const f=fixture(),changed={...f.attribution,[field]:field==='sourceSha256'?'b'.repeat(64):field==='cents'?'400':field==='ranges'?[{offsetCents:'0',cents:'500'}]:field==='effectiveOn'?'2026-01-01':randomUUID()};
 expect(()=>correct(f.binding,[f.row],changed,f.availability,f.input)).toThrow();
});
it.each(['businessId','customerId','fundLotId','effectiveOn'])('refuses a mismatched descendant snapshot %s',field=>{
 const f=fixture();expect(()=>correct(f.binding,[f.row],f.attribution,{...f.availability,[field]:field==='effectiveOn'?'2026-01-04':randomUUID()},f.input)).toThrow();
});
it.each(['0','-1','01','1.5','9223372036854775808'])('refuses invalid cent amount %s',cents=>{
 const f=fixture();expect(()=>attribute(f.binding,[],{classificationId:randomUUID(),customerId:f.attribution.customerId,fundLotId:f.attribution.fundLotId,effectiveOn:'2026-01-02',cents})).toThrow();
});
it.each([[{firstCent:'0',lastCent:'1'}],[{firstCent:'2',lastCent:'1'}],[{firstCent:'1',lastCent:'501'}],[{firstCent:'1',lastCent:'2'},{firstCent:'2',lastCent:'3'}],[{firstCent:'1',lastCent:'1',extra:true}]].map(ranges=>({ranges})))('refuses malformed or overlapping local ranges %#',({ranges})=>{
 const f=fixture();expect(()=>map('1000',f.row.ranges,ranges)).toThrow();
});
it('preserves maximum signed-bigint cent coordinates without number conversion',()=>{
 const maximum='9223372036854775807';expect(map(maximum,[{offsetCents:'9223372036854775805',cents:'2'}],[{firstCent:'2',lastCent:'2'}])).toEqual([{offsetCents:'9223372036854775806',cents:'1'}]);
 const f=fixture(),plan=attribute({...f.binding,originalCents:maximum},[],{classificationId:randomUUID(),customerId:f.attribution.customerId,fundLotId:f.attribution.fundLotId,effectiveOn:'2026-01-02',cents:maximum});expect(plan.cents).toBe(maximum);
});
it('agrees with an independent per-cent coordinate oracle on fragmented lots',()=>{
 const original=Array.from({length:100},(_,index)=>({offsetCents:String(index*10),cents:'3'})),oracle=original.flatMap(part=>Array.from({length:3},(_,index)=>Number(part.offsetCents)+index));
 for(let first=1;first<=290;first+=7){
  const last=Math.min(300,first+9),actual=map('1000',original,[{firstCent:String(first),lastCent:String(last)}]).flatMap(part=>Array.from({length:Number(part.cents)},(_,index)=>Number(part.offsetCents)+index));
  expect(actual).toEqual(oracle.slice(first-1,last));
 }
});
it('refuses a correction of another cause or before the original customer classification',()=>{
 const f=fixture();expect(()=>correct(f.binding,[{...f.row,cause:'owner_contribution'}],f.attribution,f.availability,f.input)).toThrow();
 expect(()=>correct(f.binding,[f.row],f.attribution,{...f.availability,effectiveOn:'2026-01-01'},{...f.input,effectiveOn:'2026-01-01'})).toThrow();
});
