import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {ownerActualReturnBusinessSourceInventory} from './owner-actual-return-source-columns.ts';
import {verifyOwnerActualReturnRecoveryConsistency} from './owner-actual-return-recovery-consistency.ts';
import {verifyOwnerExternalEvidenceSourceIntegrity} from './owner-external-evidence-source-integrity.ts';

// Exhaust the new213-source inventory first. The unchanged211-source financial
// sub-schema is then checked by its existing independent reconstruction, rather
// than relaxing historical verifiers to accept an arbitrary larger dictionary.
export function verifyOwnerExternalEvidenceRecoveryConsistency(capture:CurrentBusinessRows,options:Readonly<{allowCustodyFees?:boolean;allowMixedFees?:boolean}>={}){
 const evidence=verifyOwnerExternalEvidenceSourceIntegrity(capture,options),baseNames=new Set(ownerActualReturnBusinessSourceInventory.map(row=>row.source));
 const sources=capture.sources.filter(source=>baseNames.has(source.source));
 const financial=verifyOwnerActualReturnRecoveryConsistency({...capture,profile:'crest.current-business-rows.v15',sources,recordCount:sources.reduce((count,source)=>count+source.rows.length,0)},options);
 return Object.freeze({evidence,financial,sourceConsistencyVerified:true as const,historicalAuthorizationVerified:false as const,allocationMatchesVerified:false as const,externalCoverageVerified:false as const,completeBackup:false as const});
}
