import {periodClosing168RecoveryInventory} from './period-closing168-recovery-inventory.ts';
import {unclassifiedSourceAdditions,unclassifiedSourceExtensions} from '../bookkeeping/unclassified-source-columns.ts';

// Full instance inventory, including the retained private/security sources.
// Historical inventories and exclusions remain unchanged.
export const unclassified173RecoveryInventory=Object.freeze([
 ...periodClosing168RecoveryInventory.map(descriptor=>{
  const extension=unclassifiedSourceExtensions.find(item=>item.source===descriptor.source);
  return extension?Object.freeze({...descriptor,columns:Object.freeze([...descriptor.columns,...extension.columns])}):descriptor;
 }),
 ...unclassifiedSourceAdditions.map(descriptor=>Object.freeze({...descriptor,excluded:Object.freeze([] as string[])}))
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
