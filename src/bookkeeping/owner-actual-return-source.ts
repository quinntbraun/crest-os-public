import 'server-only';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
// Private held cohort. Normal export, recovery and runtime remain unadmitted.
export function captureOwnerActualReturnCandidateSource(businessId:string,query:Query,check:()=>void){return captureHeldOwnerCandidateSource('actualReturn',businessId,query,check);}
export function formatOwnerActualReturnCandidateSource(envelope:Awaited<ReturnType<typeof captureOwnerActualReturnCandidateSource>>,appReleaseId:string){return formatHeldOwnerCandidateSource('actualReturn',envelope,appReleaseId);}
