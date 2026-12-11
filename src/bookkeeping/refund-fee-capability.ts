import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=[
 'attribute_fictional_embedded_fee('+auth+',uuid,uuid,jsonb)',
 'read_fictional_embedded_fee_sources('+auth+',uuid,uuid)',
 'read_fictional_transfer_fee_options('+auth+',date)',
 'record_fictional_refund_transfer_adjustment_with_fee('+auth+',uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,date,bigint,text,text,jsonb,jsonb,jsonb)',
].map(name=>'crest_commands.'+name);
// Held routing only; a flag cannot fabricate missing or overprivileged routines.
export async function refundFeesAvailable(query:Query){
 const result=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof result!=='boolean')throw Error('REFUND_FEE_CAPABILITY_REVIEW_REQUIRED');return result;
}
