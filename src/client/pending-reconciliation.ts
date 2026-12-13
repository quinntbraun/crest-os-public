import {customerUuid} from '../customer/customer-contract';
import {parseReconciliationPendingOperation} from '../bookkeeping/reconciliation-recovery-contract';
import type {ReconciliationPendingOperation} from '../bookkeeping/reconciliation-recovery-contract';
export const pendingReconciliationKey='crest.reconciliation.pending-reference.v1';
export type PendingReconciliation=Readonly<{schemaVersion:1;businessId:string;binding:string;operation:ReconciliationPendingOperation}>;
function data(value:unknown,keys:readonly string[]):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))throw Error('RECONCILIATION_PENDING_REVIEW_REQUIRED');
 const descriptors=Object.getOwnPropertyDescriptors(value);if(Reflect.ownKeys(descriptors).length!==keys.length||!keys.every(key=>Object.hasOwn(descriptors,key)&&descriptors[key]!.enumerable&&Object.hasOwn(descriptors[key]!,'value')))throw Error('RECONCILIATION_PENDING_REVIEW_REQUIRED');
 return Object.fromEntries(keys.map(key=>[key,descriptors[key]!.value]));
}
export function pendingReconciliation(value:unknown):PendingReconciliation{
 const row=data(value,['schemaVersion','businessId','binding','operation']),operation=data(row.operation,['kind','reference']);
 const reference=data(operation.reference,operation.kind==='draft'?['operationId','statementId','recoveryEpoch','expectedRevision']:['operationId','reconciliationId','statementId','recoveryEpoch']);
 if(row.schemaVersion!==1||!customerUuid(row.businessId)||typeof row.binding!=='string'||!/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(row.binding))throw Error('RECONCILIATION_PENDING_REVIEW_REQUIRED');
 const parsed=parseReconciliationPendingOperation({...operation,reference});return Object.freeze({schemaVersion:1,businessId:row.businessId,binding:row.binding,operation:Object.freeze({...parsed,reference:Object.freeze(parsed.reference)})}) as PendingReconciliation;
}
/** Per-tab opaque identities/versions only; no amounts, reasons or credentials. */
export function createPendingReconciliationStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingReconciliationKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==10)throw Error();return pendingReconciliation(JSON.parse(raw));}catch{throw Error('RECONCILIATION_PENDING_REVIEW_REQUIRED');}}
 function require(value:PendingReconciliation){if(JSON.stringify(read())!==JSON.stringify(pendingReconciliation(value)))throw Error('RECONCILIATION_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(value:PendingReconciliation){const sealed=pendingReconciliation(value);if(read()!==null)throw Error('RECONCILIATION_PENDING_REVIEW_REQUIRED');storage.setItem(pendingReconciliationKey,JSON.stringify(sealed));require(sealed);},
  clear(value:PendingReconciliation){require(value);storage.removeItem(pendingReconciliationKey);if(read()!==null)throw Error('RECONCILIATION_PENDING_REVIEW_REQUIRED');}};
}
