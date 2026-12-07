import {it,expect} from 'vitest';
import {verifyOwnerFundingCapacity,verifyOwnerFundingReturnReversalCapacity} from '../../src/bookkeeping/owner-funding-capacity.ts';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),owner=id(90),evidence={reference:'Synthetic proof the recorded return did not occur',sha256:'a'.repeat(64)};
const root=(n=1,cents='100')=>({id:id(n),eventId:id(100+n),effectiveOn:'2026-06-01',sequence:String(n),ownerId:owner,kind:'contribution',sourceId:id(200+n),cents});
const slice=(n=1,offsetCents='0',cents='10')=>({originId:id(n),offsetCents,cents});
const returned=(n=3,slices=[slice()])=>({id:id(n),eventId:id(100+n),effectiveOn:'2026-06-02',sequence:String(n),ownerId:owner,kind:'capital_return',slices});
const reversal=(n=4,original=3,slices=[slice()])=>({...returned(n,slices),kind:'capital_return_reversal',originalSettlementId:id(original),correctionKind:'erroneous_no_movement',evidence,reason:'Synthetic linked correction of an erroneous return'});
const input=(events:unknown[])=>({businessId:id(99),throughOn:'2026-06-30',contributionAccountId:id(31),obligationAccountId:id(23),events});
const verify=(events:unknown[])=>verifyOwnerFundingReturnReversalCapacity(input(events));
it('partially restores only the named original returned ranges and retains both events',()=>{
 const result=verify([root(),returned(3,[slice(1,'20','40')]),reversal(4,3,[slice(1,'30','20')])]);expect(result.contributions[0]).toMatchObject({originalCents:'100',availableCents:'80',returnedCents:'20'});expect(result.capitalReturns?.[0]).toMatchObject({id:id(3),remainingReversibleCents:'20'});expect(result.capitalReturnReversals?.[0]).toMatchObject({originalSettlementId:id(3),originalEventId:id(103),cents:'20'});expect(result).toMatchObject({custodyRestorationVerified:false,journalPostingVerified:false,postingAuthorized:false});
});
it('refuses to restore the first return twice even after the capital is returned again',()=>{
 const history=[root(),returned(),reversal(),returned(5)];expect(verify(history).contributions[0]).toMatchObject({availableCents:'90',returnedCents:'10'});expect(()=>verify([...history,reversal(6)])).toThrow();expect(verify([...history,reversal(6,5)]).availableContributionCents).toBe('100');
});
it('restores multiple original contributions without creating duplicate lots',()=>{
 const result=verify([root(),root(2),returned(3,[slice(),slice(2)]),reversal(4,3,[slice(1,'5','5'),slice(2)])]);expect(result.contributions).toHaveLength(2);expect(result.availableContributionCents).toBe('195');expect(result.capitalReturns?.[0]!.remainingReversibleCents).toBe('5');
});
it('allows a linked selection spanning adjacent original slices',()=>{
 const result=verify([root(),returned(3,[slice(1,'0','5'),slice(1,'5','5')]),reversal(4,3,[slice(1,'2','6')])]);expect(result.availableContributionCents).toBe('96');
});
it('refuses nonreturned, overlapping, foreign-owner, future and non-correction sources',()=>{
 for(const changes of [{slices:[slice(1,'20','1')]},{slices:[slice(),slice()]},{ownerId:id(91)},{originalSettlementId:id(98)},{correctionKind:'actual_returned_transfer'},{effectiveOn:'2026-06-01'}])expect(()=>verify([root(),returned(),{...reversal(),...changes}])).toThrow();
 expect(()=>verify([root(),{...returned(),kind:'reimbursement'},reversal()])).toThrow();
});
it('keeps the older replay entry point closed to new reversal records',()=>{expect(()=>verifyOwnerFundingCapacity(input([root(),returned(),reversal()]))).toThrow();});
it('preserves exact int64-end offsets and copies frozen evidence',()=>{
 const maximum=9223372036854775807n,source=input([root(1,maximum.toString()),returned(3,[slice(1,(maximum-2n).toString(),'2')]),reversal(4,3,[slice(1,(maximum-1n).toString(),'1')])]),before=structuredClone(source),result=verifyOwnerFundingReturnReversalCapacity(source);expect(result.availableContributionCents).toBe((maximum-1n).toString());expect(source).toEqual(before);expect(Object.isFrozen(result.capitalReturnReversals?.[0]?.slices)).toBe(true);
});
