import 'server-only';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
import {verifyOwnerExternalMatchRecoveryConsistency} from './owner-external-match-recovery-consistency.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
export async function captureOwnerExternalMatchCandidateSource(businessId:string,query:Query,check:()=>void){const envelope=await captureHeldOwnerCandidateSource('externalMatch',businessId,query,check);verifyOwnerExternalMatchRecoveryConsistency(envelope.forRecoveryTools());return envelope;}
export function formatOwnerExternalMatchCandidateSource(envelope:Awaited<ReturnType<typeof captureOwnerExternalMatchCandidateSource>>,appReleaseId:string){return formatHeldOwnerCandidateSource('externalMatch',envelope,appReleaseId);}
