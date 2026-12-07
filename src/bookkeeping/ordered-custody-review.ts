import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parseCustodyIntervalReviewReference,parseCustodyIntervalReviewResult} from './owner-custody-interval-review-contract.ts';
import {parseCustodyInitialReviewResult} from './owner-custody-initial-review-command.ts';
import type {verifyOwnerExternalEvidenceOrder} from './owner-external-evidence-order.ts';

type Root=Readonly<{business_id:string;id:string;channel_id:string}>;
type Order=ReturnType<typeof verifyOwnerExternalEvidenceOrder>;
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
function require(value:unknown):asserts value{if(!value)throw Error('ORDERED_CUSTODY_REVIEW_REQUIRED');}
export function parseCustodyEvidenceOrderBinding(value:unknown,businessId:string,kind:'interval'|'initial',reference:ReturnType<typeof parseCustodyIntervalReviewReference>,channelId:string,sourceSha256:string){
 const b=value;
 require(exact(b,['profile','businessId','reviewKind','reviewId','operationId','recoveryEpoch','channelId','sourceInventorySha256','baselineId','ordinal','evidenceSha256','bindingSha256'])&&b.profile==='crest.custody-review-evidence-order.v1'&&b.businessId===businessId&&b.reviewKind===kind&&b.reviewId===reference.reviewId&&b.operationId===reference.operationId&&b.recoveryEpoch===reference.recoveryEpoch&&customerUuid(b.channelId)&&b.channelId===channelId&&customerUuid(b.baselineId)&&customerVersion(b.ordinal,true)&&hash(b.sourceInventorySha256)&&b.sourceInventorySha256===sourceSha256&&hash(b.evidenceSha256)&&hash(b.bindingSha256));
 const {bindingSha256,...material}=b;require(bindingSha256===digest(material));
 return Object.freeze({baselineId:b.baselineId,ordinal:b.ordinal,evidenceSha256:b.evidenceSha256,bindingSha256});
}
// Original source/audit verification remains separate. This checks the exact
// recorded membership at a server-captured, immutable prospective watermark.
export function verifyOrderedCustodyReview(value:unknown,businessId:string,order:Order,roots:readonly Root[]){
 require(exact(value,['profile','businessId','reviewKind','original','evidenceOrderBinding','sourceCompletenessVerified','closeAuthorized'])&&value.profile==='crest.ordered-custody-review.v1'&&value.businessId===businessId&&order.businessId===businessId&&(value.reviewKind==='interval'||value.reviewKind==='initial')&&value.sourceCompletenessVerified===false&&value.closeAuthorized===false);
 require(exact(value.original,['state','receipt'])&&value.original.state==='committed'&&value.original.receipt!==null&&typeof value.original.receipt==='object');
 const raw=value.original.receipt as Record<string,unknown>,reference=parseCustodyIntervalReviewReference({reviewId:raw.reviewId,operationId:raw.operationId,recoveryEpoch:raw.recoveryEpoch});
 const original=value.reviewKind==='interval'?parseCustodyIntervalReviewResult(value.original,businessId,reference):parseCustodyInitialReviewResult(value.original,businessId,reference);require(original.state==='committed');
 if(value.evidenceOrderBinding===null)return Object.freeze({state:'legacy' as const,original,historicalEvidenceMembershipCompletenessVerified:false as const,sourceCompletenessVerified:false as const,closeAuthorized:false as const});
 const source=original.receipt.sourceSnapshot;require(source!==null&&typeof source==='object'&&!Array.isArray(source));const snapshot=source as Record<string,unknown>;
 require(typeof snapshot.sourceInventorySha256==='string');
 const channelId=original.receipt.body.interval.channelId,b=parseCustodyEvidenceOrderBinding(value.evidenceOrderBinding,businessId,value.reviewKind,reference,channelId,snapshot.sourceInventorySha256);
 const interval=value.reviewKind==='initial'?snapshot.intervalSource:snapshot;require(interval!==null&&typeof interval==='object'&&!Array.isArray(interval));const envelopes=(interval as Record<string,unknown>).envelopes;require(Array.isArray(envelopes));
 const byRoot=new Map<string,Root>();for(const root of roots){require(root.business_id===businessId&&customerUuid(root.id)&&customerUuid(root.channel_id)&&!byRoot.has(root.id));byRoot.set(root.id,root);}
 const membership=order.selectAt({baselineId:b.baselineId,ordinal:b.ordinal,sha256:b.evidenceSha256});
 require(membership.heads.every(head=>byRoot.has(head.envelopeId)));
 const expected=membership.heads.filter(head=>byRoot.get(head.envelopeId)!.channel_id===channelId).map(head=>({envelopeId:head.envelopeId,revisionId:head.revisionId}));
 const actual=envelopes.map(e=>{require(e!==null&&typeof e==='object'&&!Array.isArray(e));const row=e as Record<string,unknown>;require(row.snapshot!==null&&typeof row.snapshot==='object'&&!Array.isArray(row.snapshot));const ref=(row.snapshot as Record<string,unknown>).reference;require(ref!==null&&typeof ref==='object'&&!Array.isArray(ref));return {envelopeId:row.envelopeId,revisionId:(ref as Record<string,unknown>).revisionId};});
 require(isDeepStrictEqual(actual,expected));
 return Object.freeze({state:'ordered' as const,original,watermark:membership.watermark,historicalEvidenceMembershipCompletenessVerified:true as const,originalAuditAuthenticationVerified:false as const,sourceCompletenessVerified:false as const,closeAuthorized:false as const});
}
