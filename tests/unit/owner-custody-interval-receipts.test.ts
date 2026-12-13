import {it,expect} from 'vitest';
import {parseOwnerCustodyIntervalReceipts} from '../../src/bookkeeping/owner-custody-interval-receipts';
import {custodyIntervalMatchingFixture,custodyIntervalTestId as id,custodyIntervalTestBusinessId as business,custodyIntervalTestRequest as request} from '../fixtures/owner-custody-interval';
function fixture(zero=false){
 const base=custodyIntervalMatchingFixture();base.envelopes=[];const net=zero?'0':'95',end=zero?'100':'195';base.endBookCents=end;base.boundaries.end={...base.boundaries.end,bookCents:end,remainingLotCents:end,controlBalanceCents:end};
 const movement={id:id(20),eventId:id(21),channelVersionId:id(8),ownerId:base.ownerId,accountId:base.accountId,effectiveOn:'2026-07-01',financeSequence:'2',template:'P03',direction:'increase',cause:'receipt',flow:'external',cents:net,evidenceId:id(22),sourceSha256:'a'.repeat(64)};
 const receipt={paymentId:id(23),eventId:id(21),effectiveOn:'2026-07-01',grossCents:'100',feeCents:zero?'100':'5',netCents:net,zeroNetEvidenceId:zero?id(22):null as string|null,feeComponents:[{id:id(24),cents:zero?'100':'5',expectedRemainingCents:zero?'100':'5',sourceSha256:'b'.repeat(64)}]};
 return {...base,movements:zero?[]:[movement],embeddedReceipts:[receipt]};
}
it('projects gross and fee while excluding the duplicate net custody component',()=>{const proof=parseOwnerCustodyIntervalReceipts(fixture(),business,request),receipt=proof.receipts[0]!;expect(receipt.components.map(row=>row.kind)).toEqual(['receipt_gross','receipt_fee']);expect(receipt.components.map(row=>row.signedCents)).toEqual(['100','-5']);expect(receipt.custodyMovementId).toBe(id(20));expect(proof.receiptAttributionReviewCount).toBe(0);expect(proof.postingAuthorized).toBe(false);expect(proof.closeAuthorized).toBe(false);});
it('preserves zero-net receipts with gross obligations and no fake cash',()=>{const receipt=parseOwnerCustodyIntervalReceipts(fixture(true),business,request).receipts[0]!;expect(receipt.netCents).toBe('0');expect(receipt.custodyMovementId).toBe(null);expect(receipt.components.map(row=>row.signedCents)).toEqual(['100','-100']);});
it('retains an explicit fee-attribution gap without inventing missing components',()=>{const input=fixture();input.embeddedReceipts[0]!.feeComponents[0]!.cents='3';const proof=parseOwnerCustodyIntervalReceipts(input,business,request);expect(proof.receiptAttributionReviewCount).toBe(1);expect(proof.receipts[0]!.unattributedFeeCents).toBe('2');expect(proof.receipts[0]!.components).toEqual([]);});
it('refuses gross/net mismatch and missing, duplicated or wrong-direction custody',()=>{
 const missing=fixture();missing.movements=[];expect(()=>parseOwnerCustodyIntervalReceipts(missing,business,request)).toThrow();
 const wrong=fixture();wrong.movements[0]!.direction='decrease';expect(()=>parseOwnerCustodyIntervalReceipts(wrong,business,request)).toThrow();
 const extra=fixture(true);extra.movements=[{...fixture().movements[0]!}];expect(()=>parseOwnerCustodyIntervalReceipts(extra,business,request)).toThrow();
 const mismatch=fixture();mismatch.embeddedReceipts[0]!.grossCents='101';expect(()=>parseOwnerCustodyIntervalReceipts(mismatch,business,request)).toThrow();
});
it('refuses overlapping attribution fragments or reused component identities',()=>{
 const input=fixture(),component=input.embeddedReceipts[0]!.feeComponents[0]!;input.embeddedReceipts[0]!.feeComponents=[{...component,cents:'3'},{...component,id:id(25),cents:'2',expectedRemainingCents:'3'}];expect(()=>parseOwnerCustodyIntervalReceipts(input,business,request)).toThrow();
 const duplicate=fixture();duplicate.embeddedReceipts[0]!.feeComponents.push({...duplicate.embeddedReceipts[0]!.feeComponents[0]!});expect(()=>parseOwnerCustodyIntervalReceipts(duplicate,business,request)).toThrow();
});
it('keeps missing zero-net provider evidence visibly unresolved',()=>{const input=fixture(true);input.embeddedReceipts[0]!.zeroNetEvidenceId=null;const proof=parseOwnerCustodyIntervalReceipts(input,business,request);expect(proof.receiptAttributionReviewCount).toBe(1);expect(proof.receipts[0]!.zeroNetEvidenceMissing).toBe(true);expect(proof.externalCoverageVerified).toBe(false);});
