import {periodClosingBusinessSourceInventory} from './period-closing-source-columns.ts';

const source=(name:string,columns:readonly string[])=>Object.freeze({source:'crest.'+name,columns:Object.freeze([...columns])});
const expenseColumns=['id','business_id','category_mapping_id','incurred_on','description','vendor','unknown_vendor_reason','purchase_tax_cents','purchase_tax_treatment','request'];

// Successor vocabulary; accepted earlier source layouts retain their exact bytes.
export const unclassifiedSourceAdditions=Object.freeze([
 source('unclassified_money_items',['id','business_id','kind','actual_on','cents','currency','channel_version_id','clearing_mapping_id','evidence_id','event_id','money_movement_id','funding_origin_id','evidence_reference','evidence_sha256','approved_by','approval_reference','approval_sha256','resolution_task_id','resolution_assigned_actor_id','resolution_due_on','resolution_reason','reason','operation_id','created_by','created_at','request','review_context']),
 source('unclassified_outflow_resolutions',['id','business_id','item_id','event_id','component_sequence','action','cause','cents','economic_on','reverses_id','original_source_sha256','source_sha256','external_evidence_id','money_movement_id','operation_id','created_by','created_at','revision','unresolved_after','previous_revision','previous_history_sha256','history_sha256']),
 source('unclassified_owner_distribution_resolutions',['id','business_id','owner_mapping_id','request']),
 source('unclassified_expense_resolutions',expenseColumns),
 source('unclassified_capital_resolutions',[...expenseColumns.map(column=>column==='category_mapping_id'?'mapping_id':column),'schedule','capital_schedule_id']),
 source('unclassified_bank_returns',['id','business_id','channel_version_id','request']),
 source('unclassified_payable_resolutions',['id','business_id','payable_id','event_id','request']),
 source('unclassified_transfer_dispatch_resolutions',['id','business_id','transit_mapping_id','transfer_id','leg_id','request']),
 source('capital_recognition_events',['id','business_id','origin_id','event_id','kind','action','cents','starts_on','through_on','expense_mapping_id','control_mapping_id','reverses_id','original_source_sha256','source_sha256','request','operation_id','created_by','created_at'])
]);

export const unclassifiedSourceExtensions=Object.freeze([
 ...['financial_events','journal_lines','money_movements'].map(name=>source(name,['unclassified_money_item_id'])),
 source('business_transfer_legs',['unclassified_dispatch_resolution_id'])
]);

export const unclassifiedBusinessSourceInventory=Object.freeze([
 ...periodClosingBusinessSourceInventory.map(descriptor=>{
  const extension=unclassifiedSourceExtensions.find(item=>item.source===descriptor.source);
  return extension?Object.freeze({source:descriptor.source,columns:Object.freeze([...descriptor.columns,...extension.columns])}):descriptor;
 }),
 ...unclassifiedSourceAdditions
]);
