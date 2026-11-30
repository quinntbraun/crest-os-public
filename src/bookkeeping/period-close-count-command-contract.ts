import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_COUNT_COMMAND_REVIEW_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const cents=(value:unknown):value is string=>typeof value==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(value);
export function parsePeriodCloseCountOperation(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','periodId','accountId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.periodId)&&customerUuid(value.accountId));
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,periodId:value.periodId,accountId:value.accountId});
}
export type PeriodCloseCountOperation=ReturnType<typeof parsePeriodCloseCountOperation>;
export function parsePeriodCloseCountReceipt(value:unknown,businessId:string,scope:Readonly<{periodId:string;accountId:string}>){
 require(customerUuid(businessId)&&customerUuid(scope.periodId)&&customerUuid(scope.accountId)&&exact(value,['schemaVersion','businessId','countId','operationId','recoveryEpoch','periodId','accountId','revision','periodGeneration','sourceSha256','asOfOn','bookCents','countedCents','differenceCents','reviewState','auditEventId','lockPerformed','completeBooks'])&&value.schemaVersion===1&&value.businessId===businessId&&value.periodId===scope.periodId&&value.accountId===scope.accountId&&customerUuid(value.countId)&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.auditEventId)&&customerVersion(value.revision)&&customerVersion(value.periodGeneration,true)&&BigInt(value.periodGeneration)%2n===0n&&hash(value.sourceSha256)&&customerDate(value.asOfOn)&&cents(value.bookCents)&&cents(value.countedCents)&&BigInt(value.countedCents)>=0n&&cents(value.differenceCents)&&BigInt(value.countedCents)-BigInt(value.bookCents)===BigInt(value.differenceCents)&&(value.reviewState==='review_ready'||value.reviewState==='needs_review')&&(value.reviewState!=='review_ready'||value.differenceCents==='0')&&value.lockPerformed===false&&value.completeBooks===false);
 return Object.freeze({schemaVersion:1 as const,businessId,periodId:scope.periodId,accountId:scope.accountId,countId:value.countId,operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,auditEventId:value.auditEventId,revision:value.revision,periodGeneration:value.periodGeneration,sourceSha256:value.sourceSha256,asOfOn:value.asOfOn,bookCents:value.bookCents,countedCents:value.countedCents,differenceCents:value.differenceCents,reviewState:value.reviewState,lockPerformed:false as const,completeBooks:false as const});
}
export function parsePeriodCloseCountSaveRequest(value:unknown){
 require(exact(value,['operation','expectedRevision','count'])&&customerVersion(value.expectedRevision,true)&&BigInt(value.expectedRevision)<9223372036854775807n&&exact(value.count,['schemaVersion','businessId','periodId','periodGeneration','accountId','sourceSha256','asOfOn','observedAt','reason','evidence','detail'])&&customerDate(value.count.asOfOn));
 const operation=parsePeriodCloseCountOperation(value.operation);require(value.count.periodId===operation.periodId&&value.count.accountId===operation.accountId);
 return {operation,expectedRevision:value.expectedRevision,count:value.count};
}
export function parsePeriodCloseCountRetirement(value:unknown){
 require(exact(value,['operation','reason'])&&financeAccountReviewReason(value.reason));
 return Object.freeze({operation:parsePeriodCloseCountOperation(value.operation),reason:value.reason});
}
export function parsePeriodCloseCountOutcome(value:unknown,businessId:string,operation:PeriodCloseCountOperation,reviewEpoch:string,mode:'save'|'lookup'|'retire'){
 require(customerUuid(businessId)&&customerUuid(reviewEpoch));operation=parsePeriodCloseCountOperation(operation);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required')){
  require(mode==='lookup'&&value.state===(operation.recoveryEpoch===reviewEpoch?'absent':'review_required'));
  return Object.freeze({state:value.state});
 }
 require(exact(value,['state','receipt']));
 if(value.state==='committed'){
  const receipt=parsePeriodCloseCountReceipt(value.receipt,businessId,operation);require(receipt.operationId===operation.operationId&&receipt.recoveryEpoch===operation.recoveryEpoch);
  return Object.freeze({state:'committed' as const,receipt});
 }
 require(mode!=='save'&&value.state==='retired');const r=value.receipt;
 require(exact(r,['schemaVersion','state','businessId','operationId','originalEpoch','reviewEpoch','periodId','accountId','auditEventId'])&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===businessId&&r.operationId===operation.operationId&&r.originalEpoch===operation.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.periodId===operation.periodId&&r.accountId===operation.accountId&&customerUuid(r.auditEventId));
 return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:r.reviewEpoch,periodId:operation.periodId,accountId:operation.accountId,auditEventId:r.auditEventId})});
}

export const periodCloseCountInputRefusals=['PERIOD_CLOSE_COUNT_COMMAND_REVIEW_REQUIRED','PERIOD_CLOSE_COUNT_REVIEW_REQUIRED','PERIOD_CLOSE_BALANCE_REVIEW_REQUIRED','PERIOD_CLOSE_SAVED_COUNT_REVIEW_REQUIRED','PERIOD_CLOSE_READ_REVIEW_REQUIRED','PERIOD_CLOSE_COUNT_SOURCE_CONFLICT','PERIOD_CLOSE_COUNT_REVISION_CONFLICT','PERIOD_CLOSE_GENERATION_CONFLICT','PERIOD_CLOSE_COUNT_ACCOUNT_REQUIRED','PERIOD_CLOSE_COUNT_SCOPE_REQUIRED','PERIOD_CLOSE_SCOPE_REQUIRED','PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'] as const;
