import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
export const ownerReturnReversalSignatures=Object.freeze([
 'crest_commands.read_fictional_owner_return_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid)',
 'crest_commands.reverse_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,date,text,jsonb,jsonb,jsonb,text,boolean)',
 'crest_commands.lookup_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)',
]);
export async function ownerReturnReversalsAvailable(query:Query){
 const result=await query("SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE x.grantee=0 AND x.privilege_type='EXECUTE')),false) AS result FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)",[ownerReturnReversalSignatures]);
 if(typeof result!=='boolean')throw Error('OWNER_RETURN_REVERSAL_CAPABILITY_REVIEW_REQUIRED');return result;
}
