import {isDeepStrictEqual} from 'node:util';
import {parseCustodyEvidenceOrderBinding} from './ordered-custody-review.ts';
import {parsePeriodCloseCustodyReviewView} from './period-close-custody-review-view.ts';
import 'server-only';
import {createHash} from 'node:crypto';
import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parseCustodyInitialReviewResult,parseCustodyInitialReviewStatus} from './owner-custody-initial-review-command.ts';
import {parseCustodyIntervalReviewReference,parseCustodyIntervalReviewResult,parseCustodyIntervalReviewStatus} from './owner-custody-interval-review-contract.ts';
import {reviewOwnerCustodyInitialIntervalSources} from './owner-custody-initial-interval.ts';
import {reviewOwnerCustodyIntervalAliasGraph} from './owner-custody-interval-aliases.ts';
type Binding=Readonly<{businessId:string;periodId:string;generation:string;startsOn:string;throughOn:string;timeZone:string;state:'open'|'locked'}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_CUSTODY_REVIEW_REQUIRED');}
// A verified covering review is one input to close, not proof that all external
// activity was disclosed. This reader never clears ownership or source exceptions.
export function parsePeriodCloseCustodyReviews(value:unknown,binding:Binding):ReturnType<typeof parsePeriodCloseCustodyReviewView>{
 if(value!==null&&typeof value==='object'&&'profile' in value&&value.profile==='crest.period-close-custody-reviews.v2')return parseOrderedCustodyReviews(value,binding);
 require(customerUuid(binding.businessId)&&customerUuid(binding.periodId)&&customerVersion(binding.generation,true)&&customerDate(binding.startsOn)&&customerDate(binding.throughOn)&&binding.startsOn<=binding.throughOn&&(binding.state==='open'||binding.state==='locked')&&(BigInt(binding.generation)%2n===1n)===(binding.state==='locked'));
 require(exact(value,['profile','businessId','periodId','periodGeneration','periodState','startsOn','throughOn','timeZone','channels','reviews','retainedReviewInventoryRead','sourceCompletenessVerified','externalCoverageVerified','completeExceptionInventory','postingAuthorized','lockAuthorized','lockPerformed','sourceSha256'])&&value.profile==='crest.period-close-custody-reviews.v1'&&value.businessId===binding.businessId&&value.periodId===binding.periodId&&value.periodGeneration===binding.generation&&value.periodState===binding.state&&value.startsOn===binding.startsOn&&value.throughOn===binding.throughOn&&value.timeZone===binding.timeZone&&value.retainedReviewInventoryRead===true&&value.sourceCompletenessVerified===false&&value.externalCoverageVerified===false&&value.completeExceptionInventory===false&&value.postingAuthorized===false&&value.lockAuthorized===false&&value.lockPerformed===false&&Array.isArray(value.channels)&&value.channels.length<=512&&Array.isArray(value.reviews)&&value.reviews.length<=128);
 const {sourceSha256,...material}=value;require(typeof sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(sourceSha256)&&Buffer.byteLength(feeSourceJsonb(material))<=1048000&&createHash('sha256').update(feeSourceJsonb(material)).digest('hex')===sourceSha256);
 const versionIds=new Set<string>(),lastVersions=new Map<string,{version:string;effectiveFrom:string;accountId:string;ownerId:string;kind:string}>();let lastChannel='';
 const channels=value.channels.map(row=>{
  require(exact(row,['id','channelId','version','effectiveFrom','accountId','ownerId','kind','active'])&&[row.id,row.channelId,row.accountId,row.ownerId].every(customerUuid)&&!versionIds.has(row.id as string)&&customerVersion(row.version)&&customerDate(row.effectiveFrom)&&row.effectiveFrom<=binding.throughOn&&['bank','wallet','cash'].includes(row.kind as string)&&typeof row.active==='boolean');
  const channelId=row.channelId as string,previous=lastVersions.get(channelId);require(lastChannel<=channelId&&BigInt(row.version)===(previous?BigInt(previous.version)+1n:1n)&&(!previous||previous.effectiveFrom<row.effectiveFrom&&previous.accountId===row.accountId&&previous.ownerId===row.ownerId&&previous.kind===row.kind));
  const parsed=Object.freeze({id:row.id as string,channelId,version:row.version,effectiveFrom:row.effectiveFrom,accountId:row.accountId as string,ownerId:row.ownerId as string,kind:row.kind as 'bank'|'wallet'|'cash',active:row.active});versionIds.add(parsed.id);lastVersions.set(channelId,parsed);lastChannel=channelId;return parsed;
 });
 const reviewIds=new Set<string>();let lastReview='';
 const reviews=value.reviews.map(row=>{
  require(exact(row,['family','receipt','status'])&&(row.family==='initial'||row.family==='interval')&&row.receipt!==null&&typeof row.receipt==='object'&&!Array.isArray(row.receipt));
  const raw=row.receipt as Record<string,unknown>,reference=parseCustodyIntervalReviewReference({operationId:raw.operationId,recoveryEpoch:raw.recoveryEpoch,reviewId:raw.reviewId}),key=row.family+':'+reference.reviewId;
  require(!reviewIds.has(key)&&lastReview<key);reviewIds.add(key);lastReview=key;
  const original=row.family==='initial'?parseCustodyInitialReviewResult({state:'committed',receipt:raw},binding.businessId,reference):parseCustodyIntervalReviewResult({state:'committed',receipt:raw},binding.businessId,reference);
  require(original.state==='committed');const r=original.receipt;
  const status=row.family==='initial'?parseCustodyInitialReviewStatus(row.status,binding.businessId,reference.reviewId):parseCustodyIntervalReviewStatus(row.status,binding.businessId,reference.reviewId);
  require(!status.superseded);
  const checked=row.family==='initial'?reviewOwnerCustodyInitialIntervalSources(r.sourceSnapshot,binding.businessId,r.body.interval,r.body.decisions):reviewOwnerCustodyIntervalAliasGraph(r.sourceSnapshot,binding.businessId,r.body.interval as Parameters<typeof reviewOwnerCustodyIntervalAliasGraph>[2],r.body.decisions);
  const channel=lastVersions.get(checked.channelId);require(channel&&channel.accountId===checked.accountId&&channel.ownerId===checked.ownerId&&checked.throughOn>=binding.startsOn&&checked.throughOn<=binding.throughOn);
  const startsOn='cutover' in checked?checked.cutover.on:checked.fromExclusiveOn;
  const boundaryTimeZoneMatches=row.family!=='initial'||(r.sourceSnapshot as {cutoverBoundary:{timeZone:string}}).cutoverBoundary.timeZone===binding.timeZone;
  const periodBoundaryReview=boundaryTimeZoneMatches&&('cutover' in checked?startsOn===binding.startsOn:new Date(startsOn+'T00:00:00Z').getTime()+86400000===new Date(binding.startsOn+'T00:00:00Z').getTime());
  const coversPeriod=checked.throughOn===binding.throughOn&&('cutover' in checked?startsOn<=binding.startsOn:startsOn<binding.startsOn);
  return Object.freeze({family:row.family,reviewId:reference.reviewId,channelId:checked.channelId,accountId:checked.accountId,ownerId:checked.ownerId,startsOn,startDateIncluded:'cutover' in checked,throughOn:checked.throughOn,sourceInventorySha256:checked.sourceInventorySha256,current:status.current,coversPeriod,periodBoundaryReview,boundaryTimeZoneMatches,currentMatchingReviewed:checked.currentMatchingReviewed,documentedAllocationCoverageVerified:checked.coverage.documentedAllocationCoverageVerified,unresolvedEnvelopeCount:checked.coverage.unresolvedEnvelopeIds.length,decisionCalculationVerified:checked.decisionCalculationVerified,coveringReviewVerified:coversPeriod&&periodBoundaryReview&&status.current&&checked.decisionCalculationVerified,endBookCents:checked.end.bookCents,controls:checked.controls,sourceCompletenessVerified:false as const,closeAuthorized:false as const});
 });
 return parsePeriodCloseCustodyReviewView({...binding,profile:'crest.period-close-custody-reviews.v1',channels,reviews,sourceSha256,retainedReviewInventoryRead:true,sourceCompletenessVerified:false,externalCoverageVerified:false,completeExceptionInventory:false,postingAuthorized:false,lockAuthorized:false,lockPerformed:false},binding);
}
export async function readPeriodCloseCustodyReviews(query:(sql:string,args:unknown[])=>Promise<unknown>,args:readonly unknown[],binding:Binding,ordered=false){
 require(args.length===8&&args[7]===binding.businessId&&customerUuid(binding.businessId)&&customerUuid(binding.periodId)&&customerVersion(binding.generation,true));
 return parsePeriodCloseCustodyReviews(await query('SELECT crest_commands.'+(ordered?'read_fictional_period_close_custody_reviews_v2':'read_fictional_period_close_custody_reviews')+'($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::bigint) AS result',[...args,binding.periodId,binding.generation]),binding);
}

