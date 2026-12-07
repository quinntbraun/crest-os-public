import {customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseUnclassifiedDistributionRequest,parseUnclassifiedDistributionOutcome} from './unclassified-distribution-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_TRANSFER_REVIEW_REQUIRED');}
// Planning contract only. Live channel, mapping, source and transit capacity
// must be proven by the retained database command before any posting.
export function parseUnclassifiedTransferRequest(value:unknown,business:string){
 require(exact(value,['schemaVersion','businessId','reference','itemId','action','cents','effectiveOn','expectedGeneration','transitMappingId','transferId','legId','destinationChannelId','destinationVersion','feeExpectationCents','historySha256','expectedRevision','reversesId','originalSourceSha256','evidence','reason'])&&customerUuid(value.transferId)&&customerUuid(value.legId)&&customerUuid(value.destinationChannelId)&&customerVersion(value.destinationVersion)&&(value.feeExpectationCents===null||isFinanceCents(value.feeExpectationCents)));
 const projected={...value};for(const key of ['transitMappingId','transferId','legId','destinationChannelId','destinationVersion','feeExpectationCents'])delete projected[key];
 const {ownerMappingId,...base}=parseUnclassifiedDistributionRequest({...projected,ownerMappingId:value.transitMappingId},business);
 const result=Object.freeze({...base,transitMappingId:ownerMappingId,transferId:value.transferId,legId:value.legId,destinationChannelId:value.destinationChannelId,destinationVersion:value.destinationVersion,feeExpectationCents:value.feeExpectationCents as string|null});require(new TextEncoder().encode(JSON.stringify(result)).length<=131072);return result;
}
export type UnclassifiedTransferRequest=ReturnType<typeof parseUnclassifiedTransferRequest>;

function distribution(value:Record<string,unknown>,business:string){const projected={...value};for(const key of ['transitMappingId','transferId','legId','destinationChannelId','destinationVersion','feeExpectationCents'])delete projected[key];return parseUnclassifiedDistributionRequest({...projected,ownerMappingId:value.transitMappingId},business);}
export function parseUnclassifiedTransferOutcome(value:unknown,body:UnclassifiedTransferRequest){body=parseUnclassifiedTransferRequest(body,body.businessId);if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});require(exact(value,['state','receipt'])&&value.state==='committed'&&value.receipt&&typeof value.receipt==='object'&&!Array.isArray(value.receipt));const r=value.receipt as Record<string,unknown>,retained=parseUnclassifiedTransferRequest(r.body,body.businessId),checked=parseUnclassifiedDistributionOutcome({...value,receipt:{...r,body:distribution(retained,body.businessId)}},distribution(body,body.businessId));require(checked.state==='committed');return Object.freeze({state:'committed' as const,receipt:Object.freeze({...checked.receipt,body:retained})});}
