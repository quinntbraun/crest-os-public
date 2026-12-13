import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseCapitalRecognitionRequest,parseCapitalRecognitionOutcome} from './capital-recognition-contract.ts';
import {parseOriginalOperationRetirementReceipt} from '../security/original-operation-reference.ts';
function require(value:unknown):asserts value{if(!value)throw Error('CAPITAL_RECOGNITION_REFERENCE_REQUIRED');}
function metadata(value:unknown,keys:readonly string[]):value is Record<string,unknown>{if(!exact(value,keys)||(Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null))return false;const descriptors=Object.getOwnPropertyDescriptors(value);return Reflect.ownKeys(descriptors).length===keys.length&&keys.every(key=>descriptors[key]?.enumerable&&Object.hasOwn(descriptors[key]!,'value'));}
export function parseCapitalRecognitionReference(value:unknown,business:string){
 require(customerUuid(business)&&metadata(value,['schemaVersion','businessId','commandType','reference'])&&value.schemaVersion===1&&value.businessId===business&&value.commandType==='finance.capital.recognize');
 const r=value.reference;require(metadata(r,['operationId','recoveryEpoch','originId','recognitionId'])&&customerUuid(r.operationId)&&customerUuid(r.recoveryEpoch)&&customerUuid(r.originId)&&customerUuid(r.recognitionId));
 return Object.freeze({schemaVersion:1 as const,businessId:business,commandType:'finance.capital.recognize' as const,reference:Object.freeze({operationId:r.operationId,recoveryEpoch:r.recoveryEpoch,originId:r.originId,recognitionId:r.recognitionId})});
}
export type CapitalRecognitionReference=ReturnType<typeof parseCapitalRecognitionReference>;
export function capitalRecognitionReferenceForSave(value:unknown,business:string){
 const body=parseCapitalRecognitionRequest(value,business);return parseCapitalRecognitionReference({schemaVersion:1,businessId:business,commandType:'finance.capital.recognize',reference:{...body.reference,originId:body.originId}},business);
}
export function parseCapitalRecognitionReferenceOutcome(value:unknown,input:CapitalRecognitionReference,reviewEpoch:string){
 const original=parseCapitalRecognitionReference(input,input.businessId);require(customerUuid(reviewEpoch));
 if(exact(value,['state'])&&value.state===(original.reference.recoveryEpoch===reviewEpoch?'absent':'review_required'))return Object.freeze({state:value.state as 'absent'|'review_required'});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['schemaVersion','state','original','retirement'])&&value.schemaVersion===1&&value.state==='retired'){
  const retained=parseCapitalRecognitionReference(value.original,original.businessId);require(JSON.stringify(retained)===JSON.stringify(original));return Object.freeze({state:'retired' as const,original:retained,retirement:parseOriginalOperationRetirementReceipt(value.retirement)});
 }
 require(exact(value,['state','receipt'])&&value.state==='committed'&&value.receipt&&typeof value.receipt==='object'&&'body'in value.receipt);
 const body=parseCapitalRecognitionRequest(value.receipt.body,original.businessId),result=parseCapitalRecognitionOutcome(value,body);require(result.state==='committed'&&JSON.stringify(capitalRecognitionReferenceForSave(body,body.businessId))===JSON.stringify(original));return result;
}
