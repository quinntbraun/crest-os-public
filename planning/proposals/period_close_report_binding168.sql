-- Candidate168 report wire/parsed binding. Preserve the exact original report;
-- independently derive only the application parser's refund pagination flag.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_plan_report_v168(original jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $report$
DECLARE due jsonb:=original->'refundDue';shown integer;total numeric;
BEGIN
 IF original->'schemaVersion' IS DISTINCT FROM '15'::jsonb OR jsonb_typeof(due) IS DISTINCT FROM 'object' OR NOT due?&ARRAY['count','totalCents','rows'] OR due-ARRAY['count','totalCents','rows']<>'{}'::jsonb OR jsonb_typeof(due->'count') IS DISTINCT FROM 'string' OR due->>'count'!~'^(0|[1-9][0-9]{0,29})$' OR jsonb_typeof(due->'totalCents') IS DISTINCT FROM 'string' OR due->>'totalCents'!~'^(0|[1-9][0-9]{0,29})$' OR jsonb_typeof(due->'rows') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_REPORT_REQUIRED';END IF;
 total:=(due->>'count')::numeric;shown:=jsonb_array_length(due->'rows');
 IF shown<>least(total,100) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_REPORT_REQUIRED';END IF;
 RETURN jsonb_set(original,'{refundDue,truncated}',to_jsonb(total>shown));
END $report$;
REVOKE ALL ON FUNCTION crest_private.period_close_plan_report_v168(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_plan_report_v168(jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
