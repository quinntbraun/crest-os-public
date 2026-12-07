-- Held167: immutable prospective order bindings alongside original review snapshots.
-- Legacy rows stay NULL; no old receipt or source snapshot is rewritten.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regclass('crest.owner_external_evidence_order_heads') IS NULL OR to_regclass('crest.owner_custody_initial_reviews') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_ORDER_BINDING_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_custody_interval_reviews ADD COLUMN evidence_order_binding jsonb;
ALTER TABLE crest.owner_custody_initial_reviews ADD COLUMN evidence_order_binding jsonb;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.custody_evidence_order_head(business uuid) RETURNS crest.owner_external_evidence_order_heads
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $head$
DECLARE h crest.owner_external_evidence_order_heads;token uuid;seed text;
BEGIN
 IF business::text IS DISTINCT FROM current_setting('crest.business_id',true) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_SCOPE_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_ORDER_FINANCE_REQUIRED';END IF;
 SELECT * INTO h FROM crest.owner_external_evidence_order_heads WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN
  IF EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE business_id=business) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_ORDER_BASELINE_REQUIRED';END IF;
  token:=gen_random_uuid();seed:=encode(sha256(convert_to(jsonb_build_array('crest.owner-evidence-baseline.v1',business,token)::text,'UTF8')),'hex');
  INSERT INTO crest.owner_external_evidence_order_heads VALUES(business,token,0,seed,0,seed) RETURNING * INTO h;
 END IF;
 RETURN h;
END $head$;
CREATE FUNCTION crest_private.bind_custody_review_evidence_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $bind$
DECLARE h crest.owner_external_evidence_order_heads;kind text;body jsonb;
BEGIN
 IF TG_OP<>'INSERT' OR NEW.evidence_order_binding IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_CAPTURE_REQUIRED';END IF;
 kind:=CASE TG_TABLE_NAME WHEN 'owner_custody_interval_reviews' THEN 'interval' WHEN 'owner_custody_initial_reviews' THEN 'initial' ELSE NULL END;
 IF kind IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_CAPTURE_REQUIRED';END IF;
 h:=crest_private.custody_evidence_order_head(NEW.business_id);
 -- The original source-fence trigger independently verifies the exact captured
 -- snapshot and pending operation. Both use this same exclusive finance fence.
 IF NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.operation_id=NEW.operation_id AND o.actor_id=NEW.created_by AND o.state='pending' AND o.command_type='finance.owner.custody_'||kind||'.record') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_OPERATION_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.custody-review-evidence-order.v1','businessId',NEW.business_id,'reviewKind',kind,'reviewId',NEW.id,'operationId',NEW.operation_id,'recoveryEpoch',NEW.recovery_epoch,'channelId',NEW.channel_id,'sourceInventorySha256',NEW.source_sha256,'baselineId',h.baseline_id,'ordinal',h.last_ordinal::text,'evidenceSha256',h.last_sha256);
 NEW.evidence_order_binding:=body||jsonb_build_object('bindingSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
 RETURN NEW;
END $bind$;
CREATE FUNCTION crest_commands.read_fictional_ordered_custody_review(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,kind text,review uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE binding jsonb;original jsonb;
BEGIN
 IF kind IS NULL OR kind NOT IN('interval','initial') OR review IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ORDER_READ_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR SHARE;
 IF kind='interval' THEN
  SELECT evidence_order_binding INTO binding FROM crest.owner_custody_interval_reviews WHERE business_id=business AND id=review;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_SCOPE_REQUIRED';END IF;
  original:=crest_private.custody_interval_review_receipt(business,review);
 ELSE
  SELECT evidence_order_binding INTO binding FROM crest.owner_custody_initial_reviews WHERE business_id=business AND id=review;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_SCOPE_REQUIRED';END IF;
  original:=crest_private.custody_initial_review_receipt(business,review);
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('profile','crest.ordered-custody-review.v1','businessId',business,'reviewKind',kind,'original',jsonb_build_object('state','committed','receipt',original),'evidenceOrderBinding',binding,'sourceCompletenessVerified',false,'closeAuthorized',false);
END $read$;
REVOKE ALL ON FUNCTION crest_private.custody_evidence_order_head(uuid),crest_private.bind_custody_review_evidence_order(),crest_commands.read_fictional_ordered_custody_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.bind_custody_review_evidence_order() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER zz_custody_interval_order_binding BEFORE INSERT ON crest.owner_custody_interval_reviews FOR EACH ROW EXECUTE FUNCTION crest_private.bind_custody_review_evidence_order();
CREATE TRIGGER zz_custody_initial_order_binding BEFORE INSERT ON crest.owner_custody_initial_reviews FOR EACH ROW EXECUTE FUNCTION crest_private.bind_custody_review_evidence_order();
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_ordered_custody167() RETURNS TABLE(source_name text,fields text[],business_column text) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v21() WHERE source_name<>'crest.owner_custody_interval_reviews'
 UNION ALL SELECT 'crest.owner_custody_interval_reviews',ARRAY['id','business_id','sequence','channel_id','owner_actor_id','account_id','from_exclusive_on','through_on','prior_review_id','predecessor_review_id','body','source_snapshot','source_sha256','operation_id','recovery_epoch','created_by','created_at','evidence_order_binding']::text[],'business_id'::text
 UNION ALL SELECT 'crest.owner_custody_initial_reviews',ARRAY['id','business_id','sequence','channel_id','owner_actor_id','account_id','cutover_id','cutover_on','through_on','prior_review_id','body','source_snapshot','source_sha256','operation_id','recovery_epoch','created_by','created_at','evidence_order_binding']::text[],'business_id'::text
 UNION ALL SELECT * FROM crest_private.business_source_dictionary_evidence_order167();
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_ordered_custody167() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_ordered_custody167() TO crest_business_source_owner;
GRANT SELECT(evidence_order_binding) ON crest.owner_custody_interval_reviews TO crest_business_source_owner;
GRANT SELECT ON crest.owner_custody_initial_reviews TO crest_business_source_owner;
CREATE POLICY ordered_initial_business_source_scope ON crest.owner_custody_initial_reviews FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_ordered_custody167(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_ordered_custody167() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/ordered-custody-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_external_evidence_order_heads','crest.owner_external_evidence_order_entries','crest.owner_custody_initial_reviews','crest.owner_custody_interval_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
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
ALTER FUNCTION crest_commands.business_source_page_ordered_custody167(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_ordered_custody167(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_ordered_custody167(uuid,text,text,text[],integer) TO crest_export;
