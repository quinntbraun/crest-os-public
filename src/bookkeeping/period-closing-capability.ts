import 'server-only';
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
const signatures=[
 'read_fictional_period_close_sources_v168('+auth+',uuid,bigint)',
 'lock_fictional_period_closing_save_v168('+auth+',uuid)',
 'lookup_fictional_period_closing_current_v168('+auth+',uuid,uuid,uuid)',
 'close_fictional_accounting_period_v168('+auth+',uuid,jsonb,jsonb)',
 'retire_fictional_period_closing_v168('+auth+',uuid,uuid,uuid,uuid,text)'
].map(name=>'crest_commands.'+name);
export async function periodClosingAvailable(query:(sql:string,args:unknown[])=>Promise<unknown>){
 const result=await query(`SELECT count(*)=5 AND coalesce(bool_and(p.prokind='f' AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')),false) AS result FROM unnest($1::text[]) signature JOIN pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof result!=='boolean')throw Error('PERIOD_CLOSING_CAPABILITY_REQUIRED');return result;
}
