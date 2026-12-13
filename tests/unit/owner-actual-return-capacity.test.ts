import {expect,it} from 'vitest';
import {verifyOwnerActualCapitalReturnCapacity,verifyOwnerFundingCapacity,verifyOwnerFundingReturnReversalCapacity,verifyOwnerOpeningFundingCapacity} from '../../src/bookkeeping/owner-funding-capacity';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),owner=id(90),evidence={reference:'Synthetic evidenced actual return and explicit contribution election',sha256:'a'.repeat(64)};
const slice=(offsetCents='0',cents='10',originId=id(1))=>({originId,offsetCents,cents});
const root=(n=1,cents='100')=>({id:id(n),eventId:id(100+n),effectiveOn:'2026-06-01',sequence:String(n),ownerId:owner,kind:'contribution',sourceId:id(200+n),cents});
const returned=(n=3,slices=[slice()],flow='external')=>({id:id(n),eventId:id(100+n),effectiveOn:'2026-06-02',sequence:String(n),ownerId:owner,kind:'capital_return',flow,slices});
const received=(n=4,slices=[slice()],extra:Record<string,unknown>={})=>({id:id(n),eventId:id(100+n),effectiveOn:'2026-06-03',sequence:String(n),ownerId:owner,kind:'capital_return_received',slices,originalSettlementId:id(3),resultOriginId:id(300+n),fundingElection:'contribution',flow:'external',externalEvidenceId:id(400+n),evidence,reason:'Synthetic owner expressly contributes the returned funds',confirmed:true,...extra});
const reversal=(n=5,slices=[slice()])=>({id:id(n),eventId:id(100+n),effectiveOn:'2026-06-04',sequence:String(n),ownerId:owner,kind:'capital_return_reversal',slices,originalSettlementId:id(3),correctionKind:'erroneous_no_movement',evidence,reason:'Synthetic source proves selected original outflow never occurred'});
const input=(events:unknown[])=>({businessId:id(99),throughOn:'2026-06-30',contributionAccountId:id(31),obligationAccountId:id(23),events});
const verify=(events:unknown[])=>verifyOwnerActualCapitalReturnCapacity(input(events));

it('keeps the original return consumed and creates a distinct explicitly elected contribution',()=>{
 const result=verify([root(),returned(),received()]);
 expect(result.profile).toBe('crest.supplied-owner-actual-capital-return-capacity.v1');expect(result.availableContributionCents).toBe('100');
 expect(result.contributions[0]).toMatchObject({id:id(1),originalCents:'100',availableCents:'90',returnedCents:'10'});
 expect(result.contributions[1]).toMatchObject({id:id(304),originalCents:'10',availableCents:'10',returnedCents:'0',source:{kind:'actual_capital_return_contribution',id:id(4)}});
 expect(result.capitalReturns?.[0]?.remainingReversibleCents).toBe('0');expect(result.capitalReturnReceipts?.[0]).toMatchObject({cents:'10',originalEventId:id(103),externalEvidenceId:id(404),contributionLotId:id(304)});
 expect(result).toMatchObject({fundingElection:'contribution',actualExternalReceiptVerified:false,custodyRestorationVerified:false,sourceAuthorizationVerified:false,journalPostingVerified:false,cashAvailabilityVerified:false,completeOwnerFundingHistoryVerified:false,postingAuthorized:false});
});
it('uses one original resolution pool for actual receipts and no-movement corrections',()=>{
 const result=verify([root(),returned(3,[slice('20','40')]),received(4,[slice('20','10')]),reversal(5,[slice('30','15')])]);
 expect(result.contributions[0]).toMatchObject({availableCents:'75',returnedCents:'25'});expect(result.contributions[1]?.availableCents).toBe('10');expect(result.capitalReturns?.[0]?.remainingReversibleCents).toBe('15');
 expect(()=>verify([root(),returned(),received(),reversal()])).toThrow();
 expect(()=>verify([root(),returned(),{...reversal(),effectiveOn:'2026-06-03',sequence:'4'},received(6)])).toThrow();
});
it('does not restore the old lot even when the new contribution is returned again',()=>{
 const result=verify([root(),returned(),received(),{...returned(6,[slice('0','10',id(304))]),effectiveOn:'2026-06-05'}]);
 expect(result.availableContributionCents).toBe('90');expect(result.contributions[0]?.returnedCents).toBe('10');expect(result.contributions[1]?.returnedCents).toBe('10');
 expect(()=>verify([root(),returned(),received(),{...returned(6,[slice('0','10',id(304))]),effectiveOn:'2026-06-05'},reversal(7)])).toThrow();
});
it('supports partial receipts from multiple original contribution lots without changing their histories',()=>{
 const original=returned(3,[slice('80','20'),slice('0','10',id(2))]),source=input([root(),root(2,'20'),original,received(4,[slice('85','10'),slice('0','5',id(2))])]),snapshot=JSON.stringify(source),result=verifyOwnerActualCapitalReturnCapacity(source);
 expect(result.capitalReturnReceipts?.[0]?.cents).toBe('15');expect(result.capitalReturns?.[0]?.remainingReversibleCents).toBe('15');expect(result.availableContributionCents).toBe('105');expect(JSON.stringify(source)).toBe(snapshot);
});
it.each([{confirmed:false},{fundingElection:null},{fundingElection:'reimbursement_due'},{flow:'noncash_designation'},{externalEvidenceId:null},{resultOriginId:id(1)},{ownerId:id(91)},{originalSettlementId:id(9)},{effectiveOn:'2026-05-31'},{effectiveOn:'2026-07-01'}])('refuses unsupported or unevidenced actual-return input %j',change=>{
 expect(()=>verify([root(),returned(),received(4,[slice()],change)])).toThrow();
});
it('refuses a physical return of an original noncash designation and overlapping selected ranges',()=>{
 expect(()=>verify([root(),returned(3,[slice()],'noncash_designation'),received()])).toThrow();
 expect(()=>verify([root(),returned(),received(4,[slice('0','6'),slice('5','5')])])).toThrow();
});
it('refuses reuse of an external receipt identity or a new contribution identity across different portions',()=>{
 const first=received(4,[slice('0','5')]);
 expect(()=>verify([root(),returned(),first,received(5,[slice('5','5')],{externalEvidenceId:first.externalEvidenceId})])).toThrow();
 expect(()=>verify([root(),returned(),first,received(5,[slice('5','5')],{resultOriginId:first.resultOriginId})])).toThrow();
 expect(()=>verify([root(),returned(),received(),received(5)])).toThrow();
});
it('handles final int64 offsets exactly without converting cents to floating point',()=>{
 const end='9223372036854775807',parts=[slice('9223372036854775800','7')],result=verify([root(1,end),returned(3,parts),received(4,parts)]);
 expect(result.availableContributionCents).toBe(end);expect(result.contributions[0]?.availableCents).toBe('9223372036854775800');expect(result.contributions[1]?.availableCents).toBe('7');
});
it('keeps older source verifiers closed to actual-return events',()=>{
 const source=input([root(),returned(),received()]);
 for(const old of [verifyOwnerFundingCapacity,verifyOwnerFundingReturnReversalCapacity,verifyOwnerOpeningFundingCapacity])expect(()=>old(source)).toThrow();
});
