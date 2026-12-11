import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {customerDate,customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';
import {ownerCustodyInitialReviewSource} from './owner-custody-initial-review-source-columns.ts';
import {parseCustodyInitialReviewBody,parseCustodyInitialReviewResult} from './owner-custody-initial-review-command.ts';
import {parseCustodyIntervalReviewReference} from './owner-custody-interval-review-contract.ts';
import {prepareCustodyInitialSnapshotSourceVerifier} from './owner-custody-initial-snapshot-sources.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INITIAL_REVIEW_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
const json=(row:Row,key:string)=>parseRecoveryJson(text(row,key));
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
export function verifyCustodyInitialReviewCandidateSource(capture:CurrentBusinessRows){
 require(capture.profile==='crest.owner-custody-initial-review-business-candidate.v1'&&capture.sources.length===217&&customerUuid(capture.businessId));
 const added=capture.sources.find(source=>source.source===ownerCustodyInitialReviewSource.source);require(added&&isDeepStrictEqual(added.columns,ownerCustodyInitialReviewSource.columns)&&isDeepStrictEqual(added.primaryKey,['id']));
 const expectedTypes=['uuid','uuid','bigint','uuid','uuid','uuid','uuid','date','date','uuid','jsonb','jsonb','text','uuid','uuid','uuid','timestamp with time zone'];require(isDeepStrictEqual(added.types,Object.fromEntries(added.columns.map((column,index)=>[column,expectedTypes[index]]))));
 const sources=capture.sources.filter(source=>source!==added),baseline={...capture,profile:'crest.current-business-rows.v21' as const,sources,recordCount:sources.reduce((sum,source)=>sum+source.rows.length,0)},verifySnapshot=prepareCustodyInitialSnapshotSourceVerifier(baseline);
 require(capture.recordCount===baseline.recordCount+added.rows.length);
 const rows=(name:string)=>{const value=sources.find(source=>source.source===name);require(value);return value.rows;};
 const operations=new Map(rows('crest_private.operations').map(row=>[text(row,'operation_id'),row])),audits=rows('crest_private.audit_events'),groups=rows('crest.atomic_finance_groups'),reviews=new Map<string,Row>(),seen=new Set<string>(),latest=new Map<string,string>();let retirements=0;
 const ordered=added.rows.slice().sort((a,b)=>BigInt(text(a,'sequence'))<BigInt(text(b,'sequence'))?-1:1);
 for(const [index,row]of ordered.entries()){
  require(isDeepStrictEqual(Object.keys(row).sort(),[...added.columns].sort())&&Object.values(row).every(value=>value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value)&&row.business_id===capture.businessId&&customerUuid(row.id)&&!reviews.has(row.id)&&row.sequence===String(index+1)&&customerVersion(row.sequence)&&customerInstant(row.created_at)&&row.created_by===row.owner_actor_id&&[row.owner_actor_id,row.account_id,row.channel_id,row.cutover_id].every(customerUuid)&&customerDate(row.cutover_on)&&customerDate(row.through_on)&&row.cutover_on<=row.through_on);
  const body=parseCustodyInitialReviewBody(json(row,'body')),snapshot=json(row,'source_snapshot'),op=operations.get(text(row,'operation_id'));require(op&&!seen.has(text(op,'operation_id')));
  require(body.reference.reviewId===row.id&&body.reference.operationId===row.operation_id&&body.reference.recoveryEpoch===row.recovery_epoch&&body.interval.channelId===row.channel_id&&body.interval.throughOn===row.through_on&&body.priorReviewId===row.prior_review_id);
  require(snapshot!==null&&typeof snapshot==='object'&&!Array.isArray(snapshot));const original=snapshot as Record<string,unknown>,anchor=original.cutoverBoundary;require(anchor!==null&&typeof anchor==='object'&&!Array.isArray(anchor));const boundary=anchor as Record<string,unknown>;
  require(original.businessId===capture.businessId&&original.channelId===row.channel_id&&original.throughOn===row.through_on&&boundary.ownerId===row.owner_actor_id&&boundary.accountId===row.account_id&&boundary.cutoverId===row.cutover_id&&boundary.cutoverOn===row.cutover_on&&original.sourceInventorySha256===row.source_sha256&&body.decisions.sourceInventorySha256===row.source_sha256);
  const expected={schemaVersion:1,profile:'crest.owner-custody-initial-review.v1',businessId:capture.businessId,reviewId:row.id,operationId:row.operation_id,recoveryEpoch:row.recovery_epoch,sequence:row.sequence,body,sourceSnapshot:snapshot,sourceCompletenessVerified:false,closeAuthorized:false};
  const parsed=parseCustodyInitialReviewResult({state:'committed',receipt:json(op,'result')},capture.businessId,body.reference);require(parsed.state==='committed'&&isDeepStrictEqual(parsed.receipt,expected));
  require(op.command_type==='finance.owner.custody_initial.record'&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===row.created_by&&op.created_by===row.created_by&&op.recovery_epoch===row.recovery_epoch&&op.origin==='manual'&&op.import_row_id===null&&op.payload_hash===digest([op.command_type,1,capture.businessId,row.created_by,row.recovery_epoch,body])&&!groups.some(group=>group.operation_id===row.operation_id));
  verifyRetainedFinancialSourceAudit(audits,op,'owner_custody_initial_reviews',text(row,'id'),'record',body.reason,expected);verifySnapshot(snapshot);
  const key=JSON.stringify([row.channel_id,row.cutover_id,row.through_on]),priorId=latest.get(key)??null;require(row.prior_review_id===priorId);
  if(priorId!==null){const prior=reviews.get(priorId);require(prior&&prior.owner_actor_id===row.owner_actor_id&&prior.account_id===row.account_id&&prior.cutover_on===row.cutover_on&&text(prior,'created_at')<=row.created_at);}
  latest.set(key,text(row,'id'));reviews.set(text(row,'id'),row);seen.add(text(op,'operation_id'));
 }
 for(const op of operations.values())if(op.command_type==='finance.owner.custody_initial.retire'){
  const value=json(op,'result');require(value!==null&&typeof value==='object'&&!Array.isArray(value));const raw=value as Record<string,unknown>,ref=parseCustodyIntervalReviewReference({operationId:op.operation_id,recoveryEpoch:raw.originalEpoch,reviewId:raw.reviewId}),parsed=parseCustodyInitialReviewResult({state:'retired',receipt:raw},capture.businessId,ref);require(parsed.state==='retired');const r=parsed.receipt;
  require(!reviews.has(ref.reviewId)&&!added.rows.some(row=>row.operation_id===op.operation_id)&&!seen.has(ref.operationId)&&!groups.some(group=>group.operation_id===ref.operationId)&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===op.created_by&&op.origin==='manual'&&op.import_row_id===null&&op.recovery_epoch===r.reviewEpoch&&op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,r.reviewEpoch,r.originalEpoch,r.operationId,r.reviewId,r.reason]));
  const audit=verifyRetainedFinancialSourceAudit(audits,op,'owner_custody_initial_reviews',r.reviewId,'retire',r.reason,r);require(audit.id===r.auditEventId);seen.add(ref.operationId);retirements++;
 }
 for(const op of operations.values())if(op.command_type?.startsWith('finance.owner.custody_initial.'))require(seen.has(text(op,'operation_id')));
 for(const audit of audits)if(audit.entity_kind==='owner_custody_initial_reviews')require(seen.has(text(audit,'operation_id')));
 return Object.freeze({profile:'crest.supplied-custody-initial-review-records.v1' as const,reviews:reviews.size,retirements,retainedSnapshots:reviews.size,originalPayloadAuditAndLineageVerified:true as const,retainedHistoricalInitialSnapshotSourcesVerified:true as const,historicalEvidenceMembershipCompletenessVerified:false as const,fullHistoricalInitialSnapshotSourceVerified:false as const,all217DeclaredBusinessSourcesRetained:true as const,historicalAuthorizationVerified:false as const,normalRecoveryAdmission:false as const,sourceCompletenessVerified:false as const,closeAuthorized:false as const,completeBackup:false as const});
}
export async function captureCustodyInitialReviewCandidateSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){const envelope=await captureHeldOwnerCandidateSource('initialReviews',businessId,query,check);verifyCustodyInitialReviewCandidateSource(envelope.forRecoveryTools());return envelope;}
export function formatCustodyInitialReviewCandidateSource(envelope:Awaited<ReturnType<typeof captureCustodyInitialReviewCandidateSource>>,appReleaseId:string){verifyCustodyInitialReviewCandidateSource(envelope.forRecoveryTools());return formatHeldOwnerCandidateSource('initialReviews',envelope,appReleaseId);}
