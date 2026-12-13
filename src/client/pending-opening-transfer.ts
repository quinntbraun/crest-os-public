import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOpeningTransferOperation} from '../bookkeeping/opening-transfer-command-contract';
export const pendingOpeningTransferKey='crest.opening-transfer.pending-reference.v1';
export function pendingOpeningTransfer(input:unknown){
 if(!exact(input,['schemaVersion','businessId','binding','operation'])||input.schemaVersion!==1||!customerUuid(input.businessId)||typeof input.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.binding))throw Error('OPENING_TRANSFER_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:input.businessId,binding:input.binding,operation:parseOpeningTransferOperation(input.operation)});
}
export type PendingOpeningTransfer=ReturnType<typeof pendingOpeningTransfer>;
// Opaque reference only: no amount, bank reference, document, name or credential.
export function createPendingOpeningTransferStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOpeningTransferKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingOpeningTransfer(JSON.parse(raw));}catch{throw Error('OPENING_TRANSFER_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingOpeningTransfer){if(JSON.stringify(read())!==JSON.stringify(pendingOpeningTransfer(entry)))throw Error('OPENING_TRANSFER_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingOpeningTransfer){const sealed=pendingOpeningTransfer(entry);if(read()!==null)throw Error('OPENING_TRANSFER_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOpeningTransferKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingOpeningTransfer){require(entry);storage.removeItem(pendingOpeningTransferKey);if(read()!==null)throw Error('OPENING_TRANSFER_PENDING_REVIEW_REQUIRED');}};
}
