-- D03 amount plans. Tax, book methods and ownership must be supported by
-- the selected source and documents. There is no threshold or tax default.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_capital_valid181(k text,d jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE common constant text[]:=ARRAY['subjectId','label','category','vendor','ownershipEvidence','businessUseEvidence'];
BEGIN
  IF k IN ('asset_purchase','capitalize','prepayment') THEN
    IF (crest_private.unclassified_uuid(d->'subjectId') AND crest_private.business_transfer_text(d->'label',200)
      AND crest_private.business_transfer_text(d->'category',200) AND crest_private.business_transfer_text(d->'vendor',200)
      AND crest_private.unclassified_document(d->'ownershipEvidence') AND crest_private.unclassified_document(d->'businessUseEvidence'))
      IS NOT TRUE THEN RETURN false; END IF;
    d:=d-common;
    IF k<>'capitalize' THEN
      IF (crest_private.book_money_valid181(d->'money') AND crest_private.book_amount181(d->'taxCents')
        AND d->>'taxTreatment' IN ('included','recoverable') AND crest_private.unclassified_document(d->'taxReview'))
        IS NOT TRUE THEN RETURN false; END IF;
      d:=d-ARRAY['money','taxCents','taxTreatment','taxReview'];
    END IF;
    IF k='prepayment' THEN
      RETURN d-ARRAY['benefitStartsOn','benefitThroughOn']='{}'
        AND crest_private.book_date181(d->'benefitStartsOn') AND crest_private.book_date181(d->'benefitThroughOn')
        AND d->>'benefitStartsOn'<=d->>'benefitThroughOn';
    END IF;
    RETURN coalesce(d-ARRAY['placedInServiceOn','residualCents','method','usefulLifeMonths']='{}'
      AND (d->'placedInServiceOn'='null' OR crest_private.book_date181(d->'placedInServiceOn'))
      AND (d->'residualCents'='null' OR crest_private.book_amount181(d->'residualCents'))
      AND (d->'method'='null' OR crest_private.business_transfer_text(d->'method',200))
      AND (d->'usefulLifeMonths'='null' OR (crest_private.book_amount181(d->'usefulLifeMonths')
        AND d->>'usefulLifeMonths'<>'0')),false);
  ELSIF k IN ('depreciation','release') THEN
    IF (crest_private.book_date181(d->'startsOn') AND crest_private.book_date181(d->'throughOn')
      AND d->>'throughOn'>=d->>'startsOn') IS NOT TRUE THEN RETURN false; END IF;
    d:=d-ARRAY['startsOn','throughOn'];
    IF k='release' THEN RETURN d-'mappingId'='{}' AND crest_private.unclassified_uuid(d->'mappingId'); END IF;
    RETURN coalesce(d-ARRAY['placedInServiceOn','residualCents','method','usefulLifeMonths']='{}'
      AND crest_private.book_date181(d->'placedInServiceOn') AND crest_private.book_amount181(d->'residualCents')
      AND crest_private.business_transfer_text(d->'method',200)
      AND (d->'usefulLifeMonths'='null' OR (crest_private.book_amount181(d->'usefulLifeMonths')
        AND d->>'usefulLifeMonths'<>'0')),false);
  ELSIF k='recognition_reversal' THEN RETURN d='{}';
  ELSIF k='disposal' THEN
    RETURN coalesce(d-ARRAY['grossCents','taxCents','taxMappingId','taxReview','settlement','money','counterparty','claimReference']='{}'
      AND crest_private.book_amount181(d->'grossCents') AND crest_private.book_amount181(d->'taxCents')
      AND CASE WHEN d->>'taxCents'='0' THEN d->'taxMappingId'='null' ELSE crest_private.unclassified_uuid(d->'taxMappingId') END
      AND crest_private.unclassified_document(d->'taxReview') AND crest_private.business_transfer_text(d->'counterparty',200)
      AND CASE d->>'settlement'
        WHEN 'none' THEN d->>'grossCents'='0' AND d->'money'='null' AND d->'claimReference'='null'
        WHEN 'received' THEN d->>'grossCents'<>'0' AND crest_private.book_money_valid181(d->'money') AND d->'claimReference'='null'
        WHEN 'claim' THEN d->>'grossCents'<>'0' AND d->'money'='null' AND crest_private.business_transfer_text(d->'claimReference',200)
        ELSE false END,false);
  ELSIF k='supplier_credit' THEN
    RETURN coalesce(d-ARRAY['basisReductionCents','accumulatedReductionCents','recoveryCents','recoveryMappingId',
      'taxReductionCents','supplier','claimReference','unconditional','taxReview']='{}'
      AND crest_private.book_amount181(d->'basisReductionCents') AND crest_private.book_amount181(d->'accumulatedReductionCents')
      AND crest_private.book_amount181(d->'recoveryCents') AND crest_private.book_amount181(d->'taxReductionCents')
      AND CASE WHEN d->>'recoveryCents'='0' THEN d->'recoveryMappingId'='null'
        ELSE crest_private.unclassified_uuid(d->'recoveryMappingId') END
      AND crest_private.unclassified_document(d->'taxReview') AND crest_private.business_transfer_text(d->'supplier',200)
      AND crest_private.business_transfer_text(d->'claimReference',200) AND d->'unconditional'='true'::jsonb,false);
  END IF;
  RETURN false;
END $sql$;

CREATE FUNCTION crest_private.book_acquire181(
  tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d jsonb:=input->'detail'; k text:=input->>'kind'; prepaid boolean:=k='prepayment'; selected date:=(input->>'effectiveOn')::date;
  amount bigint:=(input->>'cents')::bigint; recoverable bigint:=0; source jsonb; entries jsonb; money jsonb; basis bigint;
  subject uuid:=(d->>'subjectId')::uuid; acquired date:=selected;
BEGIN
  IF EXISTS(SELECT FROM crest.unclassified_capital_resolutions c JOIN crest.unclassified_outflow_resolutions r
    ON (r.business_id,r.id)=(c.business_id,c.id) JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE c.business_id=tenant AND c.schedule->>'subjectId'=subject::text AND r.action='classify'
      AND (before_sequence IS NULL OR g.commit_sequence<before_sequence))
    OR EXISTS(SELECT FROM crest.opening_posted_components c WHERE c.business_id=tenant
       AND c.source_kind='equipment_cost' AND c.basis#>>'{source,detail,assetId}'=subject::text)
    OR (before_sequence IS NULL AND EXISTS(SELECT FROM crest.book_adjustments b WHERE b.business_id=tenant
      AND b.kind IN ('asset_purchase','capitalize','prepayment') AND (b.request#>>'{input,detail,subjectId}')::uuid=subject))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REGISTER_DISTINCT_SUBJECT_REQUIRED'; END IF;
  IF k='capitalize' THEN
    source:=crest_private.book_cost181(tenant,(input->>'costLineId')::uuid,amount,selected,before_sequence);
    SELECT e.effective_on INTO STRICT acquired FROM crest.journal_lines l
      JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
      JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
      WHERE (l.business_id,l.id)=(tenant,(source->>'rootLineId')::uuid);
  ELSE
    IF (d->>'taxCents')::bigint>amount THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PURCHASE_TAX_REQUIRED'; END IF;
    IF d->>'taxTreatment'='recoverable' THEN recoverable:=(d->>'taxCents')::bigint; END IF;
    money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',-amount);
  END IF;
  basis:=amount-recoverable;
  IF basis<=0 OR (d->>'residualCents')::bigint>basis OR (d->>'benefitStartsOn')::date<selected
    OR (d->>'placedInServiceOn')::date NOT BETWEEN acquired AND selected
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ACQUISITION_BASIS_REQUIRED'; END IF;
  entries:=jsonb_build_array(crest_private.book_mapped181(tenant,CASE WHEN prepaid THEN 'prepaid' ELSE 'fixed_asset' END,
    CASE WHEN prepaid THEN 'book_prepaid' ELSE 'book_basis' END,basis,selected,observed));
  IF recoverable>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,'purchase_tax_recoverable','book_tax_asset',recoverable,selected,observed);
  END IF;
  IF k='capitalize' THEN
    entries:=entries||crest_private.book_line181(tenant,(source->>'accountId')::uuid,(source->>'mappingId')::uuid,
      'book_cost_from',-amount,observed);
  ELSE
    entries:=entries||crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',-amount,observed);
  END IF;
  RETURN jsonb_build_object('template',CASE k WHEN 'capitalize' THEN 'P24' WHEN 'prepayment' THEN 'P12' ELSE 'P23' END,
    'source',source,'money',money,'lines',entries,'capital',jsonb_build_object('subjectId',subject,'acquiredOn',acquired,
      'basisCents',basis::text,'recoverableTaxCents',recoverable::text));
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_capital_valid181(text,jsonb),
  crest_private.book_acquire181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_capital_valid181(text,jsonb),
  crest_private.book_acquire181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
