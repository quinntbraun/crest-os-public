-- Manual recognition and corrections use the original basis, service
-- chronology and an adviser calculation. A disposal removes the whole item.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_category181(
  tenant uuid,mapping uuid,tag text,signed_amount bigint,selected date,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE m crest.account_mapping_versions;
BEGIN
  SELECT * INTO m FROM crest.account_mapping_versions v WHERE (v.business_id,v.id)=(tenant,mapping)
    AND v.created_at<=observed AND v.effective_from<=selected;
  IF m.id IS NULL OR NOT (crest_private.expense_category_mapping_purpose(m.purpose)
       OR (tag='book_recovery' AND m.purpose IN ('depreciation_expense','disposal_loss')))
    OR NOT EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id)=(tenant,m.account_id)
      AND a.account_type='expense' AND a.control_kind IS NULL AND
        (crest_private.book_ordinary181(a) OR m.purpose IN ('depreciation_expense','disposal_loss')))
    OR (crest_private.book_fixed181(tenant,m.purpose,selected,observed)).id<>mapping
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EXPENSE_MAPPING_REQUIRED'; END IF;
  RETURN crest_private.book_line181(tenant,m.account_id,m.id,tag,signed_amount,observed);
END $sql$;

CREATE FUNCTION crest_private.book_recognize181(
  tenant uuid,input jsonb,source jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind'; d jsonb:=input->'detail'; amount bigint:=(input->>'cents')::bigint;
  focus uuid:=(source->>'id')::uuid; selected date:=(input->>'effectiveOn')::date;
  first_on date:=(d->>'startsOn')::date;last_on date:=(d->>'throughOn')::date;
  prepaid boolean:=source->>'assetType'='prepaid';entries jsonb; original crest.book_adjustments;
  residual bigint:=coalesce((d->>'residualCents')::bigint,0);service date:=(d->>'placedInServiceOn')::date;
BEGIN
  IF source->>'disposedOn' IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DISPOSED'; END IF;
  IF k='recognition_reversal' THEN
    SELECT b.* INTO original FROM crest.book_adjustments b
    JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE (b.business_id,b.id,b.cents,b.review#>>'{source,id}')=(tenant,(input->>'reversesId')::uuid,amount,focus::text)
      AND b.effective_on<=selected AND b.kind IN ('release','depreciation')
      AND b.source_sha256=crest_private.book_digest181(b) AND (before_sequence IS NULL OR g.commit_sequence<before_sequence);
    IF NOT FOUND OR amount>(source->>'reversibleCents')::numeric OR EXISTS(
      SELECT FROM crest_private.book_capital_deltas181(tenant,focus,before_sequence) x WHERE x.reverses_id=original.id)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ORIGINAL_REQUIRED'; END IF;
    SELECT jsonb_agg(crest_private.book_line181(tenant,(x->>'accountId')::uuid,(x->>'mappingId')::uuid,x->>'purpose',
        (x->>'creditCents')::bigint-(x->>'debitCents')::bigint,observed) ORDER BY n)
    INTO entries FROM jsonb_array_elements(original.review->'lines') WITH ORDINALITY f(x,n);
  ELSE
    IF (k='release')<>prepaid OR last_on>selected OR first_on<(source->>'startedOn')::date
      OR amount::numeric+residual>(source->>'availableCents')::numeric OR EXISTS(
        WITH prior AS MATERIALIZED (SELECT * FROM crest_private.book_capital_deltas181(tenant,focus,before_sequence))
        SELECT FROM prior p WHERE p.starts_on<=last_on AND p.through_on>=first_on AND p.recognized>0 AND p.reverses_id IS NULL
          AND p.recognized+coalesce((SELECT sum(r.recognized) FROM prior r
            WHERE r.reverses_id=p.id AND r.effective_on<=selected),0)>0)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_BENEFIT_CAPACITY_REQUIRED'; END IF;
    IF prepaid THEN
      IF first_on<(source->>'benefitStartsOn')::date OR last_on>(source->>'benefitThroughOn')::date THEN
        RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PREPAID_BENEFIT_REQUIRED';
      END IF;
      entries:=jsonb_build_array(crest_private.book_category181(tenant,(d->>'mappingId')::uuid,'book_release',amount,selected,observed),
        crest_private.book_mapped181(tenant,'prepaid','book_prepaid',-amount,selected,observed));
    ELSE
      IF service<(source->>'acquiredOn')::date OR service>first_on
        OR EXISTS(SELECT FROM unnest(ARRAY['residualCents','placedInServiceOn','method','usefulLifeMonths']) axis
          WHERE source->>axis IS NOT NULL AND d->>axis IS DISTINCT FROM source->>axis)
      THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DEPRECIATION_REVIEW_REQUIRED'; END IF;
      entries:=jsonb_build_array(crest_private.book_mapped181(tenant,'depreciation_expense','book_depreciation',amount,selected,observed),
        crest_private.book_mapped181(tenant,'accumulated_depreciation','book_accumulated',-amount,selected,observed));
    END IF;
  END IF;
  RETURN jsonb_build_object('template',CASE WHEN prepaid THEN 'P32' ELSE 'P25' END,'source',source,'lines',entries);
END $sql$;

CREATE FUNCTION crest_private.book_dispose181(
  tenant uuid,zone text,input jsonb,source jsonb,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  selected date:=(input->>'effectiveOn')::date; d jsonb:=input->'detail'; basis bigint:=(source->>'basisCents')::bigint;
  gross bigint:=(d->>'grossCents')::bigint; tax bigint:=(d->>'taxCents')::bigint; net bigint;
  accumulated bigint:=(source->>'recognizedCents')::bigint; difference bigint;
  entries jsonb:='[]'; money jsonb; jurisdiction jsonb; t crest.tax_payable_mapping_versions;
BEGIN
  IF source->>'assetType'<>'fixed_asset' OR source->>'disposedOn' IS NOT NULL OR basis<>(input->>'cents')::bigint
    OR (source->>'lastOn')::date>selected OR tax>gross OR accumulated>basis THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_FULL_DISPOSAL_REQUIRED';
  END IF;
  net:=gross-tax;difference:=net-(basis-accumulated);
  IF gross>0 THEN
    IF d->>'settlement'='received' THEN
      money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',gross);
      entries:=entries||crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',gross,observed);
    ELSE
      entries:=entries||crest_private.book_mapped181(tenant,'other_receivable','book_claim',gross,selected,observed);
    END IF;
  END IF;
  IF accumulated>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,'accumulated_depreciation','book_accumulated',accumulated,selected,observed);
  END IF;
  IF difference<0 THEN entries:=entries||crest_private.book_mapped181(tenant,'disposal_loss','book_loss',-difference,selected,observed); END IF;
  entries:=entries||crest_private.book_mapped181(tenant,'fixed_asset','book_basis',-basis,selected,observed);
  IF difference>0 THEN entries:=entries||crest_private.book_mapped181(tenant,'disposal_gain','book_gain',-difference,selected,observed); END IF;
  IF tax>0 THEN
    SELECT m.* INTO t FROM crest.tax_payable_mapping_versions m JOIN crest.accounts a
      ON (a.business_id,a.id)=(m.business_id,m.account_id)
    WHERE (m.business_id,m.id)=(tenant,(d->>'taxMappingId')::uuid) AND m.effective_from<=selected AND m.created_at<=observed
      AND crest_private.invoice_tax_payable_account_matches(a) AND NOT EXISTS(
        SELECT FROM crest.tax_payable_mapping_versions later WHERE (later.business_id,later.jurisdiction)=(tenant,m.jurisdiction)
          AND later.effective_from<=selected AND later.created_at<=observed AND later.version>m.version);
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DISPOSAL_TAX_REQUIRED'; END IF;
    jurisdiction:=jsonb_build_object('id',t.id,'jurisdiction',t.jurisdiction,'cents',tax::text);
    entries:=entries||crest_private.book_line181(tenant,t.account_id,NULL,'book_tax',-tax,observed);
  END IF;
  RETURN jsonb_build_object('template','P26','source',source,'lines',entries,'money',money,'tax',jurisdiction,
    'disposal',jsonb_build_object('netCents',net::text,'differenceCents',difference::text));
END $sql$;

-- The adviser names each component. A reduction of accumulated depreciation
-- is a debit. A recoverable purchase-tax reduction is a credit to 1180.
CREATE FUNCTION crest_private.book_supplier_credit181(tenant uuid,input jsonb,source jsonb,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d jsonb:=input->'detail'; selected date:=(input->>'effectiveOn')::date; amount bigint:=(input->>'cents')::bigint;
  basis bigint:=(d->>'basisReductionCents')::bigint; accumulated bigint:=(d->>'accumulatedReductionCents')::bigint;
  recovery bigint:=(d->>'recoveryCents')::bigint; tax bigint:=(d->>'taxReductionCents')::bigint;
  prepaid boolean:=source->>'assetType'='prepaid'; disposed boolean:=source->>'disposedOn' IS NOT NULL; entries jsonb;
  residual numeric:=coalesce((source->>'residualCents')::numeric,0);
BEGIN
  IF amount::numeric+accumulated<>basis::numeric+recovery+tax OR amount>(source->>'refundableCents')::numeric
    OR tax>(source->>'recoverableTaxCents')::numeric OR (source->>'lastOn')::date>selected
    OR (disposed AND (basis<>0 OR accumulated<>0))
    OR (prepaid AND (accumulated<>0 OR recovery>(source->>'recognizedCents')::numeric))
    OR accumulated>(source->>'recognizedCents')::numeric OR basis>(source->>'basisCents')::numeric
    OR basis-accumulated>(source->>'carryingCents')::numeric
    OR (basis<(source->>'basisCents')::numeric AND (source->>'carryingCents')::numeric-basis+accumulated<residual)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_SUPPLIER_COMPONENTS_REQUIRED'; END IF;
  entries:=jsonb_build_array(crest_private.book_mapped181(tenant,'other_receivable','book_claim',amount,selected,observed));
  IF accumulated>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,'accumulated_depreciation','book_accumulated',accumulated,selected,observed);
  END IF;
  IF basis>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,CASE WHEN prepaid THEN 'prepaid' ELSE 'fixed_asset' END,
      CASE WHEN prepaid THEN 'book_prepaid' ELSE 'book_basis' END,-basis,selected,observed);
  END IF;
  IF recovery>0 THEN
    entries:=entries||crest_private.book_category181(tenant,(d->>'recoveryMappingId')::uuid,'book_recovery',-recovery,selected,observed);
  END IF;
  IF tax>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,'purchase_tax_recoverable','book_tax_asset',-tax,selected,observed);
  END IF;
  RETURN jsonb_build_object('template','P16','source',source,'lines',entries);
