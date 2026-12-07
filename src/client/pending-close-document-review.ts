import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseDocumentDuplicateReviewReference} from '../bookkeeping/period-close-document-review-contract';
export const pendingDocumentDuplicateReviewKey='crest.close-document-duplicate-review.pending-reference.v1',documentDuplicateReviewPendingEvent='crest:close-document-duplicate-review-pending-change';
export function pendingDocumentDuplicateReview(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('CLOSE_DOCUMENT_DUPLICATE_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:parseDocumentDuplicateReviewReference(value.reference)});
}
export type PendingDocumentDuplicateReview=ReturnType<typeof pendingDocumentDuplicateReview>;
export function createPendingDocumentDuplicateReviewStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(documentDuplicateReviewPendingEvent));};
 function read(){try{const raw=storage.getItem(pendingDocumentDuplicateReviewKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingDocumentDuplicateReview(JSON.parse(raw));}catch{throw Error('CLOSE_DOCUMENT_DUPLICATE_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingDocumentDuplicateReview){if(JSON.stringify(read())!==JSON.stringify(pendingDocumentDuplicateReview(entry)))throw Error('CLOSE_DOCUMENT_DUPLICATE_PENDING_REVIEW_REQUIRED');}
 return Object.freeze({read,require,write(entry:PendingDocumentDuplicateReview){const sealed=pendingDocumentDuplicateReview(entry);if(read()!==null)throw Error('CLOSE_DOCUMENT_DUPLICATE_PENDING_REVIEW_REQUIRED');storage.setItem(pendingDocumentDuplicateReviewKey,JSON.stringify(sealed));require(sealed);notify();},clear(entry:PendingDocumentDuplicateReview){require(entry);storage.removeItem(pendingDocumentDuplicateReviewKey);if(read()!==null)throw Error('CLOSE_DOCUMENT_DUPLICATE_PENDING_REVIEW_REQUIRED');notify();}});
}
