import {customerDate,customerInstant,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason as note} from './finance-account-contract.ts';
import {parseExpenseRevision} from './expenses/expense-contract.ts';
import {parseSupplierBillDraftRevision} from './expenses/supplier-bill-draft-contract.ts';
import type {parsePeriodCloseCostInventoryWire} from './period-close-cost-contract.ts';

type Costs=ReturnType<typeof parsePeriodCloseCostInventoryWire>;
function require(value:unknown):asserts value{if(!value)throw Error('CLOSE_COST_REVIEW_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const kind=(value:unknown):value is 'expense_draft'|'supplier_bill_draft'=>value==='expense_draft'||value==='supplier_bill_draft';
const decision=(value:unknown):value is 'reviewed'|'disclose_for_qualified_close'=>value==='reviewed'||value==='disclose_for_qualified_close';
function evidence(value:unknown){require(exact(value,['reference','sha256'])&&note(value.reference)&&[...value.reference].length<=200&&hash(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
export function parseCloseCostReviewReference(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','periodId','itemKind','itemId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.periodId)&&kind(value.itemKind)&&customerUuid(value.itemId));
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,periodId:value.periodId,itemKind:value.itemKind,itemId:value.itemId});
}
export type CloseCostReviewReference=ReturnType<typeof parseCloseCostReviewReference>;
export function parseCloseCostReviewSave(value:unknown){
 require(exact(value,['reference','periodGeneration','sourceSha256','expectedPreviousOperationId','decision','evidence','reason'])&&customerVersion(value.periodGeneration,true)&&BigInt(value.periodGeneration)%2n===0n&&hash(value.sourceSha256)&&(value.expectedPreviousOperationId===null||customerUuid(value.expectedPreviousOperationId))&&decision(value.decision)&&note(value.reason));
 const reference=parseCloseCostReviewReference(value.reference);require(value.expectedPreviousOperationId!==reference.operationId);
 return Object.freeze({reference,periodGeneration:value.periodGeneration,sourceSha256:value.sourceSha256,expectedPreviousOperationId:value.expectedPreviousOperationId,decision:value.decision,evidence:evidence(value.evidence),reason:value.reason});
}
export function closeCostReviewBody(value:ReturnType<typeof parseCloseCostReviewSave>){return Object.freeze({periodId:value.reference.periodId,periodGeneration:value.periodGeneration,itemKind:value.reference.itemKind,itemId:value.reference.itemId,sourceSha256:value.sourceSha256,expectedPreviousOperationId:value.expectedPreviousOperationId,decision:value.decision,evidence:value.evidence,reason:value.reason});}
export function closeCostReviewItems(costs:Costs){return Object.freeze([...costs.pendingExpenses.map(item=>Object.freeze({itemKind:'expense_draft' as const,itemId:item.expenseId,item})),...costs.pendingBills.map(item=>Object.freeze({itemKind:'supplier_bill_draft' as const,itemId:item.billId,item}))]);}
export function parseCloseCostReviewOutcome(value:unknown,businessId:string,reference:CloseCostReviewReference){
 require(customerUuid(businessId));reference=parseCloseCostReviewReference(reference);require(value!==null&&typeof value==='object'&&!Array.isArray(value));const v=value as Record<string,unknown>;
 if(v.state==='absent'||v.state==='review_required'){require(exact(v,['state']));return Object.freeze({state:v.state});}
 if(v.state==='conflict'){require(exact(v,['state','reason'])&&(v.reason==='operation'||v.reason==='source'||v.reason==='revision'));return Object.freeze({state:'conflict' as const,reason:v.reason});}
 require(exact(v,['state','receipt']));
 if(v.state==='retired'){
  const r=v.receipt;require(exact(r,['schemaVersion','profile','businessId','operationId','originalEpoch','reviewEpoch','periodId','itemKind','itemId','reason','auditEventId'])&&r.schemaVersion===1&&r.profile==='crest.period-close-cost-review-retirement.v1'&&r.businessId===businessId&&r.operationId===reference.operationId&&r.originalEpoch===reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.periodId===reference.periodId&&r.itemKind===reference.itemKind&&r.itemId===reference.itemId&&note(r.reason)&&customerUuid(r.auditEventId));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,profile:'crest.period-close-cost-review-retirement.v1' as const,businessId,operationId:reference.operationId,originalEpoch:reference.recoveryEpoch,reviewEpoch:r.reviewEpoch,periodId:reference.periodId,itemKind:reference.itemKind,itemId:reference.itemId,reason:r.reason,auditEventId:r.auditEventId})});
 }
 require(v.state==='committed'&&exact(v.receipt,['schemaVersion','profile','businessId','operationId','recoveryEpoch','periodId','periodGeneration','scope','itemKind','itemId','reviewSequence','previousOperationId','sourceSha256','decision','item','evidence','reason','auditEventId','actorId','recordedAt','financialPostingAuthorized','lockAuthorized']));const r=v.receipt;
 require(r.schemaVersion===1&&r.profile==='crest.period-close-cost-review.v1'&&r.businessId===businessId&&r.operationId===reference.operationId&&r.recoveryEpoch===reference.recoveryEpoch&&r.periodId===reference.periodId&&r.itemKind===reference.itemKind&&r.itemId===reference.itemId&&customerVersion(r.periodGeneration,true)&&BigInt(r.periodGeneration)%2n===0n&&customerVersion(r.reviewSequence)&&(r.previousOperationId===null||customerUuid(r.previousOperationId))&&(r.reviewSequence==='1')===(r.previousOperationId===null)&&r.previousOperationId!==reference.operationId&&hash(r.sourceSha256)&&decision(r.decision)&&note(r.reason)&&customerUuid(r.auditEventId)&&customerUuid(r.actorId)&&customerInstant(r.recordedAt)&&r.financialPostingAuthorized===false&&r.lockAuthorized===false);
 require(exact(r.scope,['startsOn','throughOn','timeZone','openingBoundary'])&&customerDate(r.scope.startsOn)&&customerDate(r.scope.throughOn)&&r.scope.startsOn<=r.scope.throughOn&&typeof r.scope.timeZone==='string'&&r.scope.timeZone.length<=128&&typeof r.scope.openingBoundary==='boolean');
 try{new Intl.DateTimeFormat('en-US',{timeZone:r.scope.timeZone});}catch{throw Error('CLOSE_COST_REVIEW_REQUIRED');}
 const item=reference.itemKind==='expense_draft'?parseExpenseRevision(r.item,businessId):parseSupplierBillDraftRevision(r.item,businessId),on='expenseId'in item?item.payload.paidOn:item.payload.incurredOn;
 require(('expenseId'in item?item.expenseId===reference.itemId&&!item.payload.voided:item.billId===reference.itemId)&&on<=r.scope.throughOn&&(!r.scope.openingBoundary||on>=r.scope.startsOn));
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,profile:'crest.period-close-cost-review.v1' as const,businessId,...reference,periodGeneration:r.periodGeneration,scope:Object.freeze({startsOn:r.scope.startsOn,throughOn:r.scope.throughOn,timeZone:r.scope.timeZone,openingBoundary:r.scope.openingBoundary}),reviewSequence:r.reviewSequence,previousOperationId:r.previousOperationId,sourceSha256:r.sourceSha256,decision:r.decision,item,evidence:evidence(r.evidence),reason:r.reason,auditEventId:r.auditEventId,actorId:r.actorId,recordedAt:r.recordedAt,financialPostingAuthorized:false as const,lockAuthorized:false as const})});
}
export function parseCloseCostReviewRegister(value:unknown,costs:Costs){
 require(exact(value,['profile','businessId','periodId','periodGeneration','costSourceSha256','rows','qualifiedDisclosuresComplete','completeExceptionInventory','lockAuthorized','sourceSha256'])&&value.profile==='crest.period-close-cost-reviews.v1'&&value.businessId===costs.businessId&&value.periodId===costs.periodId&&value.periodGeneration===costs.generation&&value.costSourceSha256===costs.sourceSha256&&typeof value.qualifiedDisclosuresComplete==='boolean'&&value.completeExceptionInventory===false&&value.lockAuthorized===false&&hash(value.sourceSha256)&&Array.isArray(value.rows)&&value.rows.length<=20000);
 const expected=new Map(closeCostReviewItems(costs).map(item=>[item.itemKind+':'+item.itemId,item]));require(value.rows.length===expected.size);let prior='';
 const rows=value.rows.map(row=>{
  require(exact(row,['itemKind','itemId','itemOperationId','reviewOperationId','reviewSequence','decision','reviewGeneration','reviewSourceSha256','reviewItemOperationId','sourceCurrent','disclosureApproved'])&&kind(row.itemKind)&&customerUuid(row.itemId)&&customerUuid(row.itemOperationId)&&customerVersion(row.reviewSequence,true)&&typeof row.sourceCurrent==='boolean'&&typeof row.disclosureApproved==='boolean');
  const key=row.itemKind+':'+row.itemId,item=expected.get(key);require(item&&key>prior&&item.item.operationId===row.itemOperationId);prior=key;expected.delete(key);
  if(row.reviewSequence==='0')require(row.reviewOperationId===null&&row.decision===null&&row.reviewGeneration===null&&row.reviewSourceSha256===null&&row.reviewItemOperationId===null);
  else require(customerUuid(row.reviewOperationId)&&decision(row.decision)&&customerVersion(row.reviewGeneration,true)&&BigInt(row.reviewGeneration)%2n===0n&&hash(row.reviewSourceSha256)&&customerUuid(row.reviewItemOperationId));
  const current=row.reviewSequence!=='0'&&row.reviewGeneration===costs.generation&&row.reviewSourceSha256===costs.sourceSha256&&row.reviewItemOperationId===row.itemOperationId;require(row.sourceCurrent===current&&row.disclosureApproved===(current&&row.decision==='disclose_for_qualified_close'));
  return Object.freeze({itemKind:row.itemKind,itemId:row.itemId,itemOperationId:row.itemOperationId,reviewOperationId:row.reviewOperationId as string|null,reviewSequence:row.reviewSequence,decision:row.decision as 'reviewed'|'disclose_for_qualified_close'|null,reviewGeneration:row.reviewGeneration as string|null,reviewSourceSha256:row.reviewSourceSha256 as string|null,reviewItemOperationId:row.reviewItemOperationId as string|null,sourceCurrent:current,disclosureApproved:row.disclosureApproved});
 });
 require(expected.size===0&&value.qualifiedDisclosuresComplete===rows.every(row=>row.disclosureApproved));
 return Object.freeze({profile:'crest.period-close-cost-reviews.v1' as const,businessId:costs.businessId,periodId:costs.periodId,periodGeneration:costs.generation,costSourceSha256:costs.sourceSha256,rows:Object.freeze(rows),qualifiedDisclosuresComplete:value.qualifiedDisclosuresComplete,completeExceptionInventory:false as const,lockAuthorized:false as const,sourceSha256:value.sourceSha256});
}
