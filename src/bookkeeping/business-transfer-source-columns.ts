// Held schema147 vocabulary. Older source profiles retain their exact columns.
export const businessTransferSourceAdditions=Object.freeze([
 Object.freeze({source:'crest.business_money_transfers',columns:Object.freeze(['id','business_id','origin_channel_id','destination_channel_id','origin_account_id','destination_account_id','gross_cents','fee_expectation_cents','operation_id','created_by','created_at'])}),
 Object.freeze({source:'crest.business_transfer_legs',columns:Object.freeze(['id','business_id','transfer_id','kind','actual_on','gross_cents','net_cents','fee_state','fee_cents','fee_confirmation','origin_version_id','destination_version_id','transit_mapping_id','fee_mapping_id','outflow_evidence_id','inflow_evidence_id','outflow_confirmation','inflow_confirmation','settlement_reference','settlement_sha256','reason','operation_id','created_by','created_at'])}),
]);
export const businessTransferSourceExtensions=Object.freeze(['crest.financial_events','crest.journal_lines','crest.money_movements'].map(source=>Object.freeze({source,columns:Object.freeze(['business_transfer_leg_id'])})));
