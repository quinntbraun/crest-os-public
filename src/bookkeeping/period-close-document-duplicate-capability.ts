import 'server-only';
// Read-only owned-test source negotiation. Normal166 has no such command.
export async function heldDocumentDuplicatesAvailable(query:(sql:string,args:unknown[])=>Promise<unknown>){
 const value=await query(`SELECT EXISTS(SELECT FROM pg_catalog.pg_proc p WHERE p.oid=to_regprocedure($1)
 AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')) AS result`,['crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)']);
 if(typeof value!=='boolean')throw Error('CLOSE_DOCUMENT_DUPLICATE_CAPABILITY_REQUIRED');return value;
}
