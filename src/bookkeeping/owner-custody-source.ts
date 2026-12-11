import 'server-only';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
// Separate candidate identity and brand; no normal profile/format admission.
export function captureOwnerCustodyCandidateSource(businessId:string,query:Query,check:()=>void){
 return captureHeldOwnerCandidateSource('custody',businessId,query,check);
}
export function formatOwnerCustodyCandidateSource(envelope:Awaited<ReturnType<typeof captureOwnerCustodyCandidateSource>>,appReleaseId:string){
 return formatHeldOwnerCandidateSource('custody',envelope,appReleaseId);
}
