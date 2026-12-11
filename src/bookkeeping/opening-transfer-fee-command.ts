import 'server-only';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOpeningTransferSaveRequest} from './opening-transfer-command-contract.ts';
import {saveOpeningTransfer} from './opening-transfer-command.ts';
import {sealSingleEmbeddedFeeIdentity,attributeSingleEmbeddedFee} from './embedded-fee-command.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OPENING_TRANSFER_FEE_REVIEW_REQUIRED');}
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
// A new settlement and its fee identity commit together. Never retry either write.
export async function saveOpeningTransferWithFeeIdentity(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 require(exact(input,['settlement','feeIdentity'])&&customerUuid(businessId)&&customerUuid(epoch)&&args.length===8&&args[7]===businessId);const request=parseOpeningTransferSaveRequest(input.settlement);require(request.operation.recoveryEpoch===epoch);
 const attribution=sealSingleEmbeddedFeeIdentity(input.feeIdentity,businessId,request.operation.operationId,request.body.feeCents),authority=Object.freeze([...args]);
 const result=await saveOpeningTransfer(query,[...authority],businessId,epoch,request);if(result.state!=='committed')return result;
 const feeAttribution=await attributeSingleEmbeddedFee(query,[...authority],businessId,epoch,result.receipt.eventId,request.body.feeCents,attribution);return Object.freeze({...result,feeAttribution});
}
