import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseFeeAttributionOperation} from '../bookkeeping/fee-attribution-contract';
export const pendingFeeAttributionKey='crest.fee-attribution.pending-reference.v1';
export function pendingFeeAttribution(input:unknown){
 if(!exact(input,['schemaVersion','businessId','binding','operation'])||input.schemaVersion!==1||!customerUuid(input.businessId)||typeof input.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.binding))throw Error('FEE_ATTRIBUTION_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:input.businessId,binding:input.binding,operation:parseFeeAttributionOperation(input.operation)});
}
export type PendingFeeAttribution=ReturnType<typeof pendingFeeAttribution>;
// Opaque references only. Amounts, names, evidence, reasons and credentials stay out.
export function createPendingFeeAttributionStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingFeeAttributionKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==7)throw Error();return pendingFeeAttribution(JSON.parse(raw));}catch{throw Error('FEE_ATTRIBUTION_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingFeeAttribution){if(JSON.stringify(read())!==JSON.stringify(pendingFeeAttribution(entry)))throw Error('FEE_ATTRIBUTION_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingFeeAttribution){const sealed=pendingFeeAttribution(entry);if(read()!==null)throw Error('FEE_ATTRIBUTION_PENDING_REVIEW_REQUIRED');storage.setItem(pendingFeeAttributionKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingFeeAttribution){require(entry);storage.removeItem(pendingFeeAttributionKey);if(read()!==null)throw Error('FEE_ATTRIBUTION_PENDING_REVIEW_REQUIRED');}};
}
