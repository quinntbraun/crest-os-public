SET LOCAL ROLE crest_schema_owner;
-- Reconstruct the available root offsets at the original commit. Restoring
-- an old slice reopens that exact interval, even after later partial uses.
CREATE FUNCTION crest_private.legacy_open183(tenant uuid,root uuid,position_key integer,observed timestamptz)
RETURNS nummultirange LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE available nummultirange;part_span numrange;op record;piece numrange;
BEGIN
 SELECT numrange(p.first_cent::numeric,p.last_cent::numeric+1,'[)') INTO STRICT part_span
 FROM crest.funding_partitions p WHERE (p.business_id,p.origin_id,p.position)=(tenant,root,position_key);
 available:=nummultirange(part_span);
 FOR op IN SELECT x.kind,x.first_cent,x.last_cent FROM crest.legacy_settlements x
   WHERE (x.business_id,x.root_id,x.part)=(tenant,root,position_key) AND x.created_at<observed
   AND x.kind IN ('service_credit','tip_return','charge_failure','tip_failure','tip_to_funds',
     'credit_reversal','tip_restoration','charge_recovery','tip_recovery')
   ORDER BY x.created_at,x.id LOOP
  piece:=numrange(op.first_cent::numeric,op.last_cent::numeric+1,'[)');
  IF op.kind IN ('credit_reversal','tip_restoration','charge_recovery','tip_recovery') THEN
    IF available && piece OR NOT (part_span @> piece) THEN
     RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_RECOVERY_OVERLAP';
    END IF;
    available:=available+nummultirange(piece);
  ELSE
    IF NOT (available @> piece) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_ROOT_OVERLAP'; END IF;
    available:=available-nummultirange(piece);
  END IF;
 END LOOP;
 RETURN available;
END $sql$;

-- A fund lot can also have been consumed by the existing application and
-- held-tip commands. Their ranges and the common exclusion constraint apply.
CREATE FUNCTION crest_private.legacy_remaining183(t crest.legacy_settlements, observed timestamptz)
RETURNS nummultirange LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE used nummultirange;
BEGIN
 IF t.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery') THEN
  SELECT range_agg(numrange(a.first_cent::numeric,a.last_cent::numeric+1,'[)')) INTO used
   FROM crest.fund_lot_range_consumptions a
   WHERE (a.business_id,a.fund_lot_id)=(t.business_id,t.id) AND (NOT isfinite(observed) OR EXISTS(
    SELECT FROM crest.financial_events e WHERE e.business_id=t.business_id AND e.posted_at<observed AND (
      e.id=a.id OR e.fund_application_id=a.fund_application_id OR e.tip_realization_id=a.tip_realization_id
      OR e.service_refund_id=a.service_refund_id OR e.excess_return_id=a.excess_return_id
      OR EXISTS(SELECT FROM crest.collection_failure_components c WHERE (c.business_id,c.id,c.collection_failure_id)=(a.business_id,a.collection_failure_component_id,e.collection_failure_id))
      OR EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.id,d.event_id)=(a.business_id,a.clearing_decision_id,e.id)))));
 ELSE
  SELECT range_agg(numrange(x.first_cent::numeric,x.last_cent::numeric+1,'[)')) INTO used
   FROM crest.legacy_settlements x WHERE (x.business_id,x.target_id)=(t.business_id,t.id) AND x.created_at<observed;
 END IF;
 RETURN nummultirange(numrange(t.first_cent::numeric,t.last_cent::numeric+1,'[)'))-coalesce(used,'{}'::nummultirange);
END $sql$;

-- An AR recovery may only settle a surviving charge. A customer might
-- already have paid through the ordinary collection workflow. Check every
-- affected effective-date boundary, including later allocations.
CREATE FUNCTION crest_private.legacy_debt183(tenant uuid,ref uuid,day date,observed timestamptz,into_funds boolean)
RETURNS bigint LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 WITH timeline AS (
  SELECT d.* FROM crest_private.receivable_posted_deltas(tenant,ref) d
   JOIN crest.atomic_finance_groups g ON (g.business_id,g.commit_sequence)=(tenant,d.commit_sequence)
   WHERE g.created_at<observed
 ), balances AS (
   SELECT coalesce(sum(signed_cents),0) AS delta FROM timeline WHERE effective_on<=day
   UNION ALL
   SELECT delta FROM (
     SELECT effective_on,sum(signed_cents) OVER (ORDER BY effective_on,commit_sequence,event_sequence) AS delta
       FROM timeline
   ) daily WHERE daily.effective_on>day
 )
 -- Only an already paid portion can become funds. Future payments cannot
 -- be borrowed to justify an earlier recredit or cause negative AR later.
 SELECT (r.original_cents+(SELECT CASE WHEN into_funds THEN max(delta) ELSE min(delta) END FROM balances))::bigint
 FROM crest.receivable_items r WHERE (r.business_id,r.id)=(tenant,ref)
$sql$;

