-- Review and replay share the same calculation. Historical replay uses the
-- original posting clock and the prefix before that commit sequence.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_valid181(input jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE
  keys constant text[]:=ARRAY['kind','effectiveOn','cents','costLineId','targetId','reversesId','schedule',
    'approval','policyVersion','itemReference','reason','detail'];
  k text:=input->>'kind';
BEGIN
  IF input IS NULL OR jsonb_typeof(input)<>'object' OR octet_length(input::text)>16384 THEN RETURN false; END IF;
  IF (input?&keys AND input-keys='{}'::jsonb
    AND jsonb_typeof(input->'kind')='string'
    AND jsonb_typeof(input->'effectiveOn')='string' AND input->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    AND jsonb_typeof(input->'cents')='string' AND input->>'cents'~'^[1-9][0-9]{0,18}$'
    AND CASE WHEN k IN ('reclassify','capitalize','reduce_supplier_bill') THEN crest_private.unclassified_uuid(input->'costLineId')
      ELSE input->'costLineId'='null' END
    AND CASE WHEN k='prior_reversal' THEN crest_private.unclassified_uuid(input->'reversesId') AND input->'targetId'='null'
      WHEN k='recognition_reversal' THEN crest_private.unclassified_uuid(input->'reversesId') AND crest_private.unclassified_uuid(input->'targetId')
      WHEN k IN ('owner_deposit','owner_purchase','short_count','excess_count','asset_purchase','prepayment','capitalize','borrow','other_income','owner_draw','cash_gain','cash_loss') THEN
        input->'reversesId'='null' AND input->'targetId'='null'
      ELSE input->'reversesId'='null' AND crest_private.unclassified_uuid(input->'targetId') END
    AND crest_private.unclassified_document(input->'schedule')
    AND crest_private.unclassified_document(input->'approval')
    AND crest_private.business_transfer_text(input->'policyVersion',120)
    AND crest_private.business_transfer_text(input->'itemReference',200)
    AND crest_private.business_transfer_text(input->'reason',1000)
    AND jsonb_typeof(input->'detail')='object'
    AND CASE WHEN k IN ('prior_charge','prior_relief','prior_reversal','reclassify') THEN input->'detail'='{}'::jsonb
      WHEN k IN ('asset_purchase','prepayment','capitalize','depreciation','release','recognition_reversal','disposal','supplier_credit') THEN
        crest_private.book_capital_valid181(k,input->'detail')
      WHEN k IN ('short_count','excess_count','verify_loss','verify_gain','recover_cash','return_cash') THEN crest_private.book_variance_valid181(k,input->'detail')
      WHEN k IN ('owner_deposit','owner_purchase','owner_ap_payment','reduce_supplier_bill') THEN crest_private.book_owner_valid181(k,input->'detail')
      WHEN k='split_purchase' THEN crest_private.book_split_valid181(input->'detail')
      ELSE crest_private.book_cash_valid181(k,input->'detail') END) IS NOT TRUE THEN RETURN false; END IF;
  RETURN (input->>'cents')::numeric<=9223372036854775807
     AND (input->>'effectiveOn')::date BETWEEN DATE '1900-01-01' AND DATE '9999-12-31';
EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN RETURN false;
END $sql$;

CREATE FUNCTION crest_private.book_digest181(d crest.book_adjustments) RETURNS text
LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
 SELECT crest_private.clearing_hash177(jsonb_build_array('crest.book.v1',to_jsonb(d)-'source_sha256'-'created_at'))
$sql$;

CREATE FUNCTION crest_private.book_line181(
  tenant uuid, target uuid, mapping uuid, tag text, signed_amount bigint, observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE snapshot jsonb;
BEGIN
  IF signed_amount IS NULL OR signed_amount=0 THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_LINE_AMOUNT_REQUIRED';
  END IF;
  SELECT jsonb_build_object('accountId',a.id,'version',v.version::text,'code',a.code,'name',v.name,
    'mappingId',mapping,'purpose',tag,'debitCents',greatest(signed_amount,0)::text,
    'creditCents',greatest(-signed_amount,0)::text)
  INTO snapshot FROM crest.accounts a
  JOIN LATERAL(SELECT v.* FROM crest.account_versions v WHERE (v.business_id,v.account_id)=(a.business_id,a.id)
    AND v.created_at<=observed ORDER BY v.version DESC LIMIT 1)v ON v.active
  WHERE (a.business_id,a.id,a.currency)=(tenant,target,'USD')
    AND (mapping IS NULL OR EXISTS(SELECT FROM crest.account_mapping_versions m
      WHERE (m.business_id,m.id,m.account_id)=(tenant,mapping,target) AND m.created_at<=observed
      AND crest_private.fixed_finance_mapping_matches(m.purpose,a)));
  IF snapshot IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ACTIVE_ACCOUNT_REQUIRED'; END IF;
  RETURN snapshot;
END $sql$;

CREATE FUNCTION crest_private.book_ordinary181(a crest.accounts) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT a.account_type='expense' AND a.normal_side='debit' AND a.currency='USD' AND a.control_kind IS NULL
     AND a.code~'^(5[0-9]{3}|6000|6100)$'
$sql$;

-- Keep each destination as a new child of the original cost debit. A second
-- correction uses its own remaining balance and the same root coordinates.
CREATE FUNCTION crest_private.book_cost181(
  tenant uuid, line uuid, amount bigint, selected date, before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE cap record; parent jsonb; base numeric; assigned numeric; debit bigint; original uuid;
BEGIN
  SELECT * INTO cap FROM crest_private.clearing_capacity177(tenant,selected,'supplier_refund_cost',line,before_sequence);
  IF NOT FOUND OR cap.available<amount OR cap.started>selected OR cap.mapping_id IS NULL
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_UNASSIGNED_COST_REQUIRED'; END IF;
  SELECT l.debit_cents,d.review->'source',j.event_id INTO STRICT debit,parent,original
  FROM crest.journal_lines l
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  LEFT JOIN crest.book_adjustments d ON (d.business_id,d.event_id)=(j.business_id,j.event_id)
  JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id,m.account_id)=(l.business_id,l.fixed_mapping_id,l.account_id)
  WHERE (l.business_id,l.id,l.account_id,l.fixed_mapping_id)=(tenant,line,cap.account_id,cap.mapping_id)
    AND crest_private.book_ordinary181(a) AND crest_private.expense_category_mapping_purpose(m.purpose)
    AND l.purpose IN ('expense_cost','supplier_bill_cost','unclassified_expense_target','book_cost_to','book_split');
  SELECT coalesce(sum(b.cents::numeric),0) INTO assigned FROM crest.book_adjustments b
  JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE (b.business_id,b.cost_line_id)=(tenant,line) AND (before_sequence IS NULL OR g.commit_sequence<before_sequence);
  IF assigned+amount>debit THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_RANGE_REQUIRED'; END IF;
  base:=coalesce((parent->>'offsetCents')::numeric,0);
  RETURN jsonb_build_object('id',line,'eventId',original,'rootLineId',coalesce((parent->>'rootLineId')::uuid,line),
    'accountId',cap.account_id,'mappingId',cap.mapping_id,'label',cap.label,'startedOn',cap.started,
    'availableCents',cap.available::text,'offsetCents',(base+assigned)::text,'cents',amount::text,
    'historySha256',cap.fingerprint);
END $sql$;

CREATE FUNCTION crest_private.book_non_cash181(tenant uuid,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind'; amount bigint:=(input->>'cents')::bigint; selected date:=(input->>'effectiveOn')::date;
  target uuid:=(input->>'targetId')::uuid; prior uuid; original crest.book_adjustments; signed_amount bigint;
  source jsonb; destination crest.account_mapping_versions; entries jsonb;
BEGIN
  IF k='reclassify' THEN
    source:=crest_private.book_cost181(tenant,(input->>'costLineId')::uuid,amount,selected,before_sequence);
    SELECT * INTO destination FROM crest.account_mapping_versions m
    WHERE (m.business_id,m.id)=(tenant,target) AND m.effective_from<=selected AND m.created_at<=observed
      AND crest_private.expense_category_mapping_purpose(m.purpose)
      AND NOT EXISTS(SELECT FROM crest.account_mapping_versions v WHERE (v.business_id,v.purpose)=(tenant,m.purpose)
        AND v.effective_from<=selected AND v.created_at<=observed AND v.version>m.version);
    IF destination.account_id IS NULL OR destination.account_id=(source->>'accountId')::uuid
      OR NOT EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id)=(tenant,destination.account_id)
         AND crest_private.book_ordinary181(a)) THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DIFFERENT_CATEGORY_REQUIRED';
    END IF;
    entries:=jsonb_build_array(
      crest_private.book_line181(tenant,destination.account_id,target,'book_cost_to',amount,observed),
      crest_private.book_line181(tenant,(source->>'accountId')::uuid,(source->>'mappingId')::uuid,'book_cost_from',-amount,observed));
  ELSIF k IN ('prior_charge','prior_relief','prior_reversal') THEN
    IF k='prior_reversal' THEN
      SELECT b.* INTO original FROM crest.book_adjustments b
      JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
      JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
      WHERE (b.business_id,b.id,b.cents)=(tenant,(input->>'reversesId')::uuid,amount)
        AND b.kind IN ('prior_charge','prior_relief') AND b.effective_on<=selected
        AND (before_sequence IS NULL OR g.commit_sequence<before_sequence)
        AND b.source_sha256=crest_private.book_digest181(b) AND NOT EXISTS(
          SELECT FROM crest.book_adjustments r JOIN crest.financial_events re ON (re.business_id,re.id)=(r.business_id,r.event_id)
          JOIN crest.atomic_finance_groups rg ON (rg.business_id,rg.id)=(re.business_id,re.group_id)
          WHERE (r.business_id,r.reverses_id)=(tenant,b.id) AND (before_sequence IS NULL OR rg.commit_sequence<before_sequence));
      IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ORIGINAL_REQUIRED'; END IF;
      source:=jsonb_build_object('id',original.id,'eventId',original.event_id,'label',original.item_reference,
          'startedOn',original.effective_on,'historySha256',original.source_sha256);
      target:=(original.request#>>'{input,targetId}')::uuid;
    END IF;
    signed_amount:=CASE WHEN k='prior_charge' OR original.kind='prior_relief' THEN amount ELSE -amount END;
    SELECT a.id INTO prior FROM crest.accounts a WHERE (a.business_id,a.code,a.account_type,a.normal_side,a.report_role)
      =(tenant,'3300','equity','credit','prior_equity') AND a.control_kind IS NULL;
    IF prior IS NULL OR NOT EXISTS(SELECT FROM crest.accounts a
      WHERE (a.business_id,a.id)=(tenant,target) AND crest_private.book_ordinary181(a)) THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PRIOR_PAIR_REQUIRED';
    END IF;
    entries:=jsonb_build_array(crest_private.book_line181(tenant,target,NULL,'book_advised',signed_amount,observed),
      crest_private.book_line181(tenant,prior,NULL,'book_prior',-signed_amount,observed));
  ELSE
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PLAN_REQUIRED';
  END IF;
  RETURN jsonb_build_object('template','P36','source',source,'lines',entries);
END $sql$;

CREATE FUNCTION crest_private.book_prepare181(
  tenant uuid,actor uuid,epoch uuid,zone text,input jsonb,observed timestamptz DEFAULT 'infinity',
  before_sequence bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  today date:=(CASE WHEN before_sequence IS NULL THEN statement_timestamp() ELSE observed END AT TIME ZONE zone)::date;
  selected date; fiscal record; reviewed jsonb; plan jsonb; balance numeric;
BEGIN
  IF (before_sequence IS NULL AND tenant IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid)
     OR epoch IS NULL OR actor IS NULL OR NOT crest_private.book_valid181(input) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_INPUT_REQUIRED';
  END IF;
  selected:=(input->>'effectiveOn')::date;
  IF selected>today THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DATE_REQUIRED'; END IF;
  SELECT p.id,coalesce(l.generation,0) AS generation INTO fiscal FROM crest.accounting_periods p
  LEFT JOIN LATERAL(SELECT h.state,h.generation FROM crest.accounting_period_locks h
    WHERE(h.business_id,h.period_id)=(p.business_id,p.id) AND h.created_at<=observed
    ORDER BY h.generation DESC LIMIT 1)l ON true
  WHERE p.business_id=tenant AND p.time_zone=zone AND selected BETWEEN p.starts_on AND p.through_on
    AND p.created_at<=observed AND l.state IS DISTINCT FROM 'locked';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_OPEN_PERIOD_REQUIRED'; END IF;
  IF before_sequence IS NULL AND EXISTS(SELECT FROM crest.book_adjustments b
    WHERE (b.business_id,b.schedule_sha256,lower(b.item_reference))=
      (tenant,input#>>'{schedule,sha256}',lower(input->>'itemReference'))) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_SCHEDULE_ALREADY_POSTED';
  END IF;
  IF input->>'kind' IN ('prior_charge','prior_relief','prior_reversal','reclassify') THEN
    plan:=crest_private.book_non_cash181(tenant,input,observed,before_sequence);
  ELSIF input->>'kind' IN ('asset_purchase','prepayment','capitalize','depreciation','release','recognition_reversal','disposal','supplier_credit') THEN
    plan:=crest_private.book_capital_plan181(tenant,zone,input,observed,before_sequence);
  ELSIF input->>'kind' IN ('short_count','excess_count','verify_loss','verify_gain','recover_cash','return_cash') THEN
    plan:=crest_private.book_variance181(tenant,zone,input,observed,before_sequence);
  ELSIF input->>'kind' IN ('owner_deposit','owner_purchase','owner_ap_payment','reduce_supplier_bill') THEN
    plan:=crest_private.book_owner181(tenant,actor,zone,input,observed,before_sequence);
  ELSIF input->>'kind'='split_purchase' THEN
    plan:=crest_private.book_purchase181(tenant,zone,input,observed,before_sequence);
  ELSE
    plan:=crest_private.book_cash_plan181(tenant,zone,input,observed,before_sequence);
  END IF;
  SELECT sum((x->>'debitCents')::numeric-(x->>'creditCents')::numeric)
    INTO balance FROM jsonb_array_elements(plan->'lines') x;
  IF balance IS DISTINCT FROM 0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_BALANCE_REQUIRED'; END IF;
  reviewed:=plan||jsonb_build_object('schemaVersion',1,'businessId',tenant,'actorId',actor,'recoveryEpoch',epoch,
    'businessOn',today,'timeZone',zone,'periodId',fiscal.id,'generation',fiscal.generation::text,
    'inputSha256',crest_private.clearing_hash177(input));
  RETURN reviewed||jsonb_build_object('sha256',crest_private.clearing_hash177(reviewed));
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_valid181(jsonb),
  crest_private.book_digest181(crest.book_adjustments),
  crest_private.book_line181(uuid,uuid,uuid,text,bigint,timestamptz),
  crest_private.book_ordinary181(crest.accounts),
  crest_private.book_cost181(uuid,uuid,bigint,date,bigint),
  crest_private.book_non_cash181(uuid,jsonb,timestamptz,bigint),
  crest_private.book_prepare181(uuid,uuid,uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_valid181(jsonb),
  crest_private.book_digest181(crest.book_adjustments),
  crest_private.book_line181(uuid,uuid,uuid,text,bigint,timestamptz),
  crest_private.book_ordinary181(crest.accounts),
  crest_private.book_cost181(uuid,uuid,bigint,date,bigint),
  crest_private.book_non_cash181(uuid,jsonb,timestamptz,bigint),
  crest_private.book_prepare181(uuid,uuid,uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
