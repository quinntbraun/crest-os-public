import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {directReceiptMatchesInput} from './direct-receipt-contract.ts';
import {parseDirectReceiptFeeSave} from './direct-receipt-fee-contract.ts';
import {parseOwnerCustodyReceiptResult} from './owner-custody-receipt-contract.ts';
import {attributeSingleEmbeddedFee} from './embedded-fee-command.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function require(v:unknown):asserts v{if(!v)throw Error('CUSTODY_RECEIPT_FEE_REVIEW_REQUIRED');}
export async function saveOwnerCustodyReceiptWithFee(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));const sent=parseDirectReceiptFeeSave(value,businessId),r=sent.receipt,f=sent.embeddedFee;require(r.reference.recoveryEpoch===epoch);const auth=[...args];
 const raw=await query('SELECT crest_commands.record_direct_fictional_custody_receipt_with_fee($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::bigint,$15::date,$16::bigint,$17::text,$18::text,$19::jsonb,$20::jsonb,$21::uuid,$22::jsonb,$23::jsonb) AS result',[...auth,epoch,r.reference.operationId,r.reference.paymentId,r.customerId,r.channelId,r.channelVersion,r.actualOn,r.grossCents,r.confirmation,r.distinctReason,r.externalIdentity===null?null:JSON.stringify(r.externalIdentity),JSON.stringify(r.applications),r.fundsMappingId??null,r.tip?JSON.stringify(r.tip):null,JSON.stringify(f)]);
 const {outcome,baseResult}=parseOwnerCustodyReceiptResult(raw,businessId,r.reference);require(outcome.state==='conflict'||outcome.state==='committed');if(outcome.state==='conflict')return outcome;
 require(outcome.receipt.schemaVersion===7&&baseResult!==null&&directReceiptMatchesInput(baseResult,r));const fee=outcome.receipt.embeddedFee;require(fee.cents===f.cents&&fee.netCents===f.netCents&&fee.mappingId===f.mappingId&&fee.confirmation===f.confirmation);
 const feeAttribution=await attributeSingleEmbeddedFee(query,auth,businessId,epoch,outcome.receipt.eventId,fee.cents,sent.feeIdentity);return Object.freeze({...outcome,feeAttribution});
}
