import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const prefix='crest_commands.';
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const routines=[
 'read_fictional_period_close_workflow_inventory('+auth+',uuid,bigint)',
 'read_fictional_period_close_reconciliation_inventory('+auth+',uuid,bigint)',
 'read_fictional_period_close_balance_controls('+auth+',uuid,bigint)',
 'save_fictional_period_close_physical_count('+auth+',uuid,uuid,bigint,jsonb)',
 'lookup_fictional_period_close_physical_count('+auth+',uuid,uuid,uuid)',
 'retire_fictional_period_close_physical_count('+auth+',uuid,uuid,uuid,uuid,uuid,text)',
 'read_fictional_period_close_physical_counts('+auth+',uuid,bigint)',
 'read_fictional_period_close_physical_count_history('+auth+',uuid,bigint,uuid,bigint,integer)',
].map(name=>prefix+name);
// Explicit test-only routing until a full registered migration/export/recovery
// cohort is adopted. Missing functions or excess public/web/export access refuse.
export async function periodCloseControlsAvailable(query:Query,feeReports=false){
 const value=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[feeReports?routines.map(signature=>signature.replace('read_fictional_period_close_balance_controls(', 'read_fictional_period_close_balance_controls_v3(').replace('save_fictional_period_close_physical_count(', 'save_fictional_period_close_physical_count_with_fees(').replace('read_fictional_period_close_physical_counts(', 'read_fictional_period_close_physical_counts_with_fees(').replace('read_fictional_period_close_physical_count_history(', 'read_fictional_period_close_physical_count_history_with_fees(')).concat('crest_commands.read_fictional_trial_balance_v13('+auth+',date)'):routines]);
 if(typeof value!=='boolean')throw Error('PERIOD_CLOSE_CAPABILITY_REVIEW_REQUIRED');return value;
}
