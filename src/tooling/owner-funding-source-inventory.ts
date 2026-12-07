// Exact declared expanded inventory. This alone does not admit a backup profile.
import {ownerCustodyInstanceSourceInventory} from './owner-custody-source-inventory.ts';
import {ownerFundingSourceAdditions,ownerFundingSourceExtensions} from '../bookkeeping/owner-funding-source-columns.ts';
export const ownerFundingInstanceSourceInventory=Object.freeze([
 ...ownerCustodyInstanceSourceInventory.map(row=>{const extension=ownerFundingSourceExtensions.find(item=>item.source===row.source);return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;}),
 ...ownerFundingSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
