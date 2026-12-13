-- A single allocation history covers dispositions and actual bank returns.
-- Internal ranges are zero-based half-open numeric intervals. A full bigint
-- deposit therefore never needs an overflowing (last_cent + 1)::bigint.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_hash177(value jsonb) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT encode(sha256(convert_to(value::text,'UTF8')),'hex')
$sql$;

CREATE FUNCTION crest_private.clearing_digest177(d crest.clearing_decisions) RETURNS text
LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
  SELECT crest_private.clearing_hash177(jsonb_build_array('crest.clearing.v1',to_jsonb(d)-'source_sha256'-'created_at'))
$sql$;

CREATE FUNCTION crest_private.clearing_size177(portions nummultirange) RETURNS numeric
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT coalesce(sum(upper(p)-lower(p)),0) FROM unnest(portions) p
$sql$;

CREATE FUNCTION crest_private.clearing_slices177(portions nummultirange, amount bigint) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE result jsonb;
BEGIN
  IF amount<1 OR crest_private.clearing_size177(portions)<amount THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_RANGE_CAPACITY_REQUIRED';
  END IF;
  WITH ordered AS (
    SELECT lower(p) AS start_at,upper(p)-lower(p) AS length,
      coalesce(sum(upper(p)-lower(p)) OVER(ORDER BY lower(p) ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS used
    FROM unnest(portions) p
  )
  SELECT jsonb_agg(jsonb_build_object('offsetCents',start_at::text,'cents',least(length,amount-used)::text)
    ORDER BY start_at) INTO result FROM ordered WHERE used<amount;
  IF jsonb_array_length(result)>10000 THEN
    RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLEARING_RANGE_LIMIT';
  END IF;
  RETURN result;
END $sql$;

-- Recover exact original deposit portions from contiguous customer or owner
-- lot coordinates. Both sets are ordered and consumed in one pass.
CREATE FUNCTION crest_private.clearing_map177(portions jsonb, chosen jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE
  item jsonb; part jsonb; position integer:=0; base numeric:=0;
  first_at numeric; last_at numeric; next_at numeric; root_at numeric;
  selected numrange[]:='{}';
BEGIN
  FOR item IN SELECT value FROM jsonb_array_elements(chosen) LOOP
    first_at:=(item->>'offsetCents')::numeric;
    last_at:=first_at+(item->>'cents')::numeric;
    WHILE first_at<last_at LOOP
      part:=portions->position;
      IF part IS NULL OR first_at<base THEN
        RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_LOT_BOUNDS_REQUIRED';
      END IF;
      next_at:=base+(part->>'cents')::numeric;
      IF first_at>=next_at THEN
        position:=position+1;
        base:=next_at;
      ELSE
        root_at:=(part->>'offsetCents')::numeric+first_at-base;
        selected:=array_append(selected,numrange(root_at,root_at+least(last_at,next_at)-first_at,'[)'));
        first_at:=least(last_at,next_at);
      END IF;
    END LOOP;
  END LOOP;
  RETURN (SELECT jsonb_agg(jsonb_build_object('offsetCents',lower(p)::text,'cents',(upper(p)-lower(p))::text)
            ORDER BY lower(p)) FROM unnest(nummultirange(VARIADIC selected)) p);
END $sql$;

CREATE FUNCTION crest_private.clearing_inflow177(
  i crest.unclassified_money_items, on_date date, before_sequence bigint,
  OUT history jsonb,OUT available nummultirange,OUT eligible nummultirange,OUT unidentified numeric)
RETURNS record LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE used nummultirange; later nummultirange; active_sum numeric; valid boolean;
BEGIN
  IF i.kind IS DISTINCT FROM 'inflow' OR i.funding_origin_id IS NULL OR i.actual_on>on_date THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_INFLOW_ROOT_REQUIRED';
  END IF;
  IF (SELECT count(*) FROM crest.unclassified_inflow_returns r WHERE (r.business_id,r.item_id)=(i.business_id,i.id))
    +(SELECT count(*) FROM crest.clearing_decisions d WHERE (d.business_id,d.item_id)=(i.business_id,i.id))>10000 THEN
    RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLEARING_INFLOW_HISTORY_LIMIT';
  END IF;
  WITH changes AS (
    SELECT r.id,r.operation_id,r.event_id,r.revision,r.cents,r.effective_on,r.ranges,r.reverses_id,
      r.source_sha256,r.original_source_sha256,'mistaken_return'::text AS cause,
      CASE r.action WHEN 'return' THEN 'classify' ELSE 'reverse' END AS action,
      r.source_version=1 AND r.source_sha256=crest_private.unclassified_inflow_return_digest(r) AS valid_source
    FROM crest.unclassified_inflow_returns r WHERE (r.business_id,r.item_id)=(i.business_id,i.id)
    UNION ALL
    SELECT d.id,d.operation_id,d.event_id,d.revision,d.cents,d.effective_on,d.ranges,d.reverses_id,
      d.source_sha256,d.review->>'originalSourceSha256',d.cause,d.action,
      d.kind='inflow' AND d.source_sha256=crest_private.clearing_digest177(d)
    FROM crest.clearing_decisions d WHERE (d.business_id,d.item_id)=(i.business_id,i.id)
  ), prior AS MATERIALIZED (
    SELECT c.*,g.commit_sequence,e.event_sequence,
      row_number() OVER(ORDER BY g.commit_sequence,e.event_sequence,c.id) AS ordinal,
      crest_private.unclassified_inflow_ranges(i.cents,c.ranges) AS portions
    FROM changes c JOIN crest.financial_events e ON (e.business_id,e.id)=(i.business_id,c.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE before_sequence IS NULL OR g.commit_sequence<before_sequence
  ), corrections AS (
    SELECT reverses_id,range_agg(portions) AS restored,sum(cents::numeric) AS amount
    FROM prior WHERE action='reverse' GROUP BY reverses_id
  ), checked AS (
    SELECT p.*,p.portions-coalesce(c.restored,'{}'::nummultirange) AS remaining,
      p.valid_source AND p.revision=p.ordinal AND crest_private.clearing_size177(p.portions)=p.cents
        AND (p.action<>'reverse' OR (parent.id IS NOT NULL AND parent.action='classify' AND parent.revision<p.revision
          AND parent.source_sha256=p.original_source_sha256 AND parent.effective_on<=p.effective_on AND parent.cause=p.cause))
        AND (c.restored IS NULL OR (p.action='classify' AND p.portions @> c.restored
          AND crest_private.clearing_size177(c.restored)=c.amount)) AS row_valid
    FROM prior p LEFT JOIN prior parent ON parent.id=p.reverses_id LEFT JOIN corrections c ON c.reverses_id=p.id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'businessId',i.business_id,'itemId',i.id,
    'fundingOriginId',i.funding_origin_id,'operationId',operation_id,'eventId',event_id,
    'groupSequence',commit_sequence::text,'eventSequence',event_sequence,'componentSequence',1,
    'action',action,'cause',cause,'cents',cents::text,'effectiveOn',effective_on,'ranges',ranges,
    'reversesId',reverses_id,'originalSourceSha256',original_source_sha256,'sourceSha256',source_sha256)
    ORDER BY ordinal),'[]'),coalesce(range_agg(remaining) FILTER(WHERE action='classify'),'{}'::nummultirange),
    coalesce(sum(crest_private.clearing_size177(remaining)) FILTER(WHERE action='classify'),0),
    coalesce(range_agg(portions) FILTER(WHERE action='reverse' AND effective_on>on_date),'{}'::nummultirange),
    coalesce(bool_and(row_valid IS TRUE),true) AND count(DISTINCT id)=count(*)
  INTO history,used,active_sum,later,valid FROM checked;
  IF NOT valid OR active_sum<>crest_private.clearing_size177(used) OR active_sum>i.cents THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_INFLOW_HISTORY_REQUIRED';
  END IF;
  available:=nummultirange(numrange(0,i.cents::numeric,'[)'))-used;
  eligible:=available-later;
  unidentified:=i.cents::numeric-active_sum;
END $sql$;

REVOKE ALL ON FUNCTION crest_private.clearing_hash177(jsonb),crest_private.clearing_digest177(crest.clearing_decisions),
  crest_private.clearing_size177(nummultirange),crest_private.clearing_slices177(nummultirange,bigint),
  crest_private.clearing_map177(jsonb,jsonb),crest_private.clearing_inflow177(crest.unclassified_money_items,date,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_hash177(jsonb),crest_private.clearing_digest177(crest.clearing_decisions),
  crest_private.clearing_size177(nummultirange),crest_private.clearing_slices177(nummultirange,bigint),
  crest_private.clearing_map177(jsonb,jsonb),crest_private.clearing_inflow177(crest.unclassified_money_items,date,bigint)
  TO crest_finance_integrity_owner,crest_finance_account_owner;
RESET ROLE;
