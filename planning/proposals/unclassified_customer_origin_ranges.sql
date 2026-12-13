-- Held customer-attribution coordinate arithmetic only; no posting authority.
-- Requires the existing exact unclassified_inflow_ranges helper.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_customer_origin_ranges(root_cents bigint,origin_ranges jsonb,lot_ranges jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $map$
DECLARE part jsonb;local_ranges jsonb;lot_cents numeric;first_cent numeric;last_cent numeric;
 root_index integer:=0;local_index integer:=0;local_base numeric:=0;root_part jsonb;wanted jsonb;
 root_end numeric;wanted_start numeric;wanted_end numeric;from_cent numeric;through_cent numeric;
 selected numrange[]:='{}';result jsonb;
BEGIN
 IF origin_ranges IS NULL OR jsonb_typeof(origin_ranges)<>'array' OR jsonb_array_length(origin_ranges)=0
  OR lot_ranges IS NULL OR jsonb_typeof(lot_ranges)<>'array' OR jsonb_array_length(lot_ranges)=0
  OR jsonb_array_length(lot_ranges)>10000 OR octet_length(lot_ranges::text)>1048576 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_CUSTOMER_RANGES_REQUIRED';
 END IF;
 PERFORM crest_private.unclassified_inflow_ranges(root_cents,origin_ranges);
 SELECT sum((value->>'cents')::numeric) INTO lot_cents FROM jsonb_array_elements(origin_ranges);
 FOR part IN SELECT value FROM jsonb_array_elements(lot_ranges) LOOP
  IF jsonb_typeof(part)<>'object' OR NOT part?&ARRAY['firstCent','lastCent'] OR part-ARRAY['firstCent','lastCent']<>'{}'::jsonb
   OR jsonb_typeof(part->'firstCent')<>'string' OR jsonb_typeof(part->'lastCent')<>'string'
   OR(part->>'firstCent')!~'^[1-9][0-9]{0,18}$' OR(part->>'lastCent')!~'^[1-9][0-9]{0,18}$' THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_CUSTOMER_RANGES_REQUIRED';
  END IF;
  first_cent:=(part->>'firstCent')::numeric;last_cent:=(part->>'lastCent')::numeric;
  IF last_cent<first_cent OR last_cent>lot_cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_CUSTOMER_RANGES_REQUIRED';END IF;
 END LOOP;
 SELECT jsonb_agg(jsonb_build_object('offsetCents',((value->>'firstCent')::numeric-1)::text,'cents',((value->>'lastCent')::numeric-(value->>'firstCent')::numeric+1)::text) ORDER BY ordinal)
 INTO local_ranges FROM jsonb_array_elements(lot_ranges) WITH ORDINALITY parts(value,ordinal);
 PERFORM crest_private.unclassified_inflow_ranges(lot_cents::bigint,local_ranges);
 WHILE root_index<jsonb_array_length(origin_ranges) AND local_index<jsonb_array_length(local_ranges) LOOP
  root_part:=origin_ranges->root_index;wanted:=local_ranges->local_index;
  root_end:=local_base+(root_part->>'cents')::numeric;
  wanted_start:=(wanted->>'offsetCents')::numeric;wanted_end:=wanted_start+(wanted->>'cents')::numeric;
  IF wanted_end<=local_base THEN local_index:=local_index+1;CONTINUE;END IF;
  IF root_end<=wanted_start THEN local_base:=root_end;root_index:=root_index+1;CONTINUE;END IF;
  from_cent:=(root_part->>'offsetCents')::numeric+greatest(local_base,wanted_start)-local_base;
  through_cent:=from_cent+least(root_end,wanted_end)-greatest(local_base,wanted_start);
  selected:=array_append(selected,numrange(from_cent,through_cent,'[)'));
  IF wanted_end<=root_end THEN local_index:=local_index+1;END IF;
  IF root_end<=wanted_end THEN local_base:=root_end;root_index:=root_index+1;END IF;
 END LOOP;
 SELECT coalesce(jsonb_agg(jsonb_build_object('offsetCents',lower(value)::text,'cents',(upper(value)-lower(value))::text) ORDER BY lower(value)),'[]') INTO result
 FROM unnest((SELECT range_agg(piece) FROM unnest(selected) piece)) value;
 PERFORM crest_private.unclassified_inflow_ranges(root_cents,result);
 IF(SELECT sum((value->>'cents')::numeric) FROM jsonb_array_elements(result)) IS DISTINCT FROM
  (SELECT sum((value->>'cents')::numeric) FROM jsonb_array_elements(local_ranges)) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_CUSTOMER_RANGES_REQUIRED';
 END IF;
 RETURN result;
END $map$;
REVOKE ALL ON FUNCTION crest_private.unclassified_customer_origin_ranges(bigint,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_customer_origin_ranges(bigint,jsonb,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
