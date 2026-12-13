import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parsePeriodCloseCountOperation} from '../bookkeeping/period-close-count-command-contract';
export const pendingPeriodCloseCountKey='crest.period-close.count.pending-reference.v1';
export function pendingPeriodCloseCount(input:unknown){
 if(!exact(input,['schemaVersion','businessId','binding','operation'])||input.schemaVersion!==1||!customerUuid(input.businessId)||typeof input.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.binding))throw Error('PERIOD_CLOSE_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:input.businessId,binding:input.binding,operation:parsePeriodCloseCountOperation(input.operation)});
}
export type PendingPeriodCloseCount=ReturnType<typeof pendingPeriodCloseCount>;
// Opaque references only. Counts, names, evidence, reasons and credentials stay out.
export function createPendingPeriodCloseCountStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingPeriodCloseCountKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingPeriodCloseCount(JSON.parse(raw));}catch{throw Error('PERIOD_CLOSE_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingPeriodCloseCount){if(JSON.stringify(read())!==JSON.stringify(pendingPeriodCloseCount(entry)))throw Error('PERIOD_CLOSE_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingPeriodCloseCount){const sealed=pendingPeriodCloseCount(entry);if(read()!==null)throw Error('PERIOD_CLOSE_PENDING_REVIEW_REQUIRED');storage.setItem(pendingPeriodCloseCountKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingPeriodCloseCount){require(entry);storage.removeItem(pendingPeriodCloseCountKey);if(read()!==null)throw Error('PERIOD_CLOSE_PENDING_REVIEW_REQUIRED');}};
}
