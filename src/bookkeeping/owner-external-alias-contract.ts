import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {moneyChannelCents} from './finance-money-channel-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_ALIAS_REVIEW_REQUIRED');}
const aggregate=(value:unknown):value is string=>typeof value==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(value);
function freeze<T>(value:T):T{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
export function parseOwnerExternalAliasReference(value:unknown){
 require(exact(value,['operationId','recoveryEpoch','actionId','actionKind'])&&[value.operationId,value.recoveryEpoch,value.actionId].every(customerUuid)&&new Set([value.operationId,value.recoveryEpoch,value.actionId]).size===3&&(value.actionKind==='link'||value.actionKind==='release'));
 return Object.freeze({operationId:value.operationId as string,recoveryEpoch:value.recoveryEpoch as string,actionId:value.actionId as string,actionKind:value.actionKind});
}
export function parseOwnerExternalAliasBody(value:unknown){
 require(exact(value,['reference','actionKind','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId','targetLinkId','evidence','reason'])&&exact(value.reference,['operationId','recoveryEpoch','actionId']));
 const ref=parseOwnerExternalAliasReference({...value.reference,actionKind:value.actionKind});
 require([value.aliasEnvelopeId,value.aliasRevisionId,value.canonicalEnvelopeId,value.canonicalRevisionId].every(customerUuid)&&value.aliasEnvelopeId!==value.canonicalEnvelopeId&&value.aliasRevisionId!==value.canonicalRevisionId&&(ref.actionKind==='link'?value.targetLinkId===null:customerUuid(value.targetLinkId)&&value.targetLinkId!==ref.actionId)&&exact(value.evidence,['reference','sha256'])&&financeAccountReviewReason(value.evidence.reference)&&[...value.evidence.reference].length<=200&&typeof value.evidence.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.evidence.sha256)&&financeAccountReviewReason(value.reason));
 return freeze({reference:{operationId:ref.operationId,recoveryEpoch:ref.recoveryEpoch,actionId:ref.actionId},actionKind:ref.actionKind,aliasEnvelopeId:value.aliasEnvelopeId as string,aliasRevisionId:value.aliasRevisionId as string,canonicalEnvelopeId:value.canonicalEnvelopeId as string,canonicalRevisionId:value.canonicalRevisionId as string,targetLinkId:value.targetLinkId as string|null,evidence:{reference:value.evidence.reference,sha256:value.evidence.sha256},reason:value.reason});
}
export function parseOwnerExternalAliasResult(value:unknown,businessId:string,input:unknown){
 require(customerUuid(businessId));const ref=parseOwnerExternalAliasReference(input);
 if(exact(value,['state'])&&(value.state==='absent'||value.state==='review_required'))return Object.freeze({state:value.state});
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 if(exact(value,['state','receipt'])&&value.state==='retired'){
  const r=value.receipt;require(exact(r,['schemaVersion','businessId','operationId','actionId','originalKind','originalEpoch','reviewEpoch','reason','auditEventId'])&&r.schemaVersion===1&&r.businessId===businessId&&r.operationId===ref.operationId&&r.actionId===ref.actionId&&r.originalKind===ref.actionKind&&r.originalEpoch===ref.recoveryEpoch&&customerUuid(r.reviewEpoch)&&customerUuid(r.auditEventId)&&financeAccountReviewReason(r.reason));
  return freeze({state:'retired' as const,receipt:{schemaVersion:1 as const,businessId,operationId:ref.operationId,actionId:ref.actionId,originalKind:ref.actionKind,originalEpoch:ref.recoveryEpoch,reviewEpoch:r.reviewEpoch,reason:r.reason,auditEventId:r.auditEventId}});
 }
 require(exact(value,['state','receipt'])&&value.state==='committed'&&exact(value.receipt,['schemaVersion','businessId','actionId','actionKind','sequence','operationId','recoveryEpoch','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId','targetLinkId','body','proof']));
 const receipt=value.receipt;require(receipt.schemaVersion===1&&receipt.businessId===businessId&&receipt.actionId===ref.actionId&&receipt.actionKind===ref.actionKind&&receipt.operationId===ref.operationId&&receipt.recoveryEpoch===ref.recoveryEpoch&&customerVersion(receipt.sequence));
 const body=parseOwnerExternalAliasBody(receipt.body);require(body.reference.operationId===ref.operationId&&body.reference.recoveryEpoch===ref.recoveryEpoch&&body.reference.actionId===ref.actionId&&body.actionKind===ref.actionKind&&body.aliasEnvelopeId===receipt.aliasEnvelopeId&&body.aliasRevisionId===receipt.aliasRevisionId&&body.canonicalEnvelopeId===receipt.canonicalEnvelopeId&&body.canonicalRevisionId===receipt.canonicalRevisionId&&body.targetLinkId===receipt.targetLinkId);
 const proof=receipt.proof;
 if(ref.actionKind==='link')require(exact(proof,['sourceSha256','externalOn','signedCents','businessCents','excludedPersonalCents'])&&typeof proof.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(proof.sourceSha256)&&customerDate(proof.externalOn)&&moneyChannelCents(proof.signedCents)&&aggregate(proof.businessCents)&&aggregate(proof.excludedPersonalCents)&&BigInt(proof.businessCents)+BigInt(proof.excludedPersonalCents)===BigInt(proof.signedCents));else require(exact(proof,[]));
 return freeze({state:'committed' as const,receipt:{schemaVersion:1 as const,businessId,actionId:ref.actionId,actionKind:ref.actionKind,sequence:receipt.sequence,operationId:ref.operationId,recoveryEpoch:ref.recoveryEpoch,aliasEnvelopeId:body.aliasEnvelopeId,aliasRevisionId:body.aliasRevisionId,canonicalEnvelopeId:body.canonicalEnvelopeId,canonicalRevisionId:body.canonicalRevisionId,targetLinkId:body.targetLinkId,body,proof:structuredClone(proof)}});
}
export const ownerExternalAliasRefusals=['OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED','OWNER_EXTERNAL_ALIAS_SOURCE_REQUIRED','OWNER_EXTERNAL_ALIAS_CHAIN_REQUIRED','OWNER_EXTERNAL_ALIAS_MATCH_RELEASE_REQUIRED','OWNER_EXTERNAL_ALIAS_RELEASE_REQUIRED','OWNER_EXTERNAL_ALIAS_SOURCE_CHANGED'] as const;
