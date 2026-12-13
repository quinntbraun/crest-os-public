import {exactCustomerObject as exact,customerUuid} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseUnclassifiedDistributionRequest,parseUnclassifiedDistributionOutcome} from './unclassified-distribution-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_PAYABLE_REVIEW_REQUIRED');}
function distribution(value:Record<string,unknown>,business:string){const base={...value};delete base.payableId;delete base.payableHistorySha256;delete base.expectedPayableCents;return parseUnclassifiedDistributionRequest({...base,ownerMappingId:value.payableId},business);}
export function parseUnclassifiedPayableRequest(value:unknown,business:string){
 require(exact(value,['schemaVersion','businessId','reference','itemId','action','cents','effectiveOn','expectedGeneration','payableId','payableHistorySha256','expectedPayableCents','historySha256','expectedRevision','reversesId','originalSourceSha256','evidence','reason'])&&customerUuid(value.payableId)&&typeof value.payableHistorySha256==='string'&&/^[a-f0-9]{64}$/.test(value.payableHistorySha256)&&isFinanceCents(value.expectedPayableCents));
 const base=distribution(value,business),{ownerMappingId,...shared}=base;return Object.freeze({...shared,payableId:ownerMappingId,payableHistorySha256:value.payableHistorySha256,expectedPayableCents:value.expectedPayableCents});
}
export type UnclassifiedPayableRequest=ReturnType<typeof parseUnclassifiedPayableRequest>;
export function parseUnclassifiedPayableOutcome(value:unknown,body:UnclassifiedPayableRequest){
 body=parseUnclassifiedPayableRequest(body,body.businessId);
 if(exact(value,['state','reason'])&&value.state==='conflict'&&value.reason==='operation')return Object.freeze({state:'conflict' as const,reason:'operation' as const});
 require(exact(value,['state','receipt'])&&value.state==='committed'&&value.receipt&&typeof value.receipt==='object'&&!Array.isArray(value.receipt));const r=value.receipt as Record<string,unknown>,retained=parseUnclassifiedPayableRequest(r.body,body.businessId),checked=parseUnclassifiedDistributionOutcome({...value,receipt:{...r,body:distribution(retained,body.businessId)}},distribution(body,body.businessId));require(checked.state==='committed');return Object.freeze({state:'committed' as const,receipt:Object.freeze({...checked.receipt,body:retained})});
}
