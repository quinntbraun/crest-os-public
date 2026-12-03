import {unclassified173RecoveryInventory} from './unclassified173-recovery-inventory.ts';
import {unclassifiedBusinessSourceInventory} from '../bookkeeping/unclassified-source-columns.ts';

export const unclassifiedInflowReturnSource=Object.freeze({source:'crest.unclassified_inflow_returns',columns:Object.freeze([
 'id','business_id','item_id','funding_origin_id','action','cents','effective_on','ranges','event_id','money_movement_id','evidence_id','channel_version_id','clearing_mapping_id','reverses_id','original_source_sha256','revision','unidentified_after','operation_id','created_by','created_at','source_version','source_sha256','request','review_context'
])});
const order=(a:{source:string},b:{source:string})=>a.source<b.source?-1:a.source>b.source?1:0;
// Held source vocabulary only: no registered-version or normal export admission.
export const unclassifiedInflowReturnRecoveryInventory=Object.freeze([...unclassified173RecoveryInventory,Object.freeze({...unclassifiedInflowReturnSource,excluded:Object.freeze([] as string[])})].sort(order));
export const unclassifiedInflowReturnBusinessInventory=Object.freeze([...unclassifiedBusinessSourceInventory,unclassifiedInflowReturnSource].sort(order));