CREATE FUNCTION crest_private.legacy_allocate183(tenant uuid,input jsonb,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 k text:=input->>'kind';d jsonb:=input->'detail';n bigint:=(input->>'cents')::bigint;
 part_key integer:=(d->>'part')::int;selected date:=(input->>'effectiveOn')::date;
 r crest.legacy_settlements;t crest.legacy_settlements;p jsonb;slot crest.funding_partitions;
 lo bigint;hi bigint;a bigint;net bigint;discount bigint;start_at bigint;stop_at bigint;
 available nummultirange;gap numrange;debt bigint;remaining numeric;
BEGIN
 SELECT * INTO r FROM crest.legacy_settlements x WHERE (x.business_id,x.id,x.kind)=(tenant,(d->>'rootId')::uuid,'register') AND x.created_at<observed;
 IF r.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_SOURCE_REQUIRED';END IF;
 p:=r.request#>ARRAY['input','detail','parts',(part_key-1)::text];
 SELECT * INTO slot FROM crest.funding_partitions x WHERE (x.business_id,x.origin_id,x.position)=(tenant,r.id,part_key);
 IF slot.id IS NULL OR (p->>'status') IS DISTINCT FROM 'settled' OR
   (k IN ('service_credit','charge_failure') AND p->>'kind'<>'service')
   OR (k IN ('tip_to_funds','tip_failure','tip_return') AND p->>'kind'<>'tip')
   OR (k='charge_failure' AND p->>'dueOn' IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_COMPONENT_REQUIRED'; END IF;
 IF d->>'targetId' IS NULL THEN
   available:=crest_private.legacy_open183(tenant,r.id,part_key,observed);
 ELSE
   SELECT * INTO t FROM crest.legacy_settlements x
   WHERE (x.business_id,x.id,x.root_id,x.part)=(tenant,(d->>'targetId')::uuid,r.id,part_key)
    AND x.created_at<observed AND x.effective_on<=selected;
   IF t.id IS NULL OR NOT (CASE k
     WHEN 'payout' THEN t.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery')
     WHEN 'fund_failure' THEN t.kind IN ('service_credit','tip_to_funds','fund_recovery')
     WHEN 'payout_failed' THEN t.kind IN ('tip_return','payout')
     WHEN 'charge_recovery' THEN t.kind='charge_failure'
     WHEN 'fund_recovery' THEN t.kind IN ('charge_failure','tip_failure','fund_failure')
     WHEN 'tip_recovery' THEN t.kind='tip_failure'
     WHEN 'credit_reversal' THEN t.kind='service_credit'
     WHEN 'tip_restoration' THEN t.kind='tip_to_funds' ELSE false END)
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_DEPENDENCY_REQUIRED'; END IF;
   available:=crest_private.legacy_remaining183(t,observed);
   IF t.kind='charge_failure' THEN
    debt:=crest_private.legacy_debt183(tenant,t.id,selected,observed,k='fund_recovery');
    SELECT coalesce(sum(upper(x)-lower(x)),0) INTO remaining FROM unnest(available) x;
    IF debt IS NULL OR (k='charge_recovery' AND n>debt) OR (k='fund_recovery' AND n>remaining-debt) THEN
     RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_AR_CAPACITY_REQUIRED';
    END IF;
   END IF;
 END IF;
 SELECT x INTO gap FROM unnest(available) x ORDER BY lower(x) LIMIT 1;
 IF gap IS NULL OR upper(gap)-lower(gap)<n THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_RANGE_REQUIRED';
 END IF;
 start_at:=lower(gap)::bigint;stop_at:=start_at+(n-1);
 IF t.id IS NULL AND EXISTS(
   SELECT FROM crest.legacy_settlements x WHERE (x.business_id,x.root_id,x.part)=(tenant,r.id,part_key)
     AND x.created_at<observed AND x.effective_on>selected AND x.first_cent<=stop_at AND x.last_cent>=start_at
     AND x.kind IN ('credit_reversal','tip_restoration','charge_recovery','tip_recovery')
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_DEPENDENCY_REQUIRED'; END IF;
 lo:=(p->>'firstCent')::bigint+(start_at-slot.first_cent);hi:=lo+(n-1);
 a:=(p->>'netCents')::bigint+(p->>'taxCents')::bigint;
 net:=crest_private.legacy_portion183((p->>'netCents')::bigint,a,lo,hi);
 discount:=crest_private.legacy_portion183((p->>'discountCents')::bigint,a,lo,hi);
 RETURN jsonb_build_object('customerId',r.customer_id,'caseReference',r.request#>>'{input,caseReference}',
   'rootId',r.id,'rootSha256',r.source_sha256,'part',part_key::text,'partitionId',slot.id,
   'targetId',t.id,'targetSha256',t.source_sha256,'firstCent',start_at::text,'lastCent',stop_at::text,
   'originalFirstCent',lo::text,'originalLastCent',hi::text,'netCents',net::text,'taxCents',(n-net)::text,
   'discountCents',discount::text,'invoice',p->'invoice','line',p->'line','dueOn',p->'dueOn',
   'component',p->'kind','taxBasis',p->'taxBasis','jurisdiction',p->'jurisdiction');
END $sql$;REVOKE ALL ON FUNCTION crest_private.legacy_open183(uuid,uuid,integer,timestamptz),
 crest_private.legacy_remaining183(crest.legacy_settlements,timestamptz),
 crest_private.legacy_debt183(uuid,uuid,date,timestamptz,boolean),
 crest_private.legacy_allocate183(uuid,jsonb,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.legacy_open183(uuid,uuid,integer,timestamptz),
 crest_private.legacy_remaining183(crest.legacy_settlements,timestamptz),
 crest_private.legacy_debt183(uuid,uuid,date,timestamptz,boolean),
 crest_private.legacy_allocate183(uuid,jsonb,timestamptz) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
