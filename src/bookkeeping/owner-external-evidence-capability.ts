import 'server-only';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
export const ownerExternalEvidenceSignatures=Object.freeze([
 'crest_commands.save_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.read_fictional_owner_external_evidence_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid)',
 'crest_commands.read_fictional_owner_external_evidence_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
]);
export async function ownerExternalEvidenceAvailable(query:Query){
 const result=await query("SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x WHERE x.grantee=0 AND x.privilege_type='EXECUTE')),false) AS result FROM unnest($1::text[]) signature LEFT JOIN pg_proc p ON p.oid=to_regprocedure(signature)",[ownerExternalEvidenceSignatures]);
 if(typeof result!=='boolean')throw Error('OWNER_EXTERNAL_EVIDENCE_CAPABILITY_REVIEW_REQUIRED');return result;
}
