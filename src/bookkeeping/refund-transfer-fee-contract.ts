import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseRefundTransferInput,parseRefundTransferResult,refundTransferMatchesInput} from './refund-transfer-adjustment-contract.ts';
import {sealSingleEmbeddedFeeIdentity} from './embedded-fee-contract.ts';
import {parseFeeAttributionReceipt} from './fee-attribution-contract.ts';
import {economicFeeIdentityKey} from './economic-fee-identity.ts';
function require(value:unknown):asserts value{if(!value)throw Error('REFUND_TRANSFER_FEE_REVIEW_REQUIRED');}
function freeze<T>(value:T):T{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;}
export function parseRefundTransferFeeSave(value:unknown,businessId:string){
 require(customerUuid(businessId)&&exact(value,['transfer','feeIdentity']));const transfer=freeze(structuredClone(parseRefundTransferInput(value.transfer))),feeIdentity=sealSingleEmbeddedFeeIdentity(value.feeIdentity,businessId,transfer.reference.operationId,transfer.embeddedFee?.cents??null);
 return Object.freeze({transfer,feeIdentity});
}
export function parseRefundTransferFeeOutcome(value:unknown,businessId:string,input:ReturnType<typeof parseRefundTransferFeeSave>){
 const reference=input.transfer.reference;
 if(exact(value,['state','receipt','feeAttribution'])&&value.state==='committed'){
  const result=parseRefundTransferResult({state:value.state,receipt:value.receipt},businessId,reference);require(result.state==='committed'&&refundTransferMatchesInput(result.receipt,input.transfer));const expected=input.feeIdentity;
  if(expected===null){require(value.feeAttribution===null&&!input.transfer.embeddedFee);return Object.freeze({...result,feeAttribution:null});}
  const attribution=parseFeeAttributionReceipt(value.feeAttribution,businessId,{operationId:expected.operationId,componentId:expected.componentId});
  require(attribution.eventId===result.receipt.eventId&&attribution.cents===input.transfer.embeddedFee?.cents&&attribution.reason===expected.reason&&attribution.feeEvidence.reference===expected.feeEvidence.reference&&attribution.feeEvidence.sha256===expected.feeEvidence.sha256&&economicFeeIdentityKey(attribution.economicFee,businessId)===economicFeeIdentityKey(expected.economicFee,businessId));return Object.freeze({...result,feeAttribution:attribution});
 }
 const result=parseRefundTransferResult(value,businessId,reference);require(result.state==='conflict');return result;
}
