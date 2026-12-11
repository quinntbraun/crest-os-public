import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseCustodyIntervalReviewReference,parseCustodyIntervalReviewBody,parseCustodyIntervalReviewResult,parseCustodyIntervalReviewStatus} from './owner-custody-interval-review-contract.ts';
export {parseCustodyIntervalReviewReference,parseCustodyIntervalReviewBody,parseCustodyIntervalReviewResult} from './owner-custody-interval-review-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INTERVAL_REVIEW_REQUIRED');}
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
export async function lookupCustodyIntervalReview(query:Query,args:readonly unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const ref=parseCustodyIntervalReviewReference(value);
 return parseCustodyIntervalReviewResult(await query('SELECT crest_commands.lookup_fictional_owner_custody_interval_review('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,ref.recoveryEpoch,ref.operationId,ref.reviewId]),businessId,ref);
}
export async function recoverCustodyIntervalReview(query:Query,args:readonly unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const ref=parseCustodyIntervalReviewReference(value);
 return parseCustodyIntervalReviewResult(await query('SELECT crest_commands.lookup_fictional_owner_custody_interval_review_current('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,ref.recoveryEpoch,ref.operationId,ref.reviewId]),businessId,ref);
}
export async function retireCustodyIntervalReview(query:Query,args:readonly unknown[],businessId:string,reviewEpoch:string,value:unknown,reason:string){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));const ref=parseCustodyIntervalReviewReference(value);
 const result=parseCustodyIntervalReviewResult(await query('SELECT crest_commands.retire_fictional_owner_custody_interval_review('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...args,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.reviewId,reason]),businessId,ref);require(result.state!=='absent');return result;
}
// The caller owns the transaction and acknowledges COMMIT before reporting save.
export async function saveCustodyIntervalReview(query:Query,args:readonly unknown[],businessId:string,epoch:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const body=parseCustodyIntervalReviewBody(value);require(body.reference.recoveryEpoch===epoch);
 const original=await lookupCustodyIntervalReview(query,args,businessId,body.reference);
 if(original.state==='committed'){require(isDeepStrictEqual(original.receipt.body,body));return original;}
 require(original.state==='absent');
 // The command captures source under its exclusive finance fence. Recalculate
 // that returned snapshot before COMMIT; an invalid decision rolls back the
 // review, operation and audit together. A shared preread would deadlock two
 // simultaneous saves when both attempted to upgrade the finance lock.
 const result=parseCustodyIntervalReviewResult(await query('SELECT crest_commands.record_fictional_owner_custody_interval_review('+authority+',$9::uuid,$10::jsonb) AS result',[...args,epoch,JSON.stringify(body)]),businessId,body.reference);
 require(result.state==='committed'||result.state==='conflict');if(result.state==='committed')require(isDeepStrictEqual(result.receipt.body,body));return result;
}

export async function readCustodyIntervalReviewStatus(query:Query,args:readonly unknown[],businessId:string,reviewId:string){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewId));
 return parseCustodyIntervalReviewStatus(await query('SELECT crest_commands.read_fictional_owner_custody_interval_review_status('+authority+',$9::uuid) AS result',[...args,reviewId]),businessId,reviewId);
}
