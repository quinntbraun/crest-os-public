import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseDuplicateReviewReference} from '../bookkeeping/period-close-duplicate-review-contract';
export const pendingDuplicateReviewKey='crest.close-duplicate-review.pending-reference.v1',duplicateReviewPendingEvent='crest:close-duplicate-review-pending-change';
export function pendingDuplicateReview(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('CLOSE_DUPLICATE_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:parseDuplicateReviewReference(value.reference)});
}
export type PendingDuplicateReview=ReturnType<typeof pendingDuplicateReview>;
export function createPendingDuplicateReviewStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(duplicateReviewPendingEvent));};
 function read(){try{const raw=storage.getItem(pendingDuplicateReviewKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingDuplicateReview(JSON.parse(raw));}catch{throw Error('CLOSE_DUPLICATE_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingDuplicateReview){if(JSON.stringify(read())!==JSON.stringify(pendingDuplicateReview(entry)))throw Error('CLOSE_DUPLICATE_PENDING_REVIEW_REQUIRED');}
 return Object.freeze({read,require,write(entry:PendingDuplicateReview){const sealed=pendingDuplicateReview(entry);if(read()!==null)throw Error('CLOSE_DUPLICATE_PENDING_REVIEW_REQUIRED');storage.setItem(pendingDuplicateReviewKey,JSON.stringify(sealed));require(sealed);notify();},clear(entry:PendingDuplicateReview){require(entry);storage.removeItem(pendingDuplicateReviewKey);if(read()!==null)throw Error('CLOSE_DUPLICATE_PENDING_REVIEW_REQUIRED');notify();}});
}
