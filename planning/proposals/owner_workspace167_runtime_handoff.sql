-- Normal167 dispatch correction: the outer supplier command owns internal expense cancellation.
RESET ROLE;
DO $workspace167_internal_dispatch$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.record_posted_finance_export_access_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_WORKSPACE167_RUNTIME_HANDOFF_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=to_regprocedure('crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)') AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_WORKSPACE167_INTERNAL_CANCEL_SCOPE_REQUIRED';END IF;
END $workspace167_internal_dispatch$;
REVOKE EXECUTE ON FUNCTION crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM crest_finance_preview;
DO $workspace167_internal_dispatch_verified$ BEGIN
 IF has_function_privilege('crest_finance_preview','crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','EXECUTE') OR NOT has_function_privilege('crest_finance_account_owner','crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','EXECUTE') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_WORKSPACE167_INTERNAL_CANCEL_BOUNDARY_REQUIRED';END IF;
END $workspace167_internal_dispatch_verified$;
