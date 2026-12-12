import {expect,it} from 'vitest';
import {parsePeriodCloseBalanceControls} from '../../src/bookkeeping/period-close-balance-contract';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const binding={businessId:id(1),periodId:id(2),generation:'0',startsOn:'2026-06-01',throughOn:'2026-06-30',timeZone:'UTC',state:'open' as const};
 const row={accountId:id(3),code:'1010',name:'Synthetic cash',controlKind:'cash',normalSide:'debit',accountType:'asset',reportRole:'cash',requirement:'cash_and_checks',bookCents:'9007199254740993',openingCents:'9007199254740993',openingComponentCount:'1',moneyCents:'0',moneyMovementCount:'0',recordingErrorCents:'0',recordingErrorCount:'0',periodLineCount:'1',uncoveredLineCount:'0' as string|null,sourceCents:'9007199254740993' as string|null,sourceState:'matched',activePhysicalChannel:true,evidenceRequired:true};
 const wire={profile:'crest.period-close-balance-control-inventory.v1',businessId:binding.businessId,periodId:binding.periodId,periodGeneration:'0',periodState:'open',startsOn:binding.startsOn,throughOn:binding.throughOn,timeZone:binding.timeZone,asOfOn:binding.throughOn,observedBusinessOn:'2026-07-01',periodElapsed:true,rows:[row],arithmeticInventoryComplete:true,taxArithmeticVerified:true,physicalEvidenceVerified:false,classificationReviewVerified:false,completeExceptionInventory:false,lockAuthorized:false,lockPerformed:false,sourceSha256:'a'.repeat(64)};
 return {binding,wire};
}
it('keeps exact matched cash separate from a physical count and preserves immutable copied facts',()=>{
 const {binding,wire}=fixture(),parsed=parsePeriodCloseBalanceControls(wire,binding);expect(parsed.rows[0]!.bookCents).toBe('9007199254740993');expect(parsed.groups.find(row=>row.requirement==='cash_and_checks')!.state).toBe('needs_review');expect(parsed.physicalEvidenceVerified).toBe(false);wire.rows[0]!.bookCents='1';expect(parsed.rows[0]!.bookCents).toBe('9007199254740993');expect(Object.isFrozen(parsed.rows[0])).toBe(true);
});
it('does not hide uncovered offsetting lines behind a matching net balance',()=>{
 const {binding,wire}=fixture();wire.rows[0]!.uncoveredLineCount='2';wire.rows[0]!.sourceState='unavailable';expect(parsePeriodCloseBalanceControls(wire,binding).groups.find(row=>row.requirement==='cash_and_checks')!.state).toBe('unavailable');wire.rows[0]!.sourceState='matched';expect(()=>parsePeriodCloseBalanceControls(wire,binding)).toThrow();
});
it('checks signed credit balances and includes debt as a required control',()=>{
 const {binding,wire}=fixture();Object.assign(wire.rows[0]!,{controlKind:'debt',normalSide:'credit',accountType:'liability',requirement:'debt_and_other_liabilities',bookCents:'-9007199254740993',openingCents:'-9007199254740993',sourceCents:'-9007199254740993',activePhysicalChannel:false});expect(parsePeriodCloseBalanceControls(wire,binding).groups.find(row=>row.requirement==='debt_and_other_liabilities')!.evidenceRequiredIds).toEqual([id(3)]);
});
it('distinguishes the registered tax proof from independently materialized source sums',()=>{
 const {binding,wire}=fixture();Object.assign(wire.rows[0]!,{controlKind:'tax_payable',normalSide:'credit',accountType:'liability',requirement:'tax_classification',bookCents:'-100',openingCents:'-100',sourceCents:null,uncoveredLineCount:null,sourceState:'kernel_verified',activePhysicalChannel:false});expect(parsePeriodCloseBalanceControls(wire,binding).rows[0]!.sourceCents).toBe(null);wire.rows[0]!.sourceState='matched';expect(()=>parsePeriodCloseBalanceControls(wire,binding)).toThrow();
});
it('refuses a changed source sum, waived evidence requirement, future balance or forged global review',()=>{
 for(const mutate of[(wire:ReturnType<typeof fixture>['wire'])=>{wire.rows[0]!.moneyCents='1';},(wire:ReturnType<typeof fixture>['wire'])=>{wire.rows[0]!.evidenceRequired=false;},(wire:ReturnType<typeof fixture>['wire'])=>{wire.asOfOn='2026-07-01';},(wire:ReturnType<typeof fixture>['wire'])=>{wire.physicalEvidenceVerified=true;}]){const {binding,wire}=fixture();mutate(wire);expect(()=>parsePeriodCloseBalanceControls(wire,binding)).toThrow();}
});

it('accepts a valid ordinary contra asset without inventing a debit normal side',()=>{
 const {binding,wire}=fixture();Object.assign(wire.rows[0]!,{controlKind:null,normalSide:'credit',reportRole:'contra_asset',requirement:'assets_and_prepaids',activePhysicalChannel:false});
 expect(parsePeriodCloseBalanceControls(wire,binding).rows[0]!.normalSide).toBe('credit');
});
it('refuses to call negative cash valid merely because its sources match',()=>{
 const {binding,wire}=fixture();Object.assign(wire.rows[0]!,{bookCents:'-100',openingCents:'-100',sourceCents:'-100',sourceState:'economic_violation'});
 const parsed=parsePeriodCloseBalanceControls(wire,binding);expect(parsed.groups.find(row=>row.requirement==='cash_and_checks')!.mismatchedIds).toEqual([id(3)]);
 wire.rows[0]!.sourceState='matched';expect(()=>parsePeriodCloseBalanceControls(wire,binding)).toThrow();
});
