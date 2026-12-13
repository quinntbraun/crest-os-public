import 'server-only';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from './owner-external-match-correction-integrity.ts';
// Held160 capture only. Normal159 formatters retain their version1 command fence.
export async function captureOwnerExternalMatchCorrectionSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){
 const envelope=await captureHeldOwnerCandidateSource('externalMatchCorrections',businessId,query,check);verifyOwnerExternalMatchCorrectionIntegrity(envelope.forRecoveryTools());return envelope;
}

export function formatOwnerExternalMatchCorrectionSource(envelope:Awaited<ReturnType<typeof captureOwnerExternalMatchCorrectionSource>>,appReleaseId:string){return formatHeldOwnerCandidateSource('externalMatchCorrections',envelope,appReleaseId);}
