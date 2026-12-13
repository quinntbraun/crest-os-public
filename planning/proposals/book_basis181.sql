-- One register across directly paid, reclassified, opening and suspense
-- costs. All carrying amounts below are derived, never editable balances.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_register181(tenant uuid,focus uuid DEFAULT NULL,before_sequence bigint DEFAULT NULL)
RETURNS TABLE(id uuid,event_id uuid,origin text,asset_type text,subject_id uuid,label text,started date,
  acquired date,cost numeric,accumulated numeric,tax numeric,residual numeric,in_service date,
  benefit_start date,benefit_end date,method text,life text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  WITH roots AS (
    SELECT b.id,b.event_id,'reviewed' AS origin,
      CASE b.kind WHEN 'prepayment' THEN 'prepaid' ELSE 'fixed_asset' END AS asset_type,
      (b.review#>>'{capital,subjectId}')::uuid AS subject_id,b.request#>>'{input,detail,label}' AS label,
      (b.review#>>'{capital,acquiredOn}')::date AS acquired,
      (b.review#>>'{capital,basisCents}')::numeric AS cost,0::numeric AS accumulated,
      (b.review#>>'{capital,recoverableTaxCents}')::numeric AS tax,b.request#>'{input,detail}' AS detail
    FROM crest.book_adjustments b WHERE b.business_id=tenant AND b.kind IN ('asset_purchase','capitalize','prepayment')
      AND (focus IS NULL OR b.id=focus)
    UNION ALL
    SELECT r.id,r.event_id,'suspense',r.cause,(c.schedule->>'subjectId')::uuid,c.schedule->>'label',c.incurred_on,
      r.cents::numeric,0,0,c.schedule
    FROM crest.unclassified_outflow_resolutions r JOIN crest.unclassified_capital_resolutions c
      ON (c.business_id,c.id)=(r.business_id,r.id)
    WHERE r.business_id=tenant AND r.action='classify' AND r.cause IN ('fixed_asset','prepaid')
      AND (focus IS NULL OR r.id=focus)
    UNION ALL
    SELECT p.id,o.event_id,'opening',CASE p.source_kind WHEN 'prepaid' THEN 'prepaid' ELSE 'fixed_asset' END,
      coalesce((p.basis#>>'{source,detail,assetId}')::uuid,p.id),
      coalesce(p.basis#>>'{source,detail,description}',p.basis#>>'{source,detail,purpose}'),
      coalesce(p.basis#>>'{source,detail,acquiredOn}',p.basis#>>'{source,detail,paidOn}')::date,
      p.debit_cents::numeric-p.credit_cents,coalesce((
        SELECT sum(x.credit_cents::numeric-x.debit_cents) FROM crest.opening_posted_components x
        WHERE (x.business_id,x.cutover_id,x.source_kind)=(tenant,p.cutover_id,'accumulated_depreciation')
         AND x.basis#>>'{source,detail,assetId}'=p.basis#>>'{source,detail,assetId}'),0),0,
      jsonb_build_object('benefitStartsOn',p.basis#>>'{source,detail,benefitFrom}',
        'benefitThroughOn',p.basis#>>'{source,detail,benefitThrough}')
    FROM crest.opening_posted_components p JOIN crest.opening_cutovers o ON (o.business_id,o.id)=(p.business_id,p.cutover_id)
    WHERE p.business_id=tenant AND p.source_kind IN ('equipment_cost','prepaid') AND (focus IS NULL OR p.id=focus)
  )
  SELECT r.id,r.event_id,r.origin,r.asset_type,r.subject_id,r.label,e.effective_on,r.acquired,r.cost,r.accumulated,r.tax,
    (r.detail->>'residualCents')::numeric,(r.detail->>'placedInServiceOn')::date,(r.detail->>'benefitStartsOn')::date,
    (r.detail->>'benefitThroughOn')::date,r.detail->>'method',r.detail->>'usefulLifeMonths'
  FROM roots r JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,r.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE before_sequence IS NULL OR g.commit_sequence<before_sequence
$sql$;

CREATE FUNCTION crest_private.book_capital_deltas181(tenant uuid,focus uuid,before_sequence bigint)
RETURNS TABLE(id uuid,origin_id uuid,kind text,reverses_id uuid,cost numeric,recognized numeric,tax numeric,returned numeric,
 starts_on date,through_on date,detail jsonb,digest text,effective_on date,ordinal bigint)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  WITH deltas AS (
    SELECT b.id,(b.request#>>'{input,targetId}')::uuid AS origin_id,b.kind,b.event_id,b.reverses_id,
      CASE b.kind WHEN 'supplier_credit' THEN -(b.request#>>'{input,detail,basisReductionCents}')::numeric
        -CASE WHEN b.review#>>'{source,assetType}'='prepaid' THEN (b.request#>>'{input,detail,recoveryCents}')::numeric ELSE 0 END
        ELSE 0::numeric END AS cost,
      CASE b.kind WHEN 'supplier_credit' THEN -CASE WHEN b.review#>>'{source,assetType}'='prepaid'
        THEN (b.request#>>'{input,detail,recoveryCents}')::numeric ELSE (b.request#>>'{input,detail,accumulatedReductionCents}')::numeric END
        WHEN 'recognition_reversal' THEN -b.cents::numeric WHEN 'disposal' THEN 0 ELSE b.cents::numeric END AS recognized,
      -coalesce((b.request#>>'{input,detail,taxReductionCents}')::numeric,0) AS tax,
      CASE b.kind WHEN 'supplier_credit' THEN b.cents::numeric ELSE 0 END AS returned,
      (b.request#>>'{input,detail,startsOn}')::date AS starts_on,(b.request#>>'{input,detail,throughOn}')::date AS through_on,
      b.request#>'{input,detail}' AS detail,b.source_sha256 AS digest
    FROM crest.book_adjustments b WHERE b.business_id=tenant AND b.kind IN (
      'release','depreciation','recognition_reversal','disposal','supplier_credit')
      AND (focus IS NULL OR (b.request#>>'{input,targetId}')::uuid=focus)
    UNION ALL
    SELECT h.id,h.origin_id,h.kind,h.event_id,h.reverses_id,0,CASE h.action WHEN 'post' THEN h.cents::numeric ELSE -h.cents::numeric END,
      0,0,h.starts_on,h.through_on,h.request->'review',h.source_sha256
    FROM crest.capital_recognition_events h WHERE h.business_id=tenant AND (focus IS NULL OR h.origin_id=focus)
    UNION ALL
    SELECT r.id,r.reverses_id,r.cause,r.event_id,NULL,-r.cents::numeric,0,0,r.cents::numeric,NULL,NULL,NULL,r.source_sha256
    FROM crest.unclassified_outflow_resolutions r WHERE r.business_id=tenant AND r.action='reverse'
      AND r.cause IN ('fixed_asset','prepaid') AND (focus IS NULL OR r.reverses_id=focus)
  )
  SELECT d.id,d.origin_id,d.kind,d.reverses_id,d.cost,d.recognized,d.tax,d.returned,d.starts_on,d.through_on,d.detail,d.digest,
    e.effective_on,g.commit_sequence
  FROM deltas d JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,d.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE before_sequence IS NULL OR g.commit_sequence<before_sequence
$sql$;

CREATE FUNCTION crest_private.book_basis181(tenant uuid,focus uuid,selected date,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  r record; s record; basis numeric; recognized numeric; remaining_tax numeric; residual numeric; service date;
BEGIN
  SELECT * INTO STRICT r FROM crest_private.book_register181(tenant,focus,before_sequence);
  WITH deltas AS MATERIALIZED (
    SELECT * FROM crest_private.book_capital_deltas181(tenant,focus,before_sequence)
  ), dated AS (
    SELECT greatest(selected,d.effective_on) AS day,d.cost,d.recognized FROM deltas d
    UNION ALL SELECT selected,r.cost,r.accumulated
  ), boundaries AS (
    SELECT day,sum(sum(dated.cost-dated.recognized)) OVER(ORDER BY day) AS remaining,
      sum(sum(dated.recognized)) OVER(ORDER BY day) AS assessed FROM dated GROUP BY day
  )
  SELECT r.cost+coalesce(sum(d.cost),0) AS cost,r.accumulated+coalesce(sum(d.recognized),0) AS accumulated,
    r.tax+coalesce(sum(d.tax),0) AS tax,r.cost+r.tax-coalesce(sum(d.returned),0) AS refundable,
    coalesce(max(d.effective_on),r.started) AS last_on,max(d.effective_on) FILTER(WHERE d.kind='disposal') AS disposed,
    (array_agg(d.detail ORDER BY d.ordinal) FILTER(WHERE d.recognized>0 AND d.starts_on IS NOT NULL))[1] AS first_review,
    (SELECT min(remaining) FROM boundaries) AS available,(SELECT min(assessed) FROM boundaries) AS reversible,
    crest_private.clearing_hash177(jsonb_build_array(r.id,r.cost,r.accumulated,r.tax,
       jsonb_agg(jsonb_build_array(d.id,d.effective_on,d.ordinal::text,d.digest) ORDER BY d.ordinal,d.id))) AS digest
  INTO s FROM deltas d;
  basis:=s.cost;recognized:=s.accumulated;remaining_tax:=s.tax;
  residual:=coalesce(r.residual,(s.first_review->>'residualCents')::numeric);
  service:=coalesce(r.in_service,(s.first_review->>'placedInServiceOn')::date);
  IF selected<r.started OR r.acquired IS NULL OR r.label IS NULL OR s.refundable<0 OR s.available<0 OR s.reversible<0
    OR remaining_tax<0 OR basis<0 OR recognized<0 OR recognized>basis
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_CAPITAL_HISTORY_REQUIRED'; END IF;
  RETURN jsonb_build_object('id',r.id,'eventId',r.event_id,'origin',r.origin,'assetType',r.asset_type,'subjectId',r.subject_id,
    'label',r.label,'startedOn',r.started,'acquiredOn',r.acquired,'basisCents',basis::text,'recognizedCents',recognized::text,
    'recoverableTaxCents',remaining_tax::text,'refundableCents',s.refundable::text,'carryingCents',CASE WHEN s.disposed IS NULL THEN (basis-recognized)::text ELSE '0' END,
    'residualCents',residual::text,'placedInServiceOn',service,'benefitStartsOn',r.benefit_start,'benefitThroughOn',r.benefit_end,
    'method',coalesce(r.method,s.first_review->>'method'),'usefulLifeMonths',coalesce(r.life,s.first_review->>'usefulLifeMonths'),
    'availableCents',s.available::text,'reversibleCents',s.reversible::text,'lastOn',s.last_on,'disposedOn',s.disposed,
    'historySha256',s.digest);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_register181(uuid,uuid,bigint),
  crest_private.book_capital_deltas181(uuid,uuid,bigint),
  crest_private.book_basis181(uuid,uuid,date,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_register181(uuid,uuid,bigint),
  crest_private.book_capital_deltas181(uuid,uuid,bigint),
  crest_private.book_basis181(uuid,uuid,date,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
