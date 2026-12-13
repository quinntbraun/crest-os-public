-- Normal167 runtime/source handoff candidate. Apply only after exact accepted core.
RESET ROLE;
DO $handoff_base$ DECLARE signature text; BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_private.business_source_dictionary_ordered_reopening167()') IS NULL OR (SELECT count(*) FROM crest_private.business_source_dictionary_ordered_reopening167())<>220 OR to_regprocedure('crest_commands.business_source_page_v25(uuid,text,text,text[],integer)') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_WORKSPACE167_HANDOFF_BASE_REQUIRED';END IF;
 FOREACH signature IN ARRAY ARRAY[
'crest_commands.read_fictional_owner_custody_cutover_boundary(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.read_fictional_owner_custody_initial_interval_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)',
'crest_commands.record_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
'crest_commands.read_fictional_owner_custody_initial_review_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_owner_custody_initial_review_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
'crest_commands.retire_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)',
'crest_commands.lock_fictional_owner_custody_initial_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.read_fictional_period_close_cost_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.lock_fictional_close_cost_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid)',
'crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.retire_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid,text)',
'crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.lock_fictional_close_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)',
'crest_commands.save_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.retire_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
'crest_commands.read_fictional_close_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.lock_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint)',
'crest_commands.cancel_fictional_supplier_bill_draft(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.retire_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text)',
'crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_supplier_draft_cancellation_states(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid[])',
'crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_document_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.lock_fictional_close_document_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)',
'crest_commands.save_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.retire_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
'crest_commands.read_fictional_close_document_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.read_fictional_period_close_owner_ownership_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_custody_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.save_fictional_period_close_physical_count_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb)',
'crest_commands.read_fictional_period_close_physical_counts_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_physical_count_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer)',
'crest_commands.save_fictional_period_close_work_review_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.read_fictional_period_close_work_review_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint)',
'crest_commands.read_fictional_period_close_balance_reviews_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_owner_custody_initial_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_owner_matching(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_tax_classifications(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_custody_reviews_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.reopen_fictional_accounting_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
'crest_commands.lock_fictional_period_reopening_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_period_reopening_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
'crest_commands.retire_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)'] LOOP
 IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=to_regprocedure(signature) AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_WORKSPACE167_HANDOFF_ROUTINE_REQUIRED';END IF;
 END LOOP;
END $handoff_base$;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_cutover_boundary(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_initial_interval_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_initial_review_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_custody_initial_review_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_owner_custody_initial_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_close_cost_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_close_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_close_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.cancel_fictional_supplier_bill_draft(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_supplier_draft_cancellation_states(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid[]) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_document_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_close_document_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_close_document_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_owner_ownership_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_custody_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_physical_count_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_work_review_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_work_review_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_initial_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_owner_matching(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_tax_classifications(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_custody_reviews_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.reopen_fictional_accounting_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_period_reopening_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_period_reopening_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.owner_custody_initial_reviews,crest.owner_external_evidence_order_heads,crest.owner_external_evidence_order_entries,crest.accounting_period_reopenings TO crest_backup_reader;
CREATE FUNCTION crest_private.business_source_dictionary_v25() RETURNS TABLE(source_name text,fields text[],business_column text) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$ SELECT * FROM crest_private.business_source_dictionary_ordered_reopening167() $dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v25() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v25() TO crest_business_source_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v25(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v25() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/25',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_external_evidence_order_heads','crest.owner_external_evidence_order_entries','crest.accounting_period_reopenings','crest.owner_custody_initial_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
 SELECT array_agg(a.attname::text ORDER BY k.position) INTO pk FROM pg_index i
  CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
  JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number WHERE i.indrelid=source_oid AND i.indisprimary;
 IF pk IS NULL OR cardinality(pk)>16 OR after_key IS NOT NULL AND cardinality(after_key)<>cardinality(pk)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
  THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
  ELSE format('t.%I::text',field) END),',' ORDER BY position),
  jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
  FROM unnest(d.fields) WITH ORDINALITY f(field,position) JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field;
 SELECT 'ARRAY['||string_agg(format('t.%I::text',field),',' ORDER BY position)||']::text[]' INTO key_sql FROM unnest(pk) WITH ORDINALITY f(field,position);
 EXECUTE format('SELECT coalesce(jsonb_agg(value ORDER BY key COLLATE "C"),''[]''::jsonb),coalesce(jsonb_agg(to_jsonb(key) ORDER BY key COLLATE "C"),''[]''::jsonb) FROM (SELECT %s AS key,jsonb_build_object(%s) AS value FROM %s t WHERE t.%I=$1 AND ($2::text[] IS NULL OR (%s COLLATE "C")>($2::text[] COLLATE "C")) ORDER BY %s COLLATE "C" LIMIT $3) bounded',key_sql,projection,source_oid::regclass,d.business_column,key_sql,key_sql)
  INTO data,keys USING requested_business,after_key,page_size+1;
 IF jsonb_array_length(data)>page_size THEN data:=data-page_size;next_cursor:=keys->(page_size-1); END IF;
 IF octet_length(data::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v25(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v25(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v25(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
RESET ROLE;
