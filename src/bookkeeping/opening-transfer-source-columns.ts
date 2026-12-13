// Held148 vocabulary. Registered147 projections remain byte-for-byte unchanged.
export const openingTransferSourceAdditions=Object.freeze([
 Object.freeze({source:'crest.opening_transfer_settlements',columns:Object.freeze(['id','business_id','component_id','kind','actual_on','expected_remaining_cents','gross_cents','net_cents','fee_state','fee_cents','fee_confirmation','target_version_id','fee_mapping_id','inflow_evidence_id','inflow_confirmation','settlement_reference','settlement_sha256','reason','operation_id','created_by','created_at'])}),
]);
export const openingTransferSourceExtensions=Object.freeze(['crest.financial_events','crest.journal_lines','crest.money_movements'].map(source=>Object.freeze({source,columns:Object.freeze(['opening_transfer_settlement_id'])})));
