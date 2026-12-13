import 'server-only';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {verifyOrderedReopeningCandidateSource} from './ordered-reopening-source.ts';
// Reuse the complete original/audit/financial/order proofs, while requiring the
// distinct normal row profile at this entry point. No source registration or
// recovery authority can be inferred from supplied rows alone.
export function verifyOwnerWorkspace167Source(capture:CurrentBusinessRows){
 if(capture.profile!=='crest.current-business-rows.v25')throw Error('OWNER_WORKSPACE167_SOURCE_REQUIRED');
 const proof=verifyOrderedReopeningCandidateSource({...capture,profile:'crest.ordered-reopening-business-candidate.v1'});
 return Object.freeze({...proof,profile:'crest.supplied-owner-workspace167-records.v1' as const,sourceSchemaRegistrationVerified:false as const,normalRecoveryAdmission:false as const,completeBackup:false as const,realUseReady:false as const});
}
