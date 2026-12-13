import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {moneyChannelCents} from './finance-money-channel-contract.ts';

export const ownerExternalProviderStatuses=['unknown','pending','confirmed','failed','reversed'] as const;
export const ownerExternalScopes=['business','personal','unknown'] as const;
export const ownerExternalAllocationLimit=100;
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_EVIDENCE_REVIEW_REQUIRED');}
function evidence(value:unknown){
 require(exact(value,['reference','sha256'])&&financeAccountReviewReason(value.reference)&&[...value.reference].length<=200&&typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256));
 return Object.freeze({reference:value.reference,sha256:value.sha256});
}
export function parseOwnerExternalEvidenceReference(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','envelopeId','revisionId'])&&Object.values(value).every(customerUuid)&&new Set(Object.values(value)).size===4);
 return Object.freeze({operationId:value.operationId as string,recoveryEpoch:value.recoveryEpoch as string,envelopeId:value.envelopeId as string,revisionId:value.revisionId as string});
}
export function parseOwnerExternalEvidenceIdentity(value:unknown){
 require(exact(value,['namespace','id'])&&typeof value.namespace==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(value.namespace)&&financeAccountReviewReason(value.id)&&[...value.id].length<=200);
 return Object.freeze({namespace:value.namespace,id:value.id});
}
export function parseOwnerExternalEvidenceContent(value:unknown){
 require(exact(value,['externalOn','signedCents','providerStatus','rawReference','evidence','reason','allocations'])&&customerDate(value.externalOn)&&moneyChannelCents(value.signedCents)&&ownerExternalProviderStatuses.some(status=>status===value.providerStatus)&&financeAccountReviewReason(value.rawReference)&&financeAccountReviewReason(value.reason)&&Array.isArray(value.allocations)&&value.allocations.length>0&&value.allocations.length<=ownerExternalAllocationLimit);
 const seen=new Set<string>();
 const allocations=value.allocations.map(row=>{
  require(exact(row,['id','scope','signedCents','reason','evidence'])&&customerUuid(row.id)&&!seen.has(row.id)&&ownerExternalScopes.some(scope=>scope===row.scope)&&moneyChannelCents(row.signedCents)&&row.signedCents!=='0'&&financeAccountReviewReason(row.reason));
  seen.add(row.id);
  return Object.freeze({id:row.id,scope:row.scope as typeof ownerExternalScopes[number],signedCents:row.signedCents,reason:row.reason,evidence:evidence(row.evidence)});
 }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 require(allocations.reduce((sum,row)=>sum+BigInt(row.signedCents),0n)===BigInt(value.signedCents));
 const content=Object.freeze({externalOn:value.externalOn,signedCents:value.signedCents,providerStatus:value.providerStatus as typeof ownerExternalProviderStatuses[number],rawReference:value.rawReference,evidence:evidence(value.evidence),reason:value.reason,allocations:Object.freeze(allocations)});
 require(new TextEncoder().encode(JSON.stringify(content)).length<=131072);
 return content;
}
export function parseOwnerExternalEvidenceSave(value:unknown){
 require(exact(value,['reference','channelId','channelVersion','identity','previousRevisionId','content'])&&customerUuid(value.channelId)&&customerVersion(value.channelVersion)&&(value.previousRevisionId===null||customerUuid(value.previousRevisionId)));
 const reference=parseOwnerExternalEvidenceReference(value.reference),identity=parseOwnerExternalEvidenceIdentity(value.identity);
 require(value.previousRevisionId!==reference.revisionId);
 return Object.freeze({reference,channelId:value.channelId,channelVersion:value.channelVersion,identity,previousRevisionId:value.previousRevisionId as string|null,content:parseOwnerExternalEvidenceContent(value.content)});
}
// This review reports evidence partitions, never ledger or closing authority.
export function reviewOwnerExternalEvidence(value:unknown){
 const content=parseOwnerExternalEvidenceContent(value),totals={business:0n,personal:0n,unknown:0n};
 for(const row of content.allocations)totals[row.scope]+=BigInt(row.signedCents);
 const investigationIds=content.allocations.filter(row=>row.scope==='unknown').map(row=>row.id);
 return Object.freeze({
  content,totals:Object.freeze({businessCents:totals.business.toString(),excludedPersonalCents:totals.personal.toString(),unknownCents:totals.unknown.toString()}),
  investigationIds:Object.freeze(investigationIds),ownershipReviewed:investigationIds.length===0,
  confirmedBusinessEvidence:content.providerStatus==='confirmed'&&investigationIds.length===0,
  personalLedgerEffectCents:'0' as const,postingAuthorized:false as const,custodyReconciled:false as const,closeAuthorized:false as const
 });
}
export function parseOwnerExternalEvidenceResult(value:unknown,businessId:string,reference:ReturnType<typeof parseOwnerExternalEvidenceReference>){
 require(customerUuid(businessId));const ref=parseOwnerExternalEvidenceReference(reference);
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required'))return Object.freeze({state:value.state});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state','receipt'])&&value.state==='retired'){
  const r=value.receipt;
  require(exact(r,['schemaVersion','businessId','operationId','envelopeId','revisionId','originalEpoch','reviewEpoch','reason','auditEventId'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===ref.operationId&&r.envelopeId===ref.envelopeId&&r.revisionId===ref.revisionId&&r.originalEpoch===ref.recoveryEpoch&&customerUuid(r.reviewEpoch)&&customerUuid(r.auditEventId)&&financeAccountReviewReason(r.reason));
  return Object.freeze({state:'retired' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:ref.operationId,envelopeId:ref.envelopeId,revisionId:ref.revisionId,originalEpoch:ref.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason,auditEventId:r.auditEventId})});
 }
 require(exact(value,['state','receipt'])&&value.state==='committed');
 const r=value.receipt;
 require(exact(r,['schemaVersion','businessId','operationId','envelopeId','revisionId','previousRevisionId','sequence','channelId','channelVersionId','identity','content'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===ref.operationId&&r.envelopeId===ref.envelopeId&&r.revisionId===ref.revisionId&&customerVersion(r.sequence)&&customerUuid(r.channelId)&&customerUuid(r.channelVersionId)&&(r.previousRevisionId===null||customerUuid(r.previousRevisionId))&&(r.sequence==='1')===(r.previousRevisionId===null)&&r.previousRevisionId!==r.revisionId);
 const identity=parseOwnerExternalEvidenceIdentity(r.identity);
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId,operationId:ref.operationId,envelopeId:ref.envelopeId,revisionId:ref.revisionId,previousRevisionId:r.previousRevisionId as string|null,sequence:r.sequence,channelId:r.channelId,channelVersionId:r.channelVersionId,identity,content:parseOwnerExternalEvidenceContent(r.content)})});
}
