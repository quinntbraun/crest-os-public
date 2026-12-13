import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseUnclassifiedResolutionReference} from '../bookkeeping/unclassified-resolution-reference';
export const pendingUnclassifiedResolutionKey='crest.unclassified-resolution.pending-reference.v1';
export function pendingUnclassifiedResolution(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','original'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('UNCLASSIFIED_RESOLUTION_PENDING_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,original:parseUnclassifiedResolutionReference(value.original,value.businessId)});
}
export type PendingUnclassifiedResolution=ReturnType<typeof pendingUnclassifiedResolution>;
// A browser stores identities only, never amounts, evidence or financial drafts.
export function createPendingUnclassifiedResolutionStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingUnclassifiedResolutionKey);if(raw===null)return null;if(raw.length>4096||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==12)throw Error();return pendingUnclassifiedResolution(JSON.parse(raw));}catch{throw Error('UNCLASSIFIED_RESOLUTION_PENDING_REQUIRED');}}
 function require(entry:PendingUnclassifiedResolution){if(JSON.stringify(read())!==JSON.stringify(pendingUnclassifiedResolution(entry)))throw Error('UNCLASSIFIED_RESOLUTION_PENDING_REQUIRED');}
 return {read,require,write(entry:PendingUnclassifiedResolution){const sealed=pendingUnclassifiedResolution(entry);if(read()!==null)throw Error('UNCLASSIFIED_RESOLUTION_PENDING_REQUIRED');storage.setItem(pendingUnclassifiedResolutionKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingUnclassifiedResolution){require(entry);storage.removeItem(pendingUnclassifiedResolutionKey);if(read()!==null)throw Error('UNCLASSIFIED_RESOLUTION_PENDING_REQUIRED');}};
}
