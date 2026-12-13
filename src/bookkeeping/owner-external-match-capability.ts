import 'server-only';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
export const ownerExternalMatchSignatures=Object.freeze([
 'save_fictional_owner_external_match('+authority+',uuid,jsonb)',
 'release_fictional_owner_external_match('+authority+',uuid,jsonb)',
 'lookup_fictional_owner_external_match('+authority+',uuid,uuid,uuid,uuid,text)',
 'retire_fictional_owner_external_match('+authority+',uuid,uuid,uuid,uuid,text,text)',
 'read_fictional_owner_external_match_workspace('+authority+',uuid,date,date)',
 'read_fictional_owner_external_match_history('+authority+',uuid,bigint)',
].map(signature=>'crest_commands.'+signature));
export async function ownerExternalMatchAvailable(query:Query){
 const result=await query("SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE x.grantee=0 AND x.privilege_type='EXECUTE')),false) AS result FROM unnest($1::text[]) signature LEFT JOIN pg_proc p ON p.oid=to_regprocedure(signature)",[ownerExternalMatchSignatures]);
 if(typeof result!=='boolean')throw Error('OWNER_EXTERNAL_MATCH_CAPABILITY_REQUIRED');return result;
}
