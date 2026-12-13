import {customerUuid,customerVersion,customerDate,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseCustodyIntervalReviewReference} from './owner-custody-interval-review-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INTERVAL_HISTORY_REQUIRED');}
export function parseCustodyReviewHistoryRequest(value:unknown){
 require(exact(value,['channelId','beforeSequence'])&&customerUuid(value.channelId)&&(value.beforeSequence===null||customerVersion(value.beforeSequence)));
 return Object.freeze({channelId:value.channelId,beforeSequence:value.beforeSequence as string|null});
}
export function parseCustodyReviewHistory(value:unknown,businessId:string,input:unknown){
 const request=parseCustodyReviewHistoryRequest(input);
 require(customerUuid(businessId)&&exact(value,['schemaVersion','businessId','channelId','beforeSequence','rows','hasMore'])&&value.schemaVersion===1&&value.businessId===businessId&&value.channelId===request.channelId&&value.beforeSequence===request.beforeSequence&&Array.isArray(value.rows)&&value.rows.length<=25&&typeof value.hasMore==='boolean'&&(!value.hasMore||value.rows.length===25));
 const ids=new Set<string>();let before=request.beforeSequence===null?null:BigInt(request.beforeSequence);
 const rows=value.rows.map(row=>{
  require(exact(row,['reviewId','operationId','recoveryEpoch','sequence','channelId','fromExclusiveOn','throughOn','priorReviewId','predecessorReviewId','reason','createdAt'])&&customerVersion(row.sequence)&&row.channelId===request.channelId&&customerDate(row.fromExclusiveOn)&&customerDate(row.throughOn)&&row.fromExclusiveOn<row.throughOn&&(row.priorReviewId===null||customerUuid(row.priorReviewId))&&(row.predecessorReviewId===null||customerUuid(row.predecessorReviewId))&&row.reviewId!==row.priorReviewId&&row.reviewId!==row.predecessorReviewId&&financeAccountReviewReason(row.reason)&&customerInstant(row.createdAt));
  const reference=parseCustodyIntervalReviewReference({reviewId:row.reviewId,operationId:row.operationId,recoveryEpoch:row.recoveryEpoch});require(!ids.has(reference.reviewId)&&(before===null||BigInt(row.sequence)<before));ids.add(reference.reviewId);before=BigInt(row.sequence);
  return Object.freeze({reference,sequence:row.sequence,channelId:request.channelId,fromExclusiveOn:row.fromExclusiveOn,throughOn:row.throughOn,priorReviewId:row.priorReviewId as string|null,predecessorReviewId:row.predecessorReviewId as string|null,reason:row.reason,createdAt:row.createdAt});
 });
 return Object.freeze({businessId,channelId:request.channelId,beforeSequence:request.beforeSequence,rows:Object.freeze(rows),hasMore:value.hasMore,nextBeforeSequence:value.hasMore?rows.at(-1)!.sequence:null});
}
