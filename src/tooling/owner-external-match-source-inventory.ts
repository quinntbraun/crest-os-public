import {ownerExternalEvidenceInstanceSourceInventory} from './owner-external-evidence-source-inventory.ts';
import {ownerExternalMatchSourceAdditions} from '../bookkeeping/owner-external-match-source-columns.ts';
// Held only. Normal instance export/backup remains bound to registered158.
export const ownerExternalMatchInstanceSourceInventory=Object.freeze([
 ...ownerExternalEvidenceInstanceSourceInventory,
 ...ownerExternalMatchSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
