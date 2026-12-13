import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {moneyChannelCents} from './finance-money-channel-contract.ts';
import {parseOwnerExternalEvidenceReference,parseOwnerExternalEvidenceResult,parseOwnerExternalEvidenceIdentity,ownerExternalProviderStatuses,reviewOwnerExternalEvidence} from './owner-external-evidence-contract.ts';

function require(v:unknown):asserts v{if(!v)throw Error('OWNER_EXTERNAL_EVIDENCE_WORKSPACE_REQUIRED');}
function channel(v:unknown){
 require(exact(v,['channelId','versionId','version','label','kind','providerNamespace','maskedSuffix'])&&customerUuid(v.channelId)&&customerUuid(v.versionId)&&customerVersion(v.version)&&financeAccountReviewReason(v.label)&&[...v.label].length<=200&&(v.kind==='bank'||v.kind==='wallet'||v.kind==='cash'));
 require(v.kind==='cash'?v.providerNamespace===null&&v.maskedSuffix===null:typeof v.providerNamespace==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(v.providerNamespace)&&typeof v.maskedSuffix==='string'&&/^[A-Z0-9]{4}$/.test(v.maskedSuffix));
 return Object.freeze({channelId:v.channelId,versionId:v.versionId,version:v.version,label:v.label,kind:v.kind,providerNamespace:v.providerNamespace as string|null,maskedSuffix:v.maskedSuffix as string|null});
}
export function parseOwnerExternalEvidenceSnapshot(value:unknown,businessId:string){
 require(exact(value,['reference','receipt','channel','unknownAllocationCount','reviewNeeded'])&&typeof value.reviewNeeded==='boolean');
 const reference=parseOwnerExternalEvidenceReference(value.reference),result=parseOwnerExternalEvidenceResult({state:'committed',receipt:value.receipt},businessId,reference),source=channel(value.channel);
 require(result.state==='committed'&&result.receipt.channelId===source.channelId&&result.receipt.channelVersionId===source.versionId);
 const review=reviewOwnerExternalEvidence(result.receipt.content);
 require(value.unknownAllocationCount===review.investigationIds.length&&value.reviewNeeded===(review.content.providerStatus!=='confirmed'||!review.ownershipReviewed));
 return Object.freeze({reference,receipt:result.receipt,channel:source,unknownAllocationCount:review.investigationIds.length,reviewNeeded:value.reviewNeeded});
}
export function parseOwnerExternalEvidenceDirectoryRequest(value:unknown){
 require(exact(value,['channelId','filter','afterId'])&&(value.channelId===null||customerUuid(value.channelId))&&(value.filter==='all'||value.filter==='needs_review')&&(value.afterId===null||customerUuid(value.afterId)));
 return Object.freeze({channelId:value.channelId as string|null,filter:value.filter,afterId:value.afterId as string|null});
}
export function parseOwnerExternalEvidenceDirectory(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerExternalEvidenceDirectoryRequest>){
 require(customerUuid(businessId));const sent=parseOwnerExternalEvidenceDirectoryRequest(request);
 require(exact(value,['schemaVersion','businessId','channelId','filter','afterId','rows','hasMore','nextAfterId'])&&value.schemaVersion===1&&value.businessId===businessId&&value.channelId===sent.channelId&&value.filter===sent.filter&&value.afterId===sent.afterId&&Array.isArray(value.rows)&&value.rows.length<=40&&typeof value.hasMore==='boolean');
 let previous=sent.afterId??'';
 const rows=value.rows.map(row=>{
  require(exact(row,['envelopeId','reference','sequence','externalOn','signedCents','providerStatus','identity','channel','totals','unknownAllocationCount','reviewNeeded'])&&customerUuid(row.envelopeId)&&row.envelopeId>previous&&customerVersion(row.sequence)&&customerDate(row.externalOn)&&moneyChannelCents(row.signedCents)&&ownerExternalProviderStatuses.some(status=>status===row.providerStatus)&&typeof row.unknownAllocationCount==='number'&&Number.isInteger(row.unknownAllocationCount)&&row.unknownAllocationCount>=0&&row.unknownAllocationCount<=100&&typeof row.reviewNeeded==='boolean');
  previous=row.envelopeId;
  const reference=parseOwnerExternalEvidenceReference(row.reference),source=channel(row.channel),identity=parseOwnerExternalEvidenceIdentity(row.identity),totals=row.totals;
  require(reference.envelopeId===row.envelopeId&&(sent.channelId===null||sent.channelId===source.channelId)&&exact(totals,['businessCents','excludedPersonalCents','unknownCents'])&&Object.values(totals).every(v=>typeof v==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(v)));
  const business=totals.businessCents as string,personal=totals.excludedPersonalCents as string,unknown=totals.unknownCents as string;
  require(BigInt(business)+BigInt(personal)+BigInt(unknown)===BigInt(row.signedCents)&&(row.unknownAllocationCount!==0||unknown==='0')&&row.reviewNeeded===(row.providerStatus!=='confirmed'||row.unknownAllocationCount>0)&&(sent.filter!=='needs_review'||row.reviewNeeded));
  return Object.freeze({envelopeId:row.envelopeId,reference,sequence:row.sequence,externalOn:row.externalOn,signedCents:row.signedCents,providerStatus:row.providerStatus as typeof ownerExternalProviderStatuses[number],identity,channel:source,totals:Object.freeze({businessCents:business,excludedPersonalCents:personal,unknownCents:unknown}),unknownAllocationCount:row.unknownAllocationCount,reviewNeeded:row.reviewNeeded});
 });
 require(value.hasMore?rows.length===40&&value.nextAfterId===rows.at(-1)!.envelopeId:value.nextAfterId===null);
 return Object.freeze({schemaVersion:1 as const,businessId,...sent,rows:Object.freeze(rows),hasMore:value.hasMore,nextAfterId:value.nextAfterId as string|null});
}
export function parseOwnerExternalEvidenceHistoryRequest(value:unknown){
 require(exact(value,['envelopeId','beforeSequence'])&&customerUuid(value.envelopeId)&&(value.beforeSequence===null||customerVersion(value.beforeSequence)));
 return Object.freeze({envelopeId:value.envelopeId,beforeSequence:value.beforeSequence as string|null});
}
export function parseOwnerExternalEvidenceHistory(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerExternalEvidenceHistoryRequest>){
 require(customerUuid(businessId));const sent=parseOwnerExternalEvidenceHistoryRequest(request);
 if(exact(value,['schemaVersion','state','businessId','envelopeId'])&&value.schemaVersion===1&&value.state==='absent'&&value.businessId===businessId&&value.envelopeId===sent.envelopeId)return Object.freeze({state:'absent' as const,businessId,envelopeId:sent.envelopeId});
 require(exact(value,['schemaVersion','state','businessId','envelopeId','beforeSequence','latestSequence','rows','hasMore','nextBeforeSequence'])&&value.schemaVersion===1&&value.state==='history'&&value.businessId===businessId&&value.envelopeId===sent.envelopeId&&value.beforeSequence===sent.beforeSequence&&customerVersion(value.latestSequence)&&Array.isArray(value.rows)&&value.rows.length<=10&&typeof value.hasMore==='boolean');
 const start=sent.beforeSequence===null?BigInt(value.latestSequence):BigInt(sent.beforeSequence)-1n;
 require(sent.beforeSequence===null||BigInt(sent.beforeSequence)<=BigInt(value.latestSequence));
 require(value.rows.length===Number(start<10n?start:10n)&&value.hasMore===(start>10n));
 const rows=value.rows.map((row,index)=>{
  const snapshot=parseOwnerExternalEvidenceSnapshot(row,businessId);
  require(snapshot.reference.envelopeId===sent.envelopeId&&snapshot.receipt.sequence===String(start-BigInt(index)));
  return snapshot;
 });
 for(let i=0;i+1<rows.length;i++)require(rows[i]!.receipt.previousRevisionId===rows[i+1]!.reference.revisionId&&JSON.stringify(rows[i]!.receipt.identity)===JSON.stringify(rows[i+1]!.receipt.identity)&&rows[i]!.receipt.channelId===rows[i+1]!.receipt.channelId);
 require(value.hasMore?value.nextBeforeSequence===rows.at(-1)!.receipt.sequence:value.nextBeforeSequence===null);
 return Object.freeze({schemaVersion:1 as const,state:'history' as const,businessId,...sent,latestSequence:value.latestSequence,rows:Object.freeze(rows),hasMore:value.hasMore,nextBeforeSequence:value.nextBeforeSequence as string|null});
}
