import {fee150SourceInventory} from './fee150-source-inventory.ts';
import {ownerCustodySourceAdditions,ownerCustodySourceExtensions} from '../bookkeeping/owner-custody-source-columns.ts';
// Exact held-cohort private inventory. No normal backup/profile admission.
export const ownerCustodyInstanceSourceInventory=Object.freeze([
 ...fee150SourceInventory.map(row=>{const extension=ownerCustodySourceExtensions.find(item=>item.source===row.source);return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;}),
 ...ownerCustodySourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
