import 'server-only';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from './owner-external-match-correction-integrity.ts';

// Same physical214-source dictionary; a distinct rule profile. Neither the
// normal160 source formatter nor its older fee interpreter adopts this mode.
export function verifyOwnerCustodyFeeSource(capture:CurrentBusinessRows){
 if(capture.profile!=='crest.owner-custody-fee-business-candidate.v1')throw Error('OWNER_CUSTODY_FEE_SOURCE_REQUIRED');
 return verifyOwnerExternalMatchCorrectionIntegrity({...capture,profile:'crest.current-business-rows.v18'},{allowCustodyFees:true});
}
export async function captureOwnerCustodyFeeSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){
 const envelope=await captureHeldOwnerCandidateSource('custodyFee',businessId,query,check);verifyOwnerCustodyFeeSource(envelope.forRecoveryTools());return envelope;
}
export function formatOwnerCustodyFeeSource(envelope:Awaited<ReturnType<typeof captureOwnerCustodyFeeSource>>,appReleaseId:string){
 return formatHeldOwnerCandidateSource('custodyFee',envelope,appReleaseId);
}
