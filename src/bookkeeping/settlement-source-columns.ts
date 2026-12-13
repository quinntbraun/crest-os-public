import { physicalHistoryInventory } from './physical-source-columns.ts';

export const settlementSources = Object.freeze([
  Object.freeze({
    source: 'crest.legacy_settlements',
    columns: Object.freeze(
      'id business_id operation_id created_by created_at customer_id cutover_id root_id part target_id event_id kind effective_on cents first_cent last_cent request review source_sha256'.split(
        ' ',
      ),
    ),
  }),
]);
export const settlementHistoryInventory = Object.freeze([...physicalHistoryInventory, ...settlementSources]);
// Required traversal order for both database replay and the portable stream.
// Only referenced rows are retained, even when the ledger spans many files.
export const settlementOrder = Object.freeze([
  'crest.legacy_settlements',
  'crest.money_channel_versions',
  'crest.opening_cutovers',
  'crest_private.audit_events',
  'crest_private.operations',
  'crest.customers',
  'crest.accounts',
  'crest.account_versions',
  'crest.account_mapping_versions',
  'crest.accounting_periods',
  'crest.accounting_period_locks',
  'crest.tax_payable_mapping_versions',
  'crest.atomic_finance_groups',
  'crest.financial_events',
  'crest.receivable_items',
  'crest.journal_entries',
  'crest.journal_lines',
  'crest.money_movements',
  'crest.external_money_evidence',
  'crest.funding_origins',
  'crest.funding_partitions',
  'crest.customer_fund_lots',
  'crest.fund_lot_range_consumptions',
  'crest.opening_funds_origins',
  'crest.opening_receivable_origins',
  'crest.fee_components',
]);
