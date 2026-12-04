// Structural and arithmetic wire checks. Accept only after the server or browser
// has verified the actual PostgreSQL-jsonb digests; a hash string alone is not proof.
import {customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseCustodyIntervalReviewReference} from './owner-custody-interval-review-contract.ts';
import {parseOwnerCustodyInitialIntervalRequest,reviewOwnerCustodyInitialIntervalSourcesWire} from './owner-custody-initial-interval-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INITIAL_REVIEW_REQUIRED');}
export function parseCustodyInitialReviewBody(value:unknown){
 require(exact(value,['reference','interval','priorReviewId','decisions','reason'])&&(value.priorReviewId===null||customerUuid(value.priorReviewId))&&financeAccountReviewReason(value.reason));
 const reference=parseCustodyIntervalReviewReference(value.reference),interval=parseOwnerCustodyInitialIntervalRequest(value.interval);
 require(reference.reviewId!==value.priorReviewId&&exact(value.decisions,['sourceInventorySha256','aliasSequence','attestation','timing','exceptions']));
 return Object.freeze({reference,interval,priorReviewId:value.priorReviewId,decisions:structuredClone(value.decisions),reason:value.reason});
}
export function parseCustodyInitialReviewResultWire(value:unknown,businessId:string,reference:ReturnType<typeof parseCustodyIntervalReviewReference>){
 require(customerUuid(businessId)&&value!==null&&typeof value==='object'&&!Array.isArray(value));const row=value as Record<string,unknown>;
 if(row.state==='absent'||row.state==='review_required'){require(exact(row,['state']));return Object.freeze({state:row.state});}
 if(row.state==='conflict'){require(exact(row,['state','reason'])&&['source','revision','operation'].includes(row.reason as string));return Object.freeze({state:'conflict' as const,reason:row.reason as 'source'|'revision'|'operation'});}
 if(row.state==='retired'){
  require(exact(row,['state','receipt'])&&exact(row.receipt,['schemaVersion','businessId','operationId','reviewId','originalEpoch','reviewEpoch','reason','auditEventId']));const r=row.receipt;
  require(r.schemaVersion===1&&r.businessId===businessId&&r.operationId===reference.operationId&&r.reviewId===reference.reviewId&&r.originalEpoch===reference.recoveryEpoch&&customerUuid(r.reviewEpoch)&&customerUuid(r.auditEventId)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:reference.operationId,reviewId:reference.reviewId,originalEpoch:reference.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason,auditEventId:r.auditEventId})});
 }
 require(exact(row,['state','receipt'])&&row.state==='committed'&&exact(row.receipt,['schemaVersion','profile','businessId','reviewId','operationId','recoveryEpoch','sequence','body','sourceSnapshot','sourceCompletenessVerified','closeAuthorized']));const r=row.receipt;
 require(r.schemaVersion===1&&r.profile==='crest.owner-custody-initial-review.v1'&&r.businessId===businessId&&r.reviewId===reference.reviewId&&r.operationId===reference.operationId&&r.recoveryEpoch===reference.recoveryEpoch&&customerVersion(r.sequence)&&r.sourceCompletenessVerified===false&&r.closeAuthorized===false);
 const body=parseCustodyInitialReviewBody(r.body);require(body.reference.operationId===reference.operationId&&body.reference.recoveryEpoch===reference.recoveryEpoch&&body.reference.reviewId===reference.reviewId);
 // The exact retained source and decisions are recalculated before COMMIT.
 // An original lookup never substitutes today's inventory for original evidence.
 reviewOwnerCustodyInitialIntervalSourcesWire(r.sourceSnapshot,businessId,body.interval,body.decisions);
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,profile:'crest.owner-custody-initial-review.v1' as const,businessId,reviewId:reference.reviewId,operationId:reference.operationId,recoveryEpoch:reference.recoveryEpoch,sequence:r.sequence,body,sourceSnapshot:structuredClone(r.sourceSnapshot),sourceCompletenessVerified:false as const,closeAuthorized:false as const})});
}
export function parseCustodyInitialReviewStatus(value:unknown,businessId:string,reviewId:string){
 require(customerUuid(businessId)&&customerUuid(reviewId));
 require(exact(value,['schemaVersion','businessId','reviewId','sourceCurrent','superseded','current','sourceCompletenessVerified','closeAuthorized'])&&value.schemaVersion===1&&value.businessId===businessId&&value.reviewId===reviewId&&['sourceCurrent','superseded','current'].every(key=>typeof value[key]==='boolean')&&value.current===(value.sourceCurrent&&!value.superseded)&&value.sourceCompletenessVerified===false&&value.closeAuthorized===false);
 return Object.freeze({schemaVersion:1 as const,businessId,reviewId,sourceCurrent:value.sourceCurrent as boolean,superseded:value.superseded as boolean,current:value.current as boolean,sourceCompletenessVerified:false as const,closeAuthorized:false as const});
}

export function custodyInitialReviewBodyMatches(original:unknown,submitted:unknown){const canonical=(value:unknown)=>JSON.stringify(parseCustodyInitialReviewBody(value),(_key,item:unknown)=>item!==null&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a<b?-1:a>b?1:0)):item);return canonical(original)===canonical(submitted);}
