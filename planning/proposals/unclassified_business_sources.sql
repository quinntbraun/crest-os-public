-- Held complete business rows after P33/P34 and capital recognition. Not admission.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>167
 OR NOT EXISTS(SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_private' AND p.proname='business_source_dictionary_period_closing168' AND p.pronargs=0 AND p.proowner='crest_schema_owner'::regrole AND NOT p.prosecdef AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='0effe9d260b51eddf43e4c87ac5d89e6dcd00d32cb98105c6261ce21e8d2ce05')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_SOURCE_BASE_REQUIRED'; END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_unclassified()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE source_name
 WHEN 'crest.financial_events' THEN fields||ARRAY['unclassified_money_item_id']
 WHEN 'crest.journal_lines' THEN fields||ARRAY['unclassified_money_item_id']
 WHEN 'crest.money_movements' THEN fields||ARRAY['unclassified_money_item_id']
 WHEN 'crest.business_transfer_legs' THEN fields||ARRAY['unclassified_dispatch_resolution_id']
 ELSE fields END,business_column FROM crest_private.business_source_dictionary_period_closing168()
 UNION ALL SELECT * FROM(VALUES
 ('crest.unclassified_money_items',ARRAY['id','business_id','kind','actual_on','cents','currency','channel_version_id','clearing_mapping_id','evidence_id','event_id','money_movement_id','funding_origin_id','evidence_reference','evidence_sha256','approved_by','approval_reference','approval_sha256','resolution_task_id','resolution_assigned_actor_id','resolution_due_on','resolution_reason','reason','operation_id','created_by','created_at','request','review_context'],'business_id'),
 ('crest.unclassified_outflow_resolutions',ARRAY['id','business_id','item_id','event_id','component_sequence','action','cause','cents','economic_on','reverses_id','original_source_sha256','source_sha256','external_evidence_id','money_movement_id','operation_id','created_by','created_at','revision','unresolved_after','previous_revision','previous_history_sha256','history_sha256'],'business_id'),
 ('crest.unclassified_owner_distribution_resolutions',ARRAY['id','business_id','owner_mapping_id','request'],'business_id'),
 ('crest.unclassified_expense_resolutions',ARRAY['id','business_id','category_mapping_id','incurred_on','description','vendor','unknown_vendor_reason','purchase_tax_cents','purchase_tax_treatment','request'],'business_id'),
 ('crest.unclassified_capital_resolutions',ARRAY['id','business_id','mapping_id','incurred_on','description','vendor','unknown_vendor_reason','purchase_tax_cents','purchase_tax_treatment','request','schedule','capital_schedule_id'],'business_id'),
 ('crest.unclassified_bank_returns',ARRAY['id','business_id','channel_version_id','request'],'business_id'),
 ('crest.unclassified_payable_resolutions',ARRAY['id','business_id','payable_id','event_id','request'],'business_id'),
 ('crest.unclassified_transfer_dispatch_resolutions',ARRAY['id','business_id','transit_mapping_id','transfer_id','leg_id','request'],'business_id'),
 ('crest.capital_recognition_events',ARRAY['id','business_id','origin_id','event_id','kind','action','cents','starts_on','through_on','expense_mapping_id','control_mapping_id','reverses_id','original_source_sha256','source_sha256','request','operation_id','created_by','created_at'],'business_id')
 ) additions(source_name,fields,business_column);
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_unclassified() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_unclassified() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 IF(SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>230 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_SOURCE_SCHEMA_REQUIRED';END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified() WHERE source_name=ANY(ARRAY['crest.financial_events','crest.journal_lines','crest.money_movements','crest.business_transfer_legs','crest.unclassified_money_items','crest.unclassified_outflow_resolutions','crest.unclassified_owner_distribution_resolutions','crest.unclassified_expense_resolutions','crest.unclassified_capital_resolutions','crest.unclassified_bank_returns','crest.unclassified_payable_resolutions','crest.unclassified_transfer_dispatch_resolutions','crest.capital_recognition_events']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.unclassified_money_items','crest.unclassified_outflow_resolutions','crest.unclassified_owner_distribution_resolutions','crest.unclassified_expense_resolutions','crest.unclassified_capital_resolutions','crest.unclassified_bank_returns','crest.unclassified_payable_resolutions','crest.unclassified_transfer_dispatch_resolutions','crest.capital_recognition_events']) THEN
   EXECUTE format('CREATE POLICY unclassified_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_unclassified(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL OR (requested_source='crest.accounting_period_closes' AND page_size<>1)
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_unclassified() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/unclassified-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.accounting_period_closes','crest.owner_external_evidence_order_heads','crest.owner_external_evidence_order_entries','crest.accounting_period_reopenings','crest.owner_custody_initial_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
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
 IF octet_length(data::text)>(CASE WHEN requested_source='crest.accounting_period_closes' THEN 33554432 ELSE 4194304 END) THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_unclassified(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_unclassified(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
