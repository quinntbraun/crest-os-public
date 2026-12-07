import 'server-only';
import {unclassifiedResolutionReferencesAvailable} from './unclassified-resolution-reference-capability.ts';
import {unclassifiedReportRoutineIdentities} from './unclassified-report-identity.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;

export async function unclassifiedReportsAvailable(query:Query):Promise<boolean>{
 if(!await unclassifiedResolutionReferencesAvailable(query))return false;
 const result=await query(`SELECT current_user='crest_finance_preview' AND
 (SELECT count(*)=6 AND coalesce(bool_and(p.prokind='f' AND p.prorettype='jsonb'::regtype
  AND n.nspname=expected.schema AND owner.rolname=expected.owner AND p.prosecdef=expected."securityDefiner"
  AND p.provolatile::text=expected.volatility
  AND p.proconfig=ARRAY(SELECT jsonb_array_elements_text(expected.settings))
  AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=expected."sourceSha256"
  AND has_function_privilege('crest_finance_account_owner',p.oid,'EXECUTE')
  AND has_function_privilege(current_user,p.oid,'EXECUTE')=expected."executePreview"
  AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
  AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')
  AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')
  AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')),false)
 FROM jsonb_to_recordset($1::jsonb) expected(signature text,name text,schema text,owner text,"securityDefiner" boolean,"executePreview" boolean,volatility text,settings jsonb,"sourceSha256" text)
 JOIN pg_proc p ON p.proname=expected.name
  AND p.proargtypes::text=array_to_string(ARRAY(SELECT to_regtype(trim(arg))::oid FROM unnest(string_to_array(split_part(split_part(expected.signature,'(',2),')',1),',')) arg WHERE arg<>''),' ')
 JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles owner ON owner.oid=p.proowner) AS result`,[JSON.stringify(unclassifiedReportRoutineIdentities)]);
 if(typeof result!=='boolean')throw Error('UNCLASSIFIED_REPORT_CAPABILITY_REQUIRED');
 return result;
}
