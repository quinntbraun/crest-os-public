import {ownerActualReturnInstanceSourceInventory} from './owner-actual-return-source-inventory.ts';
import {ownerExternalEvidenceSourceAdditions} from '../bookkeeping/owner-external-evidence-source-columns.ts';
// Held235-source inventory, not a registered backup or runtime capability.
export const ownerExternalEvidenceInstanceSourceInventory=Object.freeze([
 ...ownerActualReturnInstanceSourceInventory,
 ...ownerExternalEvidenceSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
