import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOwnerExternalAliasReference} from '../bookkeeping/owner-external-alias-contract';
const key='crest.owner-external-alias.pending-reference.v1',binding=/^[A-Za-z0-9_-]{43}$/;
export const ownerExternalAliasPendingEvent='crest:owner-external-alias-pending-change';
type Pending=Readonly<{businessId:string;binding:string;reference:ReturnType<typeof parseOwnerExternalAliasReference>}>;
type Storage=Pick<globalThis.Storage,'getItem'|'setItem'|'removeItem'>;
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_ALIAS_PENDING_REQUIRED');}
export function createPendingOwnerExternalAliasStore(storage:Storage){
 const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(ownerExternalAliasPendingEvent));};
 function read():Pending|null{const raw=storage.getItem(key);if(raw===null)return null;require(raw.length<=800&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);const value:unknown=JSON.parse(raw);require(exact(value,['businessId','binding','reference'])&&customerUuid(value.businessId)&&typeof value.binding==='string'&&binding.test(value.binding));return Object.freeze({businessId:value.businessId,binding:value.binding,reference:parseOwnerExternalAliasReference(value.reference)});}
 return Object.freeze({read,retain(value:Pending){require(read()===null&&customerUuid(value.businessId)&&binding.test(value.binding));const entry={businessId:value.businessId,binding:value.binding,reference:parseOwnerExternalAliasReference(value.reference)};storage.setItem(key,JSON.stringify(entry));require(JSON.stringify(read())===JSON.stringify(entry));notify();return entry;},clear(value:Pending){require(JSON.stringify(read())===JSON.stringify(value));storage.removeItem(key);require(read()===null);notify();}});
}
