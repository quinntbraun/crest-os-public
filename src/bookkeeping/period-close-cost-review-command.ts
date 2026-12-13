import 'server-only';
import {createHash} from 'node:crypto';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {parseCloseCostReviewReference,parseCloseCostReviewSave,closeCostReviewBody,parseCloseCostReviewOutcome,parseCloseCostReviewRegister} from './period-close-cost-review-contract.ts';
import type {parsePeriodCloseCostInventoryWire} from './period-close-cost-contract.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('CLOSE_COST_REVIEW_REQUIRED');}
function scope(args:readonly unknown[],business:string){require(args.length===8&&args[7]===business&&customerUuid(business));}
export async function recoverCloseCostReview(query:Query,args:readonly unknown[],business:string,input:unknown){
 scope(args,business);const ref=parseCloseCostReviewReference(input);
 return parseCloseCostReviewOutcome(await query('SELECT crest_commands.lookup_fictional_close_cost_review('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::text,$13::uuid) AS result',[...args,ref.recoveryEpoch,ref.operationId,ref.periodId,ref.itemKind,ref.itemId]),business,ref);
}
// The caller owns the transaction and acknowledges success only after COMMIT.
export async function saveCloseCostReview(query:Query,args:readonly unknown[],business:string,epoch:string,input:unknown){
 scope(args,business);require(customerUuid(epoch));const save=parseCloseCostReviewSave(input),ref=save.reference;require(ref.recoveryEpoch===epoch);
 const locked=await query('SELECT crest_commands.lock_fictional_close_cost_review_save('+auth+',$9::uuid) AS result',[...args,epoch]);
 require(exact(locked,['actorId','businessId','sessionId','recoveryEpoch','capability'])&&locked.actorId===args[2]&&locked.businessId===business&&locked.sessionId===args[1]&&locked.recoveryEpoch===epoch&&locked.capability==='finance.post');
 const original=await recoverCloseCostReview(query,args,business,ref);
 const matches=(r:Extract<ReturnType<typeof parseCloseCostReviewOutcome>,{state:'committed'}>['receipt'])=>require(r.periodGeneration===save.periodGeneration&&r.sourceSha256===save.sourceSha256&&r.previousOperationId===save.expectedPreviousOperationId&&r.decision===save.decision&&r.reason===save.reason&&r.evidence.reference===save.evidence.reference&&r.evidence.sha256===save.evidence.sha256);
 if(original.state==='committed'){matches(original.receipt);return original;}require(original.state==='absent');
 const result=parseCloseCostReviewOutcome(await query('SELECT crest_commands.save_fictional_close_cost_review('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...args,epoch,ref.operationId,JSON.stringify(closeCostReviewBody(save))]),business,ref);
 require(result.state==='committed'||result.state==='conflict');if(result.state==='committed'){matches(result.receipt);require(result.receipt.actorId===args[2]);}return result;
}
export async function retireCloseCostReview(query:Query,args:readonly unknown[],business:string,reviewEpoch:string,input:unknown,reason:string){
 scope(args,business);require(customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));const ref=parseCloseCostReviewReference(input);
 const result=parseCloseCostReviewOutcome(await query('SELECT crest_commands.retire_fictional_close_cost_review('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text,$14::uuid,$15::text) AS result',[...args,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.periodId,ref.itemKind,ref.itemId,reason]),business,ref);
 require(result.state==='committed'||result.state==='retired'||result.state==='review_required');return result;
}
export function verifyCloseCostReviewRegister(wire:unknown,costs:ReturnType<typeof parsePeriodCloseCostInventoryWire>){
 const parsed=parseCloseCostReviewRegister(wire,costs),{sourceSha256,...body}=wire as Record<string,unknown>;
 require(createHash('sha256').update(feeSourceJsonb(body)).digest('hex')===sourceSha256);return parsed;
}
export async function readCloseCostReviews(query:Query,args:readonly unknown[],costs:ReturnType<typeof parsePeriodCloseCostInventoryWire>){
 scope(args,costs.businessId);const wire=await query('SELECT crest_commands.read_fictional_close_cost_reviews('+auth+',$9::uuid,$10::bigint) AS result',[...args,costs.periodId,costs.generation]);return verifyCloseCostReviewRegister(wire,costs);
}
