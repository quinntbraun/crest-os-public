import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOriginalOperationRetirementReceipt} from '../security/original-operation-reference.ts';
import {parseUnclassifiedDistributionRequest,parseUnclassifiedDistributionOutcome} from './unclassified-distribution-contract.ts';
import {parseUnclassifiedExpenseRequest,parseUnclassifiedExpenseOutcome} from './unclassified-expense-contract.ts';
import {parseUnclassifiedCapitalRequest,parseUnclassifiedCapitalOutcome} from './unclassified-capital-contract.ts';
import {parseUnclassifiedBankReturnRequest,parseUnclassifiedBankReturnOutcome} from './unclassified-bank-return-contract.ts';
import {parseUnclassifiedPayableRequest,parseUnclassifiedPayableOutcome} from './unclassified-payable-contract.ts';
import {parseUnclassifiedTransferRequest,parseUnclassifiedTransferOutcome} from './unclassified-transfer-contract.ts';

export const unclassifiedResolutionCommands=Object.freeze({distribution:'finance.unclassified_outflow.distribution',expense:'finance.unclassified_outflow.expense',capital:'finance.unclassified_outflow.capital',bank_return:'finance.unclassified_outflow.bank_return',payable:'finance.unclassified_outflow.payable',transfer:'finance.unclassified_outflow.transfer'} as const);
type Kind=typeof unclassifiedResolutionCommands[keyof typeof unclassifiedResolutionCommands];
export type UnclassifiedResolutionFamily=keyof typeof unclassifiedResolutionCommands;
export type UnclassifiedResolutionReference=Readonly<{schemaVersion:1;businessId:string;commandType:Kind;reference:Readonly<{operationId:string;recoveryEpoch:string;itemId:string;resolutionId:string}>}>;
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_RESOLUTION_REFERENCE_REQUIRED');}
function metadata(value:unknown,keys:readonly string[]):value is Record<string,unknown>{
 if(!exact(value,keys)||(Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null))return false;
 const descriptors=Object.getOwnPropertyDescriptors(value);return Reflect.ownKeys(descriptors).length===keys.length&&keys.every(key=>descriptors[key]?.enumerable&&Object.hasOwn(descriptors[key]!,'value'));
}
export function parseUnclassifiedResolutionReference(value:unknown,business:string):UnclassifiedResolutionReference{
 require(customerUuid(business)&&metadata(value,['schemaVersion','businessId','commandType','reference'])&&value.schemaVersion===1&&value.businessId===business&&typeof value.commandType==='string'&&Object.values(unclassifiedResolutionCommands).some(kind=>kind===value.commandType));
 const ref=value.reference;require(metadata(ref,['operationId','recoveryEpoch','itemId','resolutionId'])&&customerUuid(ref.operationId)&&customerUuid(ref.recoveryEpoch)&&customerUuid(ref.itemId)&&customerUuid(ref.resolutionId));
 return Object.freeze({schemaVersion:1,businessId:business,commandType:value.commandType as Kind,reference:Object.freeze({operationId:ref.operationId,recoveryEpoch:ref.recoveryEpoch,itemId:ref.itemId,resolutionId:ref.resolutionId})});
}
export function unclassifiedResolutionFamily(reference:UnclassifiedResolutionReference){
 const checked=parseUnclassifiedResolutionReference(reference,reference.businessId);
 return (Object.keys(unclassifiedResolutionCommands) as (keyof typeof unclassifiedResolutionCommands)[]).find(family=>unclassifiedResolutionCommands[family]===checked.commandType)!;
}
export function parseUnclassifiedResolutionRequest(family:UnclassifiedResolutionFamily,value:unknown,business:string){
 switch(family){
  case 'distribution':return parseUnclassifiedDistributionRequest(value,business);
  case 'expense':return parseUnclassifiedExpenseRequest(value,business);
  case 'capital':return parseUnclassifiedCapitalRequest(value,business);
  case 'bank_return':return parseUnclassifiedBankReturnRequest(value,business);
  case 'payable':return parseUnclassifiedPayableRequest(value,business);
  case 'transfer':return parseUnclassifiedTransferRequest(value,business);
  default:throw Error('UNCLASSIFIED_RESOLUTION_REFERENCE_REQUIRED');
 }
}
export function unclassifiedResolutionReferenceForSave(family:UnclassifiedResolutionFamily,value:unknown,business:string){
 const body=parseUnclassifiedResolutionRequest(family,value,business);
 return parseUnclassifiedResolutionReference({schemaVersion:1,businessId:business,commandType:unclassifiedResolutionCommands[family],reference:{operationId:body.reference.operationId,recoveryEpoch:body.reference.recoveryEpoch,itemId:body.itemId,resolutionId:body.reference.resolutionId}},business);
}
// The recovered body stays in memory. Only the opaque reference is durable.
export function parseUnclassifiedResolutionReferenceOutcome(value:unknown,input:UnclassifiedResolutionReference,reviewEpoch:string){
 const original=parseUnclassifiedResolutionReference(input,input.businessId);require(customerUuid(reviewEpoch));
 if(exact(value,['state'])&&value.state===(original.reference.recoveryEpoch===reviewEpoch?'absent':'review_required'))return Object.freeze({state:value.state as 'absent'|'review_required'});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['schemaVersion','state','original','retirement'])&&value.schemaVersion===1&&value.state==='retired'){
  const recovered=parseUnclassifiedResolutionReference(value.original,original.businessId);require(JSON.stringify(recovered)===JSON.stringify(original));
  return Object.freeze({schemaVersion:1 as const,state:'retired' as const,original:recovered,retirement:parseOriginalOperationRetirementReceipt(value.retirement)});
 }
 require(exact(value,['state','receipt'])&&value.state==='committed'&&value.receipt&&typeof value.receipt==='object'&&!Array.isArray(value.receipt)&&'body' in value.receipt);
 const body=value.receipt.body,business=original.businessId;
 const result=original.commandType===unclassifiedResolutionCommands.distribution?parseUnclassifiedDistributionOutcome(value,parseUnclassifiedDistributionRequest(body,business)):
 original.commandType===unclassifiedResolutionCommands.expense?parseUnclassifiedExpenseOutcome(value,parseUnclassifiedExpenseRequest(body,business)):
 original.commandType===unclassifiedResolutionCommands.capital?parseUnclassifiedCapitalOutcome(value,parseUnclassifiedCapitalRequest(body,business)):
 original.commandType===unclassifiedResolutionCommands.bank_return?parseUnclassifiedBankReturnOutcome(value,parseUnclassifiedBankReturnRequest(body,business)):
 original.commandType===unclassifiedResolutionCommands.payable?parseUnclassifiedPayableOutcome(value,parseUnclassifiedPayableRequest(body,business)):parseUnclassifiedTransferOutcome(value,parseUnclassifiedTransferRequest(body,business));
 require(result.state==='committed');const request=result.receipt.body;
 require(request.businessId===business&&request.itemId===original.reference.itemId&&request.reference.operationId===original.reference.operationId&&request.reference.recoveryEpoch===original.reference.recoveryEpoch&&request.reference.resolutionId===original.reference.resolutionId);
 return result;
}
