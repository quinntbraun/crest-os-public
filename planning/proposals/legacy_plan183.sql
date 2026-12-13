SET LOCAL ROLE crest_schema_owner;
-- All plans use the same mapping and channel resolvers as the books. Recoveries
-- and reversals keep the linked original account, including a prior tax map.
CREATE FUNCTION crest_private.legacy_lines183(tenant uuid,zone text,input jsonb,slice jsonb,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 k text:=input->>'kind';selected date:=(input->>'effectiveOn')::date;
 n bigint:=(input->>'cents')::bigint; fee bigint:=(input->>'feeCents')::bigint;
 tax bigint:=(slice->>'taxCents')::bigint; discount bigint:=(slice->>'discountCents')::bigint;
 net bigint:=(slice->>'netCents')::bigint; m bigint;
 target crest.legacy_settlements; mode text; tax_map uuid;
 sign integer:=CASE WHEN k IN ('tip_recovery','tip_restoration','credit_reversal') THEN -1 ELSE 1 END;
 line record; before_line jsonb; value jsonb; entries jsonb:='[]'; money jsonb; account uuid;
BEGIN
 IF slice->>'targetId' IS NOT NULL THEN
  SELECT * INTO STRICT target FROM crest.legacy_settlements t WHERE (t.business_id,t.id)=(tenant,(slice->>'targetId')::uuid);
 END IF;
 mode:=CASE WHEN k IN ('service_credit','credit_reversal') THEN 'P07'
   WHEN k='tip_return' OR k IN ('tip_to_funds','tip_restoration') THEN 'P10'
   WHEN k IN ('payout','payout_failed') THEN CASE WHEN target.review->>'template'='P10' THEN 'P10' ELSE 'P08' END
   ELSE 'P11' END;
 m:=CASE WHEN k IN ('register','service_credit','tip_to_funds','credit_reversal','tip_restoration') THEN 0
   WHEN k IN ('payout_failed','charge_recovery','fund_recovery','tip_recovery') THEN n-fee ELSE -n END;
 IF m<>0 THEN
  money:=crest_private.book_money181(tenant,zone,selected,observed,input->'money',m);
  IF fee<>0 AND money->>'kind'='cash' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_FEE_CHANNEL_REQUIRED';END IF;
 END IF;
 FOR line IN SELECT * FROM (VALUES
   ('returns','legacy_returns',CASE WHEN k IN ('service_credit','credit_reversal') THEN sign*(net+discount) END),
   ('tips_revenue','legacy_tips',CASE WHEN k IN ('tip_failure','tip_return','tip_to_funds','tip_restoration','tip_recovery') THEN sign*net END),
   (NULL,'legacy_tax',CASE WHEN k IN ('service_credit','credit_reversal','tip_failure','tip_return','tip_to_funds','tip_restoration','tip_recovery') THEN sign*tax END),
   ('discount','legacy_discount',CASE WHEN k IN ('service_credit','credit_reversal') THEN -sign*discount END),
   ('ar','legacy_ar',CASE WHEN k='charge_failure' THEN n WHEN k='charge_recovery' THEN -n END),
   ('customer_funds','legacy_funds',CASE WHEN k IN ('service_credit','tip_to_funds','fund_recovery','payout_failed') THEN -n
        WHEN k IN ('payout','fund_failure','credit_reversal','tip_restoration') THEN n END),
   ('fee','legacy_fee',fee),
   (NULL,'legacy_money',m)
  ) x(purpose,tag,amount) WHERE x.amount<>0 LOOP
   SELECT x INTO before_line FROM jsonb_array_elements(target.review->'lines') x
     WHERE x->>'purpose'=line.tag AND line.tag NOT IN ('legacy_money','legacy_fee');
   IF line.tag='legacy_money' THEN
    value:=crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,line.tag,line.amount,observed);
   ELSIF line.tag='legacy_tax' THEN
    IF before_line IS NOT NULL THEN
     tax_map:=(target.review->>'taxMappingId')::uuid;
     account:=(before_line->>'accountId')::uuid;
    ELSE
     SELECT v.id,v.account_id INTO tax_map,account FROM crest.tax_payable_mapping_versions v
     WHERE (v.business_id,v.jurisdiction)=(tenant,slice->>'jurisdiction') AND v.effective_from<=selected AND v.created_at<=observed
     ORDER BY v.effective_from DESC,v.version DESC LIMIT 1;
    END IF;
    IF tax_map IS NULL OR NOT EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id,a.code,a.control_kind)=(tenant,account,'2100','tax_payable'))
     THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_TAX_MAPPING_REQUIRED';END IF;
    value:=crest_private.book_line181(tenant,account,NULL,line.tag,line.amount,observed);
   ELSIF before_line IS NOT NULL THEN
    value:=crest_private.book_line181(tenant,(before_line->>'accountId')::uuid,(before_line->>'mappingId')::uuid,line.tag,line.amount,observed);
   ELSE
    value:=crest_private.book_mapped181(tenant,line.purpose,line.tag,line.amount,selected,observed);
   END IF;
   entries:=entries||jsonb_build_array(value);
 END LOOP;
 IF jsonb_array_length(entries)<2 OR (SELECT sum((l->>'debitCents')::numeric-(l->>'creditCents')::numeric)
       FROM jsonb_array_elements(entries) l) IS DISTINCT FROM 0
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_BALANCE_REQUIRED'; END IF;
 RETURN jsonb_build_object('template',mode,'lines',entries,'money',money,'taxMappingId',tax_map);
