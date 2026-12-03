import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseUnclassifiedMoneyRequest} from './unclassified-money-contract.ts';

function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_INFLOW_REVIEW_REQUIRED');}
export function parseUnclassifiedInflowOperation(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','itemId','fundingOriginId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.itemId)&&customerUuid(value.fundingOriginId)&&new Set(Object.values(value)).size===4);
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,itemId:value.itemId,fundingOriginId:value.fundingOriginId});
}
export type UnclassifiedInflowOperation=ReturnType<typeof parseUnclassifiedInflowOperation>;

export function parseUnclassifiedInflowOutcome(value:unknown,businessId:string,ownerActorId:string,operation:UnclassifiedInflowOperation,reviewEpoch:string,mode:'save'|'lookup'|'retire'){
 require(customerUuid(businessId)&&customerUuid(ownerActorId)&&customerUuid(reviewEpoch));operation=parseUnclassifiedInflowOperation(operation);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required')){require(mode==='lookup'&&value.state===(operation.recoveryEpoch===reviewEpoch?'absent':'review_required'));return Object.freeze({state:value.state});}
 require(exact(value,['state','receipt']));const r=value.receipt;
 if(value.state==='retired'){
  require(mode!=='save'&&exact(r,['schemaVersion','state','businessId','operationId','originalEpoch','reviewEpoch','itemId','fundingOriginId','auditEventId'])&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===businessId&&r.operationId===operation.operationId&&r.originalEpoch===operation.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.itemId===operation.itemId&&r.fundingOriginId===operation.fundingOriginId&&customerUuid(r.auditEventId));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:r.reviewEpoch as string,itemId:operation.itemId,fundingOriginId:operation.fundingOriginId,auditEventId:r.auditEventId})});
 }
 require(value.state==='committed');
 require(exact(r,['schemaVersion','businessId','itemId','fundingOriginId','operationId','eventId','moneyMovementId','body','classificationResolved','cleanCloseEligible'])&&r.schemaVersion===1&&r.businessId===businessId&&r.itemId===operation.itemId&&r.fundingOriginId===operation.fundingOriginId&&r.operationId===operation.operationId&&customerUuid(r.eventId)&&customerUuid(r.moneyMovementId)&&r.classificationResolved===false&&r.cleanCloseEligible===false);
 const body=parseUnclassifiedMoneyRequest(r.body,businessId,ownerActorId);
 require(body.kind==='inflow'&&body.reference.operationId===operation.operationId&&body.reference.recoveryEpoch===operation.recoveryEpoch&&body.reference.itemId===operation.itemId&&body.reference.fundingOriginId===operation.fundingOriginId);
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,itemId:operation.itemId,fundingOriginId:operation.fundingOriginId,operationId:operation.operationId,eventId:r.eventId,moneyMovementId:r.moneyMovementId,body,classificationResolved:false as const,cleanCloseEligible:false as const})});
}
