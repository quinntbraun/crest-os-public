import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=[
 'read_fictional_trial_balance_v13('+auth+',date)',
 'read_fictional_recorded_income_statement_v4('+auth+',date,date)',
 'read_fictional_journal_v18('+auth+',date,uuid,uuid,integer,text)',
 'read_fictional_receivable_aging_with_fees('+auth+',date)',
 'read_fictional_customer_funds_with_fees('+auth+',date)',
].map(name=>'crest_commands.'+name);
// A configured flag cannot invent missing or publicly executable readers.
export async function feeReportsAvailable(query:Query){
 const result=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof result!=='boolean')throw Error('FEE_REPORT_CAPABILITY_REVIEW_REQUIRED');return result;
}
