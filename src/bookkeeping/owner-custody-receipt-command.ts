import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseDirectReceiptInput,parseDirectReceiptReference,directReceiptMatchesInput} from './direct-receipt-contract.ts';
import {parseOwnerCustodyReceiptResult} from './owner-custody-receipt-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(v:unknown):asserts v{if(!v)throw Error('CUSTODY_RECEIPT_REVIEW_REQUIRED');}
// Caller owns the acknowledged finance transaction; no automatic resubmission.
export async function saveOwnerCustodyReceipt(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const sent=structuredClone(parseDirectReceiptInput(value)),reference=sent.reference;require(reference.recoveryEpoch===epoch);const auth=[...args];
 const raw=await query('SELECT crest_commands.record_direct_fictional_custody_receipt('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::bigint,$15::date,$16::bigint,$17::text,$18::text,$19::jsonb,$20::jsonb,$21::uuid,$22::jsonb) AS result',[...auth,epoch,reference.operationId,reference.paymentId,sent.customerId,sent.channelId,sent.channelVersion,sent.actualOn,sent.grossCents,sent.confirmation,sent.distinctReason,sent.externalIdentity===null?null:JSON.stringify(sent.externalIdentity),JSON.stringify(sent.applications),sent.fundsMappingId??null,sent.tip?JSON.stringify(sent.tip):null]);
 const {outcome,baseResult}=parseOwnerCustodyReceiptResult(raw,businessId,reference);require(outcome.state==='conflict'||outcome.state==='committed');if(outcome.state==='committed')require(outcome.receipt.schemaVersion===6&&baseResult!==null&&directReceiptMatchesInput(baseResult,sent));return outcome;
}
export async function recoverOwnerCustodyReceipt(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown,reason?:string){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&(reason===undefined||financeAccountReviewReason(reason)));const reference=parseDirectReceiptReference(value),retiring=reason!==undefined,auth=[...args];
 const raw=retiring?await query('SELECT crest_commands.retire_direct_fictional_receipt('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...auth,reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.paymentId,reason]):await query('SELECT crest_commands.lookup_direct_fictional_receipt('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...auth,reference.recoveryEpoch,reference.operationId,reference.paymentId]);
 const result=parseOwnerCustodyReceiptResult(raw,businessId,reference).outcome;require(!retiring||result.state!=='absent');if(retiring&&result.state==='retired')require(result.receipt.reviewEpoch===reviewEpoch);return result;
}
// Read-only original lookup needs no current write epoch or fabricated settings.
export async function lookupOwnerCustodyReceipt(query:Query,args:unknown[],businessId:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId));const reference=parseDirectReceiptReference(value);
 const raw=await query('SELECT crest_commands.lookup_direct_fictional_receipt('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,reference.recoveryEpoch,reference.operationId,reference.paymentId]);
 return parseOwnerCustodyReceiptResult(raw,businessId,reference).outcome;
}
