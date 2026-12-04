import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOwnerRepaymentReference} from '../bookkeeping/owner-repayment-contract';
export const pendingOwnerRepaymentKey='crest.owner-repayment.pending-reference.v1';
export function pendingOwnerRepayment(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('OWNER_REPAYMENT_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:Object.freeze(parseOwnerRepaymentReference(value.reference))});
}
export type PendingOwnerRepayment=ReturnType<typeof pendingOwnerRepayment>;
// Only opaque identities persist. No amounts, account names, documents or credentials.
export function createPendingOwnerRepaymentStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOwnerRepaymentKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==7)throw Error();return pendingOwnerRepayment(JSON.parse(raw));}catch{throw Error('OWNER_REPAYMENT_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingOwnerRepayment){if(JSON.stringify(read())!==JSON.stringify(pendingOwnerRepayment(entry)))throw Error('OWNER_REPAYMENT_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingOwnerRepayment){const sealed=pendingOwnerRepayment(entry);if(read()!==null)throw Error('OWNER_REPAYMENT_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOwnerRepaymentKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingOwnerRepayment){require(entry);storage.removeItem(pendingOwnerRepaymentKey);if(read()!==null)throw Error('OWNER_REPAYMENT_PENDING_REVIEW_REQUIRED');}};
}
