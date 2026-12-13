import {customerDate,customerInstant,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseStatementMatchDraftReceipt} from './statement-match-draft-contract.ts';

function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_REOPEN_REVIEW_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const odd=(value:unknown):value is string=>customerVersion(value)&&BigInt(value)%2n===1n&&BigInt(value)<9223372036854775807n;
function array(value:unknown):asserts value is unknown[]{require(Array.isArray(value)&&value.length<=10000);}

export function parsePeriodReopeningReference(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','reopeningId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.reopeningId)&&new Set(Object.values(value)).size===3);
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,reopeningId:value.reopeningId});
}
export type PeriodReopeningReference=ReturnType<typeof parsePeriodReopeningReference>;

export function parsePeriodReopeningBody(value:unknown){
 require(exact(value,['reference','periodId','expectedGeneration','reason'])&&customerUuid(value.periodId)&&odd(value.expectedGeneration)&&financeAccountReviewReason(value.reason));
 return Object.freeze({reference:parsePeriodReopeningReference(value.reference),periodId:value.periodId,expectedGeneration:value.expectedGeneration,reason:value.reason});
}
export type PeriodReopeningBody=ReturnType<typeof parsePeriodReopeningBody>;

export function parsePeriodReopeningResultWire(value:unknown,businessId:string,reference:PeriodReopeningReference){
 require(customerUuid(businessId));parsePeriodReopeningReference(reference);
 require(value!==null&&typeof value==='object'&&!Array.isArray(value));const row=value as Record<string,unknown>;
 if(row.state==='absent'||row.state==='review_required'){
  require(exact(row,['state']));return Object.freeze({state:row.state});
 }
 if(row.state==='conflict'){
  require(exact(row,['state','reason'])&&(row.reason==='operation'||row.reason==='generation'));
  return Object.freeze({state:'conflict' as const,reason:row.reason});
 }
 if(row.state==='retired'){
  require(exact(row,['state','receipt'])&&exact(row.receipt,['schemaVersion','profile','businessId','operationId','reopeningId','originalEpoch','reviewEpoch','reason','auditEventId']));const r=row.receipt;
  require(r.schemaVersion===1&&r.profile==='crest.period-reopening-retirement.v1'&&r.businessId===businessId&&r.operationId===reference.operationId&&r.reopeningId===reference.reopeningId&&r.originalEpoch===reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&customerUuid(r.auditEventId)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,profile:'crest.period-reopening-retirement.v1' as const,businessId,operationId:reference.operationId,reopeningId:reference.reopeningId,originalEpoch:reference.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason,auditEventId:r.auditEventId})});
 }
 require(exact(row,['state','receipt'])&&row.state==='committed'&&exact(row.receipt,['schemaVersion','profile','businessId','reopeningId','periodId','scope','lockedGeneration','reopenedGeneration','priorLock','priorLockSha256','newLockId','reconciliationHeads','invalidatedReconciliations','draftCopies','reason','operationId','recoveryEpoch','actorId','recordedAt','periodGenerationAdvanced','dependentReviewRequired','postedHistoryChanged','originalLockEvidenceRetained']));
 const r=row.receipt;
 require(r.schemaVersion===1&&r.profile==='crest.period-reopening.v1'&&r.businessId===businessId&&r.reopeningId===reference.reopeningId&&r.operationId===reference.operationId&&r.recoveryEpoch===reference.recoveryEpoch&&customerUuid(r.periodId)&&customerUuid(r.newLockId)&&customerUuid(r.actorId)&&customerInstant(r.recordedAt)&&financeAccountReviewReason(r.reason)&&odd(r.lockedGeneration)&&customerVersion(r.reopenedGeneration)&&BigInt(r.reopenedGeneration)===BigInt(r.lockedGeneration)+1n&&hash(r.priorLockSha256)&&r.periodGenerationAdvanced===true&&r.dependentReviewRequired===true&&r.postedHistoryChanged===false&&r.originalLockEvidenceRetained===true);
 require(exact(r.scope,['startsOn','throughOn','timeZone'])&&customerDate(r.scope.startsOn)&&customerDate(r.scope.throughOn)&&r.scope.startsOn<=r.scope.throughOn&&typeof r.scope.timeZone==='string'&&r.scope.timeZone.length<=100);
 try{new Intl.DateTimeFormat('en-US',{timeZone:r.scope.timeZone});}catch{throw Error('PERIOD_REOPEN_REVIEW_REQUIRED');}
 const scope=Object.freeze({startsOn:r.scope.startsOn,throughOn:r.scope.throughOn,timeZone:r.scope.timeZone});
 require(exact(r.priorLock,['schemaVersion','businessId','lockId','periodId','generation','previousGeneration','state','evidenceRef','actorId','operationId','recordedAt']));const p=r.priorLock;
 require(p.schemaVersion===1&&p.businessId===businessId&&customerUuid(p.lockId)&&p.lockId!==r.newLockId&&p.periodId===r.periodId&&p.generation===r.lockedGeneration&&p.previousGeneration===(r.lockedGeneration==='1'?null:(BigInt(r.lockedGeneration)-1n).toString())&&p.state==='locked'&&financeAccountReviewReason(p.evidenceRef)&&[...p.evidenceRef].length<=500&&customerUuid(p.actorId)&&customerUuid(p.operationId)&&p.operationId!==reference.operationId&&customerInstant(p.recordedAt));
 const priorLock=Object.freeze({schemaVersion:1 as const,businessId,lockId:p.lockId,periodId:r.periodId,generation:r.lockedGeneration,previousGeneration:p.previousGeneration as string|null,state:'locked' as const,evidenceRef:p.evidenceRef,actorId:p.actorId,operationId:p.operationId,recordedAt:p.recordedAt});
 array(r.reconciliationHeads);array(r.invalidatedReconciliations);array(r.draftCopies);
 const accounts=new Set<string>(),reconciliations=new Set<string>(),statements=new Set<string>(),copied=new Set<string>(),operations=new Set<string>([reference.operationId,p.operationId]);
 const reconciliationHeads=r.reconciliationHeads.map(item=>{
  require(exact(item,['accountId','generation'])&&customerUuid(item.accountId)&&customerVersion(item.generation)&&!accounts.has(item.accountId));accounts.add(item.accountId);
  return Object.freeze({accountId:item.accountId,generation:item.generation});
 });
 const invalidatedReconciliations=r.invalidatedReconciliations.map(item=>{
  require(exact(item,['reconciliationId','statementId','generation','planSha256'])&&customerUuid(item.reconciliationId)&&customerUuid(item.statementId)&&customerVersion(item.generation)&&hash(item.planSha256)&&!reconciliations.has(item.reconciliationId));
  reconciliations.add(item.reconciliationId);statements.add(item.statementId);
  return Object.freeze({reconciliationId:item.reconciliationId,statementId:item.statementId,generation:item.generation,planSha256:item.planSha256});
 });
 require(invalidatedReconciliations.length===0||reconciliationHeads.length>0);
 const draftCopies=r.draftCopies.map(item=>{
  require(exact(item,['statementId','priorRevision','newRevision','operationId','receipt'])&&customerUuid(item.statementId)&&statements.has(item.statementId)&&!copied.has(item.statementId)&&customerVersion(item.priorRevision)&&customerVersion(item.newRevision)&&BigInt(item.newRevision)===BigInt(item.priorRevision)+1n&&customerUuid(item.operationId)&&!operations.has(item.operationId));
  copied.add(item.statementId);operations.add(item.operationId);
  const receipt=parseStatementMatchDraftReceipt(item.receipt,businessId,item.statementId,true);
  require(receipt.schemaVersion===2&&receipt.revision===item.newRevision&&receipt.operationId===item.operationId&&receipt.recordedBy===r.actorId&&receipt.reason==='Period reopened: '+scope.startsOn+' through '+scope.throughOn+'. Review '+reference.reopeningId+'.');
  return Object.freeze({statementId:item.statementId,priorRevision:item.priorRevision,newRevision:item.newRevision,operationId:item.operationId,receipt:Object.freeze({...receipt,allocations:Object.freeze(receipt.allocations.map(part=>Object.freeze(part)))})});
 });
 require(copied.size===statements.size&&new TextEncoder().encode(JSON.stringify(row)).length<=16777216);
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,profile:'crest.period-reopening.v1' as const,businessId,reopeningId:reference.reopeningId,periodId:r.periodId,scope,lockedGeneration:r.lockedGeneration,reopenedGeneration:r.reopenedGeneration,priorLock,priorLockSha256:r.priorLockSha256,newLockId:r.newLockId,reconciliationHeads:Object.freeze(reconciliationHeads),invalidatedReconciliations:Object.freeze(invalidatedReconciliations),draftCopies:Object.freeze(draftCopies),reason:r.reason,operationId:reference.operationId,recoveryEpoch:reference.recoveryEpoch,actorId:r.actorId,recordedAt:r.recordedAt,periodGenerationAdvanced:true as const,dependentReviewRequired:true as const,postedHistoryChanged:false as const,originalLockEvidenceRetained:true as const})});
}
