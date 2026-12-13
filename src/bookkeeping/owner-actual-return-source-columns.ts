import {ownerOpeningBusinessSourceInventory} from './owner-opening-source-columns.ts';
const descriptor=(source:string,columns:readonly string[])=>Object.freeze({source,columns:Object.freeze([...columns])});
// Explicit unregistered157 source dictionary. Older inventories retain their bytes.
export const ownerActualReturnSourceAdditions=Object.freeze([
 descriptor('crest.owner_actual_capital_returns',['id','business_id','original_settlement_id','channel_version_id','owner_actor_id','contribution_mapping_id','contribution_account_id','actual_on','cents','expected_finance_sequence','custody_slices','contribution_slices','contribution_lot_id','custody_lot_id','external_evidence_id','evidence','reason','confirmed_received','confirmed_contribution','operation_id','created_by','created_at']),
]);
export const ownerActualReturnSourceExtensions=Object.freeze([
 descriptor('crest.financial_events',['owner_actual_capital_return_id']),
 descriptor('crest.owner_contribution_lots',['source_actual_return_id']),
]);
export const ownerActualReturnBusinessSourceInventory=Object.freeze([
 ...ownerOpeningBusinessSourceInventory.map(row=>{const extension=ownerActualReturnSourceExtensions.find(item=>item.source===row.source);return extension?descriptor(row.source,[...row.columns,...extension.columns]):row;}),
 ...ownerActualReturnSourceAdditions,
]);
