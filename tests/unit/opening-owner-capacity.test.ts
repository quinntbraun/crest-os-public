import {expect,it} from 'vitest';
import {verifyOwnerFundingCapacity,verifyOwnerFundingReturnReversalCapacity,verifyOwnerOpeningFundingCapacity} from '../../src/bookkeeping/owner-funding-capacity';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),owner=id(99),root=(n=1)=>({id:id(n),eventId:id(10),effectiveOn:'2026-06-01',sequence:String(n),ownerId:owner,kind:'opening_obligation',sourceId:id(20+n),cents:'100'}),slice=(originId=id(1),cents='20')=>({originId,offsetCents:'0',cents});
const input=(events:unknown[])=>({businessId:id(90),throughOn:'2026-06-30',contributionAccountId:id(31),obligationAccountId:id(23),events});
it('allows genuinely unactivated controls only in the opening-aware model',()=>{
 const empty={...input([]),contributionAccountId:null,obligationAccountId:null};
 expect(verifyOwnerOpeningFundingCapacity(empty).availableContributionCents).toBe('0');
 for(const verify of [verifyOwnerFundingCapacity,verifyOwnerFundingReturnReversalCapacity])expect(()=>verify(empty)).toThrow();
 expect(verifyOwnerOpeningFundingCapacity({...input([root()]),contributionAccountId:null}).unpaidObligationCents).toBe('100');
 expect(()=>verifyOwnerOpeningFundingCapacity({...input([root()]),obligationAccountId:null})).toThrow();
 const correction={id:id(4),eventId:id(14),effectiveOn:'2026-06-02',sequence:'4',ownerId:owner,kind:'to_contribution',slices:[slice()],resultOriginId:id(5),evidence:{reference:'Explicit classification correction',sha256:'a'.repeat(64)},reason:'Correct the evidenced classification'};
 expect(()=>verifyOwnerOpeningFundingCapacity({...input([root(),correction]),contributionAccountId:null})).toThrow();
});
it('keeps multiple named opening obligations in one P27 event distinct',()=>{
 const result=verifyOwnerOpeningFundingCapacity(input([root(),root(2),{id:id(3),eventId:id(13),effectiveOn:'2026-06-02',sequence:'3',ownerId:owner,kind:'reimbursement',slices:[slice()]}]));expect(result.unpaidObligationCents).toBe('180');expect(result.obligations).toHaveLength(2);expect(result.obligations[0]!.source.kind).toBe('approved_opening');expect(result.postingAuthorized).toBe(false);
});
it('keeps the earlier funding and return-reversal entry points closed to openings',()=>{for(const verify of [verifyOwnerFundingCapacity,verifyOwnerFundingReturnReversalCapacity])expect(()=>verify(input([root()]))).toThrow();});
it('reclassifies only selected unpaid opening slices into a new contribution',()=>{
 const evidence={reference:'Explicit erroneous opening classification',sha256:'a'.repeat(64)},result=verifyOwnerOpeningFundingCapacity(input([root(),{id:id(4),eventId:id(14),effectiveOn:'2026-06-02',sequence:'4',ownerId:owner,kind:'to_contribution',slices:[slice()],resultOriginId:id(5),evidence,reason:'Correct the evidenced classification'}]));expect(result.unpaidObligationCents).toBe('80');expect(result.availableContributionCents).toBe('20');expect(result.contributions).toHaveLength(1);
});
it('refuses reused opening evidence and ordinary-event collisions',()=>{expect(()=>verifyOwnerOpeningFundingCapacity(input([root(),{...root(2),sourceId:root().sourceId}]))).toThrow();expect(()=>verifyOwnerOpeningFundingCapacity(input([root(),{...root(2),kind:'obligation'}]))).toThrow();});
