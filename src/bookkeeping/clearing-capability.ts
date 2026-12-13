import {statementCsv184History} from '../tooling/statement-csv184-identity.ts';
import {settlementClose183History} from '../tooling/settlement-close183-identity.ts';
import {physicalMoney182History} from '../tooling/physical-money182-identity.ts';
import {reviewedBooks181History} from '../tooling/reviewed-books181-identity.ts';
import {fieldService180History} from '../tooling/field-service180-identity.ts';
import {checkedReports179History} from '../tooling/checked-reports179-identity.ts';
import {operations178History} from '../tooling/operations178-identity.ts';
import 'server-only';
import {ownerOperations177History} from '../tooling/owner-operations177-identity.ts';

type Query=(sql:string,args:unknown[])=>Promise<unknown>;

// Pin both sides of the boundary. No dynamic SQL or user-supplied routine
// names. Role names and argument types are stable across independent restores.
export const clearingCapabilitySql = `
  WITH procedures AS (
    SELECT n.nspname,p.proname,p.proargtypes::text AS arguments,
      jsonb_build_array(n.nspname,p.proname,oidvectortypes(p.proargtypes),
        pg_get_userbyid(p.proowner),p.prokind,p.prosecdef,p.provolatile,p.proconfig,
        format_type(p.prorettype,NULL),p.proretset,
        encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
        (SELECT jsonb_agg(jsonb_build_array(CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END,
             a.privilege_type,a.is_grantable) ORDER BY pg_get_userbyid(a.grantee) COLLATE "C",a.privilege_type)
          FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a),
        has_function_privilege('crest_finance_preview',p.oid,'EXECUTE'),
        has_function_privilege('crest_web',p.oid,'EXECUTE'),
        has_function_privilege('crest_export',p.oid,'EXECUTE'),
        has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')) AS definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname IN ('crest_commands','crest_private') AND
      (p.proname LIKE '%clearing%177' OR p.proname LIKE '%unclassified_inflow%' OR p.proname IN (
        'embedded_fee_line','read_fictional_period_close_sources_v168','unclassified_outflow_historical_context',
        'unclassified_resolution_history_v7','verify_unclassified_resolution_event','verify_finance_event_posting',
        'customer_fund_lot_origin','verify_fictional_unapplication_row','canonical_fixed_finance_mapping_matches',
        'identified_ancestor177','applied_funds177','available_application177','verify_fictional_unapplication',
        'fictional_unapplication_receipt','verify_paired_invoice_credit_release','receivable_posted_deltas',
        'unapply_fictional_payment_allocation','credit_fictional_paid_invoice_line','list_fictional_invoice_payment_allocations',
        'read_fictional_allocation_unapplication_options','read_fictional_paired_invoice_credit_options',
        'collection_failure_component_source','reject_failed_allocation_unapplication','read_fictional_collection_failure_options',
        'fictional_fund_application_receipt','verify_fictional_fund_application',
        'customer_refund_capacity177','unused_payment177','opening_fund_refund_remaining','fictional_tip_realization_receipt',
        'read_fictional_opening_excess_return_options','record_fictional_opening_excess_return',
        'read_fictional_service_refund_options','record_fictional_service_refund','verify_fictional_service_refund',
        'list_fictional_service_refund_credits',
        'read_fictional_tip_return_options','record_fictional_tip_return','verify_fictional_tip_return',
        'verify_fictional_tip_realization','realize_fictional_held_tip','read_fictional_held_tip_options',
        'read_fictional_excess_return_options','record_fictional_excess_return','verify_fictional_excess_return',
        'fictional_excess_return_receipt','verify_owner_funding_row','owner_contribution_original_mapping',
        'verify_owner_contribution_movements','verify_business_transfer_principal','business_transfer_receipt',
        'record_fictional_business_transfer','read_fictional_business_transfer_directory',
        'read_business_transfer_history_before_adjustments','unclassified_transfer_capacity_context',
        'transfer_transit_source_components','transfer_transit_ledger_components'))
  )
  SELECT CASE WHEN current_user='crest_finance_preview' THEN
    encode(sha256(convert_to(jsonb_agg(definition ORDER BY nspname COLLATE "C",proname COLLATE "C",arguments COLLATE "C")::text,'UTF8')),'hex')
  END AS result FROM procedures
`;

// Derived on an isolated installation of the registered schema.
const priorProfile='221037f60a77d133b6d273b28d2f183cd9590329963b9617f482181acad9148b';

export async function clearingAvailable(query:Query) {
  const roster=await query('SELECT crest_commands.read_unclassified_outflow_runtime_history() AS result',[]);
  if(!Array.isArray(roster))return false;
  const profile=statementCsv184History(roster)?'2d03afd5f37f814779f43411dfce7622bec9621c66fdcf6801241cf1f3a0fefc':settlementClose183History(roster)?'2d03afd5f37f814779f43411dfce7622bec9621c66fdcf6801241cf1f3a0fefc':physicalMoney182History(roster)?'969638ebc673d977b884c90291a88f5f862bb71b8e23d892e486f842e3bc3450':reviewedBooks181History(roster)?'72bdcfd8480eec1b1a0532ddf416b52d1eb5bdfbe41fd3bf3f96a8e36b18eaef':
   (operations178History(roster)||checkedReports179History(roster)||fieldService180History(roster))?'1c7179d5e220a043e4049e60cc7d4837a6d18195143c4d053506ce5ad7b3963a':
    ownerOperations177History(roster)?priorProfile:null;
  return profile!==null&&await query(clearingCapabilitySql,[])===profile;
}
