import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason as reviewed} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseOwnerExternalEvidenceIdentity} from './owner-external-evidence-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_MONEY_REVIEW_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
function evidence(value:unknown){require(exact(value,['reference','sha256'])&&reviewed(value.reference)&&[...value.reference].length<=200&&hash(value.sha256));return Object.freeze({reference:value.reference,sha256:value.sha256});}
function reference(value:unknown,kind:'outflow'|'inflow'){
 require(exact(value,['operationId','recoveryEpoch','itemId','fundingOriginId'])&&customerUuid(value.operationId)&&customerUuid(value.recoveryEpoch)&&customerUuid(value.itemId)&&(kind==='inflow'?customerUuid(value.fundingOriginId):value.fundingOriginId===null));
 require(new Set(Object.values(value).filter(value=>value!==null)).size===(kind==='inflow'?4:3));
 return Object.freeze({operationId:value.operationId,recoveryEpoch:value.recoveryEpoch,itemId:value.itemId,fundingOriginId:value.fundingOriginId as string|null});
}
// Structural/evidence parsing only. No live account, source or posting authority.
// Also used for retained receipts, so current-period rules do not belong here.
export function parseUnclassifiedMoneyRequest(value:unknown,businessId:string,ownerActorId:string){
 require(customerUuid(businessId)&&customerUuid(ownerActorId)&&exact(value,['schemaVersion','businessId','reference','kind','actualOn','sourceSha256','channel','cents','externalEvidence','approval','resolutionTask','reason'])&&value.schemaVersion===1&&value.businessId===businessId&&(value.kind==='outflow'||value.kind==='inflow')&&customerDate(value.actualOn)&&value.actualOn>='1900-01-01'&&hash(value.sourceSha256)&&isFinanceCents(value.cents)&&value.cents!=='0'&&reviewed(value.reason));
 const operation=reference(value.reference,value.kind);
 require(exact(value.channel,['channelId','version'])&&customerUuid(value.channel.channelId)&&customerVersion(value.channel.version));
 const channel=Object.freeze({channelId:value.channel.channelId,version:value.channel.version});
 require(exact(value.externalEvidence,['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence'])&&customerUuid(value.externalEvidence.envelopeId)&&reviewed(value.externalEvidence.rawReference)&&value.externalEvidence.confirmedOn===value.actualOn&&value.externalEvidence.providerStatus==='confirmed');
 const signedCents=(value.kind==='outflow'?-BigInt(value.cents):BigInt(value.cents)).toString();require(value.externalEvidence.signedCents===signedCents);
 const externalEvidence=Object.freeze({envelopeId:value.externalEvidence.envelopeId,identity:parseOwnerExternalEvidenceIdentity(value.externalEvidence.identity),rawReference:value.externalEvidence.rawReference,confirmedOn:value.actualOn,signedCents,providerStatus:'confirmed' as const,evidence:evidence(value.externalEvidence.evidence)});
 require(exact(value.approval,['actorId','evidence'])&&value.approval.actorId===ownerActorId);const approval=Object.freeze({actorId:ownerActorId,evidence:evidence(value.approval.evidence)});
 require(exact(value.resolutionTask,['taskId','assignedActorId','dueOn','reason'])&&customerUuid(value.resolutionTask.taskId)&&value.resolutionTask.assignedActorId===ownerActorId&&customerDate(value.resolutionTask.dueOn)&&value.resolutionTask.dueOn>='1900-01-01'&&reviewed(value.resolutionTask.reason));
 const resolutionTask=Object.freeze({taskId:value.resolutionTask.taskId,assignedActorId:ownerActorId,dueOn:value.resolutionTask.dueOn,reason:value.resolutionTask.reason});
 const result=Object.freeze({schemaVersion:1 as const,businessId,reference:operation,kind:value.kind,actualOn:value.actualOn,sourceSha256:value.sourceSha256,channel,cents:value.cents,externalEvidence,approval,resolutionTask,reason:value.reason});require(new TextEncoder().encode(JSON.stringify(result)).length<=131072);return result;
}
export function parseUnclassifiedOutflowOperation(value:unknown){return reference(value,'outflow');}
export type UnclassifiedOutflowOperation=ReturnType<typeof parseUnclassifiedOutflowOperation>;
export function parseUnclassifiedOutflowOutcome(value:unknown,businessId:string,ownerActorId:string,operation:UnclassifiedOutflowOperation,reviewEpoch:string,mode:'save'|'lookup'|'retire'){
 require(customerUuid(businessId)&&customerUuid(ownerActorId)&&customerUuid(reviewEpoch));operation=parseUnclassifiedOutflowOperation(operation);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required')){require(mode==='lookup'&&value.state===(reviewEpoch===operation.recoveryEpoch?'absent':'review_required'));return Object.freeze({state:value.state});}
 require(exact(value,['state','receipt']));const r=value.receipt;
 if(value.state==='retired'){
  require(mode!=='save'&&exact(r,['schemaVersion','state','businessId','operationId','originalEpoch','reviewEpoch','itemId','auditEventId'])&&r.schemaVersion===1&&r.state==='retired'&&r.businessId===businessId&&r.operationId===operation.operationId&&r.originalEpoch===operation.recoveryEpoch&&customerUuid(r.reviewEpoch)&&r.itemId===operation.itemId&&customerUuid(r.auditEventId));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,state:'retired' as const,businessId,operationId:operation.operationId,originalEpoch:operation.recoveryEpoch,reviewEpoch:r.reviewEpoch,itemId:operation.itemId,auditEventId:r.auditEventId})});
 }
 require(value.state==='committed');
 require(exact(r,['schemaVersion','businessId','itemId','operationId','eventId','moneyMovementId','body','classificationResolved','cleanCloseEligible'])&&r.schemaVersion===1&&r.businessId===businessId&&r.itemId===operation.itemId&&r.operationId===operation.operationId&&customerUuid(r.eventId)&&customerUuid(r.moneyMovementId)&&r.classificationResolved===false&&r.cleanCloseEligible===false);
 const body=parseUnclassifiedMoneyRequest(r.body,businessId,ownerActorId);require(body.kind==='outflow'&&body.reference.operationId===operation.operationId&&body.reference.itemId===operation.itemId&&body.reference.recoveryEpoch===operation.recoveryEpoch);
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,itemId:operation.itemId,operationId:operation.operationId,eventId:r.eventId,moneyMovementId:r.moneyMovementId,body,classificationResolved:false as const,cleanCloseEligible:false as const})});
}
