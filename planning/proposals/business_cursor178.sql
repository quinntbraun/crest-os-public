-- A non-holdable, fixed-name portal keeps one repeatable-read snapshot while
-- streaming an entire relation. The export worker has no direct table grants.
-- Dynamic identifiers and projections are taken only from the same reviewed
-- source dictionary as business_source_page_unclassified.
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
RESET ROLE;
SET LOCAL ROLE crest_business_source_owner;
CREATE FUNCTION crest_commands.open_business_source_rows(
  requested_business uuid,requested_source text,expected_snapshot text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
AS $stream$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text;
        snapshot_value text; token text; types jsonb; total bigint; stream refcursor:='crest_business_rows';
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF requested_business IS NULL OR requested_source IS NULL OR length(requested_source)>128
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO STRICT d FROM crest_private.business_source_dictionary_unclassified() WHERE source_name=requested_source;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 PERFORM set_config('TimeZone','UTC',true),set_config('DateStyle','ISO, YMD',true),
         set_config('bytea_output','hex',true),set_config('extra_float_digits','3',true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/operations-v29',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF NOT EXISTS (SELECT FROM pg_class
   WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_SOURCE_SCHEMA_REQUIRED'; END IF;

 -- UUID comparison is bytewise and has exactly the order of canonical UUID
 -- strings. The other key types retain the original text/C ordering.
 SELECT array_agg(a.attname::text ORDER BY k.position),
        string_agg(CASE WHEN a.atttypid='uuid'::regtype THEN format('t.%I',a.attname)
                     ELSE format('t.%I::text COLLATE "C"',a.attname) END,',' ORDER BY k.position)
 INTO pk,key_sql FROM pg_index i
 CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
 JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number
 WHERE i.indrelid=source_oid AND i.indisprimary AND i.indisvalid AND k.position<=i.indnkeyatts;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
   THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
   ELSE format('t.%I::text',field) END),',' ORDER BY position),
   jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
 FROM unnest(d.fields) WITH ORDINALITY f(field,position)
 JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field AND a.attnum>0 AND NOT a.attisdropped;
 IF pk IS NULL OR cardinality(pk)>16 OR NOT pk<@d.fields OR NOT (d.business_column=ANY(d.fields))
   OR types IS NULL OR NOT types?&d.fields
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_SOURCE_COLUMNS_REQUIRED'; END IF;
 EXECUTE format('SELECT count(*) FROM %s t WHERE t.%I=$1',source_oid::regclass,d.business_column)
   INTO total USING requested_business;
 OPEN stream NO SCROLL FOR EXECUTE format(
   'SELECT jsonb_build_object(%s) AS record FROM %s t WHERE t.%I=$1 ORDER BY %s',
    projection,source_oid::regclass,d.business_column,key_sql) USING requested_business;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
   'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
   'columns',d.fields,'types',types,'primaryKey',pk,'recordCount',total::text);
END $stream$;
REVOKE ALL ON FUNCTION crest_commands.open_business_source_rows(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.open_business_source_rows(uuid,text,text) TO crest_export;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
RESET ROLE;
