-- Prepare and post use the same source calculation. The caller supplies a
-- cause and evidence, never account numbers, arbitrary journal lines or tax.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.clearing_owner_slices177(tenant uuid,lot uuid,selected date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT crest_private.owner_money_available(tenant,'contribution',lot,selected)->'slices'
  FROM crest.owner_contribution_lots l
  WHERE tenant=nullif(current_setting('crest.business_id',true),'')::uuid
    AND (l.business_id,l.id,l.clearing_decision_id)=(tenant,lot,lot)
$sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_owner_slices177(uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_owner_slices177(uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_valid177(input jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE
  keys constant text[]:=ARRAY['kind','action','cause','itemId','targetId','reversesId','cents','effectiveOn','detail','evidence','reason'];
  detail jsonb:=input->'detail'; reason_key text:=input->>'cause';
BEGIN
  IF input IS NULL OR jsonb_typeof(input)<>'object' OR octet_length(input::text)>16384 THEN RETURN false; END IF;
  IF (input?&keys AND input-keys='{}'::jsonb AND input->>'action' IN ('classify','reverse')
    AND ((input->>'kind'='outflow' AND reason_key IN ('debt_principal','tax_payable_settlement'))
      OR (input->>'kind'='claim' AND reason_key='supplier_refund_cost')
      OR (input->>'kind'='inflow' AND reason_key IN ('customer_payment','owner_contribution','borrowing',
        'transfer_arrival','supplier_refund_claim','supplier_refund_cost','other_income')))
    AND CASE WHEN input->>'kind'='claim' THEN input->'itemId'='null' ELSE crest_private.unclassified_uuid(input->'itemId') END
    AND CASE WHEN reason_key IN ('borrowing','other_income') THEN input->'targetId'='null'
      ELSE crest_private.unclassified_uuid(input->'targetId') END
    AND CASE WHEN input->>'action'='reverse' THEN crest_private.unclassified_uuid(input->'reversesId')
      ELSE input->'reversesId'='null' END
    AND jsonb_typeof(input->'cents')='string' AND input->>'cents'~'^[1-9][0-9]{0,18}$'
    AND jsonb_typeof(input->'effectiveOn')='string' AND input->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    AND crest_private.unclassified_document(input->'evidence')
    AND crest_private.business_transfer_text(input->'reason',1000)) IS NOT TRUE THEN RETURN false; END IF;
  IF (input->>'cents')::numeric>9223372036854775807 OR
    (input->>'effectiveOn')::date NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31' THEN RETURN false; END IF;
  IF input->>'action'='reverse' THEN RETURN detail='null'; END IF;
  IF reason_key='borrowing' THEN
    RETURN coalesce(jsonb_typeof(detail)='object' AND detail-ARRAY['lender','agreementReference']='{}'::jsonb
      AND crest_private.business_transfer_text(detail->'lender',200)
      AND crest_private.business_transfer_text(detail->'agreementReference',200),false);
  ELSIF reason_key='other_income' THEN
    RETURN coalesce(detail IN ('"bank_interest"'::jsonb,'"documented_non_service"'::jsonb),false);
  ELSIF input->>'kind'='claim' THEN
    RETURN coalesce(jsonb_typeof(detail)='object' AND detail-ARRAY['supplier','claimReference','unconditional']='{}'::jsonb
      AND crest_private.business_transfer_text(detail->'supplier',200)
      AND crest_private.business_transfer_text(detail->'claimReference',200)
      AND detail->'unconditional'='true'::jsonb,false);
  END IF;
  RETURN detail='null';
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RETURN false;
END $sql$;

-- Reversals relinquish exactly the same still-held portions. No reversal
-- can steal a customer's application, tip, refund, or an owner's conversion.
CREATE FUNCTION crest_private.clearing_reverse177(
  parent crest.clearing_decisions, i crest.unclassified_money_items, selected date, amount bigint,
  OUT portions jsonb,OUT local_parts jsonb,OUT remaining numeric)
RETURNS record LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE retired nummultirange; active nummultirange; consumed nummultirange; free nummultirange;
BEGIN
  IF parent.action IS DISTINCT FROM 'classify' OR parent.effective_on>selected
    OR parent.source_sha256 IS DISTINCT FROM crest_private.clearing_digest177(parent)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PARENT_REQUIRED'; END IF;
  SELECT parent.cents::numeric-coalesce(sum(r.cents::numeric),0),
    coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,r.ranges)) FILTER (WHERE r.kind='inflow'),'{}'::nummultirange)
  INTO remaining,retired FROM crest.clearing_decisions r WHERE (r.business_id,r.reverses_id)=(parent.business_id,parent.id);
  IF amount>remaining THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_CAPACITY_REQUIRED'; END IF;
  portions:='[]';local_parts:='[]';
  IF parent.kind<>'inflow' THEN RETURN; END IF;
  active:=crest_private.unclassified_inflow_ranges(i.cents,parent.ranges)-retired;
  IF parent.cause='customer_payment' THEN
    SELECT coalesce(range_agg(numrange(c.first_cent::numeric-1,c.last_cent::numeric,'[)')),'{}'::nummultirange)
    INTO consumed FROM crest.fund_lot_range_consumptions c
    WHERE (c.business_id,c.fund_lot_id)=(parent.business_id,parent.id);
    free:=nummultirange(numrange(0,parent.cents::numeric,'[)'))-consumed;
  ELSIF parent.cause='owner_contribution' THEN
    IF EXISTS(SELECT FROM crest.owner_contribution_movements m JOIN crest.financial_events e
      ON (e.business_id,e.id)=(m.business_id,m.event_id)
      WHERE (m.business_id,m.contribution_lot_id)=(parent.business_id,parent.id) AND e.effective_on>selected)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CONTRIBUTION_LATER_MOVEMENT'; END IF;
    free:=crest_private.unclassified_inflow_ranges(parent.cents,
      crest_private.clearing_owner_slices177(parent.business_id,parent.id,selected));
  ELSE
    portions:=crest_private.clearing_slices177(active,amount);
    RETURN;
  END IF;
  local_parts:=crest_private.clearing_slices177(free,amount);
  portions:=crest_private.clearing_map177(parent.ranges,local_parts);
  IF NOT active @> crest_private.unclassified_inflow_ranges(i.cents,portions)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_CAPACITY_REQUIRED'; END IF;
END $sql$;

CREATE FUNCTION crest_private.clearing_prepare177(tenant uuid,actor uuid,epoch uuid,zone text,input jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  kind_key text:=input->>'kind'; reason_key text:=input->>'cause'; correcting boolean:=input->>'action'='reverse';
  today date:=(statement_timestamp() AT TIME ZONE zone)::date; selected date; amount bigint; focus uuid; target uuid;
  i crest.unclassified_money_items; parent crest.clearing_decisions; holding crest.account_mapping_versions;
  mapping crest.account_mapping_versions; account crest.accounts; tax_mapping crest.tax_payable_mapping_versions;
  period_row record; history jsonb; summary record; capacity record; restoring record;
  reviewed jsonb; revision bigint:=0; prior numeric; initial numeric; label text; root_sha text;
  target_sha text; target_cents numeric; pieces jsonb:='[]'; local_parts jsonb:='[]';
  account_code text; holding_code text; holding_version bigint; target_version bigint; target_title text; holding_title text;
  eligibility date; destination uuid; evidence_label text;
BEGIN
  IF tenant IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR epoch IS NULL OR actor IS NULL
    OR NOT crest_private.clearing_valid177(input) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_INPUT_REQUIRED'; END IF;
  selected:=(input->>'effectiveOn')::date; amount:=(input->>'cents')::bigint;
  focus:=(input->>'itemId')::uuid; target:=(input->>'targetId')::uuid;
  IF selected>today THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_DATE_REQUIRED'; END IF;
  SELECT p.id,coalesce(l.generation,0) AS generation INTO period_row FROM crest.accounting_periods p
  LEFT JOIN LATERAL(SELECT h.state,h.generation FROM crest.accounting_period_locks h
    WHERE(h.business_id,h.period_id)=(p.business_id,p.id) ORDER BY h.generation DESC LIMIT 1)l ON true
  WHERE p.business_id=tenant AND p.time_zone=zone AND selected BETWEEN p.starts_on AND p.through_on AND l.state IS DISTINCT FROM 'locked';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_OPEN_PERIOD_REQUIRED'; END IF;

  IF kind_key='claim' THEN
    holding:=crest_private.clearing_fixed177(tenant,'other_receivable',selected);
    IF NOT correcting AND EXISTS(
      SELECT FROM crest.clearing_decisions d WHERE d.business_id=tenant AND d.kind='claim' AND d.action='classify'
        AND d.target_id=target AND lower(d.request#>>'{input,detail,supplier}')=lower(input#>>'{detail,supplier}')
        AND lower(d.request#>>'{input,detail,claimReference}')=lower(input#>>'{detail,claimReference}')
        AND d.cents>(SELECT coalesce(sum(r.cents::numeric),0) FROM crest.clearing_decisions r
                    WHERE (r.business_id,r.reverses_id)=(tenant,d.id)))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CLAIM_DUPLICATE'; END IF;
  ELSE
    SELECT * INTO i FROM crest.unclassified_money_items x WHERE (x.business_id,x.id,x.kind)=(tenant,focus,kind_key);
    IF i.id IS NULL OR i.actual_on>selected OR i.currency<>'USD'
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_DATED_ITEM_REQUIRED'; END IF;
    SELECT * INTO STRICT holding FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,i.clearing_mapping_id);
    SELECT channel_id INTO STRICT destination FROM crest.money_channel_versions WHERE (business_id,id)=(tenant,i.channel_version_id);
    initial:=i.cents;evidence_label:=i.evidence_reference;
    IF kind_key='outflow' THEN
      history:=crest_private.unclassified_resolution_history_v7(tenant,focus,epoch,today);
      prior:=(history->>'unresolvedCents')::numeric;
      revision:=(history->>'revision')::bigint; root_sha:=history->>'historySha256';
    ELSE
      SELECT * INTO STRICT summary FROM crest_private.clearing_inflow177(i,selected,NULL);
      prior:=summary.unidentified;revision:=jsonb_array_length(summary.history);
      root_sha:=crest_private.clearing_hash177(jsonb_build_array(i.id,i.evidence_sha256,i.cents::text,i.funding_origin_id,summary.history));
      IF NOT correcting THEN pieces:=crest_private.clearing_slices177(summary.eligible,amount); END IF;
    END IF;
    IF revision>=10000 OR (NOT correcting AND prior<amount) OR (correcting AND prior+amount>initial) THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_ITEM_CAPACITY_REQUIRED';
    END IF;
  END IF;

  IF correcting THEN
    SELECT * INTO parent FROM crest.clearing_decisions d WHERE (d.business_id,d.id)=(tenant,(input->>'reversesId')::uuid);
    IF parent.id IS NULL OR (parent.item_id,parent.kind,parent.cause,parent.target_id)
       IS DISTINCT FROM (focus,kind_key,reason_key,target)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PARENT_REQUIRED'; END IF;
    SELECT * INTO STRICT restoring FROM crest_private.clearing_reverse177(parent,i,selected,amount);
    pieces:=restoring.portions; local_parts:=restoring.local_parts;
    label:=parent.review->>'targetLabel';target_cents:=restoring.remaining;
    SELECT * INTO STRICT holding FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,parent.holding_mapping_id);
    IF parent.target_mapping_id IS NOT NULL THEN
      SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,parent.target_mapping_id);
    ELSE
      SELECT * INTO STRICT tax_mapping FROM crest.tax_payable_mapping_versions WHERE (business_id,id)=(tenant,parent.jurisdiction_mapping_id);
    END IF;
    IF reason_key='borrowing' OR kind_key='claim' THEN
      SELECT * INTO capacity FROM crest_private.clearing_capacity177(tenant,selected,
        CASE kind_key WHEN 'claim' THEN 'supplier_refund_claim' ELSE 'debt_principal' END,parent.id);
      IF capacity.available IS NULL OR capacity.available<amount THEN
        RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SETTLED_PORTION_REQUIRED';
      END IF;
      target_sha:=capacity.fingerprint;target_cents:=least(target_cents,capacity.available);
    END IF;
  ELSIF reason_key IN ('customer_payment','owner_contribution','borrowing','other_income') THEN
    mapping:=crest_private.clearing_fixed177(tenant,CASE reason_key WHEN 'customer_payment' THEN 'customer_funds'
      WHEN 'borrowing' THEN 'debt' ELSE reason_key END,selected);
    IF reason_key='customer_payment' THEN
      SELECT c.display_name INTO label FROM crest.customers c WHERE (c.business_id,c.id)=(tenant,target) AND c.archived_at IS NULL;
    ELSIF reason_key='owner_contribution' AND target=actor THEN label:='Owner contribution';
    ELSIF reason_key='borrowing' THEN label:=(input#>>'{detail,lender}')||' · '||(input#>>'{detail,agreementReference}');
    ELSIF reason_key='other_income' THEN label:=CASE input->>'detail' WHEN 'bank_interest' THEN 'Bank interest' ELSE 'Other documented income' END;
    END IF;
  ELSE
    eligibility:=coalesce(i.actual_on,selected);
    SELECT * INTO capacity FROM crest_private.clearing_capacity177(tenant,eligibility,reason_key,target);
    IF capacity.available IS NULL OR capacity.available<amount OR
      (reason_key='transfer_arrival' AND destination IS DISTINCT FROM capacity.channel_id) THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_TARGET_CAPACITY_REQUIRED';
    END IF;
    label:=capacity.label;target_sha:=capacity.fingerprint;target_cents:=capacity.available;
    IF reason_key='tax_payable_settlement' THEN
      SELECT * INTO STRICT tax_mapping FROM crest.tax_payable_mapping_versions WHERE (business_id,id)=(tenant,target);
    ELSIF reason_key='debt_principal' THEN
      mapping:=crest_private.clearing_fixed177(tenant,'debt',selected);
    ELSE
      SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,capacity.mapping_id);
    END IF;
    IF coalesce(tax_mapping.account_id,mapping.account_id) IS DISTINCT FROM capacity.account_id THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_TARGET_ACCOUNT_REQUIRED';
    END IF;
  END IF;

  SELECT * INTO account FROM crest.accounts WHERE (business_id,id)=(tenant,coalesce(mapping.account_id,tax_mapping.account_id));
  IF (label IS NOT NULL AND account.id<>holding.account_id AND
      CASE reason_key WHEN 'tax_payable_settlement' THEN crest_private.invoice_tax_payable_account_matches(account)
        WHEN 'supplier_refund_cost' THEN account.account_type='expense' AND account.control_kind IS NULL
          AND crest_private.expense_category_mapping_purpose(mapping.purpose)
        ELSE crest_private.fixed_finance_mapping_matches(CASE reason_key
          WHEN 'customer_payment' THEN 'customer_funds' WHEN 'borrowing' THEN 'debt' WHEN 'debt_principal' THEN 'debt'
          WHEN 'transfer_arrival' THEN 'transfer_transit' WHEN 'supplier_refund_claim' THEN 'other_receivable'
          ELSE reason_key END,account) END) IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_NAMED_TARGET_REQUIRED'; END IF;
  SELECT a.code,v.version,v.name INTO holding_code,holding_version,holding_title
  FROM crest.accounts a JOIN LATERAL(SELECT * FROM crest.account_versions v
    WHERE (v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON v.active
  WHERE (a.business_id,a.id)=(tenant,holding.account_id) AND crest_private.fixed_finance_mapping_matches(
    CASE kind_key WHEN 'outflow' THEN 'suspense_outflow' WHEN 'claim' THEN 'other_receivable' ELSE 'unidentified_inflow' END,a);
  SELECT v.version,v.name INTO target_version,target_title FROM (SELECT * FROM crest.account_versions v
    WHERE (v.business_id,v.account_id)=(tenant,account.id) ORDER BY v.version DESC LIMIT 1)v WHERE v.active;
  IF holding_version IS NULL OR target_version IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_ACTIVE_ACCOUNTS_REQUIRED'; END IF;
  reviewed:=jsonb_build_object('schemaVersion',1,'businessId',tenant,'actorId',actor,'recoveryEpoch',epoch,
    'businessOn',today,'timeZone',zone,'periodId',period_row.id,'generation',period_row.generation::text,
    'inputSha256',crest_private.clearing_hash177(input),'itemRevision',revision::text,'historySha256',root_sha,
    'actualOn',i.actual_on,'fundingOriginId',i.funding_origin_id,'sourceLabel',evidence_label,'unresolvedCents',prior::text,
    'remainingCents',(prior+CASE WHEN correcting THEN amount::numeric ELSE -amount::numeric END)::text,
    'originalSourceSha256',parent.source_sha256,'targetSha256',target_sha,'targetLabel',label,
    'capacityCents',target_cents::text,'ranges',pieces,'lotRanges',local_parts,
    'holding',jsonb_build_object('id',holding.account_id,'mappingId',holding.id,'version',holding_version::text,'code',holding_code,'name',holding_title),
    'target',jsonb_build_object('id',account.id,'mappingId',coalesce(mapping.id,tax_mapping.id),'version',target_version::text,'code',account.code,'name',target_title));
  RETURN reviewed||jsonb_build_object('sha256',crest_private.clearing_hash177(reviewed));
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_valid177(jsonb),
  crest_private.clearing_reverse177(crest.clearing_decisions,crest.unclassified_money_items,date,bigint),
  crest_private.clearing_prepare177(uuid,uuid,uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_valid177(jsonb),
  crest_private.clearing_reverse177(crest.clearing_decisions,crest.unclassified_money_items,date,bigint),
  crest_private.clearing_prepare177(uuid,uuid,uuid,text,jsonb) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
