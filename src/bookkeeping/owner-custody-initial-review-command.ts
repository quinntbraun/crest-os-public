import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseCustodyIntervalReviewReference} from './owner-custody-interval-review-contract.ts';
import {verifyOwnerCustodyInitialSourceHashes} from './owner-custody-initial-interval.ts';
import {parseCustodyInitialReviewBody,parseCustodyInitialReviewResultWire,parseCustodyInitialReviewStatus} from './owner-custody-initial-review-contract.ts';
export {parseCustodyInitialReviewBody,parseCustodyInitialReviewStatus} from './owner-custody-initial-review-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INITIAL_REVIEW_REQUIRED');}
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
export function parseCustodyInitialReviewResult(value:unknown,businessId:string,reference:ReturnType<typeof parseCustodyIntervalReviewReference>){const parsed=parseCustodyInitialReviewResultWire(value,businessId,reference);if(parsed.state==='committed')verifyOwnerCustodyInitialSourceHashes(parsed.receipt.sourceSnapshot,businessId,parsed.receipt.body.interval);return parsed;}
export async function recoverCustodyInitialReview(query:Query,args:readonly unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const ref=parseCustodyIntervalReviewReference(value);
 return parseCustodyInitialReviewResult(await query('SELECT crest_commands.lookup_fictional_owner_custody_initial_review_current('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,ref.recoveryEpoch,ref.operationId,ref.reviewId]),businessId,ref);
}
// The caller owns the transaction and reports success only after COMMIT.
// Avoid a shared inventory preread before the command's exclusive finance fence.
export async function saveCustodyInitialReview(query:Query,args:readonly unknown[],businessId:string,epoch:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const body=parseCustodyInitialReviewBody(value);require(body.reference.recoveryEpoch===epoch);
 // Take the session UPDATE lock before an original lookup takes a SHARE lock.
 // Recovery alone uses recoverCustodyInitialReview and remains available while paused.
 const locked=await query('SELECT crest_commands.lock_fictional_owner_custody_initial_review_save('+authority+',$9::uuid) AS result',[...args,epoch]);
 require(exact(locked,['actorId','businessId','sessionId','recoveryEpoch','capability'])&&locked.actorId===args[2]&&locked.businessId===businessId&&locked.sessionId===args[1]&&locked.recoveryEpoch===epoch&&locked.capability==='finance.post');
 const original=await recoverCustodyInitialReview(query,args,businessId,body.reference);
 if(original.state==='committed'){require(isDeepStrictEqual(original.receipt.body,body));return original;}
 require(original.state==='absent');
 const result=parseCustodyInitialReviewResult(await query('SELECT crest_commands.record_fictional_owner_custody_initial_review('+authority+',$9::uuid,$10::jsonb) AS result',[...args,epoch,JSON.stringify(body)]),businessId,body.reference);
 require(result.state==='committed'||result.state==='conflict');if(result.state==='committed')require(isDeepStrictEqual(result.receipt.body,body));return result;
}
export async function retireCustodyInitialReview(query:Query,args:readonly unknown[],businessId:string,reviewEpoch:string,value:unknown,reason:string){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));const ref=parseCustodyIntervalReviewReference(value);
 const result=parseCustodyInitialReviewResult(await query('SELECT crest_commands.retire_fictional_owner_custody_initial_review('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...args,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.reviewId,reason]),businessId,ref);require(result.state!=='absent');return result;
}
export async function readCustodyInitialReviewStatus(query:Query,args:readonly unknown[],businessId:string,reviewId:string){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewId));
 const value=await query('SELECT crest_commands.read_fictional_owner_custody_initial_review_status('+authority+',$9::uuid) AS result',[...args,reviewId]);
 return parseCustodyInitialReviewStatus(value,businessId,reviewId);
}
