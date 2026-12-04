// Held150 exact vocabulary. No runtime admission or release registration.
export const feeSourceAdditions=Object.freeze([
 Object.freeze({source:'crest.fee_components',columns:Object.freeze(["id","business_id","event_id","journal_line_id","cents","mode","provider_namespace","economic_account_id","id_namespace","external_id","normalization_rule","source_sha256","evidence_reference","evidence_sha256","reason","operation_id","created_by","created_at","expected_remaining_cents"])}),
 Object.freeze({source:'crest.money_account_fees',columns:Object.freeze(["id","business_id","actual_on","channel_version_id","fee_mapping_id","cents","debit_evidence_id","fee_component_id","debit_confirmation","operation_id","created_by","created_at"])}),
 Object.freeze({source:'crest.receipt_embedded_fees',columns:Object.freeze(["business_id","payment_id","cents","net_cents","zero_net_evidence_id","mapping_id","base_schema_version","confirmation","operation_id","created_by","created_at"])}),
]);
export const feeSourceExtensions=Object.freeze([
 Object.freeze({source:'crest.financial_events',columns:Object.freeze(["money_account_fee_id"])}),
 Object.freeze({source:'crest.journal_lines',columns:Object.freeze(["money_account_fee_id"])}),
 Object.freeze({source:'crest.money_movements',columns:Object.freeze(["money_account_fee_id"])}),
 Object.freeze({source:'crest.external_money_evidence',columns:Object.freeze(["zero_net_receipt_payment_id"])}),
]);
