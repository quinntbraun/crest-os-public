import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOwnerCapitalReturnReversalReference} from '../bookkeeping/owner-capital-return-reversal-contract';
export const pendingOwnerReturnReversalKey='crest.owner-return-reversal.pending-reference.v1';
export function pendingOwnerReturnReversal(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('OWNER_RETURN_REVERSAL_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:Object.freeze(parseOwnerCapitalReturnReversalReference(value.reference))});
}
export type PendingOwnerReturnReversal=ReturnType<typeof pendingOwnerReturnReversal>;
// Only opaque identities persist. No amounts, account names, documents or credentials.
export function createPendingOwnerReturnReversalStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOwnerReturnReversalKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==7)throw Error();return pendingOwnerReturnReversal(JSON.parse(raw));}catch{throw Error('OWNER_RETURN_REVERSAL_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingOwnerReturnReversal){if(JSON.stringify(read())!==JSON.stringify(pendingOwnerReturnReversal(entry)))throw Error('OWNER_RETURN_REVERSAL_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingOwnerReturnReversal){const sealed=pendingOwnerReturnReversal(entry);if(read()!==null)throw Error('OWNER_RETURN_REVERSAL_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOwnerReturnReversalKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingOwnerReturnReversal){require(entry);storage.removeItem(pendingOwnerReturnReversalKey);if(read()!==null)throw Error('OWNER_RETURN_REVERSAL_PENDING_REVIEW_REQUIRED');}};
}
