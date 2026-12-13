// Expanded held cohort. Earlier custody inventories and normal formats stay fixed.
import {ownerCustodyBusinessSourceInventory} from './owner-custody-source-columns.ts';
const descriptor=(source:string,columns:readonly string[])=>Object.freeze({source,columns:Object.freeze([...columns])});
export const ownerFundingSourceAdditions=Object.freeze([
 descriptor('crest.owner_contribution_movements',['id','business_id','contribution_lot_id','event_id','owner_actor_id','account_id','kind','offset_cents','cents','source_consumption_id','recorded_at','source_correction_id','obligation_offset_cents','restoration_of_id','source_correction_consumption_id']),
 descriptor('crest.owner_funding_corrections',['id','business_id','owner_actor_id','kind','actual_on','contribution_account_id','payable_mapping_id','payable_account_id','cents','result_obligation_id','selected_slices','evidence','reason','confirmed','operation_id','created_by','created_at','result_contribution_id','contribution_mapping_id','new_contribution_cents']),
 descriptor('crest.owner_funding_correction_consumptions',['id','business_id','source_correction_id','obligation_id','offset_cents','cents','recorded_at']),
]);
export const ownerFundingSourceExtensions=Object.freeze([
 descriptor('crest.financial_events',['owner_funding_correction_id']),
 descriptor('crest.owner_contribution_lots',['source_correction_id']),
 descriptor('crest.owner_obligations',['source_correction_id']),
]);
export const ownerFundingBusinessSourceInventory=Object.freeze([
 ...ownerCustodyBusinessSourceInventory.map(row=>{const extension=ownerFundingSourceExtensions.find(item=>item.source===row.source);return extension?descriptor(row.source,[...row.columns,...extension.columns]):row;}),
 ...ownerFundingSourceAdditions,
]);
