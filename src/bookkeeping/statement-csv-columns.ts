import { settlementHistoryInventory } from './settlement-source-columns.ts';

export const statementCsvSources = Object.freeze([
  Object.freeze({
    source: 'crest.statement_csv_batches',
    columns: Object.freeze('id business_id account_id operation_id provider mapping review_sha256 content_sha256'.split(' ')),
  }),
  Object.freeze({
    source: 'crest.statement_csv_entries',
    columns: Object.freeze('id business_id statement_id account_id source_row provider external_id entry_state statement_on signed_cents repeat_of decision prior_statement_id prior_id'.split(' ')),
  }),
]);
export const csvHistoryInventory = Object.freeze([...settlementHistoryInventory, ...statementCsvSources]);
