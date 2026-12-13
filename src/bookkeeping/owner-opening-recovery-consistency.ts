// Current opening-aware source composition for an actual restricted snapshot.
// These pure checks cannot admit a backup profile or create source authority.
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {verifyBusinessTransferSourceIntegrity} from './business-transfer-source-integrity.ts';
import {verifyFeeLedgerSourceIntegrity} from './fee-ledger-source-integrity.ts';
import {verifyReceiptFeeSourceIntegrity} from './receipt-fee-source-integrity.ts';
import {verifyCloseWorkReviewSourceIntegrity} from './period-close-work-review-source-integrity.ts';
import {verifyOwnerOpeningReturnSourceIntegrity} from './owner-return-source-integrity.ts';
import {verifyOwnerOpeningSourceCapacity} from './owner-return-source-capacity.ts';
export function verifyOwnerOpeningRecoveryConsistency(capture:CurrentBusinessRows){
 if(capture.profile!=='crest.owner-opening-business-candidate.v1'&&capture.profile!=='crest.current-business-rows.v14')throw Error('OPENING_OWNER_RECOVERY_CONSISTENCY_REQUIRED');
 return Object.freeze({transfers:verifyBusinessTransferSourceIntegrity(capture),ledger:verifyFeeLedgerSourceIntegrity(capture,'ownerOpening'),receipts:verifyReceiptFeeSourceIntegrity(capture,'ownerOpening'),workReviews:verifyCloseWorkReviewSourceIntegrity(capture),ownerSources:verifyOwnerOpeningReturnSourceIntegrity(capture),ownerCapacity:verifyOwnerOpeningSourceCapacity(capture),sourceConsistencyVerified:true as const,assurance:'internal_consistency_only' as const,completeBackup:false as const});
}
