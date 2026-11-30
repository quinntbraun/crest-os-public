import 'server-only';
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
const signatures=['read_fictional_period_close_cost_inventory_v3('+auth+',uuid,bigint)','read_fictional_supplier_draft_cancellation_states('+auth+',uuid[])','lock_fictional_supplier_draft_cancellation('+auth+',uuid)','lookup_fictional_supplier_draft_cancellation('+auth+',uuid,uuid,uuid,bigint)','cancel_fictional_supplier_bill_draft('+auth+',uuid,uuid,jsonb)','retire_fictional_supplier_draft_cancellation('+auth+',uuid,uuid,uuid,uuid,bigint,text)'].map(name=>'crest_commands.'+name);
export async function heldSupplierCancellationAvailable(query:(sql:string,args:unknown[])=>Promise<unknown>){
 const value=await query(`SELECT coalesce(bool_and(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole
 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')),false)
 AND EXISTS(SELECT FROM pg_proc p WHERE p.pronamespace=(SELECT oid FROM pg_namespace WHERE nspname='crest_private') AND p.proname='require_supplier_original_source_writable' AND p.pronargs=2 AND p.proargtypes[0]='uuid'::regtype AND p.proargtypes[1]='uuid'::regtype AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole) AS result
 FROM unnest($1::text[]) signature LEFT JOIN pg_proc p ON p.oid=to_regprocedure(signature)`,[signatures]);if(typeof value!=='boolean')throw Error('SUPPLIER_CANCEL_CAPABILITY_REQUIRED');return value;
}

export async function heldSupplierExpenseCancellationAvailable(query:(sql:string,args:unknown[])=>Promise<unknown>){
 const value=await query(`SELECT count(*)=2 AND coalesce(bool_and(p.prosecdef AND pg_get_userbyid(p.proowner)=required.owner_name
 AND has_function_privilege('crest_finance_account_owner',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_finance_preview',p.oid,'EXECUTE')
 AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')),false) AS result
 FROM (VALUES ('crest_commands','cancel_fictional_supplier_bill_duplicate_expense','crest_finance_account_owner',11),('crest_private','supplier_expense_cancellation_receipt','crest_finance_integrity_owner',2)) required(namespace,name,owner_name,argc)
 JOIN pg_namespace n ON n.nspname=required.namespace JOIN pg_proc p ON p.pronamespace=n.oid AND p.proname=required.name AND p.pronargs=required.argc
 WHERE (required.argc=11 AND oidvectortypes(p.proargtypes)='bytea, uuid, uuid, text, uuid, uuid, timestamp with time zone, uuid, uuid, uuid, jsonb')
 OR(required.argc=2 AND oidvectortypes(p.proargtypes)='uuid, uuid')`,[]);
 if(typeof value!=='boolean')throw Error('SUPPLIER_EXPENSE_CANCEL_CAPABILITY_REQUIRED');return value;
}
