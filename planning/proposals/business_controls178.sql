-- Independent control totals in the same read-only transaction as the source
-- cursors. No account names or references outside the selected business.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
RESET ROLE;
SET LOCAL ROLE crest_business_source_owner;
CREATE FUNCTION crest_commands.business_volume_controls(requested_business uuid, expected_snapshot text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
AS $totals$
DECLARE
  token text;
  trial jsonb;
  entity jsonb;
  relationships jsonb;
  entries bigint;
  amounts bigint;
  debits numeric;
  credits numeric;
BEGIN
 IF requested_business IS NULL OR current_setting('transaction_isolation')<>'repeatable read'
   OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 PERFORM set_config('TimeZone','UTC',true),set_config('DateStyle','ISO, YMD',true);
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/operations-v29',requested_business,
   pg_backend_pid(),transaction_timestamp(),pg_current_snapshot()::text)::text,'UTF8')),'hex');
 IF token IS DISTINCT FROM expected_snapshot
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;

 SELECT jsonb_build_object('name',legal_name,'currency',currency,'timezone',timezone)
 INTO STRICT entity FROM crest.businesses WHERE id=requested_business;

 IF EXISTS(SELECT FROM crest.financial_events f
   LEFT JOIN crest.journal_entries e ON e.business_id=f.business_id AND e.event_id=f.id
   WHERE f.business_id=requested_business AND (f.zero_effect_reason IS NULL) IS DISTINCT FROM (e.id IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXPORT_EVENT_POSTING_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM crest.journal_entries e
   LEFT JOIN crest.journal_lines l ON l.business_id=e.business_id AND l.entry_id=e.id
   WHERE e.business_id=requested_business GROUP BY e.id
   HAVING count(l.id)<2 OR sum(l.debit_cents)<>sum(l.credit_cents) OR sum(l.debit_cents)<=0
     OR bool_or(l.debit_cents<0 OR l.credit_cents<0 OR (l.debit_cents=0)=(l.credit_cents=0)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXPORT_BALANCED_ENTRIES_REQUIRED'; END IF;
 SELECT count(*) INTO entries FROM crest.journal_entries WHERE business_id=requested_business;
 WITH movement AS (
    SELECT account_id,count(*) AS lines,sum(debit_cents) AS debit,sum(credit_cents) AS credit
      FROM crest.journal_lines WHERE business_id=requested_business GROUP BY account_id
 ), chart AS (
    SELECT a.id,a.code,a.account_type,a.report_role,a.normal_side,v.name,
      coalesce(m.lines,0) AS lines,coalesce(m.debit,0) AS debit,coalesce(m.credit,0) AS credit
    FROM crest.accounts a
    LEFT JOIN LATERAL (SELECT name FROM crest.account_versions
      WHERE business_id=a.business_id AND account_id=a.id ORDER BY version DESC LIMIT 1) v ON true
    LEFT JOIN movement m ON m.account_id=a.id
    WHERE a.business_id=requested_business
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',id,'code',code,'name',name,'type',account_type,
   'role',report_role,'normalSide',normal_side,'lines',lines::text,'debitCents',debit::text,
   'creditCents',credit::text) ORDER BY code COLLATE "C",id),'[]'::jsonb),
   coalesce(sum(lines),0),coalesce(sum(debit),0),coalesce(sum(credit),0)
 INTO trial,amounts,debits,credits FROM chart;
 IF debits<>credits THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXPORT_BALANCED_ACCOUNTS_REQUIRED'; END IF;

 -- Include declared foreign keys only when both sides and all their columns
 -- are in this release's scoped projection. Actor/provider joins are described
 -- separately. The offline importer can check references without a live server.
 WITH scope AS MATERIALIZED (
  SELECT source_name,fields,to_regclass(source_name)::oid AS relation
    FROM crest_private.business_source_dictionary_unclassified()
 ), pairs AS (
  SELECT a.source_name AS origin,z.source_name AS target,k.oid AS constraint_id,
    array_agg(x.attname::text ORDER BY i) AS local_fields,
    array_agg(y.attname::text ORDER BY i) AS remote_fields
  FROM pg_constraint k JOIN scope a ON a.relation=k.conrelid JOIN scope z ON z.relation=k.confrelid
  CROSS JOIN LATERAL generate_subscripts(k.conkey,1) i
  JOIN pg_attribute x ON x.attrelid=a.relation AND x.attnum=k.conkey[i]
  JOIN pg_attribute y ON y.attrelid=z.relation AND y.attnum=k.confkey[i]
  WHERE k.contype='f' AND k.convalidated
  GROUP BY a.source_name,z.source_name,k.oid
  HAVING bool_and(x.attname::text=ANY(a.fields) AND y.attname::text=ANY(z.fields))
 )
 SELECT coalesce(jsonb_agg(jsonb_build_array(origin,local_fields,target,remote_fields)
   ORDER BY origin COLLATE "C",local_fields COLLATE "C",target COLLATE "C",remote_fields COLLATE "C"),'[]'::jsonb)
 INTO relationships FROM pairs;
 RETURN jsonb_build_object('schemaVersion',1,'snapshotToken',token,'business',entity,'entries',entries::text,
  'lines',amounts::text,'debitCents',debits::text,'creditCents',credits::text,'accounts',trial,'foreignKeys',relationships);
END $totals$;
REVOKE ALL ON FUNCTION crest_commands.business_volume_controls(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_volume_controls(uuid,text) TO crest_export;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
RESET ROLE;
