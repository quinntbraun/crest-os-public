import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseCloseWorkReviewSave,closeWorkReviewReceiptMatchesSave,closeWorkReviewBody,parseCloseWorkReviewOperation,parseCloseWorkReviewOutcome} from './period-close-work-review-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('CLOSE_WORK_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));}
export async function saveCloseWorkReview(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown,ownerMoneyReports:boolean|'actualReturn'=false,ownerBalances=false){
 require(!ownerBalances||ownerMoneyReports==='actualReturn');
 scope(args,businessId,epoch);const save=parseCloseWorkReviewSave(input),op=save.operation;require(op.recoveryEpoch===epoch);const raw=await query('SELECT crest_commands.'+(ownerBalances?'save_fictional_period_close_work_review_v167':ownerMoneyReports==='actualReturn'?'save_fictional_period_close_work_review_v157':ownerMoneyReports?'save_fictional_period_close_work_review_with_owner_money':'save_fictional_period_close_work_review')+'('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...args,epoch,op.operationId,JSON.stringify(closeWorkReviewBody(save))]),result=parseCloseWorkReviewOutcome(raw,businessId,op,epoch,'save');
 if(result.state==='committed')require(closeWorkReviewReceiptMatchesSave(result.receipt,save));return result;
}
export async function recoverCloseWorkReview(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown,reason:string|null=null){
 scope(args,businessId,epoch);const op=parseCloseWorkReviewOperation(input);require(reason===null||financeAccountReviewReason(reason));const mode=reason===null?'lookup':'retire',raw=await query('SELECT crest_commands.'+(mode==='lookup'?'lookup_fictional_period_close_work_review':'retire_fictional_period_close_work_review')+'('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text,$14::uuid'+(reason===null?'':',$15::text')+') AS result',[...args,epoch,op.operationId,op.recoveryEpoch,op.periodId,op.itemKind,op.itemId,...(reason===null?[]:[reason])]);return parseCloseWorkReviewOutcome(raw,businessId,op,epoch,mode);
}