function parseOrderedCustodyReviews(value:unknown,binding:Binding):ReturnType<typeof parsePeriodCloseCustodyReviewView>{
 require(exact(value,['profile','businessId','periodId','periodGeneration','periodState','startsOn','throughOn','timeZone','channels','reviews','retainedReviewInventoryRead','sourceCompletenessVerified','externalCoverageVerified','completeExceptionInventory','postingAuthorized','lockAuthorized','lockPerformed','sourceSha256','legacySourceSha256'])&&Array.isArray(value.reviews)&&value.reviews.length<=128);
 const {sourceSha256,legacySourceSha256,reviews,...base}=value,bytes=feeSourceJsonb({...base,reviews,legacySourceSha256});require(typeof sourceSha256==='string'&&Buffer.byteLength(bytes)<=1048000&&createHash('sha256').update(bytes).digest('hex')===sourceSha256);
 const originalRows=reviews.map(row=>{require(exact(row,['family','receipt','status','evidenceOrder'])&&exact(row.evidenceOrder,['binding','heads']));const {evidenceOrder,...old}=row;void evidenceOrder;return old;});
 const prior=parsePeriodCloseCustodyReviews({...base,profile:'crest.period-close-custody-reviews.v1',reviews:originalRows,sourceSha256:legacySourceSha256},binding);
 const normalized=reviews.map((row,index)=>{
  const summary=prior.reviews[index]!,proof=row.evidenceOrder as Record<string,unknown>;
  if(proof.binding===null){require(proof.heads===null);return {...summary,evidenceMembership:{state:'legacy',baselineId:null,ordinal:null,bindingSha256:null},coveringReviewVerified:false};}
  const r=row.receipt as Record<string,unknown>,ref=parseCustodyIntervalReviewReference({operationId:r.operationId,recoveryEpoch:r.recoveryEpoch,reviewId:r.reviewId}),marker=parseCustodyEvidenceOrderBinding(proof.binding,binding.businessId,summary.family as 'initial'|'interval',ref,summary.channelId,summary.sourceInventorySha256);
  require(Array.isArray(proof.heads)&&proof.heads.length<=1000);let previous='';const heads=proof.heads.map(h=>{require(exact(h,['envelopeId','revisionId'])&&customerUuid(h.envelopeId)&&h.envelopeId>previous&&customerUuid(h.revisionId));previous=h.envelopeId;return {envelopeId:h.envelopeId,revisionId:h.revisionId};});
  const source=r.sourceSnapshot as Record<string,unknown>,raw=summary.family==='initial'?source.intervalSource:source;require(raw!==null&&typeof raw==='object'&&'envelopes' in raw&&Array.isArray(raw.envelopes));const actual=raw.envelopes.map(e=>{require(e!==null&&typeof e==='object'&&'snapshot' in e&&e.snapshot!==null&&typeof e.snapshot==='object'&&'reference' in e.snapshot&&e.snapshot.reference!==null&&typeof e.snapshot.reference==='object');return {envelopeId:'envelopeId' in e?e.envelopeId:null,revisionId:'revisionId' in e.snapshot.reference?e.snapshot.reference.revisionId:null};});require(isDeepStrictEqual(heads,actual));
  return {...summary,evidenceMembership:{state:'verified',baselineId:marker.baselineId,ordinal:marker.ordinal,bindingSha256:marker.bindingSha256}};
 });
 return parsePeriodCloseCustodyReviewView({...prior,profile:'crest.period-close-custody-reviews.v2',sourceSha256,reviews:normalized},binding);
}
