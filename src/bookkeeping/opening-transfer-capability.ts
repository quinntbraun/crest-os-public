import 'server-only';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=[
 'record_fictional_opening_transfer_settlement('+auth+',uuid,uuid,jsonb)',
 'lookup_fictional_opening_transfer_original('+auth+',uuid,uuid,uuid,uuid,uuid)',
 'retire_fictional_opening_transfer_original('+auth+',uuid,uuid,uuid,uuid,uuid,text)',
 'read_fictional_opening_transfer_lots('+auth+',text,bigint)',
 'read_fictional_opening_transfer_history('+auth+',uuid,bigint)',
 'read_fictional_business_transfer_options('+auth+',date)',
].map(name=>'crest_commands.'+name);
export async function openingTransferControlsAvailable(query:Query){
 const result=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']::text[] AND cardinality(p.proconfig)=2
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')),false) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_catalog.pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);
 if(typeof result!=='boolean')throw Error('OPENING_TRANSFER_CAPABILITY_REVIEW_REQUIRED');return result;
}
