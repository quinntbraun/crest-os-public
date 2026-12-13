import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_DISTRIBUTION_REVIEW_REQUIRED');}
const hash=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
// This parses an explicit owner decision. Live mapping/history/date authority
// remains in the database command; parsing never grants posting permission.
export function parseUnclassifiedDistributionRequest(value:unknown,businessId:string){
 require(customerUuid(businessId)&&exact(value,['schemaVersion','businessId','reference','itemId','action','cents','effectiveOn','expectedGeneration','ownerMappingId','historySha256','expectedRevision','reversesId','originalSourceSha256','evidence','reason'])&&value.schemaVersion===1&&value.businessId===businessId&&customerUuid(value.itemId)&&(value.action==='classify'||value.action==='reverse')&&isFinanceCents(value.cents)&&value.cents!=='0'&&customerDate(value.effectiveOn)&&customerUuid(value.ownerMappingId)&&hash(value.historySha256)&&financeAccountReviewReason(value.reason));
 require(exact(value.reference,['operationId','recoveryEpoch','resolutionId'])&&customerUuid(value.reference.operationId)&&customerUuid(value.reference.recoveryEpoch)&&customerUuid(value.reference.resolutionId));
 require(isFinanceCents(value.expectedGeneration)&&BigInt(value.expectedGeneration)%2n===0n&&isFinanceCents(value.expectedRevision)&&BigInt(value.expectedRevision)<9223372036854775807n);
 require(value.action==='classify'?value.reversesId===null&&value.originalSourceSha256===null:customerUuid(value.reversesId)&&hash(value.originalSourceSha256));
 require(exact(value.evidence,['reference','sha256'])&&financeAccountReviewReason(value.evidence.reference)&&[...value.evidence.reference].length<=200&&hash(value.evidence.sha256));
 const result=Object.freeze({schemaVersion:1 as const,businessId,reference:Object.freeze({operationId:value.reference.operationId,recoveryEpoch:value.reference.recoveryEpoch,resolutionId:value.reference.resolutionId}),itemId:value.itemId,action:value.action,cents:value.cents,effectiveOn:value.effectiveOn,expectedGeneration:value.expectedGeneration,ownerMappingId:value.ownerMappingId,historySha256:value.historySha256,expectedRevision:value.expectedRevision,reversesId:value.reversesId as string|null,originalSourceSha256:value.originalSourceSha256 as string|null,evidence:Object.freeze({reference:value.evidence.reference,sha256:value.evidence.sha256}),reason:value.reason});require(new TextEncoder().encode(JSON.stringify(result)).length<=131072);return result;
}
export type UnclassifiedDistributionRequest=ReturnType<typeof parseUnclassifiedDistributionRequest>;
export function parseUnclassifiedDistributionOutcome(value:unknown,body:UnclassifiedDistributionRequest){
 body=parseUnclassifiedDistributionRequest(body,body.businessId);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 require(exact(value,['state','receipt'])&&value.state==='committed');const r=value.receipt;
 require(exact(r,['schemaVersion','businessId','resolutionId','itemId','operationId','eventId','body','sourceSha256','revision','historySha256','unresolvedCents','moneyMovementRecorded'])&&r.schemaVersion===1&&r.businessId===body.businessId&&r.resolutionId===body.reference.resolutionId&&r.itemId===body.itemId&&r.operationId===body.reference.operationId&&customerUuid(r.eventId)&&hash(r.sourceSha256)&&customerVersion(r.revision)&&r.revision===(BigInt(body.expectedRevision)+1n).toString()&&hash(r.historySha256)&&isFinanceCents(r.unresolvedCents)&&r.moneyMovementRecorded===false);
 const retained=parseUnclassifiedDistributionRequest(r.body,body.businessId);
 return Object.freeze({state:'committed' as const,receipt:Object.freeze({schemaVersion:1 as const,businessId:body.businessId,resolutionId:r.resolutionId,itemId:body.itemId,operationId:r.operationId,eventId:r.eventId,body:retained,sourceSha256:r.sourceSha256,revision:r.revision,historySha256:r.historySha256,unresolvedCents:r.unresolvedCents,moneyMovementRecorded:false as const})});
}
