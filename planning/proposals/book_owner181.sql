-- Owner-paid costs do not invent a withdrawal from a Crest channel.
-- Personal portions never enter the business journal. A due-owner balance
-- remains a real, consumable obligation with the normal repayment controls.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_owner_valid181(k text,d jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE p jsonb:=d->'payment';
BEGIN
  IF k='owner_deposit' THEN RETURN d-'money'='{}' AND crest_private.book_money_valid181(d->'money'); END IF;
  IF k='reduce_supplier_bill' THEN
    RETURN coalesce(d-ARRAY['unconditional','creditReference']='{}' AND d->'unconditional'='true'
      AND crest_private.business_transfer_text(d->'creditReference',200),false);
  END IF;
  IF (jsonb_typeof(p)='object' AND p-ARRAY['idNamespace','externalId','rawReference','confirmed']='{}'
      AND jsonb_typeof(p->'idNamespace')='string' AND p->>'idNamespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
      AND crest_private.business_transfer_text(p->'externalId',200) AND crest_private.business_transfer_text(p->'rawReference',1000)
      AND p->'confirmed'='true' AND d->>'funding' IN ('contribution','reimbursement_due')) IS NOT TRUE THEN RETURN false; END IF;
  d:=d-ARRAY['payment','funding'];
  IF k='owner_ap_payment' THEN RETURN d='{}'; END IF;
  RETURN coalesce(k='owner_purchase' AND d-ARRAY['grossCents','excludedCents','taxCents','taxTreatment',
      'vendor','mappingId','description','taxReview']='{}'
    AND crest_private.book_amount181(d->'grossCents') AND crest_private.book_amount181(d->'excludedCents')
    AND crest_private.book_amount181(d->'taxCents') AND d->>'taxTreatment' IN ('included','recoverable')
    AND crest_private.business_transfer_text(d->'vendor',200) AND crest_private.business_transfer_text(d->'description',500)
    AND crest_private.unclassified_uuid(d->'mappingId') AND crest_private.unclassified_document(d->'taxReview'),false);
END $sql$;

CREATE FUNCTION crest_private.book_payable181(
  tenant uuid,payable uuid,amount bigint,selected date,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE cap jsonb; available numeric;
BEGIN
  cap:=crest_private.supplier_payable_capacity_context(tenant,payable,before_sequence);
  WITH dated AS (
    SELECT selected AS day,(cap->>'originalCents')::numeric AS cents
    UNION ALL SELECT greatest(selected,x.effective_on),-x.signed_paid
      FROM crest_private.supplier_payable_settlement_deltas(tenant,payable) x
      WHERE before_sequence IS NULL OR x.commit_sequence<before_sequence
  ), positions AS (SELECT sum(sum(cents)) OVER(ORDER BY day) AS balance FROM dated GROUP BY day)
  SELECT min(balance) INTO available FROM positions;
  IF cap IS NULL OR (cap->>'originEffectiveOn')::date>selected OR available<amount THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_BILL_REMAINING_REQUIRED';
  END IF;
  RETURN jsonb_build_object('id',payable,'startedOn',cap->'originEffectiveOn','eventId',cap->'originEventId',
    'historySha256',cap->'sourceSha256','availableCents',available::text,'accountId',cap->'payableAccountId',
    'mappingId',cap->'payableMappingId','label',coalesce(cap#>>'{sourceReview,vendorName}','Supplier bill'));
END $sql$;

CREATE FUNCTION crest_private.book_owner181(
  tenant uuid,actor uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind'; selected date:=(input->>'effectiveOn')::date; amount bigint:=(input->>'cents')::bigint;
  d jsonb:=input->'detail'; funding text:=d->>'funding'; money jsonb; source jsonb; entries jsonb;
  payable uuid:=(input->>'targetId')::uuid; original jsonb; tax bigint:=0; template_key text;
BEGIN
  IF k IN ('owner_purchase','owner_ap_payment') AND before_sequence IS NULL AND EXISTS(
    SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.created_by)=(tenant,actor)
      AND b.kind IN ('owner_purchase','owner_ap_payment') AND
      (b.request#>>'{input,detail,payment,idNamespace}',b.request#>>'{input,detail,payment,externalId}')=
      (d#>>'{payment,idNamespace}',d#>>'{payment,externalId}'))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EVIDENCE_ALREADY_POSTED'; END IF;
  IF k='owner_deposit' THEN
    funding:='contribution';template_key:='P21';
    money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',amount);
    entries:=jsonb_build_array(crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',amount,observed));
  ELSIF k='owner_purchase' THEN
    template_key:='P13';
    IF (d->>'grossCents')::numeric<>amount::numeric+(d->>'excludedCents')::numeric OR (d->>'taxCents')::numeric>=amount THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_OWNER_EXCLUSION_REQUIRED';
    END IF;
    IF d->>'taxTreatment'='recoverable' THEN tax:=(d->>'taxCents')::bigint; END IF;
    entries:=jsonb_build_array(crest_private.book_category181(tenant,(d->>'mappingId')::uuid,'book_split',amount-tax,selected,observed));
  ELSIF k IN ('owner_ap_payment','reduce_supplier_bill') THEN
    source:=crest_private.book_payable181(tenant,payable,amount,selected,before_sequence);
    template_key:=CASE WHEN k='owner_ap_payment' THEN 'P15' ELSE 'P16' END;
    entries:=jsonb_build_array(crest_private.book_line181(tenant,(source->>'accountId')::uuid,
      (source->>'mappingId')::uuid,'book_supplier',amount,observed));
    IF k='reduce_supplier_bill' THEN
      original:=crest_private.book_cost181(tenant,(input->>'costLineId')::uuid,amount,selected,before_sequence);
      IF NOT EXISTS(SELECT FROM crest.journal_lines l
        WHERE (l.business_id,l.id,l.supplier_payable_id,l.purpose)=
          (tenant,(original->>'rootLineId')::uuid,payable,'supplier_bill_cost'))
      THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ORIGINAL_SUPPLIER_COST_REQUIRED'; END IF;
      source:=source||jsonb_build_object('cost',original);
      entries:=entries||crest_private.book_line181(tenant,(original->>'accountId')::uuid,
        (original->>'mappingId')::uuid,'book_cost_from',-amount,observed);
    END IF;
  ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_FUNDING_PLAN_REQUIRED';
  END IF;
  IF funding IS NOT NULL THEN
    entries:=entries||crest_private.book_mapped181(tenant,CASE funding WHEN 'contribution' THEN 'owner_contribution' ELSE 'due_owner' END,
      CASE funding WHEN 'contribution' THEN 'book_contribution' ELSE 'book_obligation' END,-amount,selected,observed);
  END IF;
  IF tax>0 THEN entries:=entries||crest_private.book_mapped181(tenant,'purchase_tax_recoverable','book_tax_asset',tax,selected,observed); END IF;
  RETURN jsonb_build_object('template',template_key,'source',source,'money',money,'lines',entries,'funding',funding);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_owner_valid181(text,jsonb),
  crest_private.book_payable181(uuid,uuid,bigint,date,bigint),
  crest_private.book_owner181(uuid,uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_owner_valid181(text,jsonb),
  crest_private.book_payable181(uuid,uuid,bigint,date,bigint),
  crest_private.book_owner181(uuid,uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
