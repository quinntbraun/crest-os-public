import {unclassified173RecoveryInventory} from './unclassified173-recovery-inventory.ts';
import {unclassifiedBusinessSourceInventory} from '../bookkeeping/unclassified-source-columns.ts';

import {unclassifiedInflowReturnSource} from '../bookkeeping/owner-source-fields.ts';
export {unclassifiedInflowReturnSource} from '../bookkeeping/owner-source-fields.ts';
const order=(a:{source:string},b:{source:string})=>a.source<b.source?-1:a.source>b.source?1:0;
// Held source vocabulary only: no registered-version or normal export admission.
export const unclassifiedInflowReturnRecoveryInventory=Object.freeze([...unclassified173RecoveryInventory,Object.freeze({...unclassifiedInflowReturnSource,excluded:Object.freeze([] as string[])})].sort(order));
export const unclassifiedInflowReturnBusinessInventory=Object.freeze([...unclassifiedBusinessSourceInventory,unclassifiedInflowReturnSource].sort(order));
