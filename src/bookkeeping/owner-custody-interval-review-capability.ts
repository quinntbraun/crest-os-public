import 'server-only';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=[
 'record_fictional_owner_custody_interval_review('+auth+',uuid,jsonb)',
 'lookup_fictional_owner_custody_interval_review('+auth+',uuid,uuid,uuid)',
 'read_fictional_owner_custody_interval_review_status('+auth+',uuid)',
 'lookup_fictional_owner_custody_interval_review_current('+auth+',uuid,uuid,uuid)',
 'retire_fictional_owner_custody_interval_review('+auth+',uuid,uuid,uuid,uuid,text)',
 'read_fictional_owner_custody_interval_alias_inventory('+auth+',uuid,date,date)',
].map(name=>'crest_commands.'+name);
export async function custodyIntervalReviewsAvailable(query:Query){
 const value=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prokind='f' AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND cardinality(p.proconfig)=2
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof value!=='boolean')throw Error('CUSTODY_INTERVAL_REVIEW_CAPABILITY_REQUIRED');return value;
}
