import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {feeSourceJsonb,feeSourceSqlRow} from './fee-source-hashes.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {prepareOwnerExternalAliasSourceProofs} from './owner-external-alias-source-integrity.ts';
import {verifyCustodyIntervalReviewCandidateSource} from './owner-custody-interval-review-source.ts';
import {prepareCustodyIntervalSnapshotSourceVerifier} from './owner-custody-interval-snapshot-sources.ts';
import {prepareOwnerCustodyInitialInterval} from './owner-custody-initial-interval.ts';
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INITIAL_SNAPSHOT_SOURCE_REQUIRED');}
function object(value:unknown){require(value!==null&&typeof value==='object'&&!Array.isArray(value));return value as Record<string,unknown>;}
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
// Full retained sources must first pass the existing owner-money and saved-review
// checks. Reconstructing this snapshot does not prove historical authorization,
// undisclosed external activity, or permission to close a financial period.
export function prepareCustodyInitialSnapshotSourceVerifier(capture:CurrentBusinessRows){
 verifyCustodyIntervalReviewCandidateSource(capture);
 const sources=capture.sources.filter(source=>source.source!=='crest.owner_custody_interval_reviews'),baseline={...capture,profile:'crest.current-business-rows.v20' as const,sources,recordCount:sources.reduce((count,source)=>count+source.rows.length,0)};
 const aliases=prepareOwnerExternalAliasSourceProofs(baseline),prior=prepareCustodyIntervalSnapshotSourceVerifier(baseline,aliases);
 const source=(name:string)=>{const result=sources.find(row=>row.source===name);require(result);return result;};
 const get=(name:string,id:unknown)=>{require(typeof id==='string');const rows=source(name).rows.filter(row=>row.id===id);require(rows.length===1);return rows[0]!;};
 return (value:unknown)=>{
  const snapshot=object(value),plan=prepareOwnerCustodyInitialInterval(value,capture.businessId,{channelId:snapshot.channelId,throughOn:snapshot.throughOn}),cutover=plan.cutover;
  prior(snapshot.intervalSource,'initial_cutover_source');
  const row=get('crest.opening_cutovers',cutover.cutoverId),approval=get('crest.opening_journal_approvals',row.approval_id),event=get('crest.financial_events',row.event_id),group=get('crest.atomic_finance_groups',row.group_id);
  require(event.group_id===row.group_id&&event.opening_cutover_id===row.id&&row.business_id===capture.businessId&&row.event_id===cutover.eventId&&row.approval_id===cutover.approvalId&&group.commit_sequence===cutover.openingCommitSequence);
  const typed=feeSourceSqlRow(source('crest.opening_cutovers'),row),basis=object(object(parseRecoveryJson(approval.plan!)).basis);require(Array.isArray(basis.reviews));
  const reviews=basis.reviews.map(object).filter(review=>review.accountId===cutover.accountId);require(reviews.length===1);
  const expected={profile:'crest.owner-custody-cutover-boundary.v1',businessId:capture.businessId,channelId:cutover.channelId,accountId:cutover.accountId,ownerId:cutover.ownerId,kind:'cutover_before_ordinary_activity',cutoverId:row.id,approvalId:row.approval_id,eventId:row.event_id,openingCommitSequence:group.commit_sequence,cutoverOn:row.cutover_on,cutoverAt:typed.cutover_at,timeZone:row.time_zone,openingSourceSha256:approval.source_material_sha256,openingPlanSha256:approval.plan_sha256,reviewState:reviews[0]!.state,
   boundary:prior.reconstructBoundary(cutover.cutoverOn,BigInt(cutover.openingCommitSequence),cutover.channelId,cutover.accountId),openingPostingVerified:true,sourceCompletenessVerified:false,externalCoverageVerified:false,closeAuthorized:false};
  require(isDeepStrictEqual(snapshot.cutoverBoundary,{...expected,sourceSha256:digest(expected)}));
  return Object.freeze({initialOpeningBoundaryReconstructed:true as const,initialRetainedSnapshotSourcesVerified:true as const,historicalEvidenceMembershipCompletenessVerified:false as const,initialFullRetainedSnapshotSourceVerified:false as const,priorSavedReviewsReconstructed:true as const,historicalAuthorizationVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const});
 };
}
