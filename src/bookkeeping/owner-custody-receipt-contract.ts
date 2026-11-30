import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseCustodyFeeReceiptCore,parseCustodyDirectReceiptCore,parseDirectReceiptReference,parseDirectReceiptResult,directReceiptMatchesInput} from './direct-receipt-contract.ts';
import {parseDirectReceiptFeeSave} from './direct-receipt-fee-contract.ts';
import {parseFeeAttributionReceipt} from './fee-attribution-contract.ts';
import {economicFeeIdentityKey} from './economic-fee-identity.ts';
function require(v:unknown):asserts v{if(!v)throw Error('CUSTODY_RECEIPT_REVIEW_REQUIRED');}
function freeze<T>(v:T):T{if(v&&typeof v==='object'){for(const child of Object.values(v))freeze(child);Object.freeze(v);}return v;}
export function parseOwnerCustodyReceiptResult(value:unknown,businessId:string,input:unknown){
 require(customerUuid(businessId));const reference=parseDirectReceiptReference(input);
 if(exact(value,['state'])&&value.state==='absent'||exact(value,['state','reason'])&&value.state==='conflict'||exact(value,['state','receipt'])&&value.state==='retired'){const outcome=parseDirectReceiptResult(value,businessId,reference);require(outcome.state!=='committed');return {outcome:freeze(outcome),baseResult:null};}
 if(exact(value,['state','receipt'])&&value.state==='committed'&&value.receipt&&typeof value.receipt==='object'&&!Array.isArray(value.receipt)&&(value.receipt as Record<string,unknown>).schemaVersion===7){const {baseResult,custody,embeddedFee}=parseCustodyFeeReceiptCore(value,businessId,reference);return {outcome:freeze({state:'committed' as const,receipt:{...baseResult.receipt,businessId,schemaVersion:7 as const,custody,embeddedFee}}),baseResult:freeze(baseResult)};}
 const {baseResult,custody}=parseCustodyDirectReceiptCore(value,businessId,reference);return {outcome:freeze({state:'committed' as const,receipt:{...baseResult.receipt,businessId,schemaVersion:6 as const,custody}}),baseResult:freeze(baseResult)};
}
export function parseOwnerCustodyReceiptFeeSaveOutcome(value:unknown,businessId:string,input:unknown){
 const sent=parseDirectReceiptFeeSave(input,businessId),reference=sent.receipt.reference;
 if(exact(value,['state','receipt','feeAttribution'])&&value.state==='committed'){
  const {outcome,baseResult}=parseOwnerCustodyReceiptResult({state:'committed',receipt:value.receipt},businessId,reference);require(outcome.state==='committed'&&outcome.receipt.schemaVersion===7&&baseResult?.state==='committed'&&directReceiptMatchesInput(baseResult,sent.receipt));
  const fee=outcome.receipt.embeddedFee;require(fee.cents===sent.embeddedFee.cents&&fee.netCents===sent.embeddedFee.netCents&&fee.mappingId===sent.embeddedFee.mappingId&&fee.confirmation===sent.embeddedFee.confirmation);
  const expected=sent.feeIdentity,attribution=parseFeeAttributionReceipt(value.feeAttribution,businessId,{operationId:expected.operationId,recoveryEpoch:reference.recoveryEpoch,componentId:expected.componentId});
  require(attribution.eventId===outcome.receipt.eventId&&attribution.cents===fee.cents&&attribution.reason===expected.reason&&attribution.feeEvidence.reference===expected.feeEvidence.reference&&attribution.feeEvidence.sha256===expected.feeEvidence.sha256&&economicFeeIdentityKey(attribution.economicFee,businessId)===economicFeeIdentityKey(expected.economicFee,businessId));
  return Object.freeze({...outcome,feeAttribution:attribution});
 }
 const outcome=parseOwnerCustodyReceiptResult(value,businessId,reference).outcome;require(outcome.state!=='committed');return outcome;
}
