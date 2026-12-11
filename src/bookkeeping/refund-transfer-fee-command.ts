import 'server-only';
import {parseRefundTransferFeeSave} from './refund-transfer-fee-contract.ts';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseRefundTransferResult,refundTransferMatchesInput} from './refund-transfer-adjustment-contract.ts';
import {attributeSingleEmbeddedFee} from './embedded-fee-command.ts';
function require(value:unknown):asserts value{if(!value)throw Error('REFUND_TRANSFER_FEE_COMMAND_REVIEW_REQUIRED');}
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
// The acknowledged caller-owned transaction includes both restoration and identity.
export async function saveRefundTransferWithFeeIdentity(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 require(exact(input,['transfer','feeIdentity'])&&customerUuid(businessId)&&customerUuid(epoch)&&args.length===8&&args[7]===businessId);
 const sealed=parseRefundTransferFeeSave(input,businessId),transfer=sealed.transfer,reference=transfer.reference;require(reference.recoveryEpoch===epoch);const fee=transfer.embeddedFee,cents=fee?.cents??null,attribution=sealed.feeIdentity,authority=Object.freeze([...args]);
 const values=[...authority,epoch,reference.operationId,reference.refundTransferAdjustmentId,transfer.priorEventId,transfer.customerId,transfer.kind,transfer.channelId,transfer.channelVersion,transfer.actualOn,transfer.verifiedCents,transfer.confirmation,transfer.reason,JSON.stringify(transfer.externalIdentity),JSON.stringify(transfer.ranges),...(fee?[JSON.stringify(fee)]:[])];
 const command=fee?'record_fictional_refund_transfer_adjustment_with_fee':'record_fictional_refund_transfer_adjustment',raw=await query('SELECT crest_commands.'+command+'('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text,$15::uuid,$16::bigint,$17::date,$18::bigint,$19::text,$20::text,$21::jsonb,$22::jsonb'+(fee?',$23::jsonb':'')+') AS result',values),result=parseRefundTransferResult(raw,businessId,reference);
 require(result.state==='conflict'||result.state==='committed'&&refundTransferMatchesInput(result.receipt,transfer));if(result.state!=='committed')return result;
 const feeAttribution=await attributeSingleEmbeddedFee(query,[...authority],businessId,epoch,result.receipt.eventId,cents,attribution);return Object.freeze({...result,feeAttribution});
}
