import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOwnerExternalMatchReference} from '../bookkeeping/owner-external-match-contract';
export const pendingOwnerExternalMatchKey='crest.owner-external-match.pending-reference.v1';
export const ownerExternalMatchPendingEvent='crest-owner-external-match-pending';
export function notifyOwnerExternalMatchPending(){if(typeof window!=='undefined'&&typeof window.dispatchEvent==='function')window.dispatchEvent(new Event(ownerExternalMatchPendingEvent));}
export function pendingOwnerExternalMatch(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('OWNER_EXTERNAL_MATCH_PENDING_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:parseOwnerExternalMatchReference(value.reference)});
}
export type PendingOwnerExternalMatch=ReturnType<typeof pendingOwnerExternalMatch>;
// A lost match/release retains only its kind, opaque IDs and session binding.
// Account details, amounts, evidence, reasons and draft slices stay in memory.
export function createPendingOwnerExternalMatchStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOwnerExternalMatchKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingOwnerExternalMatch(JSON.parse(raw));}catch{throw Error('OWNER_EXTERNAL_MATCH_PENDING_REQUIRED');}}
 function require(entry:PendingOwnerExternalMatch){if(JSON.stringify(read())!==JSON.stringify(pendingOwnerExternalMatch(entry)))throw Error('OWNER_EXTERNAL_MATCH_PENDING_REQUIRED');}
 return {read,require,write(entry:PendingOwnerExternalMatch){const sealed=pendingOwnerExternalMatch(entry);if(read()!==null)throw Error('OWNER_EXTERNAL_MATCH_PENDING_REQUIRED');storage.setItem(pendingOwnerExternalMatchKey,JSON.stringify(sealed));require(sealed);notifyOwnerExternalMatchPending();},clear(entry:PendingOwnerExternalMatch){require(entry);storage.removeItem(pendingOwnerExternalMatchKey);if(read()!==null)throw Error('OWNER_EXTERNAL_MATCH_PENDING_REQUIRED');notifyOwnerExternalMatchPending();}};
}
