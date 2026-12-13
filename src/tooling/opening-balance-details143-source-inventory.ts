// Exact registered143 source projection. Not installation or runtime activation.
import {openingDocument142SourceInventory} from './opening-document142-source-inventory.ts';
import {openingBalanceDetailsSourceCoverage} from '../bookkeeping/opening-balance-details-source-columns.ts';
export const openingBalanceDetails143SourceInventory=Object.freeze([
 ...openingDocument142SourceInventory,
 ...openingBalanceDetailsSourceCoverage.map(row=>Object.freeze({source:row.table,columns:row.required,excluded:row.excluded})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
