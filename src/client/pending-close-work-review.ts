import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseCloseWorkReviewOperation} from '../bookkeeping/period-close-work-review-contract';
export const pendingCloseWorkReviewKey='crest.close-work-review.pending-reference.v1';
export function pendingCloseWorkReview(input:unknown){
 if(!exact(input,['schemaVersion','businessId','binding','operation'])||input.schemaVersion!==1||!customerUuid(input.businessId)||typeof input.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.binding))throw Error('CLOSE_WORK_REVIEW_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:input.businessId,binding:input.binding,operation:parseCloseWorkReviewOperation(input.operation)});
}
export type PendingCloseWorkReview=ReturnType<typeof pendingCloseWorkReview>;
// Opaque references only. Amounts, names, evidence, reasons and credentials stay out.
export function createPendingCloseWorkReviewStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingCloseWorkReviewKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==9)throw Error();return pendingCloseWorkReview(JSON.parse(raw));}catch{throw Error('CLOSE_WORK_REVIEW_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingCloseWorkReview){if(JSON.stringify(read())!==JSON.stringify(pendingCloseWorkReview(entry)))throw Error('CLOSE_WORK_REVIEW_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingCloseWorkReview){const sealed=pendingCloseWorkReview(entry);if(read()!==null)throw Error('CLOSE_WORK_REVIEW_PENDING_REVIEW_REQUIRED');storage.setItem(pendingCloseWorkReviewKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingCloseWorkReview){require(entry);storage.removeItem(pendingCloseWorkReviewKey);if(read()!==null)throw Error('CLOSE_WORK_REVIEW_PENDING_REVIEW_REQUIRED');}};
}
