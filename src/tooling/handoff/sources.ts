// The raw business backup contains customer communication, photo and access records.
// This handoff only stages named financial sources and the dimensions used by the
// selected reports. Adding a table to the business archive never widens this list.
const financial = [
  'accounts account_versions account_mapping_versions tax_profiles money_channel_versions tax_payable_mapping_versions',
  'accounting_periods accounting_period_locks accounting_period_reopenings accounting_period_closes',
  'invoice_draft_revisions invoice_exemption_evidence invoice_series invoice_number_reservations',
  'invoices invoice_items billing_consumptions invoice_credits invoice_tax_payable_movements',
  'atomic_finance_groups financial_events receivable_items journal_entries journal_lines',
  'payments money_movements external_money_evidence funding_origins funding_partitions allocation_events',
  'allocation_unapplications customer_fund_lots customer_fund_applications tip_realizations',
  'fund_lot_range_consumptions paired_invoice_credit_releases service_credit_refunds excess_receipt_returns',
  'tip_returns tip_realization_range_consumptions collection_failures collection_failure_components',
  'refund_transfer_adjustments refund_transfer_adjustment_ranges refund_transfer_embedded_fees',
  'collection_failure_recredits collection_failure_settlements collection_failure_settlement_components',
  'collection_failure_recredit_claims posted_expenses expense_revisions expense_receipt_revisions',
  'supplier_bill_draft_revisions supplier_payables supplier_payable_settlements',
  'statement_imports statement_import_rows statement_match_draft_revisions statement_reconciliations',
  'statement_csv_batches statement_csv_entries',
  'statement_reconciliation_allocations statement_reconciliation_opening_allocations',
  'period_close_physical_counts period_close_cash_count_locations period_close_check_count_items',
  'business_money_transfers business_transfer_legs fee_components money_account_fees receipt_embedded_fees',
  'owner_custody_movements owner_custody_lots owner_custody_consumptions owner_funding_splits',
  'owner_contribution_lots owner_obligations owner_settlements owner_obligation_consumptions',
  'owner_contribution_consumptions owner_contribution_movements owner_funding_corrections',
  'owner_funding_correction_consumptions owner_custody_range_movements owner_capital_return_reversals',
  'owner_actual_capital_returns owner_external_envelopes owner_external_evidence_revisions',
  'owner_external_match_actions owner_external_alias_actions owner_custody_interval_reviews owner_custody_initial_reviews',
  'opening_worksheet_revisions opening_receivable_schedule_revisions opening_funds_origins opening_funds_items',
  'opening_funds_schedule_revisions opening_payables_origins opening_payables_schedule_revisions',
  'opening_allocations_origins opening_allocations_schedule_revisions opening_balance_details_origins',
  'opening_balance_details_items opening_balance_details_schedule_revisions opening_balance_details_item_revisions',
  'opening_journal_approvals opening_cutovers opening_posted_components opening_receivable_origins opening_transfer_settlements',
  'unclassified_money_items unclassified_outflow_resolutions unclassified_owner_distribution_resolutions',
  'unclassified_expense_resolutions unclassified_capital_resolutions unclassified_bank_returns',
  'unclassified_payable_resolutions unclassified_transfer_dispatch_resolutions capital_recognition_events',
  'unclassified_inflow_returns clearing_decisions book_adjustments deposit_check_items legacy_settlements',
  'work_scope_outcomes travel_legs mileage_evidence leg_job_allocations',
]
  .join(' ')
  .split(' ');
export const evidenceSources: ReadonlySet<string> = new Set(financial);
export const supportingDimensions: Readonly<Record<string, readonly string[]>> = Object.freeze({
  customers: ['business_id', 'id', 'display_name'],
  jobs: ['business_id', 'id', 'customer_id', 'completed_at', 'completion_outcome'],
  agreements: [
    'business_id',
    'id',
    'family_id',
    'acceptance_id',
    'customer_id',
    'version_no',
    'parent_agreement_id',
    'total_cents',
    'signed_delta_cents',
    'effective_at',
  ],
  operations: [
    'id',
    'business_id',
    'operation_id',
    'actor_id',
    'command_type',
    'payload_hash',
    'committed_at',
    'result',
  ],
  audit_events: [
    'business_id',
    'id',
    'operation_id',
    'actor_id',
    'entity_kind',
    'entity_id',
    'entity_version',
    'action',
    'effective_at',
    'recorded_at',
    'event_hash',
  ],
});
export const financialOriginal = (kind: string) => kind === 'expense_receipt' || kind === 'supplier_document';
export function selectedColumns(source: string, columns: readonly string[]) {
  const table = source.split('.')[1]!;
  if (evidenceSources.has(table) && source === 'crest.' + table) return columns;
  if (
    Object.hasOwn(supportingDimensions, table) &&
    source === (table === 'audit_events' || table === 'operations' ? 'crest_private.' : 'crest.') + table
  )
    return supportingDimensions[table];
  return null;
}
