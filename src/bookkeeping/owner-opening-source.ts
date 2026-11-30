import 'server-only';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
export function captureOwnerOpeningCandidateSource(businessId:string,query:Query,check:()=>void){return captureHeldOwnerCandidateSource('opening',businessId,query,check);}
export function formatOwnerOpeningCandidateSource(envelope:Awaited<ReturnType<typeof captureOwnerOpeningCandidateSource>>,appReleaseId:string){return formatHeldOwnerCandidateSource('opening',envelope,appReleaseId);}
