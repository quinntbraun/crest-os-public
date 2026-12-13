import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parsePeriodClosingReference} from '../bookkeeping/period-closing-contract';
export const pendingPeriodClosingKey='crest.period-closing.pending-reference.v1';
export const periodClosingPendingEvent='crest:period-closing-pending-change';
export function pendingPeriodClosing(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('PERIOD_CLOSING_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:parsePeriodClosingReference(value.reference)});
}
export type PendingPeriodClosing=ReturnType<typeof pendingPeriodClosing>;
// Only opaque identities survive a reload. Reasons, source snapshots, reports and close evidence stay in memory.
export function createPendingPeriodClosingStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(periodClosingPendingEvent));};
 function read(){try{const raw=storage.getItem(pendingPeriodClosingKey);if(raw===null)return null;if(raw.length>1024||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==7)throw Error();return pendingPeriodClosing(JSON.parse(raw));}catch{throw Error('PERIOD_CLOSING_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingPeriodClosing){if(JSON.stringify(read())!==JSON.stringify(pendingPeriodClosing(entry)))throw Error('PERIOD_CLOSING_PENDING_REVIEW_REQUIRED');}
 return Object.freeze({read,require,write(entry:PendingPeriodClosing){const sealed=pendingPeriodClosing(entry);if(read()!==null)throw Error('PERIOD_CLOSING_PENDING_REVIEW_REQUIRED');storage.setItem(pendingPeriodClosingKey,JSON.stringify(sealed));require(sealed);notify();},clear(entry:PendingPeriodClosing){require(entry);storage.removeItem(pendingPeriodClosingKey);if(read()!==null)throw Error('PERIOD_CLOSING_PENDING_REVIEW_REQUIRED');notify();}});
}
