import {ownerReturnInstanceSourceInventory} from './owner-return-source-inventory.ts';
import {ownerOpeningSourceExtensions} from '../bookkeeping/owner-opening-source-columns.ts';
// Separate current232-source definition; does not admit a backup profile.
export const ownerOpeningInstanceSourceInventory=Object.freeze(ownerReturnInstanceSourceInventory.map(row=>{const extension=ownerOpeningSourceExtensions.find(item=>item.source===row.source);return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;}));
