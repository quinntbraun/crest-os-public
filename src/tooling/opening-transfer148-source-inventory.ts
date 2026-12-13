import {businessTransfer147SourceInventory} from './business-transfer147-source-inventory.ts';
import {openingTransferSourceAdditions,openingTransferSourceExtensions} from '../bookkeeping/opening-transfer-source-columns.ts';
// Preparation only; this does not register148 or authorize a source capture.
export const openingTransfer148SourceInventory=Object.freeze([
 ...businessTransfer147SourceInventory.map(row=>{
  const extension=openingTransferSourceExtensions.find(entry=>entry.source===row.source);
  return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;
 }),...openingTransferSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
