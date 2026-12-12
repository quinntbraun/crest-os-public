// Explicit expanded cohort. All older inventories retain their original bytes.
import {ownerFundingBusinessSourceInventory} from './owner-funding-source-columns.ts';
const descriptor=(source:string,columns:readonly string[])=>Object.freeze({source,columns:Object.freeze([...columns])});
export const ownerReturnSourceAdditions=Object.freeze([
 descriptor('crest.owner_custody_range_movements',['id','business_id','lot_id','movement_id','event_id','channel_id','owner_actor_id','account_id','kind','offset_cents','cents','source_consumption_id','recorded_at','restoration_of_id','source_return_reversal_id']),
 descriptor('crest.owner_capital_return_reversals',['id','business_id','original_settlement_id','actual_on','cents','correction_kind','custody_slices','contribution_slices','evidence','reason','confirmed','original_external_evidence_id','operation_id','created_by','created_at']),
]);
export const ownerReturnSourceExtensions=Object.freeze([
 descriptor('crest.financial_events',['owner_capital_return_reversal_id']),
 descriptor('crest.owner_contribution_movements',['source_return_reversal_id']),
]);
export const ownerReturnBusinessSourceInventory=Object.freeze([
 ...ownerFundingBusinessSourceInventory.map(row=>{const extension=ownerReturnSourceExtensions.find(item=>item.source===row.source);return extension?descriptor(row.source,[...row.columns,...extension.columns]):row;}),
 ...ownerReturnSourceAdditions,
]);
