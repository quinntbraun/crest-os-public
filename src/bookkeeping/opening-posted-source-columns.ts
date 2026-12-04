// Held post143 source projection. No registered schema or production profile is
// changed by declaring these exact retained columns.
export const openingPostedSourceAdditions=Object.freeze([
 {source:'crest.opening_journal_approvals',columns:['id','business_id','cutover_id','worksheet_revision_id','recovery_epoch','source_material','source_material_sha256','plan','plan_sha256','decision','operation_id','audit_event_id','approved_by','approved_at']},
 {source:'crest.opening_cutovers',columns:['id','business_id','approval_id','group_id','event_id','cutover_on','cutover_at','time_zone','recovery_epoch','operation_id','audit_event_id','posted_by','posted_at']},
 {source:'crest.opening_posted_components',columns:['id','business_id','cutover_id','plan_sequence','component_sequence','source_kind','source_id','account_id','account_version','fixed_mapping_id','customer_id','source_item_id','debit_cents','credit_cents','receivable_id','fund_lot_id','supplier_payable_id','basis']},
 {source:'crest.opening_receivable_origins',columns:['id','business_id','cutover_id','component_id','customer_id','charge_evidence_sha256','legacy_reference']},
 {source:'crest.statement_reconciliations',columns:['id','business_id','account_id','statement_id','draft_revision','generation','operation_id','approved_by','approved_at','reason','plan']},
 {source:'crest.statement_reconciliation_allocations',columns:['business_id','reconciliation_id','statement_id','statement_row_id','movement_id','signed_cents']},
 {source:'crest.statement_reconciliation_opening_allocations',columns:['business_id','reconciliation_id','statement_id','statement_row_id','cutover_id','reference','sha256','signed_cents']},
].map(row=>Object.freeze({...row,columns:Object.freeze(row.columns)})));
export const openingPostedSourceExtensions=Object.freeze([
 {source:'crest.receivable_items',columns:['opening_origin_id']},
 {source:'crest.funding_origins',columns:['opening_root_id','opening_cutover_id']},
 {source:'crest.customer_fund_lots',columns:['opening_cutover_id','opening_item_id','opening_refundable_cents','opening_refund_evidence']},
 {source:'crest.supplier_payables',columns:['opening_bill_id','opening_cutover_id']},
 {source:'crest.financial_events',columns:['opening_cutover_id']},
 {source:'crest.journal_lines',columns:['opening_component_id']},
 {source:'crest.statement_match_draft_revisions',columns:['schema_version']},
].map(row=>Object.freeze({...row,columns:Object.freeze(row.columns)})));
