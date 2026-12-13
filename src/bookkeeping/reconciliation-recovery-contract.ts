import {customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseStatementMatchDraftReceipt} from './statement-match-draft-contract.ts';
import {parseReconciliationReference,parseReconciliationOutcome} from './statement-reconciliation-contract.ts';
function check(value:unknown):asserts value{if(!value)throw Error('RECONCILIATION_ORIGINAL_REVIEW_REQUIRED');}
export function parseReconciliationPendingOperation(value:unknown){
 check(exact(value,['kind','reference']));
 if(value.kind==='approval')return {kind:'approval' as const,reference:parseReconciliationReference(value.reference)};
 check(value.kind==='draft'&&exact(value.reference,['operationId','statementId','recoveryEpoch','expectedRevision']));const r=value.reference;
 check(customerUuid(r.operationId)&&customerUuid(r.statementId)&&customerUuid(r.recoveryEpoch)&&customerVersion(r.expectedRevision,true)&&BigInt(r.expectedRevision)<9223372036854775807n);
 return {kind:'draft' as const,reference:{operationId:r.operationId,statementId:r.statementId,recoveryEpoch:r.recoveryEpoch,expectedRevision:r.expectedRevision}};
}
export type ReconciliationPendingOperation=ReturnType<typeof parseReconciliationPendingOperation>;
export function parseReconciliationRetirement(value:unknown){check(exact(value,['operation','reason'])&&financeAccountReviewReason(value.reason));return {operation:parseReconciliationPendingOperation(value.operation),reason:value.reason};}
export function parseReconciliationRecovery(value:unknown,businessId:string,input:ReconciliationPendingOperation,retiring=false,actorId?:string){
 const operation=parseReconciliationPendingOperation(input);check(customerUuid(businessId));
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return {state:'conflict' as const,reason:'operation' as const};
 if(!retiring&&exact(value,['state'])&&(value.state==='absent'||value.state==='review_required'))return {state:value.state};
 if(exact(value,['state','receipt'])&&value.state==='retired'){
  const receipt=value.receipt;check(exact(receipt,['schemaVersion','state','businessId','operation','reviewEpoch','auditEventId'])&&receipt.schemaVersion===1&&receipt.state==='retired'&&receipt.businessId===businessId&&customerUuid(receipt.reviewEpoch)&&customerUuid(receipt.auditEventId));
  check(JSON.stringify(parseReconciliationPendingOperation(receipt.operation))===JSON.stringify(operation));
  return {state:'retired' as const,receipt:{schemaVersion:1 as const,state:'retired' as const,businessId,operation,reviewEpoch:receipt.reviewEpoch,auditEventId:receipt.auditEventId}};
 }
 check(exact(value,['state','receipt'])&&value.state==='committed');
 if(operation.kind==='approval'){
  const result=parseReconciliationOutcome(value,businessId,operation.reference,undefined,actorId);check(result.state==='committed');return {state:'committed' as const,kind:'approval' as const,receipt:result.receipt};
 }
 const receipt=parseStatementMatchDraftReceipt(value.receipt,businessId,operation.reference.statementId,true);
 check(receipt.operationId===operation.reference.operationId&&receipt.revision===String(BigInt(operation.reference.expectedRevision)+1n)&&(!actorId||receipt.recordedBy===actorId));
 return {state:'committed' as const,kind:'draft' as const,receipt};
}
