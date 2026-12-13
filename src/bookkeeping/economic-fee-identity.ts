import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason as reviewed} from './finance-account-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('MONEY_ACCOUNT_FEE_REVIEW_REQUIRED');}
const namespace=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(value);
const reference=(value:unknown):value is string=>reviewed(value)&&[...value].length<=200;
export function parseEconomicFeeIdentity(value:unknown,businessId:string){
 require(customerUuid(businessId)&&exact(value,['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule'])&&value.businessId===businessId&&typeof value.providerNamespace==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(value.providerNamespace)&&customerUuid(value.externalAccountId)&&namespace(value.namespace)&&reference(value.id)&&value.normalizationRule==='exact_case_v1');
 return Object.freeze({businessId,providerNamespace:value.providerNamespace,externalAccountId:value.externalAccountId,namespace:value.namespace,id:value.id,normalizationRule:'exact_case_v1' as const});
}
export function economicFeeIdentityKey(value:unknown,businessId:string){
 const fee=parseEconomicFeeIdentity(value,businessId);
 // Tuple encoding preserves delimiter boundaries and provider-documented ID case.
 return JSON.stringify([fee.businessId,fee.providerNamespace,fee.externalAccountId,fee.namespace,fee.id,fee.normalizationRule]);
}
