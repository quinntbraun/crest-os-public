import {ownerFundingInstanceSourceInventory} from './owner-funding-source-inventory.ts';
import {ownerReturnSourceAdditions,ownerReturnSourceExtensions} from '../bookkeeping/owner-return-source-columns.ts';
// Declares all232 private sources; does not admit a backup or recovery profile.
export const ownerReturnInstanceSourceInventory=Object.freeze([
 ...ownerFundingInstanceSourceInventory.map(row=>{const extension=ownerReturnSourceExtensions.find(item=>item.source===row.source);return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;}),
 ...ownerReturnSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
