import {expect,it} from 'vitest';
import {parseOwnerMoneyDirectory,parseOwnerActualReturnDirectory,parseOwnerMoneyScope} from '../../src/bookkeeping/owner-money-workspace-contract';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const scope=parseOwnerMoneyScope({kind:'contribution',actualOn:'2026-06-30',afterId:null});
const fixture=()=>({schemaVersion:1,businessId:id(1),actualOn:'2026-06-30',businessOn:'2026-11-27',timeZone:'America/Indiana/Indianapolis',kind:'contribution',financeSequence:'10',summary:{contributionCents:'40',owedToOwnerCents:'0',businessCustodyCents:'0'},completeBooks:false,nextCursor:null,rows:[{id:id(10),ownerId:id(2),accountId:id(3),accountCode:'3100',accountName:'Owner contributions',originalCents:'100',availableCents:'40',slices:[{offsetCents:'20',cents:'20'},{offsetCents:'80',cents:'20'}],effectiveOn:'2026-06-01',eventId:id(4),sourceKind:'owner_paid_expense',fundingId:id(5),correctionId:null,channelId:null,openingComponentId:null}]});
it('preserves disjoint restored capacity and the original source',()=>{const parsed=parseOwnerMoneyDirectory(fixture(),id(1),scope);expect(parsed.rows[0]!.availableCents).toBe('40');expect(parsed.rows[0]!.slices).toHaveLength(2);expect(parsed.financeSequence).toBe('10');expect(parsed.completeBooks).toBe(false);});
it('distinguishes a fee-funded owner balance while preserving its original funding identity',()=>{
 const old=fixture(),fee={...old,schemaVersion:2,rows:[{...old.rows[0]!,sourceKind:'owner_paid_fee',actualReturnId:null}]};
 const parsed=parseOwnerActualReturnDirectory(fee,id(1),scope);expect(parsed.rows[0]!.sourceKind).toBe('owner_paid_fee');expect(parsed.rows[0]!.fundingId).toBe(id(5));
 expect(()=>parseOwnerMoneyDirectory({...fee,schemaVersion:1,rows:[{...old.rows[0]!,sourceKind:'owner_paid_fee'}]},id(1),scope)).toThrow();
 for(const change of [{fundingId:null},{correctionId:id(6)},{openingComponentId:id(6)},{actualReturnId:id(6)}])expect(()=>parseOwnerActualReturnDirectory({...fee,rows:[{...fee.rows[0],...change}]},id(1),scope)).toThrow();
});
it('uses the server business date only when the request explicitly asks for today',()=>{const input=parseOwnerMoneyScope({kind:'contribution',actualOn:null,afterId:null}),value=fixture();value.actualOn=value.businessOn;expect(parseOwnerMoneyDirectory(value,id(1),input).actualOn).toBe(value.businessOn);expect(()=>parseOwnerMoneyDirectory(fixture(),id(1),input)).toThrow();});
it('rejects duplicated, overlapping, out-of-origin and incorrectly totalled slices',()=>{
 for(const slices of [[{offsetCents:'20',cents:'20'},{offsetCents:'20',cents:'20'}],[{offsetCents:'20',cents:'30'},{offsetCents:'40',cents:'10'}],[{offsetCents:'90',cents:'40'}],[{offsetCents:'0',cents:'39'}]]){const value=fixture();value.rows[0]!.slices=slices;expect(()=>parseOwnerMoneyDirectory(value,id(1),scope)).toThrow();}
});
it('rejects cross-business, future-dated, unsorted, incomplete-cursor and overclaimed responses',()=>{
 for(const change of [(v:ReturnType<typeof fixture>)=>{v.businessId=id(9);},(v:ReturnType<typeof fixture>)=>{v.rows[0]!.effectiveOn='2026-07-01';},(v:ReturnType<typeof fixture>)=>{v.rows.push({...v.rows[0]!});},(v:ReturnType<typeof fixture>)=>{v.completeBooks=true;},(v:ReturnType<typeof fixture>)=>{v.financeSequence='-1';}]){const value=fixture();change(value);expect(()=>parseOwnerMoneyDirectory(value,id(1),scope)).toThrow();}
 expect(()=>parseOwnerMoneyDirectory({...fixture(),nextCursor:id(10)},id(1),scope)).toThrow();
 expect(()=>parseOwnerMoneyDirectory(fixture(),id(1),{...scope,afterId:id(11)})).toThrow();
});
it('requires the correct source kind, account relationship and declared nullable references',()=>{
 const value=fixture();value.rows[0]!.sourceKind='approved_opening';expect(()=>parseOwnerMoneyDirectory(value,id(1),scope)).toThrow();
 expect(()=>parseOwnerMoneyScope({kind:'custody',actualOn:null,afterId:null,ownerId:id(2)})).toThrow();
 expect(()=>parseOwnerMoneyDirectory({...fixture(),rows:[{...fixture().rows[0],channelId:id(3)}]},id(1),scope)).toThrow();
});
it('binds a distinct actual-receipt source in the v2 directory without relabeling older origins',()=>{
 const old=fixture(),actual={...old,schemaVersion:2,rows:[{...old.rows[0]!,sourceKind:'actual_capital_return',fundingId:null,actualReturnId:id(6)}]};const parsed=parseOwnerActualReturnDirectory(actual,id(1),scope);expect(parsed.schemaVersion).toBe(2);expect(parsed.rows[0]!.actualReturnId).toBe(id(6));expect(parsed.rows[0]!.sourceKind).toBe('actual_capital_return');expect(()=>parseOwnerMoneyDirectory(actual,id(1),scope)).toThrow();expect(()=>parseOwnerActualReturnDirectory(old,id(1),scope)).toThrow();
 const legacy={...old,schemaVersion:2,rows:[{...old.rows[0]!,actualReturnId:null}]};expect(parseOwnerActualReturnDirectory(legacy,id(1),scope).rows[0]!.sourceKind).toBe('owner_paid_expense');
 for(const change of [{actualReturnId:null},{fundingId:id(5)},{correctionId:id(5)},{openingComponentId:id(5)},{channelId:id(5)},{extra:true}])expect(()=>parseOwnerActualReturnDirectory({...actual,rows:[{...actual.rows[0],...change}]},id(1),scope)).toThrow();
 expect(()=>parseOwnerActualReturnDirectory({...legacy,rows:[{...legacy.rows[0],actualReturnId:id(6)}]},id(1),scope)).toThrow();
 const custody={...actual,kind:'custody',rows:[{...actual.rows[0]!,channelId:id(8)}]};expect(parseOwnerActualReturnDirectory(custody,id(1),{...scope,kind:'custody'}).rows[0]!.channelId).toBe(id(8));expect(()=>parseOwnerActualReturnDirectory({...actual,kind:'obligation'},id(1),{...scope,kind:'obligation'})).toThrow();
});
