import 'server-only';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
// Separate candidate identity and brand; no normal profile/format admission.
export function captureOwnerFundingCandidateSource(businessId:string,query:Query,check:()=>void){
 return captureHeldOwnerCandidateSource('funding',businessId,query,check);
}
export function formatOwnerFundingCandidateSource(envelope:Awaited<ReturnType<typeof captureOwnerFundingCandidateSource>>,appReleaseId:string){
 return formatHeldOwnerCandidateSource('funding',envelope,appReleaseId);
}
