// Explicit v15 source composition. Source consistency grants no backup or runtime authority.
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {verifyBusinessTransferSourceIntegrity} from './business-transfer-source-integrity.ts';
import {verifyFeeLedgerSourceIntegrity} from './fee-ledger-source-integrity.ts';
import {verifyReceiptFeeSourceIntegrity} from './receipt-fee-source-integrity.ts';
import {verifyCloseWorkReviewSourceIntegrity} from './period-close-work-review-source-integrity.ts';
import {verifyOwnerActualReturnCorrectionSourceIntegrity} from './owner-return-source-integrity.ts';
import {verifyOwnerActualReturnSourceIntegrity} from './owner-actual-return-source-integrity.ts';
import {verifyOwnerActualReturnSourceCapacity} from './owner-return-source-capacity.ts';
export function verifyOwnerActualReturnRecoveryConsistency(capture:CurrentBusinessRows,options:Readonly<{allowCustodyFees?:boolean;allowMixedFees?:boolean}>={}){
 if(capture.profile!=='crest.owner-actual-return-business-candidate.v1'&&capture.profile!=='crest.current-business-rows.v15')throw Error('ACTUAL_RETURN_RECOVERY_CONSISTENCY_REQUIRED');
 return Object.freeze({transfers:verifyBusinessTransferSourceIntegrity(capture),ledger:verifyFeeLedgerSourceIntegrity(capture,options.allowMixedFees?'ownerMixedFee':'ownerActualReturn',options),receipts:verifyReceiptFeeSourceIntegrity(capture,options.allowMixedFees?'ownerMixedFee':'ownerActualReturn'),workReviews:verifyCloseWorkReviewSourceIntegrity(capture),ownerSources:verifyOwnerActualReturnCorrectionSourceIntegrity(capture,options),actualReceipts:verifyOwnerActualReturnSourceIntegrity(capture,options),ownerCapacity:verifyOwnerActualReturnSourceCapacity(capture,options),sourceConsistencyVerified:true as const,historicalAuthorizationVerified:false as const,externalCoverageVerified:false as const,assurance:'internal_consistency_only' as const,completeBackup:false as const});
}
