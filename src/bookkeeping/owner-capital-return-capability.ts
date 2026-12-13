import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
export const ownerCapitalReturnSignatures=Object.freeze([
 'crest_commands.return_fictional_owner_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb)',
 'crest_commands.lookup_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)',
]);
export async function ownerCapitalReturnsAvailable(query:Query){
 const result=await query("SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE x.grantee=0 AND x.privilege_type='EXECUTE')),false) AS result FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)",[ownerCapitalReturnSignatures]);
 if(typeof result!=='boolean')throw Error('OWNER_CAPITAL_RETURN_CAPABILITY_REVIEW_REQUIRED');return result;
}
