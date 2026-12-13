import 'server-only';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
// Candidate-only distinct identity and WeakMap brand; no normal format admission.
export function captureOwnerReturnCandidateSource(businessId:string,query:Query,check:()=>void){return captureHeldOwnerCandidateSource('returns',businessId,query,check);}
export function formatOwnerReturnCandidateSource(envelope:Awaited<ReturnType<typeof captureOwnerReturnCandidateSource>>,appReleaseId:string){return formatHeldOwnerCandidateSource('returns',envelope,appReleaseId);}
