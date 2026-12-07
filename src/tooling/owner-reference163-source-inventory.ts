import {ownerMixedFeeInstanceSourceInventory} from './owner-mixed-fee-source-inventory.ts';
import {ownerExternalAliasSource} from '../bookkeeping/owner-external-alias-source-columns.ts';
export const ownerReference163InstanceSourceInventory=Object.freeze([...ownerMixedFeeInstanceSourceInventory,Object.freeze({...ownerExternalAliasSource,excluded:Object.freeze([] as string[])})].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
