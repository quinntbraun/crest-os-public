-- P38 retains an unresolved shortage/overage and its owner follow-up.
-- A loss, a verified gain and a genuine return of cash are distinct plans.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_variance_valid181(k text,d jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT coalesce(CASE
    WHEN k IN ('short_count','excess_count') THEN
      d-ARRAY['money','countedCents','dueOn','investigation']='{}' AND crest_private.book_money_valid181(d->'money')
      AND crest_private.book_amount181(d->'countedCents') AND crest_private.book_date181(d->'dueOn')
      AND crest_private.business_transfer_text(d->'investigation',500)
    WHEN k IN ('verify_loss','verify_gain') THEN
      d-ARRAY['cause','claimsExcluded']='{}' AND d->'claimsExcluded'='true'::jsonb
      AND crest_private.business_transfer_text(d->'cause',500)
    WHEN k IN ('recover_cash','return_cash') THEN
      d-ARRAY['money','counterparty']='{}' AND crest_private.book_money_valid181(d->'money')
      AND crest_private.business_transfer_text(d->'counterparty',200)
    ELSE false END,false)
$sql$;

CREATE FUNCTION crest_private.book_variances181(tenant uuid,last_on date,focus uuid DEFAULT NULL,before_sequence bigint DEFAULT NULL)
RETURNS TABLE(id uuid,kind text,account_id uuid,mapping_id uuid,started date,due date,task text,
  as_of numeric,remaining numeric,digest text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
  WITH relevant AS MATERIALIZED (
    SELECT b.id,b.kind,b.effective_on,b.request,b.review,b.cents::numeric AS cents,b.source_sha256,g.commit_sequence
    FROM crest.book_adjustments b JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE b.business_id=tenant AND b.kind IN ('short_count','excess_count','verify_loss','verify_gain','recover_cash','return_cash')
      AND (focus IS NULL OR b.id=focus OR b.request#>>'{input,targetId}'=focus::text)
      AND (before_sequence IS NULL OR g.commit_sequence<before_sequence)
  ), settled AS (
    SELECT r.request#>>'{input,targetId}' AS target,sum(r.cents) AS consumed,
      sum(r.cents) FILTER(WHERE r.effective_on<=last_on) AS dated,
      jsonb_agg(r.source_sha256 ORDER BY r.commit_sequence) AS changes
    FROM relevant r WHERE r.kind NOT IN ('short_count','excess_count') GROUP BY 1
  )
  SELECT r.id,CASE r.kind WHEN 'short_count' THEN 'outflow' ELSE 'inflow' END,
    (r.review#>>'{lines,1,accountId}')::uuid,(r.review#>>'{lines,1,mappingId}')::uuid,
    r.effective_on,(r.request#>>'{input,detail,dueOn}')::date,r.request#>>'{input,detail,investigation}',
    r.cents-coalesce(s.dated,0),r.cents-coalesce(s.consumed,0),
    crest_private.clearing_hash177(jsonb_build_array(r.source_sha256,s.changes))
  FROM relevant r LEFT JOIN settled s ON s.target=r.id::text
  WHERE r.kind IN ('short_count','excess_count') AND r.effective_on<=last_on
$sql$;

CREATE FUNCTION crest_private.book_variance181(tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind';d jsonb:=input->'detail';amount bigint:=(input->>'cents')::bigint;
  selected date:=(input->>'effectiveOn')::date; signed_amount bigint; money jsonb; source jsonb;
  short boolean:=k IN ('short_count','recover_cash','verify_loss');position record;entries jsonb; expense uuid;
BEGIN
  signed_amount:=CASE WHEN k IN ('short_count','return_cash','verify_gain') THEN -amount ELSE amount END;
  IF k IN ('excess_count','short_count','recover_cash','return_cash') THEN
    money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',signed_amount);
    IF money->>'kind'<>'cash' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PHYSICAL_CASH_REQUIRED'; END IF;
    entries:=jsonb_build_array(crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',signed_amount,observed));
  END IF;
  IF k IN ('short_count','excess_count') THEN
    IF (d->>'dueOn')::date<selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_COUNT_TASK_REQUIRED'; END IF;
    source:=crest_private.book_count181(tenant,(money->>'accountId')::uuid,selected,before_sequence,
      (d->>'countedCents')::bigint,signed_amount);
    entries:=entries||crest_private.book_mapped181(tenant,CASE WHEN short THEN 'suspense_outflow' ELSE 'unidentified_inflow' END,
      'book_variance',-signed_amount,selected,observed);
  ELSE
    SELECT * INTO position FROM crest_private.book_variances181(tenant,selected,(input->>'targetId')::uuid,before_sequence);
    IF NOT FOUND OR (position.kind='outflow')<>short OR position.remaining<amount THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_COUNT_CAPACITY_REQUIRED';
    END IF;
    IF k='verify_gain' THEN entries:=jsonb_build_array(crest_private.book_mapped181(tenant,'other_income','book_income',-amount,selected,observed));
    ELSIF k='verify_loss' THEN
      SELECT a.id INTO expense FROM crest.accounts a WHERE (a.business_id,a.code)=(tenant,'6100') AND crest_private.book_ordinary181(a);
      entries:=jsonb_build_array(crest_private.book_line181(tenant,expense,NULL,'book_shortage',amount,observed));
    END IF;
    entries:=entries||crest_private.book_line181(tenant,position.account_id,position.mapping_id,'book_variance',-signed_amount,observed);
    source:=jsonb_build_object('id',position.id,'label',position.task,'dueOn',position.due,'startedOn',position.started,
      'availableCents',position.remaining::text,'historySha256',position.digest);
  END IF;
  RETURN jsonb_build_object('template','P38','source',source,'money',money,'lines',entries);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_variance_valid181(text,jsonb),
  crest_private.book_variances181(uuid,date,uuid,bigint),
  crest_private.book_variance181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_variance_valid181(text,jsonb),
  crest_private.book_variances181(uuid,date,uuid,bigint),
  crest_private.book_variance181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
