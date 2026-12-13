import {ownerReference163InstanceSourceInventory} from './owner-reference163-source-inventory.ts';
import {ownerCustodyIntervalReviewSource} from '../bookkeeping/owner-custody-interval-review-source-columns.ts';
// Held165 only; registered164 inventories remain unchanged.
export const ownerCustodyInterval165InstanceSourceInventory=Object.freeze([
 ...ownerReference163InstanceSourceInventory,
 Object.freeze({...ownerCustodyIntervalReviewSource,excluded:Object.freeze([] as string[])})
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
