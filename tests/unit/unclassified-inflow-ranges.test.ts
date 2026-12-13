import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {replayUnclassifiedInflowRanges as replay,planUnclassifiedInflowReturnRanges as plan} from '../../src/bookkeeping/unclassified-inflow-ranges.ts';

type Binding=Parameters<typeof replay>[0];
const binding=():Binding=>({businessId:randomUUID(),itemId:randomUUID(),fundingOriginId:randomUUID(),originalCents:'1000',actualOn:'2026-01-01',groupSequence:'1',asOfOn:'2026-01-31'});
type Cause='customer_payment'|'owner_contribution'|'borrowing'|'transfer_arrival'|'supplier_refund_claim'|'supplier_refund_cost'|'other_income'|'mistaken_return';
function entry(b:Binding,group:number,ranges:readonly (readonly [string|number,string|number])[],cause:Cause='mistaken_return',on='2026-01-02'){
 return {id:randomUUID(),businessId:b.businessId,itemId:b.itemId,fundingOriginId:b.fundingOriginId,operationId:randomUUID(),eventId:randomUUID(),groupSequence:String(group),eventSequence:1,componentSequence:1,action:'classify',cause,cents:ranges.reduce((sum,range)=>sum+BigInt(range[1]),0n).toString(),effectiveOn:on,ranges:ranges.map(([offset,cents])=>({offsetCents:String(offset),cents:String(cents)})),reversesId:null as string|null,originalSourceSha256:null as string|null,sourceSha256:'a'.repeat(64)};
}
function reverse(b:Binding,group:number,parent:ReturnType<typeof entry>,ranges:readonly (readonly [string|number,string|number])[],on='2026-01-03'){
 return {...entry(b,group,ranges,parent.cause,on),action:'reverse',reversesId:parent.id,originalSourceSha256:parent.sourceSha256};
}
it('starts with the exact original root and never grants posting authority',()=>{
 const b=binding(),result=replay(b,[]);expect(result.unidentifiedCents).toBe('1000');expect(result.availableRanges).toEqual([{offsetCents:'0',cents:'1000'}]);expect(result.directNetReturnedCents).toBe('0');expect(result.customerAttributedCents).toBe('0');expect(result.terminalNoncustomerCents).toBe('0');expect(result.postingAuthorized).toBe(false);expect(result.fullFinancialInterpretation).toBe(false);expect(result.completeBackup).toBe(false);
});
it('conserves the root across unidentified, returned, customer and noncustomer portions',()=>{
 const b=binding(),rows=[entry(b,2,[[200,200]]),entry(b,3,[[0,200]],'customer_payment'),entry(b,4,[[400,600]],'owner_contribution')],r=replay(b,rows);
 expect([r.unidentifiedCents,r.directNetReturnedCents,r.customerAttributedCents,r.terminalNoncustomerCents]).toEqual(['0','200','200','600']);expect(r.availableRanges).toEqual([]);expect(()=>plan(b,rows,'1',b.asOfOn)).toThrow();
});
it('restores only selected cents of a linked correction and plans over remaining gaps',()=>{
 const b=binding(),first=entry(b,2,[[100,400]]),correction=reverse(b,3,first,[[200,100]]),owner=entry(b,4,[[200,50]],'owner_contribution','2026-01-03'),rows=[first,correction,owner],result=replay(b,rows);
 expect(result.unidentifiedCents).toBe('650');expect(result.directNetReturnedCents).toBe('300');expect(result.terminalNoncustomerCents).toBe('50');
 const proposed=plan(b,rows,'200',b.asOfOn);expect(proposed.ranges).toEqual([{offsetCents:'0',cents:'100'},{offsetCents:'250',cents:'50'},{offsetCents:'500',cents:'50'}]);expect(proposed.unidentifiedAfter).toBe('450');expect(proposed.postingAuthorized).toBe(false);
 expect(replay(b,rows)).toEqual(result);expect(Object.isFrozen(proposed.ranges)).toBe(true);
});
it('rejects duplicated portions even when the combined amount is below root capacity',()=>{
 const b=binding(),first=entry(b,2,[[0,200]]),overlap=entry(b,3,[[100,200]],'owner_contribution');expect(()=>replay(b,[first,overlap])).toThrow();
});
it('does not backdate reuse before a correction makes those exact cents available',()=>{
 const b=binding(),first=entry(b,2,[[0,500]],'mistaken_return','2026-01-01'),correction=reverse(b,3,first,[[0,500]],'2026-01-10');
 expect(()=>replay(b,[first,correction,entry(b,4,[[0,500]],'owner_contribution','2026-01-05')])).toThrow();
 expect(replay(b,[first,correction,entry(b,4,[[500,500]],'owner_contribution','2026-01-05')]).terminalNoncustomerCents).toBe('500');
 expect(replay(b,[first,correction,entry(b,4,[[0,500]],'owner_contribution','2026-01-10')]).terminalNoncustomerCents).toBe('500');
});
it('binds a return plan to its actual date and excludes portions released later',()=>{
 const b=binding(),first=entry(b,2,[[0,500]],'mistaken_return','2026-01-01'),correction=reverse(b,3,first,[[0,500]],'2026-01-10'),rows=[first,correction];
 const prior=plan(b,rows,'500','2026-01-05');expect(prior.effectiveOn).toBe('2026-01-05');expect(prior.ranges).toEqual([{offsetCents:'500',cents:'500'}]);
 expect(()=>plan(b,rows,'501','2026-01-05')).toThrow();expect(plan(b,rows,'1000','2026-01-10').cents).toBe('1000');
 for(const date of ['2025-12-31','2026-02-01','not-a-date'])expect(()=>plan(b,rows,'1',date)).toThrow();
});
it('allows atomic same-date reversal and reclassification but refuses mixed-date reversal groups',()=>{
 const b=binding(),first=entry(b,2,[[0,500]]),correction=reverse(b,3,first,[[0,500]]),replacement={...entry(b,3,[[0,500]],'borrowing','2026-01-03'),operationId:correction.operationId,eventId:correction.eventId,componentSequence:2};
 expect(replay(b,[first,correction,replacement]).terminalNoncustomerCents).toBe('500');expect(()=>replay(b,[first,correction,{...replacement,effectiveOn:'2026-01-04',eventId:randomUUID(),eventSequence:2}])).toThrow();
});
it.each(['parent','hash','cause','portion','secondReversal','date'])('refuses invalid correction %s',change=>{
 const b=binding(),first=entry(b,2,[[0,200]]),correction=reverse(b,3,first,[[0,100]]),rows=[first,correction];
 if(change==='parent')correction.reversesId=randomUUID();if(change==='hash')correction.originalSourceSha256='b'.repeat(64);if(change==='cause')correction.cause='borrowing';if(change==='portion')correction.ranges=[{offsetCents:'300',cents:'100'}];if(change==='secondReversal')rows.push(reverse(b,4,first,[[0,100]]));if(change==='date')correction.effectiveOn='2026-01-01';
 expect(()=>replay(b,rows)).toThrow();
});
it.each(['business','item','origin','operation','event','position','id','rootGroup','futureDate','beforeRoot','amount','unknownCause','extraField'])('refuses invalid history %s',change=>{
 const b=binding(),first=entry(b,2,[[0,100]]),second=entry(b,3,[[100,100]]),rows=[first,second];
 if(change==='business')second.businessId=randomUUID();if(change==='item')second.itemId=randomUUID();if(change==='origin')second.fundingOriginId=randomUUID();if(change==='operation')second.operationId=first.operationId;if(change==='event')second.eventId=first.eventId;if(change==='position'){second.groupSequence=first.groupSequence;second.operationId=first.operationId;}if(change==='id')second.id=first.id;if(change==='rootGroup')first.groupSequence=b.groupSequence;if(change==='futureDate')second.effectiveOn='2026-02-01';if(change==='beforeRoot')second.effectiveOn='2025-12-31';if(change==='amount')second.cents='101';if(change==='unknownCause')Object.assign(second,{cause:'free_text_account'});if(change==='extraField')Object.assign(second,{journal:[]});
 expect(()=>replay(b,rows)).toThrow();
});
it.each(['overlap','unordered','outside','zero','negative','rounded'])('refuses malformed selected ranges: %s',change=>{
 const b=binding(),row=entry(b,2,[[0,100]]);
 if(change==='overlap')row.ranges=[{offsetCents:'0',cents:'50'},{offsetCents:'25',cents:'50'}];if(change==='unordered')row.ranges=[{offsetCents:'50',cents:'50'},{offsetCents:'0',cents:'50'}];if(change==='outside')row.ranges=[{offsetCents:'999',cents:'100'}];if(change==='zero')row.ranges=[{offsetCents:'0',cents:'0'}];if(change==='negative')row.ranges=[{offsetCents:'-1',cents:'100'}];if(change==='rounded')row.ranges=[{offsetCents:'0',cents:'1e2'}];expect(()=>replay(b,[row])).toThrow();
});
it('retains exact int64 cents and group ordinals beyond JavaScript integer precision',()=>{
 const b={...binding(),originalCents:'9223372036854775807',groupSequence:'9007199254740991'},first={...entry(b,2,[['1','9223372036854775806']]),groupSequence:'9007199254740992'},second={...entry(b,3,[[0,1]],'borrowing'),groupSequence:'9007199254740993'};
 expect(plan(b,[first],'1',b.asOfOn).ranges).toEqual([{offsetCents:'0',cents:'1'}]);const r=replay(b,[first,second]);expect(r.directNetReturnedCents).toBe('9223372036854775806');expect(r.terminalNoncustomerCents).toBe('1');expect(r.unidentifiedCents).toBe('0');
});
it('checks fragmented supplied history against a per-cent oracle without mutating it',()=>{
 const b={...binding(),originalCents:'400'},rows:ReturnType<typeof entry>[]=[],used=Array<boolean>(400).fill(false);let group=2;
 for(let offset=0;offset<400;offset+=2){rows.push(entry(b,group++,[[offset,1]]));used[offset]=true;}
 const original=JSON.stringify(rows),result=replay(b,rows);expect(result.directNetReturnedCents).toBe(String(used.filter(Boolean).length));expect(result.unidentifiedCents).toBe(String(used.filter(value=>!value).length));
 const returned=new Set<number>();for(const slice of result.availableRanges)for(let n=Number(slice.offsetCents);n<Number(slice.offsetCents)+Number(slice.cents);n++)returned.add(n);
 for(let n=0;n<400;n++)expect(returned.has(n)).toBe(!used[n]);expect(JSON.stringify(rows)).toBe(original);
});
it('rejects empty, zero and over-capacity return plans',()=>{
 const b=binding();for(const cents of ['0','-1','1001','1.1'])expect(()=>plan(b,[],cents,b.asOfOn)).toThrow();
});
