import 'server-only';
import {unclassifiedResolutionReferencesAvailable} from './unclassified-resolution-reference-capability.ts';
import {unclassifiedResolutionSource176Identity} from './unclassified-resolution-source-identity.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
export async function unclassifiedResolutionSourcesAvailable(query:Query){
 if(!await unclassifiedResolutionReferencesAvailable(query))return false;
 const result=await query(`SELECT current_user='crest_finance_preview' AND
 (SELECT count(*)=1 AND coalesce(bool_and(p.prokind='f' AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
  AND p.prorettype='jsonb'::regtype AND p.provolatile='v'
  AND p.proconfig=ARRAY['search_path=pg_catalog, pg_temp','row_security=on']
  AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=$2
  AND has_function_privilege(current_user,p.oid,'EXECUTE')
  AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
  AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')
  AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')
  AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')),false)
 FROM pg_proc p WHERE p.oid=to_regprocedure($1::text))
 AND NOT has_function_privilege(current_user,'crest_commands.read_fictional_supplier_payable_capacity(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)','EXECUTE')
 AND NOT has_function_privilege(current_user,'crest_commands.read_fictional_capital_recognition_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)','EXECUTE') AS result`,[unclassifiedResolutionSource176Identity.signature,unclassifiedResolutionSource176Identity.sourceSha256]);
 if(typeof result!=='boolean')throw Error('UNCLASSIFIED_RESOLUTION_SOURCE_CAPABILITY_REQUIRED');return result;
}
