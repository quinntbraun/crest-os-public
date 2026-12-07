import 'server-only';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
export const ownerActualReturnSignatures=Object.freeze([
  "crest_commands.record_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)",
  "crest_commands.lookup_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)",
  "crest_commands.retire_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)",
  "crest_commands.read_fictional_trial_balance_v15(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)",
  "crest_commands.read_fictional_recorded_income_statement_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date)",
  "crest_commands.read_fictional_journal_v20(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text)",
  "crest_commands.read_fictional_receivable_aging_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)",
  "crest_commands.read_fictional_customer_funds_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)",
  "crest_commands.read_fictional_period_close_balance_controls_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)",
  "crest_commands.save_fictional_period_close_physical_count_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb)",
  "crest_commands.read_fictional_period_close_physical_counts_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)",
  "crest_commands.read_fictional_period_close_physical_count_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer)",
  "crest_commands.save_fictional_period_close_work_review_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)",
  "crest_commands.read_fictional_period_close_work_review_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint)",
  "crest_commands.read_fictional_period_close_balance_reviews_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)",
  "crest_commands.read_fictional_owner_money_directory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)",
  "crest_commands.read_fictional_owner_money_history_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint)"
]);
export async function ownerActualReturnsAvailable(query:Query){
 const result=await query("SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE x.grantee=0 AND x.privilege_type='EXECUTE')),false) AS result FROM unnest($1::text[]) signature LEFT JOIN pg_proc p ON p.oid=to_regprocedure(signature)",[ownerActualReturnSignatures]);
 if(typeof result!=='boolean')throw Error('OWNER_ACTUAL_RETURN_CAPABILITY_REVIEW_REQUIRED');return result;
}
