import {ownerWorkspace167InstanceSourceInventory} from './owner-workspace167-source-inventory.ts';
import {periodClosingSource} from '../bookkeeping/period-closing-source-columns.ts';
export const periodClosing168RecoveryInventory=Object.freeze([...ownerWorkspace167InstanceSourceInventory,Object.freeze({...periodClosingSource,excluded:Object.freeze([] as string[])})].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
