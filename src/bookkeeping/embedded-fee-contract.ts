import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseEconomicFeeIdentity} from './economic-fee-identity.ts';
function require(value:unknown):asserts value{if(!value)throw Error('EMBEDDED_FEE_COMMAND_REVIEW_REQUIRED');}
export function sealSingleEmbeddedFeeIdentity(value:unknown,businessId:string,sourceOperationId:string,feeCents:string|null){
 require(customerUuid(businessId)&&customerUuid(sourceOperationId)&&(feeCents===null||isFinanceCents(feeCents)));
 if(feeCents===null||feeCents==='0'){require(value===null);return null;}
 require(exact(value,['operationId','componentId','economicFee','feeEvidence','reason'])&&customerUuid(value.operationId)&&customerUuid(value.componentId)&&value.operationId!==sourceOperationId&&financeAccountReviewReason(value.reason)&&exact(value.feeEvidence,['reference','sha256'])&&financeAccountReviewReason(value.feeEvidence.reference)&&[...value.feeEvidence.reference].length<=200&&typeof value.feeEvidence.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.feeEvidence.sha256));
 return Object.freeze({operationId:value.operationId,componentId:value.componentId,economicFee:parseEconomicFeeIdentity(value.economicFee,businessId),feeEvidence:Object.freeze({reference:value.feeEvidence.reference,sha256:value.feeEvidence.sha256}),reason:value.reason});
}
