import {expect,it} from 'vitest';
import {parsePeriodCloseBalanceControls} from '../../src/bookkeeping/period-close-balance-contract';
import {preparePeriodClosePhysicalCount} from '../../src/bookkeeping/period-close-physical-count-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const evidence={reference:'Synthetic retained count',sha256:'a'.repeat(64)};
function fixture(kind='cash'){
 const binding={businessId:id(1),periodId:id(2),generation:'0',startsOn:'2026-06-01',throughOn:'2026-06-30',timeZone:'America/Indianapolis',state:'open' as const};
 const wire={profile:'crest.period-close-balance-control-inventory.v1',businessId:id(1),periodId:id(2),periodGeneration:'0',periodState:'open',startsOn:binding.startsOn,throughOn:binding.throughOn,timeZone:binding.timeZone,asOfOn:binding.throughOn,observedBusinessOn:'2026-07-01',periodElapsed:true,rows:[{accountId:id(3),code:'1010',name:'Synthetic cash',controlKind:kind,normalSide:'debit',accountType:'asset',reportRole:'money',requirement:'cash_and_checks',bookCents:'9007199254740993',openingCents:'9007199254740993',openingComponentCount:'1',moneyCents:'0',moneyMovementCount:'0',recordingErrorCents:'0',recordingErrorCount:'0',periodLineCount:'1',uncoveredLineCount:'0',sourceCents:'9007199254740993',sourceState:'matched',activePhysicalChannel:true,evidenceRequired:true}],arithmeticInventoryComplete:true,taxArithmeticVerified:true,physicalEvidenceVerified:false,classificationReviewVerified:false,completeExceptionInventory:false,lockAuthorized:false,lockPerformed:false,sourceSha256:'b'.repeat(64)};
 const inventory=parsePeriodCloseBalanceControls(wire,binding);
 const input={schemaVersion:1,businessId:id(1),periodId:id(2),periodGeneration:'0',accountId:id(3),sourceSha256:inventory.sourceSha256,asOfOn:binding.throughOn,observedAt:'2026-07-01T03:30:00.000000Z',reason:'Synthetic actual business-local count',evidence,detail:{kind:'cash_count',locations:[{itemId:id(4),location:'Synthetic locked box',amountCents:'9007199254740993'}]}};
 return {inventory,input};
}
it('prepares exact cents on the business-local closing day without authorizing a write',()=>{
 const {inventory,input}=fixture(),prepared=preparePeriodClosePhysicalCount(input,inventory);expect(prepared.countedCents).toBe('9007199254740993');expect(prepared.state).toBe('review_ready');expect(prepared.recordingAuthorized).toBe(false);expect(prepared.lockAuthorized).toBe(false);input.detail.locations[0]!.amountCents='1';expect(prepared.countedCents).toBe('9007199254740993');expect(Object.isFrozen(prepared.detail)).toBe(true);
});
it('keeps a discrepancy visible instead of plugging the ledger',()=>{
 const {inventory,input}=fixture();input.detail.locations[0]!.amountCents='9007199254740990';const result=preparePeriodClosePhysicalCount(input,inventory);expect(result.differenceCents).toBe('-3');expect(result.state).toBe('needs_review');expect(result.bookCents).toBe('9007199254740993');
});
it('rejects stale source, wrong day, duplicate locations, future period and changed scope',()=>{
 const {inventory,input}=fixture();for(const patch of[{sourceSha256:'c'.repeat(64)},{periodGeneration:'2'},{accountId:id(9)},{observedAt:'2026-07-01T04:30:00.000000Z'},{businessId:id(9)}])expect(()=>preparePeriodClosePhysicalCount({...input,...patch},inventory)).toThrow();expect(()=>preparePeriodClosePhysicalCount({...input,detail:{...input.detail,locations:[...input.detail.locations,{...input.detail.locations[0],itemId:id(8)}]}},inventory)).toThrow();expect(()=>preparePeriodClosePhysicalCount(input,{...inventory,periodElapsed:false})).toThrow();
});
it('itemizes checks, rejects duplicate identities and exposes postdated review',()=>{
 const {inventory,input}=fixture('checks'),check={itemId:id(6),sourceNamespace:'synthetic.checks',externalId:'CHECK-1',payer:'Synthetic customer',receivedOn:'2026-06-29',datedOn:'2026-07-02',amountCents:'9007199254740993',evidence};
 const request={...input,detail:{kind:'check_inventory',checks:[check]}};const result=preparePeriodClosePhysicalCount(request,inventory);expect(result.differenceCents).toBe('0');expect(result.state).toBe('needs_review');expect(result.warnings[0]!.code).toBe('postdated_check_requires_review');expect(()=>preparePeriodClosePhysicalCount({...request,detail:{kind:'check_inventory',checks:[check,{...check,itemId:id(7)}]}},inventory)).toThrow();
});
