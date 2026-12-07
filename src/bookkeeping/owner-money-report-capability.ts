import 'server-only';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const base='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
export const ownerMoneyReportSignatures=[
 'read_fictional_trial_balance_v14('+base+',date)',
 'read_fictional_recorded_income_statement_v5('+base+',date,date)',
 'read_fictional_journal_v19('+base+',date,uuid,uuid,integer,text)',
 'read_fictional_receivable_aging_with_owner_money('+base+',date)',
 'read_fictional_customer_funds_with_owner_money('+base+',date)',
 'read_fictional_period_close_balance_controls_v4('+base+',uuid,bigint)',
 'save_fictional_period_close_physical_count_with_owner_money('+base+',uuid,uuid,bigint,jsonb)',
 'read_fictional_period_close_physical_counts_with_owner_money('+base+',uuid,bigint)',
 'read_fictional_period_close_physical_count_history_with_owner_money('+base+',uuid,bigint,uuid,bigint,integer)',
 'save_fictional_period_close_work_review_with_owner_money('+base+',uuid,uuid,jsonb)',
 'read_fictional_period_close_work_review_history_with_owner_money('+base+',uuid,bigint,text,uuid,bigint)',
 'read_fictional_period_close_balance_reviews_with_owner_money('+base+',uuid,bigint)',
].map(name=>'crest_commands.'+name);
export async function canReadOwnerMoneyReports(query:Query){
 const result=await query("SELECT bool_and(to_regprocedure(signature) IS NOT NULL AND has_function_privilege(current_user,to_regprocedure(signature),'EXECUTE')) AS result FROM unnest($1::text[]) signature",[ownerMoneyReportSignatures]);
 return result===true;
}
