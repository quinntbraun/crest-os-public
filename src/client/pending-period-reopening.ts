import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parsePeriodReopeningReference} from '../bookkeeping/period-reopening-contract';
export const pendingPeriodReopeningKey='crest.period-reopening.pending-reference.v1';
export const periodReopeningPendingEvent='crest:period-reopening-pending-change';
export function pendingPeriodReopening(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('PERIOD_REOPEN_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:parsePeriodReopeningReference(value.reference)});
}
export type PendingPeriodReopening=ReturnType<typeof pendingPeriodReopening>;
// Only opaque identities survive a reload. Reasons and original close evidence stay in memory.
export function createPendingPeriodReopeningStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(periodReopeningPendingEvent));};
 function read(){try{const raw=storage.getItem(pendingPeriodReopeningKey);if(raw===null)return null;if(raw.length>1024||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==7)throw Error();return pendingPeriodReopening(JSON.parse(raw));}catch{throw Error('PERIOD_REOPEN_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingPeriodReopening){if(JSON.stringify(read())!==JSON.stringify(pendingPeriodReopening(entry)))throw Error('PERIOD_REOPEN_PENDING_REVIEW_REQUIRED');}
 return Object.freeze({read,require,write(entry:PendingPeriodReopening){const sealed=pendingPeriodReopening(entry);if(read()!==null)throw Error('PERIOD_REOPEN_PENDING_REVIEW_REQUIRED');storage.setItem(pendingPeriodReopeningKey,JSON.stringify(sealed));require(sealed);notify();},clear(entry:PendingPeriodReopening){require(entry);storage.removeItem(pendingPeriodReopeningKey);if(read()!==null)throw Error('PERIOD_REOPEN_PENDING_REVIEW_REQUIRED');notify();}});
}
