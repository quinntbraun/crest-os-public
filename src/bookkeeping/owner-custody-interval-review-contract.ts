import {customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseOwnerCustodyIntervalRequest} from './owner-custody-interval-boundaries.ts';
import {reviewOwnerCustodyIntervalAliasGraph} from './owner-custody-interval-aliases.ts';
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INTERVAL_REVIEW_REQUIRED');}
export function parseCustodyIntervalReviewReference(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','reviewId'])&&Object.values(value).every(customerUuid)&&new Set(Object.values(value)).size===3);
 return Object.freeze({operationId:value.operationId as string,recoveryEpoch:value.recoveryEpoch as string,reviewId:value.reviewId as string});
}
export function parseCustodyIntervalReviewBody(value:unknown){
 require(exact(value,['reference','interval','priorReviewId','predecessorReviewId','decisions','reason'])&&(value.priorReviewId===null||customerUuid(value.priorReviewId))&&(value.predecessorReviewId===null||customerUuid(value.predecessorReviewId))&&financeAccountReviewReason(value.reason));
 const reference=parseCustodyIntervalReviewReference(value.reference),interval=parseOwnerCustodyIntervalRequest(value.interval);
 require(reference.reviewId!==value.priorReviewId&&reference.reviewId!==value.predecessorReviewId&&exact(value.decisions,['sourceInventorySha256','aliasSequence','attestation','timing','exceptions']));
 return Object.freeze({reference,interval,priorReviewId:value.priorReviewId,predecessorReviewId:value.predecessorReviewId,decisions:structuredClone(value.decisions),reason:value.reason});
}
export function parseCustodyIntervalReviewResult(value:unknown,businessId:string,reference:ReturnType<typeof parseCustodyIntervalReviewReference>){
 require(customerUuid(businessId)&&value!==null&&typeof value==='object');const row=value as Record<string,unknown>;
 if(row.state==='absent'||row.state==='review_required'){require(exact(row,['state']));return Object.freeze({state:row.state});}
 if(row.state==='conflict'){require(exact(row,['state','reason'])&&['source','revision','operation'].includes(row.reason as string));return Object.freeze({state:'conflict' as const,reason:row.reason as 'source'|'revision'|'operation'});}
 if(row.state==='retired'){
  require(exact(row,['state','receipt'])&&exact(row.receipt,['schemaVersion','businessId','operationId','reviewId','originalEpoch','reviewEpoch','reason','auditEventId']));const receipt=row.receipt;
  require(receipt.schemaVersion===1&&receipt.businessId===businessId&&receipt.operationId===reference.operationId&&receipt.reviewId===reference.reviewId&&receipt.originalEpoch===reference.recoveryEpoch&&customerUuid(receipt.reviewEpoch)&&customerUuid(receipt.auditEventId)&&financeAccountReviewReason(receipt.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:reference.operationId,reviewId:reference.reviewId,originalEpoch:reference.recoveryEpoch,reviewEpoch:receipt.reviewEpoch as string,reason:receipt.reason as string,auditEventId:receipt.auditEventId as string})});
 }
 require(exact(row,['state','receipt'])&&row.state==='committed'&&exact(row.receipt,['schemaVersion','businessId','reviewId','operationId','recoveryEpoch','sequence','body','sourceSnapshot','sourceCompletenessVerified','closeAuthorized']));const receipt=row.receipt;
 require(receipt.schemaVersion===1&&receipt.businessId===businessId&&receipt.reviewId===reference.reviewId&&receipt.operationId===reference.operationId&&receipt.recoveryEpoch===reference.recoveryEpoch&&customerVersion(receipt.sequence)&&receipt.sourceCompletenessVerified===false&&receipt.closeAuthorized===false);
 const body=parseCustodyIntervalReviewBody(receipt.body);require(body.reference.operationId===reference.operationId&&body.reference.recoveryEpoch===reference.recoveryEpoch&&body.reference.reviewId===reference.reviewId);
 // Independently recalculate the original retained decisions, not today's state.
 // This does not grant source completeness or turn a recorded fact into approval.
 reviewOwnerCustodyIntervalAliasGraph(receipt.sourceSnapshot,businessId,body.interval,body.decisions);
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,reviewId:reference.reviewId,operationId:reference.operationId,recoveryEpoch:reference.recoveryEpoch,sequence:receipt.sequence,body,sourceSnapshot:structuredClone(receipt.sourceSnapshot),sourceCompletenessVerified:false as const,closeAuthorized:false as const})});
}
export function parseCustodyIntervalReviewStatus(value:unknown,businessId:string,reviewId:string){
 require(customerUuid(businessId)&&customerUuid(reviewId)&&exact(value,['schemaVersion','businessId','reviewId','sourceCurrent','superseded','predecessorCurrent','current','checkedReviews','sourceCompletenessVerified','closeAuthorized']));
 require(value.schemaVersion===1&&value.businessId===businessId&&value.reviewId===reviewId&&['sourceCurrent','superseded','predecessorCurrent','current'].every(key=>typeof value[key]==='boolean')&&Number.isSafeInteger(value.checkedReviews)&&(value.checkedReviews as number)>=1&&(value.checkedReviews as number)<=256&&value.sourceCompletenessVerified===false&&value.closeAuthorized===false);
 require(value.current===(value.sourceCurrent&&!value.superseded&&value.predecessorCurrent));
 return Object.freeze({schemaVersion:1 as const,businessId,reviewId,sourceCurrent:value.sourceCurrent as boolean,superseded:value.superseded as boolean,predecessorCurrent:value.predecessorCurrent as boolean,current:value.current as boolean,checkedReviews:value.checkedReviews as number,sourceCompletenessVerified:false as const,closeAuthorized:false as const});
}

// PostgreSQL jsonb does not preserve object-key insertion order. Arrays retain
// order, and every identity, decision, reason and evidence value must still match.
export function custodyIntervalReviewBodyMatches(original:unknown,submitted:unknown){
 const canonical=(value:unknown)=>JSON.stringify(parseCustodyIntervalReviewBody(value),(_key,item:unknown)=>item!==null&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a<b?-1:a>b?1:0)):item);
 return canonical(original)===canonical(submitted);
}
