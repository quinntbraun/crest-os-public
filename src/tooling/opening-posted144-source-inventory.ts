// Held instance projection. Registered143 and credential exclusions stay fixed.
import {openingBalanceDetails143SourceInventory} from './opening-balance-details143-source-inventory.ts';
import {openingPostedSourceAdditions,openingPostedSourceExtensions} from '../bookkeeping/opening-posted-source-columns.ts';
export const openingPosted144SourceInventory=Object.freeze([
 ...openingBalanceDetails143SourceInventory.map(row=>{
  const extension=openingPostedSourceExtensions.find(item=>item.source===row.source);
  return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;
 }),...openingPostedSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
