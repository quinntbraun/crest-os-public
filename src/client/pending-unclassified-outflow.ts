import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseUnclassifiedOutflowOperation} from '../bookkeeping/unclassified-money-contract';
export const pendingUnclassifiedOutflowKey='crest.unclassified-outflow.pending-reference.v1';
export function pendingUnclassifiedOutflow(input:unknown){
 if(!exact(input,['schemaVersion','businessId','binding','operation'])||input.schemaVersion!==1||!customerUuid(input.businessId)||typeof input.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(input.binding))throw Error('UNCLASSIFIED_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:input.businessId,binding:input.binding,operation:parseUnclassifiedOutflowOperation(input.operation)});
}
export type PendingUnclassifiedOutflow=ReturnType<typeof pendingUnclassifiedOutflow>;
// Retain only the original opaque identities. Financial and evidence data stay in memory.
export function createPendingUnclassifiedOutflowStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingUnclassifiedOutflowKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingUnclassifiedOutflow(JSON.parse(raw));}catch{throw Error('UNCLASSIFIED_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingUnclassifiedOutflow){if(JSON.stringify(read())!==JSON.stringify(pendingUnclassifiedOutflow(entry)))throw Error('UNCLASSIFIED_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingUnclassifiedOutflow){const sealed=pendingUnclassifiedOutflow(entry);if(read()!==null)throw Error('UNCLASSIFIED_PENDING_REVIEW_REQUIRED');storage.setItem(pendingUnclassifiedOutflowKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingUnclassifiedOutflow){require(entry);storage.removeItem(pendingUnclassifiedOutflowKey);if(read()!==null)throw Error('UNCLASSIFIED_PENDING_REVIEW_REQUIRED');}};
}
