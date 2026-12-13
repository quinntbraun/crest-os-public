import {ownerOpeningInstanceSourceInventory} from './owner-opening-source-inventory.ts';
import {ownerActualReturnSourceAdditions,ownerActualReturnSourceExtensions} from '../bookkeeping/owner-actual-return-source-columns.ts';
// Declares233 sources for construction; does not admit a backup/recovery profile.
export const ownerActualReturnInstanceSourceInventory=Object.freeze([
 ...ownerOpeningInstanceSourceInventory.map(row=>{const extension=ownerActualReturnSourceExtensions.find(item=>item.source===row.source);return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;}),
 ...ownerActualReturnSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
