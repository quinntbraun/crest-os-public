-- HELD160: subtract evidenced no-movement corrections from current matching
-- capacity. Historical matches use their pinned finance sequence; neither their
-- original receipts nor the original financial source is changed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
-- New saves carry rule-version2; releases and absent-attempt retirement retain
-- version1. Preserve every original scope, actor, state and origin restriction.
ALTER POLICY external_match_operation_claim ON crest_private.operations
 WITH CHECK(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire')
 AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
 AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending'
 AND schema_version=CASE command_type WHEN 'finance.owner.external_match.save' THEN 2 ELSE 1 END AND origin='manual' AND import_row_id IS NULL);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_match_corrected_ranges(requested_business uuid,requested_component uuid,through_finance_sequence bigint DEFAULT NULL) RETURNS int8multirange
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $corrected$
DECLARE source crest.owner_custody_movements;original_event crest.financial_events;result int8multirange:='{}';selected record;total numeric;start_at numeric;end_at numeric;
BEGIN
 SELECT * INTO STRICT source FROM crest.owner_custody_movements WHERE(business_id,id)=(requested_business,requested_component);
 SELECT * INTO STRICT original_event FROM crest.financial_events WHERE(business_id,id)=(requested_business,source.event_id);
 IF source.flow<>'external' OR original_event.owner_settlement_id IS NULL THEN RETURN result;END IF;
 IF through_finance_sequence IS NOT NULL AND through_finance_sequence<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_FINANCE_SEQUENCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.owner_capital_return_reversals c JOIN crest.financial_events e ON(e.business_id,e.owner_capital_return_reversal_id)=(c.business_id,c.id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE(c.business_id,c.original_settlement_id)=(requested_business,original_event.owner_settlement_id) AND(through_finance_sequence IS NULL OR g.commit_sequence<=through_finance_sequence)) THEN RETURN result;END IF;
 -- Source-cent coordinates are fixed by ascending original consumption ID.
 -- Each restoration selects exact lot coordinates inside that consumption.
 SELECT sum(r.cents) INTO total FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.movement_id,r.kind)=(requested_business,source.id,'consume');
 IF total IS DISTINCT FROM source.cents::numeric OR source.direction<>'decrease' OR source.cause<>'capital_return' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_CORRECTION_SOURCE_REQUIRED';END IF;
 FOR selected IN
  WITH originals AS(SELECT r.*,coalesce(sum(r.cents::numeric) OVER(ORDER BY r.id ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS base
   FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.movement_id,r.kind)=(requested_business,source.id,'consume'))
  SELECT r.base,r.offset_cents AS original_offset,r.cents AS original_cents,restored.offset_cents,restored.cents
  FROM originals r JOIN crest.owner_custody_range_movements restored ON(restored.business_id,restored.restoration_of_id,restored.kind)=(r.business_id,r.id,'restore')
  JOIN crest.owner_capital_return_reversals c ON(c.business_id,c.id,c.original_settlement_id)=(restored.business_id,restored.source_return_reversal_id,original_event.owner_settlement_id)
  JOIN crest.financial_events e ON(e.business_id,e.owner_capital_return_reversal_id,e.id)=(c.business_id,c.id,restored.event_id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE through_finance_sequence IS NULL OR g.commit_sequence<=through_finance_sequence
  ORDER BY r.id,restored.offset_cents,restored.id
 LOOP
  start_at:=selected.base+selected.offset_cents::numeric-selected.original_offset::numeric;end_at:=start_at+selected.cents::numeric;
  IF selected.offset_cents<selected.original_offset OR selected.offset_cents::numeric+selected.cents>selected.original_offset::numeric+selected.original_cents
   OR start_at<0 OR end_at>source.cents OR result&&int8multirange(int8range(start_at::bigint,end_at::bigint,'[)')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_CORRECTION_SOURCE_REQUIRED';END IF;
  result:=result+int8multirange(int8range(start_at::bigint,end_at::bigint,'[)'));
 END LOOP;
 RETURN result;
END $corrected$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_corrected_ranges(uuid,uuid,bigint) FROM PUBLIC;

CREATE OR REPLACE FUNCTION crest_private.owner_external_match_component_capacity(requested_business uuid,kind text,requested_component uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity160$
DECLARE source jsonb;used record;available_end numeric:=0;capacity numeric;start_at numeric;end_at numeric;available jsonb:='[]';blocked boolean;corrected int8multirange:='{}';remaining int8multirange;part int8range;corrected_cents numeric:=0;correction_ranges jsonb:='[]';
BEGIN
 source:=crest_private.owner_external_match_component(requested_business,kind,requested_component);capacity:=abs((source->>'signedCents')::numeric);
 blocked:=crest_private.owner_external_match_family_blocked(requested_business,source,NULL);
 IF kind='custody_movement' THEN corrected:=crest_private.owner_external_match_corrected_ranges(requested_business,requested_component,NULL);END IF;
 remaining:=int8multirange(int8range(0,capacity::bigint,'[)'))-corrected;
 FOR part IN SELECT unnest(corrected) LOOP
  IF jsonb_array_length(correction_ranges)>=1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_LIMIT';END IF;
  corrected_cents:=corrected_cents+upper(part)::numeric-lower(part)::numeric;
  correction_ranges:=correction_ranges||jsonb_build_array(jsonb_build_object('offsetCents',lower(part)::text,'cents',(upper(part)::numeric-lower(part)::numeric)::text));
 END LOOP;
 FOR used IN SELECT selected AS slice FROM crest.owner_external_match_actions a CROSS JOIN LATERAL jsonb_array_elements(a.body->'slices')selected
  WHERE a.business_id=requested_business AND a.action_kind='match' AND selected->>'componentKind'=kind AND selected->>'componentId'=requested_component::text
   AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id))
  ORDER BY(selected->>'componentOffsetCents')::numeric
 LOOP
  start_at:=(used.slice->>'componentOffsetCents')::numeric;end_at:=start_at+(used.slice->>'cents')::numeric;
  IF start_at<available_end OR end_at>capacity OR end_at<=start_at THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_REQUIRED';END IF;
  remaining:=remaining-int8multirange(int8range(start_at::bigint,end_at::bigint,'[)'));available_end:=end_at;
 END LOOP;
 FOR part IN SELECT unnest(remaining) LOOP
  IF jsonb_array_length(available)>=1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_LIMIT';END IF;
  available:=available||jsonb_build_array(jsonb_build_object('offsetCents',lower(part)::text,'cents',(upper(part)::numeric-lower(part)::numeric)::text));
 END LOOP;
 RETURN jsonb_build_object('source',source,'available',CASE WHEN blocked THEN '[]'::jsonb ELSE available END,'basisBlocked',blocked,'correctedCents',corrected_cents::text,'correctedRanges',correction_ranges);
END $capacity160$;

-- The generated remainder pins the accepted159 function bodies before replacing
-- review and workspace. No existing registered migration is edited.
