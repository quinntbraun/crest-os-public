import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=[
 'read_fictional_period_close_balance_reviews('+auth+',uuid,bigint)',
 'read_fictional_period_close_outstanding_inventory('+auth+',uuid,bigint)',
 'read_fictional_period_close_work_disclosures('+auth+',uuid,bigint)',
 'save_fictional_period_close_work_review('+auth+',uuid,uuid,jsonb)',
 'lookup_fictional_period_close_work_review('+auth+',uuid,uuid,uuid,uuid,text,uuid)',
 'retire_fictional_period_close_work_review('+auth+',uuid,uuid,uuid,uuid,text,uuid,text)',
 'read_fictional_period_close_work_review_history('+auth+',uuid,bigint,text,uuid,bigint)',
].map(name=>'crest_commands.'+name);
// Held routing only; a flag cannot fabricate missing or overprivileged routines.
export async function closeWorkReviewsAvailable(query:Query){
 const result=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof result!=='boolean')throw Error('CLOSE_WORK_REVIEW_CAPABILITY_REVIEW_REQUIRED');return result;
}
