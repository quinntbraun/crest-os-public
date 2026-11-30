// Complete noncredential private instance vocabulary. Old146 stays unchanged.
import {periodClose146SourceInventory} from './period-close146-source-inventory.ts';
import {businessTransferSourceAdditions,businessTransferSourceExtensions} from '../bookkeeping/business-transfer-source-columns.ts';
export const businessTransfer147SourceInventory=Object.freeze([
 ...periodClose146SourceInventory.map(row=>{
  const extension=businessTransferSourceExtensions.find(entry=>entry.source===row.source);
  return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;
 }),...businessTransferSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
