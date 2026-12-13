import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {ownerCustodyInitialReviewBusinessSourceInventory} from './owner-custody-initial-review-source-columns.ts';
import {verifyCustodyInitialReviewCandidateSource} from './owner-custody-initial-review-source.ts';
import {orderedCustodyReviewBusinessSourceInventory,ownerEvidenceOrderSources} from './ordered-custody-review-source-columns.ts';
import {verifyOwnerExternalEvidenceOrder} from './owner-external-evidence-order.ts';
import {verifyOrderedCustodyReview} from './ordered-custody-review.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';

type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('ORDERED_CUSTODY_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
export function verifyOrderedCustodyReviewCandidateSource(capture:CurrentBusinessRows){
 require(capture.profile==='crest.ordered-custody-review-business-candidate.v1'&&capture.sources.length===219);
 for(const expected of orderedCustodyReviewBusinessSourceInventory){const source=capture.sources.find(s=>s.source===expected.source);require(source&&isDeepStrictEqual(source.columns,expected.columns));}
 require(capture.recordCount===capture.sources.reduce((n,s)=>n+s.rows.length,0));
 // Verify every old operation, audit, financial fact and retained snapshot using
 // its original protocol. A NULL new column never upgrades a legacy proof.
 const legacySources=ownerCustodyInitialReviewBusinessSourceInventory.map(expected=>{const source=capture.sources.find(s=>s.source===expected.source)!;return {...source,columns:expected.columns,types:Object.fromEntries(expected.columns.map(c=>[c,source.types[c]!])),rows:source.rows.map(r=>Object.fromEntries(expected.columns.map(c=>[c,r[c]!]))) };});
 const legacy:CurrentBusinessRows={...capture,profile:'crest.owner-custody-initial-review-business-candidate.v1',sources:legacySources,recordCount:legacySources.reduce((n,s)=>n+s.rows.length,0)};
 const originals=verifyCustodyInitialReviewCandidateSource(legacy);
 const rows=(name:string)=>{const source=capture.sources.find(s=>s.source===name);require(source);return source.rows;};
 for(const [index,expectedTypes] of [['uuid','uuid','bigint','text','bigint','text'],['uuid','uuid','bigint','text','text','text']].entries()){const descriptor=ownerEvidenceOrderSources[index]!,source=capture.sources.find(s=>s.source===descriptor.source)!;require(isDeepStrictEqual(source.types,Object.fromEntries(descriptor.columns.map((c,i)=>[c,expectedTypes[i]])))&&isDeepStrictEqual(source.primaryKey,index===0?['business_id']:['business_id','revision_id']));}
 for(const name of ['crest.owner_custody_interval_reviews','crest.owner_custody_initial_reviews'])require(capture.sources.find(s=>s.source===name)!.types.evidence_order_binding==='jsonb');
 const head=rows(ownerEvidenceOrderSources[0]!.source);require(head.length<=1);
 const revisions=rows('crest.owner_external_evidence_revisions').map(r=>Object.fromEntries(['business_id','id','envelope_id','sequence','previous_revision_id','channel_version_id','operation_id','created_by','content'].map(c=>[c,c==='content'?parseRecoveryJson(text(r,c)):r[c]])));
 // Registered SQL initializes a newly created business's head lazily on its
 // first evidence revision or custody review. An entirely uninitialized source
 // is valid, but missing order authority beside any retained fact still refuses.
 if(head.length===0)require(revisions.length===0&&rows(ownerEvidenceOrderSources[1]!.source).length===0&&rows('crest.owner_external_envelopes').length===0&&rows('crest.owner_custody_interval_reviews').length===0&&rows('crest.owner_custody_initial_reviews').length===0);
 const order=head.length===0?null:verifyOwnerExternalEvidenceOrder({profile:'crest.owner-evidence-order-source.v1',businessId:capture.businessId,head:head[0],entries:rows(ownerEvidenceOrderSources[1]!.source),revisions},capture.businessId);
 const roots=rows('crest.owner_external_envelopes').map(r=>({business_id:text(r,'business_id'),id:text(r,'id'),channel_id:text(r,'channel_id')}));
 const operations=new Map(rows('crest_private.operations').map(r=>[text(r,'operation_id'),r]));
 let ordered=0,legacyCount=0;const proofs=[];
 for(const kind of ['interval','initial'] as const)for(const r of rows('crest.owner_custody_'+kind+'_reviews')){
  require(order);
  const op=operations.get(text(r,'operation_id'));require(op);
  const proof=verifyOrderedCustodyReview({profile:'crest.ordered-custody-review.v1',businessId:capture.businessId,reviewKind:kind,original:{state:'committed',receipt:parseRecoveryJson(text(op,'result'))},evidenceOrderBinding:r.evidence_order_binding===null?null:parseRecoveryJson(text(r,'evidence_order_binding')),sourceCompletenessVerified:false,closeAuthorized:false},capture.businessId,order,roots);
  if(proof.state==='ordered')ordered++;else legacyCount++;
  proofs.push(Object.freeze({reviewId:r.id,kind,state:proof.state,historicalEvidenceMembershipCompletenessVerified:proof.historicalEvidenceMembershipCompletenessVerified}));
 }
 return Object.freeze({profile:'crest.supplied-ordered-custody-review-records.v1' as const,originals,orderedReviews:ordered,legacyReviews:legacyCount,proofs:Object.freeze(proofs),all219DeclaredBusinessSourcesRetained:true as const,newSnapshotMembershipAtCapturedOrderVerified:ordered>0,legacyHistoricalMembershipVerified:false as const,historicalAuthorizationVerified:false as const,sourceCompletenessVerified:false as const,normalRecoveryAdmission:false as const,completeBackup:false as const,closeAuthorized:false as const});
}
export async function captureOrderedCustodyReviewCandidateSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){const envelope=await captureHeldOwnerCandidateSource('orderedCustody',businessId,query,check);verifyOrderedCustodyReviewCandidateSource(envelope.forRecoveryTools());return envelope;}
export function formatOrderedCustodyReviewCandidateSource(envelope:Awaited<ReturnType<typeof captureOrderedCustodyReviewCandidateSource>>,release:string){verifyOrderedCustodyReviewCandidateSource(envelope.forRecoveryTools());return formatHeldOwnerCandidateSource('orderedCustody',envelope,release);}
