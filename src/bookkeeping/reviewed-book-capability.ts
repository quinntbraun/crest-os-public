import {statementCsv184History} from '../tooling/statement-csv184-identity.ts';
import {settlementClose183History} from '../tooling/settlement-close183-identity.ts';
import { physicalMoney182History } from '../tooling/physical-money182-identity.ts';
import 'server-only';
import { reviewedBooks181History } from '../tooling/reviewed-books181-identity.ts';
import { clearingCapabilitySql } from './clearing-capability.ts';

// Pin every plan builder and the downstream settlement procedures together.
// The base inventory checks both definer mode and effective execution grants.
export const bookCapabilitySql = clearingCapabilitySql.replace(
  "p.proname LIKE '%clearing%177'",
  `p.proname LIKE '%clearing%177' OR p.proname LIKE '%book%181' OR p.proname IN (
 'check_register181','owner_money_directory_v2','read_fictional_period_close_suspense_inventory','verify_same_day_expense','verify_supplier_payables_report','verify_report_expenses179',
 'verify_owner_actual_return_report_sources','verify_supplier_payable_capacity','supplier_payable_settlement_deltas',
 'supplier_payable_capacity_context','owner_obligation_original_mapping','unclassified_report_context176',
 'read_fictional_period_close_balance_controls_v6','fictional_journal_body_v21','fixed_finance_mapping_matches',
 'opening_channel_approved','money_channel_account_matches','lock_mutation_authority','require_open_accounting_period',
 'expense_posting_mapping','unclassified_document','business_transfer_text','unclassified_uuid','owner_book177','owner_positions177')`,
);
export const bookFingerprint181 = '474f44c6453de207835296eb1e7b4f5f0bec070ff27e5c1a523de3d8db81c180';

export const physicalCapabilitySql = bookCapabilitySql.replace(
  "p.proname LIKE '%book%181'",
  `p.proname LIKE '%book%181' OR p.proname LIKE '%182' OR p.proname IN (
 'verify_direct_receipt_without_fee','read_direct_fictional_receipt_options','record_direct_fictional_receipt_with_tip',
 'record_fictional_collection_failure','verify_fictional_collection_failure','read_fictional_collection_failure_options',
 'verify_business_transfer','verify_business_transfer_history','read_fictional_business_transfer_options',
 'record_fictional_business_transfer','lookup_fictional_business_transfer_original','business_transfer_receipt',
 'verify_fictional_refund_transfer_adjustment','read_fictional_refund_transfer_options',
 'record_fictional_service_refund','verify_fictional_service_refund','read_fictional_service_refund_options',
 'record_fictional_tip_return','verify_fictional_tip_return','read_fictional_tip_return_options',
 'record_fictional_excess_return','verify_fictional_excess_return','read_fictional_excess_return_options',
 'record_fictional_opening_excess_return','read_fictional_opening_excess_return_options',
 'owner_funding_mapping','verify_owner_custody_same_day_expense','verify_owner_custody_sources','posted_expense_snapshot',
 'record_fictional_refund_transfer_adjustment_with_fee','read_fictional_supplier_settlement_options',
 'settle_fictional_supplier_payable','verify_supplier_payable_settlement','verify_dedicated_same_day_expense',
 'verify_unmixed_custody_same_day_expense','verify_mixed_owner_expense','owner_custody_receipt_channel',
 'read_fictional_same_day_expense_options','post_fictional_same_day_expense','post_fictional_custody_same_day_expense',
 'post_fictional_mixed_owner_expense','lookup_fictional_same_day_expense','retire_fictional_same_day_expense',
 'save_fictional_period_close_physical_count_v167','check_period_close_physical_count')`,
);
export const physicalFingerprint182 = 'c5725f00d5c1546f09a118d0c1962374c6f7d2a12bba94bcfe73a368efd28f6f';

export const settlementCapabilitySql = physicalCapabilitySql.replace(
 "p.proname LIKE '%182'",
 `p.proname LIKE '%182' OR p.proname LIKE '%183' OR p.proname IN (
 'read_fictional_period_close_sources_v168','read_fictional_period_close_cost_inventory','read_fictional_period_close_balance_controls_v6',
 'verify_finance_posting_rows','verify_finance_event_posting','verify_fictional_unapplication_row','verify_direct_receipt_rows',
 'customer_fund_lot_origin','receivable_origin','receivable_posted_deltas','owner_charge_events180','owner_charges180',
 'read_fictional_customer_funds_v157','read_fictional_receivable_aging_v157','read_fictional_receivable_funds_application_options',
 'fictional_fund_application_receipt','verify_fictional_fund_application','verify_fictional_tip_realization',
 'attribute_fictional_embedded_fee','require_posted_fee_identity','verify_fee_component')`,
);
export const settlementFingerprint183 = '088331db0aaba991c9ecec744ae296cf3a265dd6f3dfc8e406ecb47cf5c5009f';
export const csvCapabilitySql = settlementCapabilitySql.replace(
  "p.proname LIKE '%183'",
  "p.proname LIKE '%183' OR p.proname LIKE '%184' OR p.proname IN ('stage_fictional_statement_import','lookup_fictional_statement_import','verify_statement_import_rows')",
);
export const csvFingerprint184 = 'cdb0cef8329a8cc635cc7df044ccc0ae4f8621d3102e842be0be5d2dbfb0b5d9';
type Query = (sql: string, args: unknown[]) => Promise<unknown>;
export async function reviewedBooksAvailable(query: Query, physicalOnly = false,settlementOnly = false, csvOnly = false) {
  const roster = await query(
    'SELECT crest_commands.read_unclassified_outflow_runtime_history() AS result',
    [],
  );
  if (!Array.isArray(roster)) return false;
  if (statementCsv184History(roster))return (await query(csvCapabilitySql,[]))===csvFingerprint184;
  if(csvOnly)return false;
  if (settlementClose183History(roster))return (await query(settlementCapabilitySql,[]))===settlementFingerprint183;
  if(settlementOnly)return false;
  if (physicalMoney182History(roster)) return (await query(physicalCapabilitySql, [])) === physicalFingerprint182;
  return !physicalOnly && reviewedBooks181History(roster) && (await query(bookCapabilitySql, [])) === bookFingerprint181;
}
