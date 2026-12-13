import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=['record_fictional_owner_custody_fee('+auth+',uuid,uuid,jsonb)','lookup_fictional_owner_custody_fee_original('+auth+',uuid,uuid,uuid,uuid,uuid)','retire_fictional_owner_custody_fee_original('+auth+',uuid,uuid,uuid,uuid,uuid,text)','record_fictional_owner_mixed_fee('+auth+',uuid,uuid,jsonb)','lookup_fictional_owner_mixed_fee_original('+auth+',uuid,uuid,uuid,uuid,uuid)','retire_fictional_owner_mixed_fee_original('+auth+',uuid,uuid,uuid,uuid,uuid,text)'].map(name=>'crest_commands.'+name);
// The caller also checks the exact registered production build. A UI flag
// cannot fabricate missing routines or broaden their database permissions.
export async function ownerFundedFeesAvailable(query:Query){
 const result=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof result!=='boolean')throw Error('OWNER_FUNDED_FEE_CAPABILITY_REVIEW_REQUIRED');return result;
}
