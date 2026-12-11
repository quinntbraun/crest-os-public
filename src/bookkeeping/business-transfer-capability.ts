import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=[
 'record_fictional_business_transfer('+auth+',uuid,uuid,jsonb)',
 'lookup_fictional_business_transfer_original('+auth+',uuid,uuid,uuid,uuid,uuid)',
 'retire_fictional_business_transfer_original('+auth+',uuid,uuid,uuid,uuid,uuid,text)',
 'read_fictional_business_transfer_history('+auth+',uuid)',
 'read_fictional_business_transfer_options('+auth+',date)',
 'read_fictional_business_transfer_directory('+auth+',text,bigint)',
].map(name=>'crest_commands.'+name);
// Held routing only; a flag cannot fabricate missing or overprivileged routines.
export async function businessTransferControlsAvailable(query:Query){
 const result=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof result!=='boolean')throw Error('BUSINESS_TRANSFER_CAPABILITY_REVIEW_REQUIRED');return result;
}
