import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseCapitalRecognitionReference} from '../bookkeeping/capital-recognition-reference';
const key='crest.capital-recognition.pending-reference.v1';
export function pendingCapitalRecognition(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','original'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('CAPITAL_RECOGNITION_PENDING_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,original:parseCapitalRecognitionReference(value.original,value.businessId)});
}
export type PendingCapitalRecognition=ReturnType<typeof pendingCapitalRecognition>;
export function createPendingCapitalRecognitionStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(key);if(raw===null)return null;if(raw.length>4096||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==12)throw Error();return pendingCapitalRecognition(JSON.parse(raw));}catch{throw Error('CAPITAL_RECOGNITION_PENDING_REQUIRED');}}
 function require(entry:PendingCapitalRecognition){if(JSON.stringify(read())!==JSON.stringify(pendingCapitalRecognition(entry)))throw Error('CAPITAL_RECOGNITION_PENDING_REQUIRED');}
 return{read,require,write(input:PendingCapitalRecognition){const entry=pendingCapitalRecognition(input);if(read()!==null)throw Error('CAPITAL_RECOGNITION_PENDING_REQUIRED');storage.setItem(key,JSON.stringify(entry));require(entry);},clear(entry:PendingCapitalRecognition){require(entry);storage.removeItem(key);if(read()!==null)throw Error('CAPITAL_RECOGNITION_PENDING_REQUIRED');}};
}
