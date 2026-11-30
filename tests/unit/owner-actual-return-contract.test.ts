import {expect,it} from 'vitest';
import {parseOwnerActualReturnInput,prepareOwnerActualReturn} from '../../src/bookkeeping/owner-actual-return-contract';
import {parseOwnerReturnReview,prepareOwnerReturnReversal} from '../../src/bookkeeping/owner-return-review-contract';
import {parseOwnerCapitalReturnReversalInput} from '../../src/bookkeeping/owner-capital-return-reversal-contract';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),evidence={reference:'Synthetic witnessed actual incoming transfer',sha256:'a'.repeat(64)};
function review(){return parseOwnerReturnReview({schemaVersion:1,businessId:id(1),settlementId:id(2),eventId:id(3),ownerId:id(4),actualOn:'2026-07-01',originalOn:'2026-06-01',originalCents:'20',availableCents:'5',flow:'external',channelLabel:'Synthetic Crest custody',externalEvidenceId:id(5),evidence,reason:'Original reviewed outgoing capital return',custodySlices:[{originalMovementId:id(6),offsetCents:'1',cents:'2'},{originalMovementId:id(6),offsetCents:'7',cents:'3'}],contributionSlices:[{originalMovementId:id(7),offsetCents:'50',cents:'5'}],financeSequence:'19',completeBooks:false,businessOn:'2026-07-01',timeZone:'UTC'},id(1),id(2),'2026-07-01');}
const input=()=>({reference:{operationId:id(10),recoveryEpoch:id(11),receiptId:id(12),contributionLotId:id(13),custodyLotId:id(14)},channelId:id(15),channelVersion:'2',receivedCents:'4',fundingElection:'contribution' as const,externalIdentity:{namespace:'SyntheticBank',id:'RETURN-RECEIPT',rawReference:'Synthetic unique incoming transfer'},evidence:{...evidence},reason:'Owner explicitly contributes the actual funds received',confirmedReceived:true as const,confirmedContribution:true as const});
it('selects separate original custody/contribution ranges while naming new lots and the current sequence',()=>{
 const source=review(),draft=input(),result=prepareOwnerActualReturn(source,draft);
 expect(result.custodySlices).toEqual([{originalMovementId:id(6),offsetCents:'1',cents:'2'},{originalMovementId:id(6),offsetCents:'7',cents:'2'}]);expect(result.contributionSlices).toEqual([{originalMovementId:id(7),offsetCents:'50',cents:'4'}]);expect(result).toMatchObject({receivedCents:'4',fundingElection:'contribution',originalSettlementId:id(2),actualOn:'2026-07-01',expectedFinanceSequence:'19'});
 draft.externalIdentity.rawReference='Changed';draft.evidence.reference='Changed';expect(result.externalIdentity.rawReference).toBe('Synthetic unique incoming transfer');expect(result.evidence.reference).toBe(evidence.reference);expect(Object.isFrozen(result)).toBe(true);
});
it.each([{confirmedReceived:false},{confirmedContribution:false},{fundingElection:null},{fundingElection:'reimbursement_due'},{receivedCents:'0'},{receivedCents:'6'},{channelVersion:'0'},{externalIdentity:null}])('requires explicit receipt/election/evidence and bounded dated amounts %j',change=>{
 expect(()=>prepareOwnerActualReturn(review(),{...input(),...change} as never)).toThrow();
});
it('refuses a physical receipt from a noncash-only original or a review with no remaining ranges',()=>{
 expect(()=>prepareOwnerActualReturn({...review(),flow:'noncash_designation'},input())).toThrow();expect(()=>prepareOwnerActualReturn({...review(),availableCents:'0',custodySlices:[],contributionSlices:[]},input())).toThrow();
});
it('does not interchange actual-receipt and no-movement correction payloads',()=>{
 const actual=prepareOwnerActualReturn(review(),input());expect(()=>parseOwnerCapitalReturnReversalInput(actual)).toThrow();
 const noMovement=prepareOwnerReturnReversal(review(),{cents:'4',reference:{operationId:id(10),recoveryEpoch:id(11),reversalId:id(12)},evidence,reason:'Synthetic evidence the selected outflow never happened'});expect(()=>parseOwnerActualReturnInput(noMovement)).toThrow();
});
it('rejects unequal cash/capital portions, unknown fields, repeated identities and original-identity reuse',()=>{
 const valid=prepareOwnerActualReturn(review(),input());
 for(const changed of [{...valid,receivedCents:'3'},{...valid,extra:'unreviewed'},{...valid,reference:{...valid.reference,custodyLotId:valid.reference.contributionLotId}},{...valid,reference:{...valid.reference,receiptId:valid.originalSettlementId}}])expect(()=>parseOwnerActualReturnInput(changed)).toThrow();
});
