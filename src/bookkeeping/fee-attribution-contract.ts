import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason as reviewed} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseEconomicFeeIdentity} from './economic-fee-identity.ts';
function require(value:unknown):asserts value{if(!value)throw Error('FEE_ATTRIBUTION_REVIEW_REQUIRED');}
const cents=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function evidence(value:unknown){require(exact(value,['reference','sha256'])&&reviewed(value.reference)&&[...value.reference].length<=200&&hash(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
export function parseFeeAttributionOperation(value:unknown){require(exact(value,['operationId','recoveryEpoch','componentId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.componentId));return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,componentId:value.componentId});}
export type FeeAttributionOperation=ReturnType<typeof parseFeeAttributionOperation>;
export function parseFeeAttributionSave(value:unknown,businessId:string){
 require(customerUuid(businessId)&&exact(value,['operation','body']));const operation=parseFeeAttributionOperation(value.operation),b=value.body;
 require(exact(b,['componentId','eventId','journalLineId','expectedRemainingCents','cents','economicFee','feeEvidence','reason'])&&b.componentId===operation.componentId&&customerUuid(b.eventId)&&customerUuid(b.journalLineId)&&cents(b.expectedRemainingCents)&&cents(b.cents)&&BigInt(b.cents)<=BigInt(b.expectedRemainingCents)&&reviewed(b.reason));
 return Object.freeze({operation,body:Object.freeze({componentId:operation.componentId,eventId:b.eventId,journalLineId:b.journalLineId,expectedRemainingCents:b.expectedRemainingCents,cents:b.cents,economicFee:parseEconomicFeeIdentity(b.economicFee,businessId),feeEvidence:evidence(b.feeEvidence),reason:b.reason})});
}
export function parseFeeAttributionReceipt(value:unknown,businessId:string,operation:Readonly<{operationId:string;componentId:string;recoveryEpoch?:string}>){
 require(customerUuid(operation.operationId)&&customerUuid(operation.componentId)&&(operation.recoveryEpoch===undefined||customerUuid(operation.recoveryEpoch)));
 require(exact(value,['schemaVersion','businessId','componentId','eventId','journalLineId','operationId','mode','cents','sourceSha256','economicFee','feeEvidence','reason'])&&value.schemaVersion===1&&value.businessId===businessId&&value.componentId===operation.componentId&&value.operationId===operation.operationId&&customerUuid(value.eventId)&&customerUuid(value.journalLineId)&&value.mode==='embedded'&&cents(value.cents)&&hash(value.sourceSha256)&&reviewed(value.reason));
 return Object.freeze({schemaVersion:1 as const,businessId,componentId:operation.componentId,eventId:value.eventId,journalLineId:value.journalLineId,operationId:operation.operationId,mode:'embedded' as const,cents:value.cents,sourceSha256:value.sourceSha256,economicFee:parseEconomicFeeIdentity(value.economicFee,businessId),feeEvidence:evidence(value.feeEvidence),reason:value.reason});
}
export function parseFeeAttributionOutcome(value:unknown,businessId:string,operation:FeeAttributionOperation,reviewEpoch:string,mode:'save'|'lookup'|'retire'){
 require(customerUuid(businessId)&&customerUuid(reviewEpoch));operation=parseFeeAttributionOperation(operation);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required')){require(mode==='lookup'&&value.state===(operation.recoveryEpoch===reviewEpoch?'absent':'review_required'));return Object.freeze({state:value.state});}
 require(exact(value,['state','receipt']));
 if(value.state==='retired'){const r=value.receipt;require(mode!=='save'&&exact(r,['schemaVersion','state','businessId','operationId','originalEpoch','reviewEpoch','componentId','auditEventId'])&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===businessId&&r.operationId===operation.operationId&&r.originalEpoch===operation.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.componentId===operation.componentId&&customerUuid(r.auditEventId));return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:r.reviewEpoch,componentId:operation.componentId,auditEventId:r.auditEventId})});}
 require(value.state==='committed');return Object.freeze({state:'committed' as const,receipt:parseFeeAttributionReceipt(value.receipt,businessId,operation)});
}