END $sql$;

CREATE FUNCTION crest_private.legacy_plan183(tenant uuid,actor uuid,epoch uuid,zone text,input jsonb,observed timestamptz DEFAULT 'infinity')
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 c crest.opening_cutovers;
 today date:=(CASE WHEN isfinite(observed) THEN observed ELSE statement_timestamp() END AT TIME ZONE zone)::date;
 selected date;period_key uuid; gen bigint;plan jsonb;
BEGIN
 IF (NOT isfinite(observed) AND tenant IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid)
   OR epoch IS NULL OR actor IS NULL OR NOT crest_private.legacy_valid183(input) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_INPUT_REQUIRED';
 END IF;
 SELECT * INTO c FROM crest.opening_cutovers x WHERE x.business_id=tenant AND x.time_zone=zone AND x.posted_at<=observed;
 IF c.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_CUTOVER_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.legacy_settlements x WHERE x.business_id=tenant AND x.created_at<observed
   AND lower(x.request#>>'{input,caseReference}')=lower(input->>'caseReference')) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_DUPLICATE_REQUIRED';
 END IF;
 selected:=(input->>'effectiveOn')::date;
 IF input->>'kind'='register' THEN
  plan:=crest_private.legacy_bridge183(tenant,input,c,observed);
 ELSE
  IF selected>today OR selected<c.cutover_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_DATE_REQUIRED'; END IF;
  SELECT p.id,coalesce(l.generation,0) INTO period_key,gen FROM crest.accounting_periods p
   LEFT JOIN LATERAL(SELECT h.state,h.generation FROM crest.accounting_period_locks h
    WHERE(h.business_id,h.period_id)=(p.business_id,p.id) AND h.created_at<=observed
    ORDER BY h.generation DESC LIMIT 1)l ON true
   WHERE p.business_id=tenant AND p.time_zone=zone AND selected BETWEEN p.starts_on AND p.through_on
    AND p.created_at<=observed AND l.state IS DISTINCT FROM 'locked';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_OPEN_PERIOD_REQUIRED'; END IF;
  plan:=crest_private.legacy_allocate183(tenant,input,observed);
  plan:=plan||crest_private.legacy_lines183(tenant,zone,input,plan,observed);
 END IF;
 plan:=plan||jsonb_build_object('schemaVersion',1,'businessId',tenant,'actorId',actor,'recoveryEpoch',epoch,
   'businessOn',today,'timeZone',zone,'periodId',period_key,'generation',gen::text,
   'cutoverOn',c.cutover_on,'cutoverId',c.id,'approvalId',c.approval_id,'inputSha256',crest_private.clearing_hash177(input));
 RETURN plan||jsonb_build_object('sha256',crest_private.clearing_hash177(plan));
END $sql$;REVOKE ALL ON FUNCTION crest_private.legacy_lines183(uuid,text,jsonb,jsonb,timestamptz),
 crest_private.legacy_plan183(uuid,uuid,uuid,text,jsonb,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.legacy_lines183(uuid,text,jsonb,jsonb,timestamptz),
 crest_private.legacy_plan183(uuid,uuid,uuid,text,jsonb,timestamptz) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
