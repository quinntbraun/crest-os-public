import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOwnerCapitalReturnReference} from '../bookkeeping/owner-capital-return-contract';
export const pendingOwnerCapitalReturnKey='crest.owner-capital-return.pending-reference.v1';
export function pendingOwnerCapitalReturn(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('OWNER_CAPITAL_RETURN_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:Object.freeze(parseOwnerCapitalReturnReference(value.reference))});
}
export type PendingOwnerCapitalReturn=ReturnType<typeof pendingOwnerCapitalReturn>;
// Only opaque identities persist. No amounts, account names, documents or credentials.
export function createPendingOwnerCapitalReturnStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOwnerCapitalReturnKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==7)throw Error();return pendingOwnerCapitalReturn(JSON.parse(raw));}catch{throw Error('OWNER_CAPITAL_RETURN_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingOwnerCapitalReturn){if(JSON.stringify(read())!==JSON.stringify(pendingOwnerCapitalReturn(entry)))throw Error('OWNER_CAPITAL_RETURN_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingOwnerCapitalReturn){const sealed=pendingOwnerCapitalReturn(entry);if(read()!==null)throw Error('OWNER_CAPITAL_RETURN_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOwnerCapitalReturnKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingOwnerCapitalReturn){require(entry);storage.removeItem(pendingOwnerCapitalReturnKey);if(read()!==null)throw Error('OWNER_CAPITAL_RETURN_PENDING_REVIEW_REQUIRED');}};
}
