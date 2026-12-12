import 'server-only';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {ownerExternalAliasSource} from './owner-external-alias-source-columns.ts';
import {prepareOwnerExternalAliasSourceProofs} from './owner-external-alias-source-integrity.ts';
import {verifyOwnerMixedFeeSource} from './owner-mixed-fee-source.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
export function verifyOwnerExternalAliasSource(capture:CurrentBusinessRows){
 const aliases=prepareOwnerExternalAliasSourceProofs(capture),aliasSource=capture.sources.find(source=>source.source===ownerExternalAliasSource.source)!;
 const sources=capture.sources.filter(source=>source!==aliasSource),baseline={...capture,profile:'crest.current-business-rows.v19' as const,sources,recordCount:sources.reduce((count,source)=>count+source.rows.length,0)};
 const owner=verifyOwnerMixedFeeSource(baseline,{aliasSource});
 const matching=capture.sources.find(source=>source.source==='crest.owner_external_match_actions')!,released=new Set(matching.rows.filter(row=>row.action_kind==='release').map(row=>row.target_match_id));
 if(matching.rows.some(row=>row.action_kind==='match'&&!released.has(row.id)&&aliases.activeAliasEnvelopeIds.includes(row.envelope_id!)))throw Error('OWNER_EXTERNAL_ALIAS_SOURCE_MATCH_CONFLICT');
 return Object.freeze({aliases:aliases.verification,owner,allDeclaredBusinessSourcesRetained:true as const,fullOwnerSourceConsistencyVerified:true as const,globalCustodyAndPersonalCapacityVerified:true as const,historicalAuthorizationVerified:false as const,externalCoverageVerified:false as const,normalRecoveryAdmission:false as const,completeBackup:false as const});
}
export async function captureOwnerExternalAliasCandidateSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){const envelope=await captureHeldOwnerCandidateSource('externalAlias',businessId,query,check);verifyOwnerExternalAliasSource(envelope.forRecoveryTools());return envelope;}
export function formatOwnerExternalAliasCandidateSource(envelope:Awaited<ReturnType<typeof captureOwnerExternalAliasCandidateSource>>,appReleaseId:string){verifyOwnerExternalAliasSource(envelope.forRecoveryTools());return formatHeldOwnerCandidateSource('externalAlias',envelope,appReleaseId);}
