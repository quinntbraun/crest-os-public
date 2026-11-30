import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseDirectReceiptReference,directReceiptMatchesInput} from './direct-receipt-contract.ts';
import {parseDirectReceiptFeeResult,parseDirectReceiptFeeSave} from './direct-receipt-fee-contract.ts';
import {attributeSingleEmbeddedFee} from './embedded-fee-command.ts';
function require(value:unknown):asserts value{if(!value)throw Error('DIRECT_RECEIPT_FEE_REVIEW_REQUIRED');}
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
export async function saveDirectReceiptWithFeeIdentity(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 require(customerUuid(businessId)&&customerUuid(epoch)&&args.length===8&&args[7]===businessId);const {receipt,embeddedFee:fee,feeIdentity:attribution}=parseDirectReceiptFeeSave(input,businessId),reference=receipt.reference;require(reference.recoveryEpoch===epoch);const authority=Object.freeze([...args]);
 const raw=await query('SELECT crest_commands.record_direct_fictional_receipt_with_tip_and_fee($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::bigint,$15::date,$16::bigint,$17::text,$18::text,$19::jsonb,$20::jsonb,$21::uuid,$22::jsonb,$23::jsonb) AS result',[...authority,epoch,reference.operationId,reference.paymentId,receipt.customerId,receipt.channelId,receipt.channelVersion,receipt.actualOn,receipt.grossCents,receipt.confirmation,receipt.distinctReason,receipt.externalIdentity===null?null:JSON.stringify(receipt.externalIdentity),JSON.stringify(receipt.applications),receipt.fundsMappingId??null,receipt.tip?JSON.stringify(receipt.tip):null,JSON.stringify(fee)]);
 const {outcome,baseResult}=parseDirectReceiptFeeResult(raw,businessId,reference);require(outcome.state==='conflict'||outcome.state==='committed');if(outcome.state==='conflict')return outcome;
 require(baseResult?.state==='committed'&&directReceiptMatchesInput(baseResult,receipt));const embedded=outcome.receipt.embeddedFee;require(embedded.cents===fee.cents&&embedded.netCents===fee.netCents&&embedded.mappingId===fee.mappingId&&embedded.confirmation===fee.confirmation);
 const feeAttribution=await attributeSingleEmbeddedFee(query,[...authority],businessId,epoch,outcome.receipt.eventId,fee.cents,attribution);return Object.freeze({...outcome,feeAttribution});
}

// Original lookup never resubmits payment or companion attribution.
export async function recoverDirectReceiptWithFee(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(reviewEpoch)&&(reason===undefined||financeAccountReviewReason(reason)));const reference=parseDirectReceiptReference(input),authority=Object.freeze([...args]);
 const raw=reason===undefined?await query('SELECT crest_commands.lookup_direct_fictional_receipt($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid) AS result',[...authority,reference.recoveryEpoch,reference.operationId,reference.paymentId]):await query('SELECT crest_commands.retire_direct_fictional_receipt($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...authority,reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.paymentId,reason]);
 const result=parseDirectReceiptFeeResult(raw,businessId,reference).outcome;require(reason===undefined||result.state!=='absent');if(reason!==undefined&&result.state==='retired')require(result.receipt.reviewEpoch===reviewEpoch);return result;
}
