import 'server-only';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseBusinessTransferSaveRequest} from './business-transfer-command-contract.ts';
import {saveBusinessTransfer} from './business-transfer-command.ts';
import {sealSingleEmbeddedFeeIdentity,attributeSingleEmbeddedFee} from './embedded-fee-command.ts';
function require(value:unknown):asserts value{if(!value)throw Error('BUSINESS_TRANSFER_FEE_REVIEW_REQUIRED');}
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
// Caller owns one acknowledged transaction covering the source AND fee identity.
export async function saveBusinessTransferWithFeeIdentity(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 require(exact(input,['transfer','feeIdentity'])&&customerUuid(businessId)&&customerUuid(epoch)&&args.length===8&&args[7]===businessId);const request=parseBusinessTransferSaveRequest(input.transfer);require(request.operation.recoveryEpoch===epoch);
 const attribution=sealSingleEmbeddedFeeIdentity(input.feeIdentity,businessId,request.operation.operationId,request.body.feeCents),authority=Object.freeze([...args]);
 const result=await saveBusinessTransfer(query,[...authority],businessId,epoch,request);if(result.state!=='committed')return result;
 const feeAttribution=await attributeSingleEmbeddedFee(query,[...authority],businessId,epoch,result.receipt.eventId,request.body.feeCents,attribution);return Object.freeze({...result,feeAttribution});
}
