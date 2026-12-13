import 'server-only';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {ownerEvidenceOrderSources} from './ordered-custody-review-source-columns.ts';
import {ownerCustodyInitialReviewBusinessSourceInventory} from './owner-custody-initial-review-source-columns.ts';
import {periodReopeningSource} from './period-reopening-source-columns.ts';
import {verifyPeriodReopeningCandidateSource} from './period-reopening-source.ts';
import {verifyOrderedCustodyReviewCandidateSource} from './ordered-custody-review-source.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';

function require(value:unknown):asserts value{if(!value)throw Error('ORDERED_REOPENING_SOURCE_REQUIRED');}
export function verifyOrderedReopeningCandidateSource(capture:CurrentBusinessRows){
 require(capture.profile==='crest.ordered-reopening-business-candidate.v1'&&capture.sources.length===220);
 const orderTables=new Set(ownerEvidenceOrderSources.map(s=>s.source));
 const legacySources=capture.sources.filter(s=>!orderTables.has(s.source)).map(s=>{
  const original=ownerCustodyInitialReviewBusinessSourceInventory.find(d=>d.source===s.source);if(!original)return s;
  return {...s,columns:original.columns,types:Object.fromEntries(original.columns.map(c=>[c,s.types[c]!])),rows:s.rows.map(row=>Object.fromEntries(original.columns.map(c=>[c,row[c]!])))};
 });
 const legacy:CurrentBusinessRows={...capture,profile:'crest.period-reopening-business-candidate.v1',sources:legacySources,recordCount:legacySources.reduce((n,s)=>n+s.rows.length,0)};
 const reopening=verifyPeriodReopeningCandidateSource(legacy);
 const orderedSources=capture.sources.filter(s=>s.source!==periodReopeningSource.source),ordered:CurrentBusinessRows={...capture,profile:'crest.ordered-custody-review-business-candidate.v1',sources:orderedSources,recordCount:orderedSources.reduce((n,s)=>n+s.rows.length,0)};
 const custody=verifyOrderedCustodyReviewCandidateSource(ordered);
 require(capture.recordCount===capture.sources.reduce((n,s)=>n+s.rows.length,0));
 return Object.freeze({...reopening,profile:'crest.supplied-ordered-reopening-records.v1' as const,orderedCustody:custody,all220DeclaredBusinessSourcesRetained:true as const,normalRecoveryAdmission:false as const,completeBackup:false as const,realUseReady:false as const});
}
export async function captureOrderedReopeningCandidateSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){const envelope=await captureHeldOwnerCandidateSource('orderedReopening',businessId,query,check);verifyOrderedReopeningCandidateSource(envelope.forRecoveryTools());return envelope;}
export function formatOrderedReopeningCandidateSource(envelope:Awaited<ReturnType<typeof captureOrderedReopeningCandidateSource>>,release:string){verifyOrderedReopeningCandidateSource(envelope.forRecoveryTools());return formatHeldOwnerCandidateSource('orderedReopening',envelope,release);}
