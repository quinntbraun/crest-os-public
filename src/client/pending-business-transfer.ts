import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseBusinessTransferOperation} from '../bookkeeping/business-transfer-command-contract';
export const pendingBusinessTransferKey='crest.business-transfer.pending-reference.v1';
export function pendingBusinessTransfer(input:unknown){
 if(!exact(input,['schemaVersion','businessId','binding','operation'])||input.schemaVersion!==1||!customerUuid(input.businessId)||typeof input.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.binding))throw Error('BUSINESS_TRANSFER_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:input.businessId,binding:input.binding,operation:parseBusinessTransferOperation(input.operation)});
}
export type PendingBusinessTransfer=ReturnType<typeof pendingBusinessTransfer>;
// Opaque references only. Amounts, names, evidence, reasons and credentials stay out.
export function createPendingBusinessTransferStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingBusinessTransferKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingBusinessTransfer(JSON.parse(raw));}catch{throw Error('BUSINESS_TRANSFER_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingBusinessTransfer){if(JSON.stringify(read())!==JSON.stringify(pendingBusinessTransfer(entry)))throw Error('BUSINESS_TRANSFER_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingBusinessTransfer){const sealed=pendingBusinessTransfer(entry);if(read()!==null)throw Error('BUSINESS_TRANSFER_PENDING_REVIEW_REQUIRED');storage.setItem(pendingBusinessTransferKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingBusinessTransfer){require(entry);storage.removeItem(pendingBusinessTransferKey);if(read()!==null)throw Error('BUSINESS_TRANSFER_PENDING_REVIEW_REQUIRED');}};
}
