import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {ownerExternalEvidenceBusinessSourceInventory} from './owner-external-evidence-source-columns.ts';
import {verifyOwnerExternalEvidenceRecoveryConsistency} from './owner-external-evidence-recovery-consistency.ts';
import {verifyOwnerExternalMatchSourceIntegrity} from './owner-external-match-source-integrity.ts';
type Capture=Omit<CurrentBusinessRows,'profile'>&Readonly<{profile:string}>;
export function verifyOwnerExternalMatchRecoveryConsistency(capture:Capture,options:Readonly<{allowCorrectionCommands?:boolean;allowCustodyFees?:boolean;allowMixedFees?:boolean;aliasSource?:CurrentBusinessRows['sources'][number]}>={}){
 const matching=verifyOwnerExternalMatchSourceIntegrity(capture,options),names=new Set(ownerExternalEvidenceBusinessSourceInventory.map(source=>source.source)),sources=capture.sources.filter(source=>names.has(source.source));
 const evidenceAndFinance=verifyOwnerExternalEvidenceRecoveryConsistency({...capture,profile:'crest.current-business-rows.v16',sources,recordCount:sources.reduce((count,source)=>count+source.rows.length,0)},options);
 return Object.freeze({matching,evidenceAndFinance,sourceConsistencyVerified:true as const,historicalAuthorizationVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const,completeBackup:false as const});
}
