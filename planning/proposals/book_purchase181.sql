-- Same-day payment from a dedicated account, including a personal share
-- (draw) and several business purposes on one validated expense revision.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_split_valid181(d jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE k constant text[]:=ARRAY['money','revision','parts','personalCents','personalTaxCents','taxCents',
  'taxTreatment','receiptId','missingReceiptReason','unknownVendorReason']; part jsonb; gross numeric; tax numeric;
BEGIN
  IF (d?&k AND d-k='{}' AND crest_private.book_money_valid181(d->'money')
    AND crest_private.book_amount181(d->'revision') AND d->>'revision'<>'0'
    AND jsonb_typeof(d->'parts')='array' AND crest_private.book_amount181(d->'personalCents')
    AND crest_private.book_amount181(d->'personalTaxCents') AND crest_private.book_amount181(d->'taxCents')
    AND CASE WHEN d->>'taxCents'='0' THEN d->>'taxTreatment'='none' ELSE d->>'taxTreatment'='verified_nonrecoverable' END
    AND CASE WHEN d->'receiptId'='null' THEN crest_private.business_transfer_text(d->'missingReceiptReason',1000)
      ELSE crest_private.unclassified_uuid(d->'receiptId') AND d->'missingReceiptReason'='null' END
    AND (d->'unknownVendorReason'='null' OR crest_private.business_transfer_text(d->'unknownVendorReason',1000)))
      IS NOT TRUE THEN RETURN false; END IF;
  IF jsonb_array_length(d->'parts') NOT BETWEEN 1 AND 40 THEN RETURN false; END IF;
  gross:=(d->>'personalCents')::numeric;tax:=(d->>'personalTaxCents')::numeric;
  IF tax>gross THEN RETURN false; END IF;
  FOR part IN SELECT * FROM jsonb_array_elements(d->'parts') LOOP
    IF (jsonb_typeof(part)='object' AND part-ARRAY['mappingId','cents','taxCents']='{}'
      AND crest_private.unclassified_uuid(part->'mappingId') AND crest_private.book_amount181(part->'cents')
      AND part->>'cents'<>'0' AND crest_private.book_amount181(part->'taxCents')) IS NOT TRUE THEN RETURN false; END IF;
    IF (part->>'taxCents')::numeric>(part->>'cents')::numeric THEN RETURN false; END IF;
    tax:=tax+(part->>'taxCents')::numeric;
  END LOOP;
  RETURN tax=(d->>'taxCents')::numeric AND
    (SELECT count(DISTINCT p->>'mappingId') FROM jsonb_array_elements(d->'parts') p)=jsonb_array_length(d->'parts');
END $sql$;

CREATE FUNCTION crest_private.book_purchase181(
  tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d jsonb:=input->'detail'; selected date:=(input->>'effectiveOn')::date;
  amount bigint:=(input->>'cents')::bigint; personal bigint:=(d->>'personalCents')::bigint;
  draft crest.expense_revisions; mapping crest.account_mapping_versions; part jsonb; entries jsonb:='[]'; money jsonb;
  receipt_sha text; source jsonb;
BEGIN
  SELECT * INTO draft FROM crest.expense_revisions r WHERE (r.business_id,r.expense_id)=(tenant,(input->>'targetId')::uuid)
    ORDER BY r.revision DESC LIMIT 1;
  IF NOT FOUND OR (draft.revision,draft.payload->>'paidOn',draft.payload->>'currency',draft.payload->>'amountCents',
      draft.payload->'voided',draft.payload->>'vendor' IS NULL) IS DISTINCT FROM
        ((d->>'revision')::bigint,selected::text,'USD',amount::text,'false'::jsonb,d->>'unknownVendorReason' IS NOT NULL)
    OR draft.recorded_at>observed OR (before_sequence IS NULL AND EXISTS(SELECT FROM crest.posted_expenses p
      WHERE (p.business_id,p.expense_id)=(tenant,draft.expense_id))) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EXPENSE_REVISION_REQUIRED';
  END IF;
  IF d->>'receiptId' IS NOT NULL THEN
    SELECT crest_private.clearing_hash177(r.candidate) INTO receipt_sha FROM crest.expense_receipt_revisions r
    WHERE (r.business_id,r.expense_id,r.expense_revision,r.receipt_id,r.revision)=
      (tenant,draft.expense_id,draft.revision,(d->>'receiptId')::uuid,2)
      AND r.candidate IS NOT NULL AND r.recorded_at<=observed;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EXPENSE_RECEIPT_REQUIRED'; END IF;
  END IF;
  mapping:=crest_private.book_fixed181(tenant,'category_'||(draft.payload->>'category'),selected,observed);
  IF d#>>'{parts,0,mappingId}' IS DISTINCT FROM mapping.id::text OR
    (SELECT sum((p->>'cents')::numeric) FROM jsonb_array_elements(d->'parts') p)+personal<>amount
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PURCHASE_SPLIT_REQUIRED'; END IF;
  FOR part IN SELECT * FROM jsonb_array_elements(d->'parts') LOOP
    entries:=entries||crest_private.book_category181(tenant,(part->>'mappingId')::uuid,'book_split',
      (part->>'cents')::bigint,selected,observed);
  END LOOP;
  IF personal>0 THEN entries:=entries||crest_private.book_mapped181(tenant,'owner_draw','book_draw',personal,selected,observed); END IF;
  money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',-amount);
  entries:=entries||crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',-amount,observed);
  source:=jsonb_build_object('id',draft.expense_id,'revision',draft.revision::text,'startedOn',selected,
    'label',draft.payload->>'description','vendor',draft.payload->>'vendor','receiptSha256',receipt_sha,
    'historySha256',crest_private.clearing_hash177(draft.payload),'businessCents',(amount-personal)::text);
  RETURN jsonb_build_object('template','P12','source',source,'lines',entries,'money',money);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_split_valid181(jsonb),
  crest_private.book_purchase181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_split_valid181(jsonb),
  crest_private.book_purchase181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