END $sql$;

CREATE FUNCTION crest_private.book_capital_plan181(
  tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE k text:=input->>'kind'; source jsonb;
BEGIN
  IF k IN ('capitalize','prepayment','asset_purchase') THEN
    RETURN crest_private.book_acquire181(tenant,zone,input,observed,before_sequence);
  END IF;
  source:=crest_private.book_basis181(tenant,(input->>'targetId')::uuid,(input->>'effectiveOn')::date,before_sequence);
  CASE k
    WHEN 'depreciation','release','recognition_reversal' THEN
      RETURN crest_private.book_recognize181(tenant,input,source,observed,before_sequence);
    WHEN 'disposal' THEN RETURN crest_private.book_dispose181(tenant,zone,input,source,observed);
    WHEN 'supplier_credit' THEN RETURN crest_private.book_supplier_credit181(tenant,input,source,observed);
    ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_CAPITAL_PLAN_REQUIRED';
  END CASE;
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_category181(uuid,uuid,text,bigint,date,timestamptz),
  crest_private.book_recognize181(uuid,jsonb,jsonb,timestamptz,bigint),
  crest_private.book_dispose181(uuid,text,jsonb,jsonb,timestamptz),
  crest_private.book_supplier_credit181(uuid,jsonb,jsonb,timestamptz),
  crest_private.book_capital_plan181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_category181(uuid,uuid,text,bigint,date,timestamptz),
  crest_private.book_recognize181(uuid,jsonb,jsonb,timestamptz,bigint),
  crest_private.book_dispose181(uuid,text,jsonb,jsonb,timestamptz),
  crest_private.book_supplier_credit181(uuid,jsonb,jsonb,timestamptz),
  crest_private.book_capital_plan181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
