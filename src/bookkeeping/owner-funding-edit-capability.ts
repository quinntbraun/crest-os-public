import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
export const ownerFundingEditSignatures=Object.freeze([
 'crest_commands.correct_fictional_contribution_to_owner_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)',
 'crest_commands.correct_fictional_owner_payable_to_contribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)',
 'crest_commands.lookup_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.lookup_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.retire_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
]);
export async function ownerFundingEditsAvailable(query:Query){
 const result=await query("SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE x.grantee=0 AND x.privilege_type='EXECUTE')),false) AS result FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)",[ownerFundingEditSignatures]);
 if(typeof result!=='boolean')throw Error('OWNER_FUNDING_EDIT_CAPABILITY_REVIEW_REQUIRED');return result;
}
