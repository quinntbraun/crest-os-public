import {openingTransfer148SourceInventory} from './opening-transfer148-source-inventory.ts';
import {feeSourceAdditions,feeSourceExtensions} from '../bookkeeping/fee-source-columns.ts';
// Exact private candidate vocabulary only; no capture authorization/adoption.
export const fee150SourceInventory=Object.freeze([
 ...openingTransfer148SourceInventory.map(row=>{
  const extension=feeSourceExtensions.find(entry=>entry.source===row.source);
  return extension?Object.freeze({...row,columns:Object.freeze([...row.columns,...extension.columns])}):row;
 }),...feeSourceAdditions.map(row=>Object.freeze({...row,excluded:Object.freeze([] as string[])})),
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
