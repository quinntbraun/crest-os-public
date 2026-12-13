import {customerUuid,customerVersion,customerInstant,customerDate,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseOpeningJournalPrepare} from './opening-journal-workspace-contract.ts';
function check(value:unknown):asserts value{if(!value)throw Error('OPENING_ORIGINAL_REVIEW_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const total=(value:unknown):value is string=>typeof value==='string'&&/^(0|[1-9][0-9]{0,79})$/.test(value);
function document(value:unknown){check(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&[...value.reference].length<=200&&hash(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
export function parseOpeningJournalOperation(value:unknown){
 check(exact(value,['kind','reference']));const r=value.reference;
 if(value.kind==='approval'){
  check(exact(r,['operationId','recoveryEpoch','cutoverId'])&&customerUuid(r.operationId)&&customerUuid(r.recoveryEpoch)&&customerUuid(r.cutoverId));
  return Object.freeze({kind:'approval' as const,reference:Object.freeze({operationId:r.operationId,recoveryEpoch:r.recoveryEpoch,cutoverId:r.cutoverId})});
 }
 check(value.kind==='posting'&&exact(r,['operationId','recoveryEpoch','approvalId'])&&customerUuid(r.operationId)&&customerUuid(r.recoveryEpoch)&&customerUuid(r.approvalId));
 return Object.freeze({kind:'posting' as const,reference:Object.freeze({operationId:r.operationId,recoveryEpoch:r.recoveryEpoch,approvalId:r.approvalId})});
}
export type OpeningJournalOperation=ReturnType<typeof parseOpeningJournalOperation>;
export function parseOpeningJournalDecision(value:unknown){
 check(exact(value,['d02','d12','evidence','reason'])&&value.d02===true&&value.d12===true&&financeAccountReviewReason(value.reason));
 return Object.freeze({d02:true as const,d12:true as const,evidence:document(value.evidence),reason:value.reason});
}
export function parseOpeningJournalApproval(value:unknown){
 check(exact(value,['operation','preparation','sourceMaterialSha256','planSha256','decision'])&&hash(value.sourceMaterialSha256)&&hash(value.planSha256));
 const operation=parseOpeningJournalOperation(value.operation),preparation=parseOpeningJournalPrepare(value.preparation);
 check(operation.kind==='approval'&&operation.reference.cutoverId===preparation.cutoverId);
 return Object.freeze({operation,preparation,sourceMaterialSha256:value.sourceMaterialSha256,planSha256:value.planSha256,decision:parseOpeningJournalDecision(value.decision)});
}
export function parseOpeningJournalPosting(value:unknown){
 check(exact(value,['operation','sourceMaterialSha256','planSha256','periodId','periodGeneration','reason'])&&hash(value.sourceMaterialSha256)&&hash(value.planSha256)&&customerUuid(value.periodId)&&customerVersion(value.periodGeneration,true)&&BigInt(value.periodGeneration)%2n===0n&&financeAccountReviewReason(value.reason));
 const operation=parseOpeningJournalOperation(value.operation);check(operation.kind==='posting');
 return Object.freeze({operation,sourceMaterialSha256:value.sourceMaterialSha256,planSha256:value.planSha256,periodId:value.periodId,periodGeneration:value.periodGeneration,reason:value.reason});
}
export function parseOpeningJournalRetirement(value:unknown){check(exact(value,['operation','reason'])&&financeAccountReviewReason(value.reason));return Object.freeze({operation:parseOpeningJournalOperation(value.operation),reason:value.reason});}
export function parseOpeningJournalApprovalReceipt(value:unknown,businessId:string,operation:OpeningJournalOperation){
 check(operation.kind==='approval'&&exact(value,['schemaVersion','businessId','approvalId','cutoverId','worksheetRevisionId','recoveryEpoch','sourceMaterialSha256','planSha256','decision','operationId','auditEventId','approvedBy','approvedAt','approvalRecorded','postingAuthorized','posted','completeOpening']));
 check(value.schemaVersion===1&&value.businessId===businessId&&customerUuid(businessId)&&customerUuid(value.approvalId)&&value.cutoverId===operation.reference.cutoverId&&customerUuid(value.worksheetRevisionId)&&value.recoveryEpoch===operation.reference.recoveryEpoch&&value.operationId===operation.reference.operationId&&customerUuid(value.auditEventId)&&customerUuid(value.approvedBy)&&customerInstant(value.approvedAt)&&hash(value.sourceMaterialSha256)&&hash(value.planSha256)&&value.approvalRecorded===true&&value.postingAuthorized===false&&value.posted===false&&value.completeOpening===false);
 return Object.freeze({schemaVersion:1 as const,businessId,approvalId:value.approvalId,cutoverId:value.cutoverId,worksheetRevisionId:value.worksheetRevisionId,recoveryEpoch:value.recoveryEpoch,sourceMaterialSha256:value.sourceMaterialSha256,planSha256:value.planSha256,decision:parseOpeningJournalDecision(value.decision),operationId:value.operationId,auditEventId:value.auditEventId,approvedBy:value.approvedBy,approvedAt:value.approvedAt,approvalRecorded:true as const,postingAuthorized:false as const,posted:false as const,completeOpening:false as const});
}
export function parseOpeningJournalPostingReceipt(value:unknown,businessId:string,operation:OpeningJournalOperation){
 check(operation.kind==='posting'&&exact(value,['schemaVersion','businessId','cutoverId','approvalId','operationId','auditEventId','recoveryEpoch','groupId','eventId','cutoverOn','cutoverAt','timeZone','postedBy','postedAt','sourceMaterialSha256','planSha256','totalDebitCents','totalCreditCents','profitAndLossCents','componentCount','posted','primaryCutoverRecorded','productionActivated','completeOpening']));
 check(value.schemaVersion===1&&value.businessId===businessId&&customerUuid(businessId)&&customerUuid(value.cutoverId)&&value.approvalId===operation.reference.approvalId&&value.operationId===operation.reference.operationId&&value.recoveryEpoch===operation.reference.recoveryEpoch&&customerUuid(value.auditEventId)&&customerUuid(value.groupId)&&customerUuid(value.eventId)&&customerDate(value.cutoverOn)&&customerInstant(value.cutoverAt)&&typeof value.timeZone==='string'&&value.timeZone.length<=100&&customerUuid(value.postedBy)&&customerInstant(value.postedAt)&&hash(value.sourceMaterialSha256)&&hash(value.planSha256)&&total(value.totalDebitCents)&&value.totalDebitCents===value.totalCreditCents&&value.profitAndLossCents==='0'&&typeof value.componentCount==='number'&&Number.isInteger(value.componentCount)&&value.componentCount>=0&&value.componentCount<=10000&&value.posted===true&&value.primaryCutoverRecorded===true&&value.productionActivated===false&&value.completeOpening===false);
 try{new Intl.DateTimeFormat('en-US',{timeZone:value.timeZone});}catch{throw Error('OPENING_ORIGINAL_REVIEW_REQUIRED');}
 return Object.freeze({schemaVersion:1 as const,businessId,cutoverId:value.cutoverId,approvalId:value.approvalId,operationId:value.operationId,auditEventId:value.auditEventId,recoveryEpoch:value.recoveryEpoch,groupId:value.groupId,eventId:value.eventId,cutoverOn:value.cutoverOn,cutoverAt:value.cutoverAt,timeZone:value.timeZone,postedBy:value.postedBy,postedAt:value.postedAt,sourceMaterialSha256:value.sourceMaterialSha256,planSha256:value.planSha256,totalDebitCents:value.totalDebitCents,totalCreditCents:value.totalCreditCents,profitAndLossCents:'0' as const,componentCount:value.componentCount,posted:true as const,primaryCutoverRecorded:true as const,productionActivated:false as const,completeOpening:false as const});
}
// An absent lookup is never permission to discard a pending request. Only a
// verified committed receipt or immutable retirement resolves that identity.
export function parseOpeningJournalRecovery(value:unknown,businessId:string,input:OpeningJournalOperation,reviewEpoch:string,retiring=false){
 const operation=parseOpeningJournalOperation(input);check(customerUuid(businessId)&&customerUuid(reviewEpoch));
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return {state:'conflict' as const,reason:'operation' as const};
 if(!retiring&&exact(value,['state'])&&(value.state==='absent'||value.state==='review_required'))return value.state==='absent'?{state:'absent' as const}:{state:'review_required' as const};
 // SQL returns state/receipt; the HTTP command adapter returns this parser's
 // normalized outcome with an explicit kind. Admit only the matching closed
 // committed shape, then verify the same complete original receipt below.
 check(exact(value,['state','receipt'])||(exact(value,['state','kind','receipt'])&&value.state==='committed'&&value.kind===operation.kind));
 if(value.state==='retired'){
  const receipt=value.receipt;check(exact(receipt,['schemaVersion','state','businessId','operation','reviewEpoch','auditEventId'])&&receipt.schemaVersion===1&&receipt.state==='retired'&&receipt.businessId===businessId&&customerUuid(receipt.reviewEpoch)&&customerUuid(receipt.auditEventId));
  check(JSON.stringify(parseOpeningJournalOperation(receipt.operation))===JSON.stringify(operation));
  // Retirements can be retained across restores; their original review epoch
  // must remain visible rather than being rewritten to the current epoch.
  return {state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId,operation,reviewEpoch:receipt.reviewEpoch,auditEventId:receipt.auditEventId})};
 }
 check(value.state==='committed');
 return operation.kind==='approval'?{state:'committed' as const,kind:'approval' as const,receipt:parseOpeningJournalApprovalReceipt(value.receipt,businessId,operation)}:{state:'committed' as const,kind:'posting' as const,receipt:parseOpeningJournalPostingReceipt(value.receipt,businessId,operation)};
}
export function parseOpeningJournalStatus(value:unknown,businessId:string){
 check(customerUuid(businessId));
 if(exact(value,['schemaVersion','businessId','state'])&&value.schemaVersion===1&&value.businessId===businessId&&value.state==='not_recorded')return Object.freeze({schemaVersion:1 as const,businessId,state:'not_recorded' as const});
 check(exact(value,['schemaVersion','businessId','state','receipt'])&&value.schemaVersion===1&&value.businessId===businessId&&value.state==='recorded');
 const r=value.receipt;check(r!==null&&typeof r==='object'&&!Array.isArray(r));const receipt=r as Record<string,unknown>;
 const operation=parseOpeningJournalOperation({kind:'posting',reference:{operationId:receipt.operationId,recoveryEpoch:receipt.recoveryEpoch,approvalId:receipt.approvalId}});
 return Object.freeze({schemaVersion:1 as const,businessId,state:'recorded' as const,receipt:parseOpeningJournalPostingReceipt(receipt,businessId,operation)});
}
