import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseCustodyIntervalReviewReference} from '../bookkeeping/owner-custody-interval-review-contract';
const key='crest.owner-custody-interval-review.pending-reference.v1',binding=/^[A-Za-z0-9_-]{43}$/;
export const custodyIntervalReviewPendingEvent='crest:owner-custody-interval-review-pending-change';
type BasePending=Readonly<{businessId:string;binding:string;reference:ReturnType<typeof parseCustodyIntervalReviewReference>}>;
type Pending=BasePending&Readonly<{family?:'initial'}>;
type Storage=Pick<globalThis.Storage,'getItem'|'setItem'|'removeItem'>;
function require(value:unknown):asserts value{if(!value)throw Error('CUSTODY_INTERVAL_REVIEW_PENDING_REQUIRED');}
export function createPendingCustodyIntervalReviewStore(storage:Storage){
 const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(custodyIntervalReviewPendingEvent));};
 function read():Pending|null{const raw=storage.getItem(key);if(raw===null)return null;require(raw.length<=800);const value:unknown=JSON.parse(raw);require(exact(value,['family','businessId','binding','reference'])||exact(value,['businessId','binding','reference']));const initial=Object.hasOwn(value,'family');require((!initial||value.family==='initial')&&customerUuid(value.businessId)&&typeof value.binding==='string'&&binding.test(value.binding));require((raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===(initial?7:6));const base={businessId:value.businessId,binding:value.binding,reference:parseCustodyIntervalReviewReference(value.reference)};return Object.freeze(initial?{family:'initial' as const,...base}:base);}
 function retain(value:BasePending,initial:boolean){require(read()===null&&exact(value,['businessId','binding','reference'])&&customerUuid(value.businessId)&&binding.test(value.binding));const base={businessId:value.businessId,binding:value.binding,reference:parseCustodyIntervalReviewReference(value.reference)},entry=initial?{family:'initial' as const,...base}:base;storage.setItem(key,JSON.stringify(entry));require(JSON.stringify(read())===JSON.stringify(entry));notify();return entry;}
 return Object.freeze({read,retain(value:BasePending){return retain(value,false);},retainInitial(value:BasePending){return retain(value,true);},clear(value:Pending){require(JSON.stringify(read())===JSON.stringify(value));storage.removeItem(key);require(read()===null);notify();}});
}
