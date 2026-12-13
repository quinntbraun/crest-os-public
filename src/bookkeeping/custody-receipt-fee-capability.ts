import 'server-only';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=[
 'read_fictional_owner_custody_receipt_fee_options('+auth+',uuid,date)',
 'record_direct_fictional_custody_receipt_with_fee('+auth+',uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb)',
 'attribute_fictional_embedded_fee('+auth+',uuid,uuid,jsonb)',
 'read_fictional_embedded_fee_sources('+auth+',uuid,uuid)',
 'lookup_direct_fictional_receipt('+auth+',uuid,uuid,uuid)',
 'retire_direct_fictional_receipt('+auth+',uuid,uuid,uuid,uuid,text)',
].map(name=>'crest_commands.'+name);
export async function custodyReceiptFeesAvailable(query:Query){
 const result=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof result!=='boolean')throw Error('CUSTODY_RECEIPT_FEE_CAPABILITY_REQUIRED');return result;
}
