-- Held167: prospective business-global evidence order; legacy rows stay unordered.
RESET ROLE;
DO $base$ BEGIN
 IF current_setting('is_superuser')<>'on' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='EVIDENCE_ORDER_MIGRATION_AUTHORITY_REQUIRED';END IF;
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EVIDENCE_ORDER_BASE_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM pg_catalog.pg_class WHERE oid='crest.owner_external_evidence_revisions'::regclass AND (relowner<>'crest_schema_owner'::regrole OR NOT relrowsecurity OR NOT relforcerowsecurity)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='EVIDENCE_ORDER_SOURCE_REQUIRED'; END IF;
END $base$;
-- Block inserts during the baseline/trigger cutover. Do not also take finance
-- row locks here: an old writer may already hold one while awaiting this table.
LOCK TABLE crest.owner_external_evidence_revisions IN SHARE ROW EXCLUSIVE MODE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_external_evidence_order_heads(
 business_id uuid PRIMARY KEY REFERENCES crest.businesses(id),
 baseline_id uuid NOT NULL UNIQUE,
 baseline_count bigint NOT NULL CHECK(baseline_count>=0),
 baseline_sha256 text NOT NULL CHECK(baseline_sha256~'^[a-f0-9]{64}$'),
 last_ordinal bigint NOT NULL CHECK(last_ordinal>=0),
 last_sha256 text NOT NULL CHECK(last_sha256~'^[a-f0-9]{64}$'),
 CHECK(last_ordinal<>0 OR last_sha256=baseline_sha256)
);
CREATE TABLE crest.owner_external_evidence_order_entries(
 business_id uuid NOT NULL REFERENCES crest.owner_external_evidence_order_heads(business_id),
 revision_id uuid NOT NULL,
 ordinal bigint,
 previous_sha256 text,
 revision_sha256 text NOT NULL CHECK(revision_sha256~'^[a-f0-9]{64}$'),
 entry_sha256 text,
 PRIMARY KEY(business_id,revision_id),UNIQUE(business_id,ordinal),
 FOREIGN KEY(business_id,revision_id) REFERENCES crest.owner_external_evidence_revisions(business_id,id),
 CHECK(ordinal IS NULL AND previous_sha256 IS NULL AND entry_sha256 IS NULL OR ordinal IS NOT NULL AND ordinal>0 AND previous_sha256 IS NOT NULL AND entry_sha256 IS NOT NULL AND previous_sha256~'^[a-f0-9]{64}$' AND entry_sha256~'^[a-f0-9]{64}$')
);
CREATE FUNCTION crest_private.owner_external_order_revision_hash(r crest.owner_external_evidence_revisions) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $hash$
 SELECT encode(sha256(convert_to(jsonb_build_array(r.business_id,r.id,r.envelope_id,r.sequence::text,r.previous_revision_id,r.channel_version_id,r.operation_id,r.created_by,r.content)::text,'UTF8')),'hex')
$hash$;
REVOKE ALL ON FUNCTION crest_private.owner_external_order_revision_hash(crest.owner_external_evidence_revisions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_order_revision_hash(crest.owner_external_evidence_revisions) TO crest_finance_account_owner;
-- UUID sorting supplies deterministic baseline hashing, NEVER historical order.
-- The reviewed migration administrator must see every forced-RLS source row.
RESET ROLE;
DO $baseline$ DECLARE b record;r record;token uuid;digest text;BEGIN
 FOR b IN SELECT id FROM crest.businesses ORDER BY id LOOP
  token:=gen_random_uuid();digest:=encode(sha256(convert_to(jsonb_build_array('crest.owner-evidence-baseline.v1',b.id,token)::text,'UTF8')),'hex');
  INSERT INTO crest.owner_external_evidence_order_heads VALUES(b.id,token,0,digest,0,digest);
 END LOOP;
 FOR r IN SELECT e.*,crest_private.owner_external_order_revision_hash(e) AS source_hash FROM crest.owner_external_evidence_revisions e ORDER BY e.business_id,e.id LOOP
  INSERT INTO crest.owner_external_evidence_order_entries(business_id,revision_id,revision_sha256) VALUES(r.business_id,r.id,r.source_hash);
  UPDATE crest.owner_external_evidence_order_heads SET baseline_count=baseline_count+1,
   baseline_sha256=encode(sha256(convert_to(jsonb_build_array(baseline_sha256,r.id,r.source_hash)::text,'UTF8')),'hex'),
   last_sha256=encode(sha256(convert_to(jsonb_build_array(baseline_sha256,r.id,r.source_hash)::text,'UTF8')),'hex') WHERE business_id=r.business_id;
 END LOOP;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_external_evidence_order_heads ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_evidence_order_heads FORCE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_evidence_order_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_evidence_order_entries FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON crest.owner_external_evidence_order_heads,crest.owner_external_evidence_order_entries TO crest_finance_account_owner;
GRANT UPDATE(last_ordinal,last_sha256) ON crest.owner_external_evidence_order_heads TO crest_finance_account_owner;

CREATE POLICY evidence_order_head_read ON crest.owner_external_evidence_order_heads FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY evidence_order_entry_read ON crest.owner_external_evidence_order_entries FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY evidence_order_head_insert ON crest.owner_external_evidence_order_heads FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND baseline_count=0 AND last_ordinal=0);
CREATE POLICY evidence_order_entry_insert ON crest.owner_external_evidence_order_entries FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND ordinal IS NOT NULL);
CREATE POLICY evidence_order_head_advance ON crest.owner_external_evidence_order_heads FOR UPDATE TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid) WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER evidence_order_entries_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_external_evidence_order_entries FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER evidence_order_heads_retained BEFORE DELETE OR TRUNCATE ON crest.owner_external_evidence_order_heads FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.guard_owner_external_order_head() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $guard$
BEGIN
 IF (NEW.business_id,NEW.baseline_id,NEW.baseline_count,NEW.baseline_sha256) IS DISTINCT FROM(OLD.business_id,OLD.baseline_id,OLD.baseline_count,OLD.baseline_sha256)
 OR NEW.last_ordinal<>OLD.last_ordinal+1 OR NOT EXISTS(SELECT FROM crest.owner_external_evidence_order_entries e WHERE e.business_id=NEW.business_id AND e.ordinal=NEW.last_ordinal AND e.previous_sha256=OLD.last_sha256 AND e.entry_sha256=NEW.last_sha256) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EVIDENCE_ORDER_ADVANCE_REQUIRED';END IF;
 RETURN NEW;
