-- HELD full custody cohort vocabulary. No normal profile binding or release adoption.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v11()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.financial_events' THEN fields||ARRAY['owner_settlement_id'] WHEN source_name='crest.journal_lines' THEN fields||ARRAY['custody_movement_id'] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v10()
 UNION ALL SELECT 'crest.owner_custody_movements',ARRAY['id','business_id','event_id','channel_id','channel_version_id','account_id','owner_actor_id','direction','cause','flow','cents','opening_component_id','recorded_at','evidence_id'],'business_id'
 UNION ALL SELECT 'crest.owner_custody_lots',ARRAY['id','business_id','movement_id','cents','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_custody_consumptions',ARRAY['id','business_id','movement_id','lot_id','offset_cents','cents','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_funding_splits',ARRAY['id','business_id','event_id','posted_expense_id','owner_actor_id','custody_cents','dedicated_cents','personal_cents','personal_kind','mapping_id','account_id','evidence','reason','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_contribution_lots',ARRAY['id','business_id','event_id','owner_actor_id','account_id','cents','source_funding_split_id','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_obligations',ARRAY['id','business_id','event_id','owner_actor_id','account_id','cents','source_funding_split_id','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_settlements',ARRAY['id','business_id','channel_version_id','owner_actor_id','mapping_id','account_id','actual_on','cents','flow','evidence','reason','custody_slices','obligation_slices','external_evidence_id','operation_id','created_by','created_at','kind','contribution_slices'],'business_id'
 UNION ALL SELECT 'crest.owner_obligation_consumptions',ARRAY['id','business_id','settlement_id','obligation_id','offset_cents','cents','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_contribution_consumptions',ARRAY['id','business_id','settlement_id','contribution_lot_id','offset_cents','cents','recorded_at'],'business_id';
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v11() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v11() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v11() WHERE source_name=ANY(ARRAY['crest.owner_custody_movements','crest.owner_custody_lots','crest.owner_custody_consumptions','crest.owner_funding_splits','crest.owner_contribution_lots','crest.owner_obligations','crest.owner_settlements','crest.owner_obligation_consumptions','crest.owner_contribution_consumptions','crest.financial_events','crest.journal_lines']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.owner_custody_movements','crest.owner_custody_lots','crest.owner_custody_consumptions','crest.owner_funding_splits','crest.owner_contribution_lots','crest.owner_obligations','crest.owner_settlements','crest.owner_obligation_consumptions','crest.owner_contribution_consumptions']) THEN
   EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v11(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v11() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-custody-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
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
ALTER FUNCTION crest_commands.business_source_page_v11(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v11(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v11(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
