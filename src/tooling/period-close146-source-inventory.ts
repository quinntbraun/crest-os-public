// Candidate instance projection; registered145 and credential exclusions stay fixed.
import {openingPosted144SourceInventory} from './opening-posted144-source-inventory.ts';
import {periodCloseSourceAdditions} from '../bookkeeping/period-close-source-columns.ts';
export const periodClose146SourceInventory=Object.freeze([
 ...openingPosted144SourceInventory,
 ...periodCloseSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
