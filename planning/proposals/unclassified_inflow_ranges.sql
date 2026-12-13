-- Held P35 range arithmetic only. This does not authorize any posting.
-- Half-open numeric ranges preserve the complete signed-bigint cent domain.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_inflow_ranges(root_cents bigint,slices jsonb)
RETURNS nummultirange LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $ranges$
DECLARE part jsonb;first_cent numeric;part_cents numeric;through_cent numeric;previous_end numeric:=0;
BEGIN
 IF root_cents IS NULL OR root_cents<=0 OR slices IS NULL OR jsonb_typeof(slices)<>'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
 IF jsonb_array_length(slices)>10000 OR octet_length(slices::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
 FOR part IN SELECT value FROM jsonb_array_elements(slices) LOOP
  IF jsonb_typeof(part)<>'object' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
  IF NOT part?&ARRAY['offsetCents','cents'] OR part-ARRAY['offsetCents','cents']<>'{}'::jsonb OR jsonb_typeof(part->'offsetCents')<>'string' OR jsonb_typeof(part->'cents')<>'string' OR(part->>'offsetCents')!~'^(0|[1-9][0-9]{0,18})$' OR(part->>'cents')!~'^[1-9][0-9]{0,18}$' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
  first_cent:=(part->>'offsetCents')::numeric;part_cents:=(part->>'cents')::numeric;through_cent:=first_cent+part_cents;
  IF first_cent<previous_end OR first_cent>9223372036854775807 OR part_cents>9223372036854775807 OR through_cent>root_cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
  previous_end:=through_cent;
 END LOOP;
 RETURN (SELECT coalesce(range_agg(numrange((value->>'offsetCents')::numeric,(value->>'offsetCents')::numeric+(value->>'cents')::numeric,'[)')),'{}'::nummultirange) FROM jsonb_array_elements(slices));
END $ranges$;
REVOKE ALL ON FUNCTION crest_private.unclassified_inflow_ranges(bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_inflow_ranges(bigint,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
