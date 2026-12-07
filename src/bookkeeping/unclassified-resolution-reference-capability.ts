import 'server-only';
import {resolutionReference176History} from '../tooling/resolution-reference176-identity.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
export const unclassifiedResolutionReferenceSignatures=Object.freeze([
 'crest_commands.lookup_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid,text)',
 'crest_commands.lookup_capital_recognition_reference176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_capital_recognition_reference176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.read_unclassified_resolution_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date)'
]);
export async function unclassifiedResolutionReferenceRights(query:Query){
 const result=await query(`SELECT current_user='crest_finance_preview' AND
 (SELECT count(*)=5 AND coalesce(bool_and(p.prokind='f' AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND has_function_privilege(current_user,p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')
 AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')),false)
 FROM unnest($1::text[]) signature JOIN pg_proc p ON p.oid=to_regprocedure(signature)) AS result`,[unclassifiedResolutionReferenceSignatures]);
 if(typeof result!=='boolean')throw Error('UNCLASSIFIED_RESOLUTION_REFERENCE_CAPABILITY_REQUIRED');return result;
}
export async function unclassifiedResolutionReferencesAvailable(query:Query){
 if(!await unclassifiedResolutionReferenceRights(query))return false;
 const history=await query('SELECT crest_commands.read_unclassified_outflow_runtime_history() AS result',[]);
 if(!Array.isArray(history))throw Error('UNCLASSIFIED_RESOLUTION_REFERENCE_CAPABILITY_REQUIRED');return resolutionReference176History(history);
}
