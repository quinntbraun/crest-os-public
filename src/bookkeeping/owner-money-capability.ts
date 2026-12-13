import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
export async function ownerMoneyAvailable(query:Query){
 const result=await query("SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE x.grantee=0 AND x.privilege_type='EXECUTE')),false) AS result FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)",[['crest_commands.read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)','crest_commands.read_fictional_owner_money_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint)','crest_commands.read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)']]);
 if(typeof result!=='boolean')throw Error('OWNER_MONEY_CAPABILITY_REVIEW_REQUIRED');return result;
}
