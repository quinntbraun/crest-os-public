import { reviewedHistoryInventory } from './book-source-columns.ts';

export const physicalSources = Object.freeze([
  Object.freeze({
    source: 'crest.deposit_check_items',
    columns: Object.freeze('business_id leg_id sequence payment_id opening_component_id'.split(' ')),
  }),
]);
export const physicalHistoryInventory = Object.freeze([...reviewedHistoryInventory, ...physicalSources]);

// Restrict the streaming proof to physical postings before the audit log
// and million-line ledger are read. Older volume orders stay unchanged.
export const physicalFirst = Object.freeze([
  'crest.deposit_check_items',
  'crest.money_channel_versions',
  'crest.business_money_transfers',
  'crest.business_transfer_legs',
  'crest.payments',
  'crest.collection_failures',
  'crest.opening_cutovers',
  'crest.opening_posted_components',
]);
export const physicalOrder = Object.freeze([
  ...physicalFirst,
  'crest_private.audit_events',
  'crest_private.operations',
  'crest.accounts',
  'crest.atomic_finance_groups',
  'crest.financial_events',
  'crest.journal_entries',
  'crest.journal_lines',
  'crest.money_movements',
  'crest.external_money_evidence',
  'crest.customer_fund_lots',
  'crest.collection_failure_components',
]);
