-- One movement and one exact external identity per reviewed payment.
-- Do not create provider evidence for owner custody or a journal-only change.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_amount181(value jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT CASE WHEN jsonb_typeof(value)='string' AND value#>>'{}'~'^(0|[1-9][0-9]{0,18})$'
    THEN (value#>>'{}')::numeric<=9223372036854775807 ELSE false END
$sql$;
CREATE FUNCTION crest_private.book_date181(value jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $sql$
BEGIN
  RETURN CASE WHEN jsonb_typeof(value)='string' AND value#>>'{}'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    THEN (value#>>'{}')::date BETWEEN DATE '1900-01-01' AND DATE '9999-12-31' ELSE false END;
EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN RETURN false;
END $sql$;
CREATE FUNCTION crest_private.book_money_valid181(m jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT coalesce(jsonb_typeof(m)='object' AND m-ARRAY['channelId','idNamespace','externalId','rawReference','confirmed']='{}'
    AND crest_private.unclassified_uuid(m->'channelId') AND jsonb_typeof(m->'idNamespace')='string'
    AND m->>'idNamespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
    AND crest_private.business_transfer_text(m->'externalId',200)
    AND crest_private.business_transfer_text(m->'rawReference',1000)
    AND m->'confirmed'='true'::jsonb,false)
$sql$;
CREATE FUNCTION crest_private.book_cash_valid181(k text,d jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
BEGIN
  IF NOT crest_private.book_money_valid181(d->'money') THEN RETURN false; END IF;
  RETURN coalesce(CASE
    WHEN k='borrow' THEN d-ARRAY['money','lender','agreementReference']='{}'
       AND crest_private.business_transfer_text(d->'lender',200)
       AND crest_private.business_transfer_text(d->'agreementReference',200)
    WHEN k='debt_payment' THEN d-ARRAY['money','principalCents','interestCents']='{}'
       AND crest_private.book_amount181(d->'principalCents') AND crest_private.book_amount181(d->'interestCents')
    WHEN k='tax_remittance' THEN d-ARRAY['money','startsOn','throughOn','filingReference']='{}'
       AND crest_private.book_date181(d->'startsOn') AND crest_private.book_date181(d->'throughOn')
       AND d->>'startsOn'<=d->>'throughOn' AND crest_private.business_transfer_text(d->'filingReference',200)
    WHEN k='other_income' THEN d-ARRAY['money','classification']='{}'
       AND d->>'classification' IN ('bank_interest','documented_non_service')
    WHEN k='claim_settlement' THEN d-'money'='{}'
    WHEN k='owner_draw' THEN d-ARRAY['money','ownerApproved']='{}' AND d->'ownerApproved'='true'::jsonb
    WHEN k IN ('cash_loss','cash_gain') THEN d-ARRAY['money','countedCents','cause','verified']='{}'
       AND crest_private.book_amount181(d->'countedCents') AND crest_private.business_transfer_text(d->'cause',500)
       AND d->'verified'='true'::jsonb
    ELSE false END,false);
END $sql$;

CREATE FUNCTION crest_private.book_fixed181(tenant uuid,purpose_key text,selected date,observed timestamptz)
RETURNS crest.account_mapping_versions LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE m crest.account_mapping_versions;
BEGIN
  SELECT * INTO m FROM crest.account_mapping_versions v WHERE (v.business_id,v.purpose)=(tenant,purpose_key)
    AND v.effective_from<=selected AND v.created_at<=observed ORDER BY v.version DESC LIMIT 1;
  IF m.id IS NULL OR NOT EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id)=(tenant,m.account_id)
    AND crest_private.fixed_finance_mapping_matches(purpose_key,a)) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_MAPPING_REQUIRED',DETAIL=purpose_key;
  END IF;
  RETURN m;
END $sql$;

CREATE FUNCTION crest_private.book_mapped181(
  tenant uuid,purpose_key text,tag text,signed_amount bigint,selected date,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE m crest.account_mapping_versions;
BEGIN
  m:=crest_private.book_fixed181(tenant,purpose_key,selected,observed);
  RETURN crest_private.book_line181(tenant,m.account_id,m.id,tag,signed_amount,observed);
END $sql$;

CREATE FUNCTION crest_private.book_money181(
  tenant uuid,zone text,selected date,observed timestamptz,m jsonb,signed_amount bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE v crest.money_channel_versions; active_on date; provider text;
BEGIN
  active_on:=(CASE WHEN isfinite(observed) THEN observed ELSE statement_timestamp() END AT TIME ZONE zone)::date;
  SELECT * INTO v FROM crest.money_channel_versions x
  WHERE (x.business_id,x.channel_id)=(tenant,(m->>'channelId')::uuid) AND x.created_at<=observed AND x.effective_from<=selected
  ORDER BY x.version DESC LIMIT 1;
  IF (v.active AND v.ownership_scope IN ('dedicated_business','physical_business_cash')
      AND ((v.opening_state='verified_zero' AND v.opening_on<=selected)
        OR crest_private.opening_channel_approved(v,selected,zone))
      AND EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id)=(tenant,v.account_id)
        AND crest_private.money_channel_account_matches(v.kind,v.ownership_scope,a))
      AND (SELECT c.active FROM crest.money_channel_versions c WHERE (c.business_id,c.channel_id)=(tenant,v.channel_id)
        AND c.effective_from<=active_on AND c.created_at<=observed ORDER BY c.version DESC LIMIT 1)) IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_MONEY_CHANNEL_REQUIRED'; END IF;
  provider:=coalesce(v.provider_namespace,'physical_cash');
  IF NOT isfinite(observed) AND EXISTS(SELECT FROM crest.external_money_evidence x WHERE
    (x.business_id,x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id)=
    (tenant,provider,v.account_id,m->>'idNamespace',m->>'externalId')) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EVIDENCE_ALREADY_POSTED';
  END IF;
  RETURN jsonb_build_object('channelId',v.channel_id,'versionId',v.id,'label',v.label,'kind',v.kind,'accountId',v.account_id,
    'providerNamespace',provider,'signedCents',signed_amount::text);
END $sql$;

CREATE FUNCTION crest_private.book_count181(
  tenant uuid,account uuid,selected date,before_sequence bigint,measured bigint,variance bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE ledger numeric; last_seq bigint;
BEGIN
  SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0),coalesce(max(g.commit_sequence),0)
  INTO ledger,last_seq FROM crest.journal_lines l
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE (l.business_id,l.account_id)=(tenant,account) AND e.effective_on<=selected
    AND (before_sequence IS NULL OR g.commit_sequence<before_sequence);
  IF ledger<0 OR measured-ledger<>variance THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_COUNT_VARIANCE_REQUIRED';
  END IF;
  RETURN jsonb_build_object('ledgerCents',ledger::text,'countedCents',measured::text,'varianceCents',variance::text,
    'lastSequence',last_seq::text);
END $sql$;

CREATE FUNCTION crest_private.book_cash_plan181(
  tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind'; d jsonb:=input->'detail'; amount bigint:=(input->>'cents')::bigint;
  target uuid:=(input->>'targetId')::uuid; selected date:=(input->>'effectiveOn')::date; signed_amount bigint;
  entries jsonb; money jsonb; template_key text; source jsonb; specialist uuid; allocation record;
  principal bigint; interest bigint; purpose_key text; mapping crest.account_mapping_versions;
BEGIN
  signed_amount:=CASE WHEN k IN ('borrow','other_income','claim_settlement','cash_gain') THEN amount ELSE -amount END;
  money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',signed_amount);
  entries:=jsonb_build_array(crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',signed_amount,observed));
  IF k IN ('debt_payment','tax_remittance','claim_settlement') THEN
    purpose_key:=CASE k WHEN 'debt_payment' THEN 'debt_principal' WHEN 'tax_remittance' THEN 'tax_payable_settlement'
      ELSE 'supplier_refund_claim' END;
    SELECT * INTO allocation FROM crest_private.clearing_capacity177(tenant,selected,purpose_key,target,before_sequence);
    IF NOT FOUND OR allocation.started>selected OR allocation.available<coalesce((d->>'principalCents')::bigint,amount)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_OBLIGATION_CAPACITY_REQUIRED'; END IF;
    source:=jsonb_build_object('id',target,'label',allocation.label,'historySha256',allocation.fingerprint,
      'accountId',allocation.account_id,'availableCents',allocation.available::text,'startedOn',allocation.started);
  END IF;
  IF k IN ('cash_gain','cash_loss') THEN
    IF money->>'kind'<>'cash' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PHYSICAL_CASH_REQUIRED'; END IF;
    source:=crest_private.book_count181(tenant,(money->>'accountId')::uuid,selected,before_sequence,
      (d->>'countedCents')::bigint,signed_amount);
  END IF;
  CASE k
  WHEN 'borrow' THEN
    template_key:='P29';
    entries:=entries||crest_private.book_mapped181(tenant,'debt','book_principal',-amount,selected,observed);
  WHEN 'debt_payment' THEN
    template_key:='P30'; principal:=(d->>'principalCents')::bigint; interest:=(d->>'interestCents')::bigint;
    mapping:=crest_private.book_fixed181(tenant,'debt',selected,observed);
    IF principal::numeric+interest<>amount OR allocation.account_id<>mapping.account_id THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DEBT_SPLIT_REQUIRED';
    END IF;
    IF principal>0 THEN
      entries:=entries||crest_private.book_line181(tenant,mapping.account_id,mapping.id,'book_principal',principal,observed);
    END IF;
    IF interest>0 THEN
      SELECT a.id INTO specialist FROM crest.accounts a WHERE (a.business_id,a.code,a.account_type,a.normal_side)
        =(tenant,'6400','expense','debit') AND a.control_kind IS NULL;
      entries:=entries||crest_private.book_line181(tenant,specialist,NULL,'book_interest',interest,observed);
    END IF;
  WHEN 'tax_remittance' THEN
    template_key:='P28';
    IF (d->>'throughOn')::date>selected OR NOT EXISTS(SELECT FROM crest.tax_payable_mapping_versions t
      JOIN crest.accounts a ON (a.business_id,a.id)=(t.business_id,t.account_id)
      WHERE (t.business_id,t.id,t.account_id,t.jurisdiction)=(tenant,target,allocation.account_id,allocation.label)
        AND t.created_at<=observed AND t.effective_from<=selected AND crest_private.invoice_tax_payable_account_matches(a))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_TAX_PERIOD_REQUIRED'; END IF;
    entries:=entries||crest_private.book_line181(tenant,allocation.account_id,NULL,'book_tax',amount,observed);
  WHEN 'claim_settlement' THEN
    template_key:='P16';
    IF allocation.mapping_id IS NULL OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m
      WHERE (m.business_id,m.id,m.purpose,m.account_id)=(tenant,allocation.mapping_id,'other_receivable',allocation.account_id))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_CLAIM_REQUIRED'; END IF;
    entries:=entries||crest_private.book_line181(tenant,allocation.account_id,allocation.mapping_id,'book_claim',-amount,observed);
  WHEN 'other_income','cash_gain' THEN
    template_key:=CASE WHEN k='cash_gain' THEN 'P38' ELSE 'P37' END;
    entries:=entries||crest_private.book_mapped181(tenant,'other_income','book_income',-amount,selected,observed);
  WHEN 'cash_loss' THEN
    template_key:='P38';
    SELECT a.id INTO specialist FROM crest.accounts a WHERE (a.business_id,a.code,a.account_type,a.normal_side)
      =(tenant,'6100','expense','debit') AND a.control_kind IS NULL;
    entries:=entries||crest_private.book_line181(tenant,specialist,NULL,'book_shortage',amount,observed);
  WHEN 'owner_draw' THEN
    template_key:='P22';
    entries:=entries||crest_private.book_mapped181(tenant,'owner_draw','book_draw',amount,selected,observed);
  ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_CASH_PLAN_REQUIRED';
  END CASE;
  RETURN jsonb_build_object('template',template_key,'source',source,'money',money,'lines',entries);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_amount181(jsonb),
  crest_private.book_date181(jsonb),
  crest_private.book_money_valid181(jsonb),
  crest_private.book_cash_valid181(text,jsonb),
  crest_private.book_fixed181(uuid,text,date,timestamptz),
  crest_private.book_mapped181(uuid,text,text,bigint,date,timestamptz),
  crest_private.book_money181(uuid,text,date,timestamptz,jsonb,bigint),
  crest_private.book_count181(uuid,uuid,date,bigint,bigint,bigint),
  crest_private.book_cash_plan181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_amount181(jsonb),
  crest_private.book_date181(jsonb),
  crest_private.book_money_valid181(jsonb),
  crest_private.book_cash_valid181(text,jsonb),
  crest_private.book_fixed181(uuid,text,date,timestamptz),
  crest_private.book_mapped181(uuid,text,text,bigint,date,timestamptz),
  crest_private.book_money181(uuid,text,date,timestamptz,jsonb,bigint),
  crest_private.book_count181(uuid,uuid,date,bigint,bigint,bigint),
  crest_private.book_cash_plan181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
