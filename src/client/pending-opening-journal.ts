import {customerUuid} from '../customer/customer-contract';
import {parseOpeningJournalOperation} from '../bookkeeping/opening-journal-command-contract';
import type {OpeningJournalOperation} from '../bookkeeping/opening-journal-command-contract';
export const pendingOpeningJournalKey='crest.opening-journal.pending-reference.v1';
export type PendingOpeningJournal=Readonly<{schemaVersion:1;businessId:string;binding:string;operation:OpeningJournalOperation}>;
function data(value:unknown,keys:readonly string[]):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))throw Error('OPENING_JOURNAL_PENDING_REVIEW_REQUIRED');
 const descriptors=Object.getOwnPropertyDescriptors(value);if(Reflect.ownKeys(descriptors).length!==keys.length||!keys.every(key=>Object.hasOwn(descriptors,key)&&descriptors[key]!.enumerable&&Object.hasOwn(descriptors[key]!,'value')))throw Error('OPENING_JOURNAL_PENDING_REVIEW_REQUIRED');
 return Object.fromEntries(keys.map(key=>[key,descriptors[key]!.value]));
}
export function pendingOpeningJournal(value:unknown):PendingOpeningJournal{
 const row=data(value,['schemaVersion','businessId','binding','operation']),operation=data(row.operation,['kind','reference']);
 const reference=data(operation.reference,operation.kind==='approval'?['operationId','recoveryEpoch','cutoverId']:['operationId','recoveryEpoch','approvalId']);
 if(row.schemaVersion!==1||!customerUuid(row.businessId)||typeof row.binding!=='string'||!/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(row.binding))throw Error('OPENING_JOURNAL_PENDING_REVIEW_REQUIRED');
 const parsed=parseOpeningJournalOperation({...operation,reference});return Object.freeze({schemaVersion:1,businessId:row.businessId,binding:row.binding,operation:Object.freeze({...parsed,reference:Object.freeze(parsed.reference)})}) as PendingOpeningJournal;
}
/** Per-tab opaque identities/versions only; no amounts, reasons or credentials. */
export function createPendingOpeningJournalStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOpeningJournalKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==9)throw Error();return pendingOpeningJournal(JSON.parse(raw));}catch{throw Error('OPENING_JOURNAL_PENDING_REVIEW_REQUIRED');}}
 function require(value:PendingOpeningJournal){if(JSON.stringify(read())!==JSON.stringify(pendingOpeningJournal(value)))throw Error('OPENING_JOURNAL_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(value:PendingOpeningJournal){const sealed=pendingOpeningJournal(value);if(read()!==null)throw Error('OPENING_JOURNAL_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOpeningJournalKey,JSON.stringify(sealed));require(sealed);},
  clear(value:PendingOpeningJournal){require(value);storage.removeItem(pendingOpeningJournalKey);if(read()!==null)throw Error('OPENING_JOURNAL_PENDING_REVIEW_REQUIRED');}};
}
