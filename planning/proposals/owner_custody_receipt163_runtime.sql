-- Held163 receipt runtime admission. No root registration or application route.
-- Bind only the exact registered151 body; later migrations preserve this routine.
RESET ROLE;
DO $pin$
DECLARE routine oid:=to_regprocedure('crest_commands.record_direct_fictional_custody_receipt_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb)');
BEGIN
 IF routine IS NULL OR NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=routine AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef AND p.prokind='f'
  AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND cardinality(p.proconfig)=2
  AND encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='46a9957d6da7871796d910770db203e056f9a2e4a7d2f0ce005c873733424c3e')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270522185000' AND name='fee_original_current')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
END $pin$;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.record_direct_fictional_custody_receipt_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb) FROM PUBLIC,crest_web,crest_export,crest_backup_reader;
GRANT EXECUTE ON FUNCTION crest_commands.record_direct_fictional_custody_receipt_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb) TO crest_finance_preview;
RESET ROLE;
