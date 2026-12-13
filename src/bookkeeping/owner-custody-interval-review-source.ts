import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {customerDate,customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';
import {ownerCustodyIntervalReviewSource} from './owner-custody-interval-review-source-columns.ts';
import {parseCustodyIntervalReviewBody,parseCustodyIntervalReviewReference,parseCustodyIntervalReviewResult} from './owner-custody-interval-review-command.ts';
import {verifyOwnerExternalAliasSource} from './owner-external-alias-source.ts';
import {prepareOwnerExternalAliasSourceProofs} from './owner-external-alias-source-integrity.ts';
import {prepareCustodyIntervalSnapshotSourceVerifier} from './owner-custody-interval-snapshot-sources.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INTERVAL_REVIEW_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
const json=(row:Row,key:string)=>parseRecoveryJson(text(row,key));
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
export function verifyCustodyIntervalReviewCandidateSource(capture:CurrentBusinessRows){
 require((capture.profile==='crest.owner-custody-interval-review-business-candidate.v1'||capture.profile==='crest.current-business-rows.v21')&&capture.sources.length===216&&customerUuid(capture.businessId));
 const added=capture.sources.find(source=>source.source===ownerCustodyIntervalReviewSource.source);require(added&&isDeepStrictEqual(added.columns,ownerCustodyIntervalReviewSource.columns));
 const expectedTypes=['uuid','uuid','bigint','uuid','uuid','uuid','date','date','uuid','uuid','jsonb','jsonb','text','uuid','uuid','uuid','timestamp with time zone'];require(isDeepStrictEqual(added.types,Object.fromEntries(added.columns.map((column,index)=>[column,expectedTypes[index]]))));
 const sources=capture.sources.filter(source=>source!==added),baseline={...capture,profile:'crest.current-business-rows.v20' as const,sources,recordCount:sources.reduce((sum,source)=>sum+source.rows.length,0)},owner=verifyOwnerExternalAliasSource(baseline),aliases=prepareOwnerExternalAliasSourceProofs(baseline),verifySnapshot=prepareCustodyIntervalSnapshotSourceVerifier(baseline,aliases);
 require(capture.recordCount===baseline.recordCount+added.rows.length);
 const rows=(name:string)=>{const value=sources.find(source=>source.source===name);require(value);return value.rows;},operations=new Map(rows('crest_private.operations').map(row=>[text(row,'operation_id'),row])),audits=rows('crest_private.audit_events'),groups=rows('crest.atomic_finance_groups'),reviews=new Map<string,Row>(),seen=new Set<string>(),initial=new Set<string>(),replaced=new Set<string>();let snapshots=0,retirements=0;
 const ordered=added.rows.slice().sort((a,b)=>BigInt(text(a,'sequence'))<BigInt(text(b,'sequence'))?-1:1);
 for(const [index,row]of ordered.entries()){
  require(isDeepStrictEqual(Object.keys(row).sort(),[...added.columns].sort())&&Object.values(row).every(value=>value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value)&&row.business_id===capture.businessId&&customerUuid(row.id)&&!reviews.has(row.id)&&row.sequence===String(index+1)&&customerInstant(row.created_at)&&row.created_by===row.owner_actor_id&&customerUuid(row.owner_actor_id)&&customerUuid(row.account_id)&&customerUuid(row.channel_id)&&customerDate(row.from_exclusive_on)&&customerDate(row.through_on));
  const body=parseCustodyIntervalReviewBody(json(row,'body')),snapshot=json(row,'source_snapshot'),op=operations.get(text(row,'operation_id'));require(op&&!seen.has(text(op,'operation_id')));
  require(body.reference.reviewId===row.id&&body.reference.operationId===row.operation_id&&body.reference.recoveryEpoch===row.recovery_epoch&&body.interval.channelId===row.channel_id&&body.interval.fromExclusiveOn===row.from_exclusive_on&&body.interval.throughOn===row.through_on&&body.priorReviewId===row.prior_review_id&&body.predecessorReviewId===row.predecessor_review_id);
  require(snapshot!==null&&typeof snapshot==='object'&&!Array.isArray(snapshot));const original=snapshot as Record<string,unknown>;require(original.businessId===capture.businessId&&original.ownerId===row.owner_actor_id&&original.accountId===row.account_id&&original.sourceInventorySha256===row.source_sha256&&body.decisions.sourceInventorySha256===row.source_sha256&&body.decisions.aliasSequence===original.aliasSequence);
  const {sourceInventorySha256,...content}=original;require(sourceInventorySha256===digest(content));
  const expected={schemaVersion:1,businessId:capture.businessId,reviewId:row.id,operationId:row.operation_id,recoveryEpoch:row.recovery_epoch,sequence:row.sequence,body,sourceSnapshot:snapshot,sourceCompletenessVerified:false,closeAuthorized:false};
  const parsed=parseCustodyIntervalReviewResult({state:'committed',receipt:json(op,'result')},capture.businessId,body.reference);require(parsed.state==='committed'&&isDeepStrictEqual(parsed.receipt,expected));
  require(op.command_type==='finance.owner.custody_interval.record'&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===row.created_by&&op.created_by===row.created_by&&op.recovery_epoch===row.recovery_epoch&&op.origin==='manual'&&op.import_row_id===null&&op.payload_hash===digest([op.command_type,1,capture.businessId,row.created_by,row.recovery_epoch,body]));
  verifyRetainedFinancialSourceAudit(audits,op,'owner_custody_interval_reviews',text(row,'id'),'record',body.reason,expected);verifySnapshot(snapshot);snapshots++;
  const key=JSON.stringify(body.interval);
  if(row.prior_review_id===null){require(!initial.has(key));initial.add(key);}else{const prior=reviews.get(text(row,'prior_review_id'));require(prior&&!replaced.has(text(prior,'id'))&&prior.channel_id===row.channel_id&&prior.from_exclusive_on===row.from_exclusive_on&&prior.through_on===row.through_on);replaced.add(text(prior,'id'));}
  if(row.predecessor_review_id!==null){const parent=reviews.get(text(row,'predecessor_review_id'));require(parent&&!replaced.has(text(parent,'id'))&&parent.channel_id===row.channel_id&&parent.owner_actor_id===row.owner_actor_id&&parent.account_id===row.account_id&&parent.through_on===row.from_exclusive_on);}
  reviews.set(text(row,'id'),row);seen.add(text(op,'operation_id'));
 }
 for(const op of operations.values())if(op.command_type==='finance.owner.custody_interval.retire'){
  const value=json(op,'result');require(value!==null&&typeof value==='object'&&!Array.isArray(value));const raw=value as Record<string,unknown>,ref=parseCustodyIntervalReviewReference({operationId:op.operation_id,recoveryEpoch:raw.originalEpoch,reviewId:raw.reviewId}),parsed=parseCustodyIntervalReviewResult({state:'retired',receipt:raw},capture.businessId,ref);require(parsed.state==='retired');const receipt=parsed.receipt;
  require(!reviews.has(ref.reviewId)&&!added.rows.some(row=>row.operation_id===op.operation_id)&&!seen.has(ref.operationId)&&!groups.some(group=>group.operation_id===ref.operationId)&&op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&op.actor_id===op.created_by&&op.origin==='manual'&&op.import_row_id===null&&op.recovery_epoch===receipt.reviewEpoch&&op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,receipt.reviewEpoch,receipt.originalEpoch,receipt.operationId,receipt.reviewId,receipt.reason]));
  const audit=verifyRetainedFinancialSourceAudit(audits,op,'owner_custody_interval_reviews',receipt.reviewId,'retire',receipt.reason,receipt);require(audit.id===receipt.auditEventId);seen.add(ref.operationId);retirements++;
 }
 for(const op of operations.values())if(op.command_type?.startsWith('finance.owner.custody_interval.'))require(seen.has(text(op,'operation_id')));
 for(const audit of audits)if(audit.entity_kind==='owner_custody_interval_reviews')require(seen.has(text(audit,'operation_id')));
 require(ordered.every(row=>customerVersion(row.sequence)));
 return Object.freeze({profile:'crest.supplied-custody-interval-review-records.v1' as const,reviews:reviews.size,retirements,retainedSnapshots:snapshots,originalPayloadAuditAndLineageVerified:true as const,historicalFinancialBoundariesAndSourceComponentsVerified:true as const,evidenceMatchingAndAliasOriginalsAtWatermarkVerified:true as const,historicalMatchingCorrectionClaimsVerified:true as const,retainedHistoricalSnapshotSourcesVerified:true as const,historicalEvidenceMembershipCompletenessVerified:false as const,fullHistoricalSnapshotSourceVerified:false as const,historicalAuthorizationVerified:false as const,baselineOwnerSourceProof:owner,all216DeclaredBusinessSourcesRetained:true as const,normalRecoveryAdmission:false as const,sourceCompletenessVerified:false as const,closeAuthorized:false as const,completeBackup:false as const});
}
export async function captureCustodyIntervalReviewCandidateSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){const envelope=await captureHeldOwnerCandidateSource('intervalReviews',businessId,query,check);verifyCustodyIntervalReviewCandidateSource(envelope.forRecoveryTools());return envelope;}
export function formatCustodyIntervalReviewCandidateSource(envelope:Awaited<ReturnType<typeof captureCustodyIntervalReviewCandidateSource>>,appReleaseId:string){verifyCustodyIntervalReviewCandidateSource(envelope.forRecoveryTools());return formatHeldOwnerCandidateSource('intervalReviews',envelope,appReleaseId);}
