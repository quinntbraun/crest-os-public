import 'server-only';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
export function captureOwnerExternalEvidenceCandidateSource(businessId:string,query:Query,check:()=>void){return captureHeldOwnerCandidateSource('externalEvidence',businessId,query,check);}
export function formatOwnerExternalEvidenceCandidateSource(envelope:Awaited<ReturnType<typeof captureOwnerExternalEvidenceCandidateSource>>,appReleaseId:string){return formatHeldOwnerCandidateSource('externalEvidence',envelope,appReleaseId);}
