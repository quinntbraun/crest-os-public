import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseSupplierCancellationReference} from '../bookkeeping/expenses/supplier-draft-cancellation-contract';
export const pendingSupplierCancellationKey='crest.supplier-cancellation.pending-reference.v1',supplierCancellationPendingEvent='crest:supplier-cancellation-pending-change';
export function pendingSupplierCancellation(value:unknown){if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('SUPPLIER_CANCEL_PENDING_REVIEW_REQUIRED');return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:parseSupplierCancellationReference(value.reference)});}
export type PendingSupplierCancellation=ReturnType<typeof pendingSupplierCancellation>;
export function createPendingSupplierCancellationStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(supplierCancellationPendingEvent));};
 function read(){try{const raw=storage.getItem(pendingSupplierCancellationKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingSupplierCancellation(JSON.parse(raw));}catch{throw Error('SUPPLIER_CANCEL_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingSupplierCancellation){if(JSON.stringify(read())!==JSON.stringify(pendingSupplierCancellation(entry)))throw Error('SUPPLIER_CANCEL_PENDING_REVIEW_REQUIRED');}
 return Object.freeze({read,require,write(entry:PendingSupplierCancellation){const sealed=pendingSupplierCancellation(entry);if(read()!==null)throw Error('SUPPLIER_CANCEL_PENDING_REVIEW_REQUIRED');storage.setItem(pendingSupplierCancellationKey,JSON.stringify(sealed));require(sealed);notify();},clear(entry:PendingSupplierCancellation){require(entry);storage.removeItem(pendingSupplierCancellationKey);if(read()!==null)throw Error('SUPPLIER_CANCEL_PENDING_REVIEW_REQUIRED');notify();}});
}
