import 'server-only';
export async function reportDownloadAccessAvailable(query:(sql:string,args:unknown[])=>Promise<unknown>){
 const result=await query(`SELECT current_user='crest_finance_preview' AND EXISTS(
 SELECT FROM pg_proc p WHERE p.oid=to_regprocedure('crest_commands.record_financial_report_download_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)')
 AND p.prokind='f' AND p.prosecdef AND p.proowner='crest_command_owner'::regrole
 AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']
 AND has_function_privilege(current_user,p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')
 AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) AS result`,[]);
 return result===true;
}
