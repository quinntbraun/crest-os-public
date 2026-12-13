import {verifyOwnerSettlementSourceIntegrity} from './owner-settlement-source-integrity.ts';
import {verifyOwnerFundingSourceIntegrity} from './owner-funding-source-integrity.ts';
import {verifyCloseWorkReviewSourceIntegrity} from './period-close-work-review-source-integrity.ts';
import {customerUuid} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {verifyBusinessTransferSourceIntegrity} from './business-transfer-source-integrity.ts';
import {verifyFeeLedgerSourceIntegrity} from './fee-ledger-source-integrity.ts';
import {verifyReceiptFeeSourceIntegrity} from './receipt-fee-source-integrity.ts';
// Closed candidate150 composition. Format compatibility is not release adoption,
// authenticity, a complete V1 workflow claim or a recoverable private backup.
export function verifyFeeSourceIntegrity(capture:CurrentBusinessRows){
 if(!['crest.current-business-rows.v10','crest.owner-custody-business-candidate.v1','crest.owner-funding-business-candidate.v1'].includes(capture.profile)||!customerUuid(capture.businessId))throw Error('FEE_SOURCE_INTEGRITY_REQUIRED');
 const candidate=capture.profile==='crest.owner-funding-business-candidate.v1'?'ownerFunding':capture.profile==='crest.owner-custody-business-candidate.v1'?'ownerCustody':undefined;
 const transfers=verifyBusinessTransferSourceIntegrity(capture),ledger=verifyFeeLedgerSourceIntegrity(capture,candidate),receipts=verifyReceiptFeeSourceIntegrity(capture,candidate);
 return Object.freeze({transfers,ledger,receipts,...(candidate==='ownerFunding'?{ownerFundingCorrections:verifyOwnerFundingSourceIntegrity(capture),ownerSettlements:verifyOwnerSettlementSourceIntegrity(capture)}:{}),workReviews:verifyCloseWorkReviewSourceIntegrity(capture),sourceConsistencyVerified:true as const,assurance:'internal_consistency_only' as const,completeBackup:false as const});
}
