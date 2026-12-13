import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOwnerFundingEditReference} from '../bookkeeping/owner-funding-edit-contract';
export const pendingOwnerFundingEditKey='crest.owner-funding-edit.pending-reference.v1';
export function pendingOwnerFundingEdit(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','direction','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('OWNER_FUNDING_EDIT_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,...parseOwnerFundingEditReference({direction:value.direction,reference:value.reference})});
}
export type PendingOwnerFundingEdit=ReturnType<typeof pendingOwnerFundingEdit>;
export function createPendingOwnerFundingEditStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOwnerFundingEditKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==9)throw Error();return pendingOwnerFundingEdit(JSON.parse(raw));}catch{throw Error('OWNER_FUNDING_EDIT_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingOwnerFundingEdit){if(JSON.stringify(read())!==JSON.stringify(pendingOwnerFundingEdit(entry)))throw Error('OWNER_FUNDING_EDIT_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingOwnerFundingEdit){const sealed=pendingOwnerFundingEdit(entry);if(read()!==null)throw Error('OWNER_FUNDING_EDIT_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOwnerFundingEditKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingOwnerFundingEdit){require(entry);storage.removeItem(pendingOwnerFundingEditKey);if(read()!==null)throw Error('OWNER_FUNDING_EDIT_PENDING_REVIEW_REQUIRED');}};
}

