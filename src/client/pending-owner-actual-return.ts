import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOwnerActualReturnReference} from '../bookkeeping/owner-actual-return-contract';
export const pendingOwnerActualReturnKey='crest.owner-actual-return.pending-reference.v1';
export function pendingOwnerActualReturn(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('OWNER_ACTUAL_RETURN_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:Object.freeze(parseOwnerActualReturnReference(value.reference))});
}
export type PendingOwnerActualReturn=ReturnType<typeof pendingOwnerActualReturn>;
// Only opaque identities persist. No amounts, account names, documents or credentials.
export function createPendingOwnerActualReturnStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOwnerActualReturnKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==9)throw Error();return pendingOwnerActualReturn(JSON.parse(raw));}catch{throw Error('OWNER_ACTUAL_RETURN_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingOwnerActualReturn){if(JSON.stringify(read())!==JSON.stringify(pendingOwnerActualReturn(entry)))throw Error('OWNER_ACTUAL_RETURN_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingOwnerActualReturn){const sealed=pendingOwnerActualReturn(entry);if(read()!==null)throw Error('OWNER_ACTUAL_RETURN_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOwnerActualReturnKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingOwnerActualReturn){require(entry);storage.removeItem(pendingOwnerActualReturnKey);if(read()!==null)throw Error('OWNER_ACTUAL_RETURN_PENDING_REVIEW_REQUIRED');}};
}