END $guard$;
CREATE FUNCTION crest_private.record_owner_external_evidence_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE h crest.owner_external_evidence_order_heads;token uuid;seed text;source_hash text;entry_hash text;next_ordinal bigint;
BEGIN
 IF TG_OP<>'INSERT' OR NEW.business_id::text IS DISTINCT FROM current_setting('crest.business_id',true) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='EVIDENCE_ORDER_SCOPE_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EVIDENCE_ORDER_FINANCE_REQUIRED';END IF;
 SELECT * INTO h FROM crest.owner_external_evidence_order_heads WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN
  IF EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE business_id=NEW.business_id AND id<>NEW.id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EVIDENCE_ORDER_BASELINE_REQUIRED';END IF;
  token:=gen_random_uuid();seed:=encode(sha256(convert_to(jsonb_build_array('crest.owner-evidence-baseline.v1',NEW.business_id,token)::text,'UTF8')),'hex');
  INSERT INTO crest.owner_external_evidence_order_heads VALUES(NEW.business_id,token,0,seed,0,seed) RETURNING * INTO h;
 END IF;
 next_ordinal:=h.last_ordinal+1;source_hash:=crest_private.owner_external_order_revision_hash(NEW);
 entry_hash:=encode(sha256(convert_to(jsonb_build_array('crest.owner-evidence-order.v1',NEW.business_id,next_ordinal::text,NEW.id,h.last_sha256,source_hash)::text,'UTF8')),'hex');
 INSERT INTO crest.owner_external_evidence_order_entries VALUES(NEW.business_id,NEW.id,next_ordinal,h.last_sha256,source_hash,entry_hash);
 UPDATE crest.owner_external_evidence_order_heads SET last_ordinal=next_ordinal,last_sha256=entry_hash WHERE business_id=NEW.business_id;
 RETURN NEW;
END $record$;
REVOKE ALL ON FUNCTION crest_private.guard_owner_external_order_head(),crest_private.record_owner_external_evidence_order() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.guard_owner_external_order_head(),crest_private.record_owner_external_evidence_order() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER evidence_order_head_guard BEFORE UPDATE ON crest.owner_external_evidence_order_heads FOR EACH ROW EXECUTE FUNCTION crest_private.guard_owner_external_order_head();
CREATE TRIGGER evidence_order_revision_record AFTER INSERT ON crest.owner_external_evidence_revisions FOR EACH ROW EXECUTE FUNCTION crest_private.record_owner_external_evidence_order();
RESET ROLE;

-- Scoped, snapshot-bound export. Normal dictionary v21 stays unchanged.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_evidence_order167() RETURNS TABLE(source_name text,fields text[],business_column text) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT 'crest.owner_external_evidence_order_heads',ARRAY['business_id','baseline_id','baseline_count','baseline_sha256','last_ordinal','last_sha256']::text[],'business_id'::text
 UNION ALL SELECT 'crest.owner_external_evidence_order_entries',ARRAY['business_id','revision_id','ordinal','previous_sha256','revision_sha256','entry_sha256']::text[],'business_id'::text;
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_evidence_order167() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_evidence_order167() TO crest_business_source_owner;
GRANT SELECT ON crest.owner_external_evidence_order_heads,crest.owner_external_evidence_order_entries TO crest_business_source_owner;
CREATE POLICY evidence_order_head_export ON crest.owner_external_evidence_order_heads FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
CREATE POLICY evidence_order_entry_export ON crest.owner_external_evidence_order_entries FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_evidence_order167(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_evidence_order167() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-evidence-order-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_evidence_order167(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_evidence_order167(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_evidence_order167(uuid,text,text,text[],integer) TO crest_export;
