import {customerUuid,customerDate,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason as reviewed} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseEconomicFeeIdentity} from './economic-fee-identity.ts';
function require(value:unknown):asserts value{if(!value)throw Error('MONEY_ACCOUNT_FEE_COMMAND_REVIEW_REQUIRED');}
const positive=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function evidence(value:unknown){require(exact(value,['reference','sha256'])&&reviewed(value.reference)&&[...value.reference].length<=200&&hash(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
function debit(value:unknown){require(exact(value,['namespace','id','rawReference','confirmation'])&&typeof value.namespace==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(value.namespace)&&reviewed(value.id)&&[...value.id].length<=200&&reviewed(value.rawReference)&&reviewed(value.confirmation));return Object.freeze({namespace:value.namespace,id:value.id,rawReference:value.rawReference,confirmation:value.confirmation});}
export function parseMoneyAccountFeeOperation(value:unknown){require(exact(value,['operationId','recoveryEpoch','feeId','componentId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.feeId)&&customerUuid(value.componentId));return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,feeId:value.feeId,componentId:value.componentId});}
export type MoneyAccountFeeOperation=ReturnType<typeof parseMoneyAccountFeeOperation>;
export function parseMoneyAccountFeeSave(value:unknown,businessId:string){
 require(customerUuid(businessId)&&exact(value,['operation','body']));const operation=parseMoneyAccountFeeOperation(value.operation),b=value.body;
 require(exact(b,['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason'])&&b.feeId===operation.feeId&&b.componentId===operation.componentId&&customerDate(b.actualOn)&&b.actualOn>='1900-01-01'&&customerUuid(b.channelId)&&customerVersion(b.channelVersion)&&positive(b.cents)&&reviewed(b.reason));
 return Object.freeze({operation,body:Object.freeze({feeId:operation.feeId,componentId:operation.componentId,actualOn:b.actualOn,channelId:b.channelId,channelVersion:b.channelVersion,cents:b.cents,economicFee:parseEconomicFeeIdentity(b.economicFee,businessId),debitEvidence:debit(b.debitEvidence),feeEvidence:evidence(b.feeEvidence),reason:b.reason})});
}
export function parseMoneyAccountFeeReceipt(value:unknown,businessId:string,operation:Pick<MoneyAccountFeeOperation,'operationId'|'feeId'|'componentId'>){
 require(customerUuid(operation.operationId)&&customerUuid(operation.feeId)&&customerUuid(operation.componentId));
 require(exact(value,['schemaVersion','businessId','feeId','componentId','operationId','eventId','actualOn','channelId','channelVersion','cents','sourceSha256','economicFee','feeEvidence','reason'])&&value.schemaVersion===1&&value.businessId===businessId&&value.feeId===operation.feeId&&value.componentId===operation.componentId&&value.operationId===operation.operationId&&customerUuid(value.eventId)&&customerDate(value.actualOn)&&value.actualOn>='1900-01-01'&&customerUuid(value.channelId)&&customerVersion(value.channelVersion)&&positive(value.cents)&&hash(value.sourceSha256)&&reviewed(value.reason));
 return Object.freeze({schemaVersion:1 as const,businessId,feeId:operation.feeId,componentId:operation.componentId,operationId:operation.operationId,eventId:value.eventId,actualOn:value.actualOn,channelId:value.channelId,channelVersion:value.channelVersion,cents:value.cents,sourceSha256:value.sourceSha256,economicFee:parseEconomicFeeIdentity(value.economicFee,businessId),feeEvidence:evidence(value.feeEvidence),reason:value.reason});
}
export function parseMoneyAccountFeeOutcome(value:unknown,businessId:string,operation:MoneyAccountFeeOperation,reviewEpoch:string,mode:'save'|'lookup'|'retire'){
 require(customerUuid(businessId)&&customerUuid(reviewEpoch));operation=parseMoneyAccountFeeOperation(operation);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required')){require(mode==='lookup'&&value.state===(operation.recoveryEpoch===reviewEpoch?'absent':'review_required'));return Object.freeze({state:value.state});}
 require(exact(value,['state','receipt']));
 if(value.state==='retired'){const r=value.receipt;require(mode!=='save'&&exact(r,['schemaVersion','state','businessId','operationId','originalEpoch','reviewEpoch','feeId','componentId','auditEventId'])&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===businessId&&r.operationId===operation.operationId&&r.originalEpoch===operation.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.feeId===operation.feeId&&r.componentId===operation.componentId&&customerUuid(r.auditEventId));return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:r.reviewEpoch,feeId:operation.feeId,componentId:operation.componentId,auditEventId:r.auditEventId})});}
 require(value.state==='committed');return Object.freeze({state:'committed' as const,receipt:parseMoneyAccountFeeReceipt(value.receipt,businessId,operation)});
}
