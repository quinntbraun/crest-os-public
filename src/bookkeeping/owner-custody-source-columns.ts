// Held custody cohort. This inventory does not register a release or admit a normal format.
import {currentBusinessSourceInventoryFees} from '../security/current-business-source-inventory.ts';
const descriptor=(source:string,columns:readonly string[])=>Object.freeze({source,columns:Object.freeze([...columns])});
export const ownerCustodySourceAdditions=Object.freeze([
 descriptor('crest.owner_custody_movements',['id','business_id','event_id','channel_id','channel_version_id','account_id','owner_actor_id','direction','cause','flow','cents','opening_component_id','recorded_at','evidence_id']),
 descriptor('crest.owner_custody_lots',['id','business_id','movement_id','cents','recorded_at']),
 descriptor('crest.owner_custody_consumptions',['id','business_id','movement_id','lot_id','offset_cents','cents','recorded_at']),
 descriptor('crest.owner_funding_splits',['id','business_id','event_id','posted_expense_id','owner_actor_id','custody_cents','dedicated_cents','personal_cents','personal_kind','mapping_id','account_id','evidence','reason','recorded_at']),
 descriptor('crest.owner_contribution_lots',['id','business_id','event_id','owner_actor_id','account_id','cents','source_funding_split_id','recorded_at']),
 descriptor('crest.owner_obligations',['id','business_id','event_id','owner_actor_id','account_id','cents','source_funding_split_id','recorded_at']),
 descriptor('crest.owner_settlements',['id','business_id','channel_version_id','owner_actor_id','mapping_id','account_id','actual_on','cents','flow','evidence','reason','custody_slices','obligation_slices','external_evidence_id','operation_id','created_by','created_at','kind','contribution_slices']),
 descriptor('crest.owner_obligation_consumptions',['id','business_id','settlement_id','obligation_id','offset_cents','cents','recorded_at']),
 descriptor('crest.owner_contribution_consumptions',['id','business_id','settlement_id','contribution_lot_id','offset_cents','cents','recorded_at']),
]);
export const ownerCustodySourceExtensions=Object.freeze([
 descriptor('crest.financial_events',['owner_settlement_id']),descriptor('crest.journal_lines',['custody_movement_id']),
]);
export const ownerCustodyBusinessSourceInventory=Object.freeze([
 ...currentBusinessSourceInventoryFees.map(row=>{const extension=ownerCustodySourceExtensions.find(item=>item.source===row.source);return extension?descriptor(row.source,[...row.columns,...extension.columns]):row;}),
 ...ownerCustodySourceAdditions,
]);
