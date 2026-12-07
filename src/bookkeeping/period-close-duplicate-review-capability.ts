import 'server-only';
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=[
 'read_fictional_period_close_cost_inventory_v2('+auth+',uuid,bigint)',
 'read_fictional_period_close_cost_duplicates('+auth+',uuid,bigint)',
 'read_fictional_period_close_cost_duplicate_groups('+auth+',uuid,bigint)',
 'read_fictional_period_close_suspense_inventory('+auth+',uuid,bigint)',
 'read_fictional_close_cost_reviews('+auth+',uuid,bigint)',
 'read_fictional_close_duplicate_reviews('+auth+',uuid,bigint)',
 'lock_fictional_close_duplicate_review_save('+auth+',uuid)',
 'save_fictional_close_duplicate_review('+auth+',uuid,uuid,jsonb)',
 'lookup_fictional_close_duplicate_review('+auth+',uuid,uuid,uuid,uuid)',
 'retire_fictional_close_duplicate_review('+auth+',uuid,uuid,uuid,uuid,uuid,text)',
].map(name=>'crest_commands.'+name);
// Explicit owned-test routing only; this is not a registered release capability.
export async function heldDuplicateReviewsAvailable(query:(sql:string,args:unknown[])=>Promise<unknown>){
 const value=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof value!=='boolean')throw Error('CLOSE_DUPLICATE_CAPABILITY_REQUIRED');return value;
}
