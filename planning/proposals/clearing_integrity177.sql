-- Deferred proof of the typed decision, period, control mappings, exact
-- pair of ledger legs and retained application/owner attribution. Recheck
-- immutable historical facts at their commit sequence, never with a later
-- mutable customer name or a subsequently closed period.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;

CREATE FUNCTION crest_private.verify_clearing_lots177(d crest.clearing_decisions,i crest.unclassified_money_items)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE customer_lot crest.customer_fund_lots; owner_lot crest.owner_contribution_lots;
  target_account uuid:=(d.review#>>'{target,id}')::uuid; selected jsonb; original jsonb;
BEGIN
  SELECT * INTO customer_lot FROM crest.customer_fund_lots x WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id);
  SELECT * INTO owner_lot FROM crest.owner_contribution_lots x WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id);
  IF (customer_lot.id IS NOT NULL)<>(d.cause='customer_payment' AND d.action='classify')
    OR (owner_lot.id IS NOT NULL)<>(d.cause='owner_contribution' AND d.action='classify')
    OR (d.cause='customer_payment' AND d.action='reverse')<>EXISTS(SELECT FROM crest.fund_lot_range_consumptions x
      WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id))
    OR (d.cause='owner_contribution' AND d.action='reverse')<>EXISTS(SELECT FROM crest.owner_contribution_movements x
      WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_LOT_SOURCE_REQUIRED'; END IF;
  IF customer_lot.id IS NOT NULL THEN
    IF (customer_lot.id,customer_lot.customer_id,customer_lot.account_id,customer_lot.mapping_id,
        customer_lot.original_cents,customer_lot.origin_id) IS DISTINCT FROM
       (d.id,d.target_id,target_account,d.target_mapping_id,d.cents,i.funding_origin_id)
      OR NOT EXISTS(SELECT FROM crest.funding_partitions p WHERE
        (p.business_id,p.id,p.origin_id,p.first_cent,p.last_cent)=(d.business_id,customer_lot.parent_partition_id,i.funding_origin_id,1,i.cents))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CUSTOMER_LOT_REQUIRED'; END IF;
  ELSIF owner_lot.id IS NOT NULL THEN
    IF (owner_lot.id,owner_lot.event_id,owner_lot.owner_actor_id,owner_lot.account_id,owner_lot.cents)
      IS DISTINCT FROM (d.id,d.event_id,d.created_by,target_account,d.cents) OR d.target_id<>d.created_by
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CONTRIBUTION_LOT_REQUIRED'; END IF;
  ELSIF d.cause IN ('owner_contribution','customer_payment') THEN
    SELECT p.ranges INTO STRICT original FROM crest.clearing_decisions p WHERE (p.business_id,p.id)=(d.business_id,d.reverses_id);
    IF d.cause='customer_payment' THEN
      SELECT jsonb_agg(jsonb_build_object('offsetCents',(x.first_cent-1)::text,'cents',(x.last_cent-x.first_cent+1)::text)
        ORDER BY x.first_cent) INTO selected
      FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id)
      HAVING bool_and(x.fund_lot_id=d.reverses_id);
    ELSE
      SELECT jsonb_agg(jsonb_build_object('offsetCents',x.offset_cents::text,'cents',x.cents::text) ORDER BY x.offset_cents)
      INTO selected FROM crest.owner_contribution_movements x WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id)
      HAVING bool_and((x.event_id,x.contribution_lot_id,x.account_id,x.owner_actor_id,x.kind)=
        (d.event_id,d.reverses_id,target_account,d.target_id,'identification_reverse'));
    END IF;
    IF selected IS DISTINCT FROM d.lot_ranges OR crest_private.clearing_map177(original,selected) IS DISTINCT FROM d.ranges
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_LOT_CORRECTION_REQUIRED'; END IF;
  END IF;
END $sql$;

CREATE FUNCTION crest_private.verify_clearing_root177(d crest.clearing_decisions,ordinal bigint)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  i crest.unclassified_money_items; parent crest.clearing_decisions; r crest.unclassified_outflow_resolutions;
  prior_sha text; balance numeric; snapshot record; selection nummultirange; prior_correction nummultirange;
  capacity record; selected date; target_account uuid:=(d.review#>>'{target,id}')::uuid;
BEGIN
  IF d.kind<>'claim' THEN
    SELECT * INTO STRICT i FROM crest.unclassified_money_items x WHERE (x.business_id,x.id)=(d.business_id,d.item_id);
    IF (i.kind,i.clearing_mapping_id,i.actual_on::text,i.funding_origin_id::text,i.evidence_reference)
        IS DISTINCT FROM (d.kind,d.holding_mapping_id,d.review->>'actualOn',d.review->>'fundingOriginId',d.review->>'sourceLabel')
      OR i.actual_on>d.effective_on OR NOT EXISTS(SELECT FROM crest.financial_events e JOIN crest.atomic_finance_groups g
        ON (g.business_id,g.id)=(e.business_id,e.group_id)
        WHERE (e.business_id,e.id)=(d.business_id,i.event_id) AND g.commit_sequence<ordinal)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_DATED_ITEM_REQUIRED'; END IF;
  END IF;
  IF d.action='reverse' THEN
    SELECT * INTO STRICT parent FROM crest.clearing_decisions x WHERE (x.business_id,x.id)=(d.business_id,d.reverses_id);
    IF (parent.action,parent.item_id,parent.kind,parent.cause,parent.target_id,parent.target_mapping_id,
        parent.holding_mapping_id,parent.jurisdiction_mapping_id,parent.source_sha256)
       IS DISTINCT FROM ('classify',d.item_id,d.kind,d.cause,d.target_id,d.target_mapping_id,
        d.holding_mapping_id,d.jurisdiction_mapping_id,d.review->>'originalSourceSha256')
      OR parent.effective_on>d.effective_on OR parent.source_sha256<>crest_private.clearing_digest177(parent)
      OR NOT EXISTS(SELECT FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
        WHERE (e.business_id,e.id)=(d.business_id,parent.event_id) AND g.commit_sequence<ordinal)
      OR (SELECT sum(x.cents::numeric) FROM crest.clearing_decisions x
        WHERE (x.business_id,x.reverses_id)=(d.business_id,parent.id))>parent.cents
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PROOF_REQUIRED'; END IF;
  ELSIF d.review->>'originalSourceSha256' IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PARENT_REQUIRED';
  END IF;
  IF d.kind='inflow' THEN
    SELECT * INTO STRICT snapshot FROM crest_private.clearing_inflow177(i,d.effective_on,ordinal);
    prior_sha:=crest_private.clearing_hash177(jsonb_build_array(i.id,i.evidence_sha256,i.cents::text,i.funding_origin_id,snapshot.history));
    balance:=snapshot.unidentified;
    selection:=crest_private.unclassified_inflow_ranges(i.cents,d.ranges);
    IF jsonb_array_length(snapshot.history)+1<>d.revision OR crest_private.clearing_size177(selection)<>d.cents
      OR (d.action='classify' AND d.ranges<>crest_private.clearing_slices177(snapshot.eligible,d.cents))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_ROOT_PORTIONS_REQUIRED'; END IF;
    IF d.action='reverse' THEN
      SELECT coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,x.ranges)),'{}'::nummultirange)
      INTO prior_correction FROM crest.clearing_decisions x WHERE (x.business_id,x.reverses_id)=(d.business_id,parent.id) AND x.revision<d.revision;
      IF NOT (crest_private.unclassified_inflow_ranges(i.cents,parent.ranges)-prior_correction) @> selection
      THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PORTIONS_REQUIRED'; END IF;
    END IF;
  ELSIF d.kind='outflow' THEN
    SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions x WHERE (x.business_id,x.id)=(d.business_id,d.id);
    IF d.revision=1 THEN prior_sha:=crest_private.unclassified_resolution_root_sha(d.business_id,i.id);balance:=i.cents;
    ELSE
      SELECT p.history_sha256,p.unresolved_after INTO STRICT prior_sha,balance
      FROM crest.unclassified_outflow_resolutions p JOIN crest.financial_events e ON (e.business_id,e.id)=(p.business_id,p.event_id)
      JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
      WHERE (p.business_id,p.item_id,p.revision)=(d.business_id,i.id,d.revision-1) AND g.commit_sequence<ordinal;
    END IF;
    IF (r.operation_id,r.created_by,r.event_id,r.component_sequence,r.revision,r.item_id,r.cause,r.action,r.cents,r.economic_on,
        r.reverses_id,r.original_source_sha256,r.source_sha256,r.previous_history_sha256,r.history_sha256,r.unresolved_after::text)
        IS DISTINCT FROM (d.operation_id,d.created_by,d.event_id,1,d.revision,d.item_id,d.cause,d.action,d.cents,i.actual_on,
        d.reverses_id,parent.source_sha256,d.source_sha256,prior_sha,
        crest_private.unclassified_resolution_extend_sha(prior_sha,crest_private.unclassified_resolution_entry(r)),d.review->>'remainingCents')
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_OUTFLOW_CHAIN_REQUIRED'; END IF;
  END IF;
  IF (d.review->>'historySha256',d.review->>'unresolvedCents',d.review->>'remainingCents')
    IS DISTINCT FROM (prior_sha,balance::text,(balance+CASE d.action WHEN 'reverse' THEN d.cents::numeric ELSE -d.cents::numeric END)::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_BALANCE_REQUIRED'; END IF;
  IF d.action='classify' AND d.cause IN ('supplier_refund_claim','supplier_refund_cost','transfer_arrival','debt_principal','tax_payable_settlement') THEN
    selected:=coalesce(i.actual_on,d.effective_on);
    SELECT * INTO STRICT capacity FROM crest_private.clearing_capacity177(d.business_id,selected,d.cause,d.target_id,ordinal);
    IF (capacity.fingerprint,capacity.account_id,capacity.available::text,capacity.label) IS DISTINCT FROM
        (d.review->>'targetSha256',target_account,d.review->>'capacityCents',d.review->>'targetLabel')
      OR capacity.available<d.cents OR (d.cause='transfer_arrival' AND NOT EXISTS(SELECT FROM crest.money_channel_versions v
        WHERE (v.business_id,v.id,v.channel_id)=(d.business_id,i.channel_version_id,capacity.channel_id)))
      OR (d.cause='tax_payable_settlement' AND d.target_id<>d.jurisdiction_mapping_id)
      OR (capacity.mapping_id IS NOT NULL AND capacity.mapping_id IS DISTINCT FROM d.target_mapping_id)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SCHEDULE_REQUIRED'; END IF;
  ELSIF d.action='reverse' AND (d.kind='claim' OR d.cause='borrowing') THEN
    SELECT * INTO STRICT capacity FROM crest_private.clearing_capacity177(d.business_id,d.effective_on,
        CASE d.kind WHEN 'claim' THEN 'supplier_refund_claim' ELSE 'debt_principal' END,d.reverses_id,ordinal);
    IF capacity.available<d.cents OR capacity.fingerprint IS DISTINCT FROM d.review->>'targetSha256'
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SETTLED_PORTION_REQUIRED'; END IF;
  END IF;
  PERFORM crest_private.verify_clearing_lots177(d,i);
END $sql$;

CREATE FUNCTION crest_private.verify_clearing177(tenant uuid,event uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d crest.clearing_decisions; e crest.financial_events; g crest.atomic_finance_groups; o crest_private.operations;
  input jsonb; review jsonb; receipt jsonb; mapping crest.account_mapping_versions; holding crest.account_mapping_versions;
  target crest.accounts; suspense crest.accounts; tax crest.tax_payable_mapping_versions;
  journal uuid; holding_debit boolean; purpose_key text;
BEGIN
  SELECT * INTO d FROM crest.clearing_decisions x WHERE (x.business_id,x.event_id)=(tenant,event);
  IF d.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SOURCE_REQUIRED'; END IF;
  SELECT * INTO STRICT e FROM crest.financial_events x WHERE (x.business_id,x.id)=(tenant,event);
  SELECT * INTO STRICT g FROM crest.atomic_finance_groups x WHERE (x.business_id,x.id)=(tenant,e.group_id);
  SELECT * INTO STRICT o FROM crest_private.operations x WHERE (x.business_id,x.operation_id)=(tenant,d.operation_id);
  input:=d.request->'input';review:=d.review;receipt:=crest_private.clearing_receipt177(d);
  IF NOT crest_private.clearing_valid177(input) OR d.source_sha256<>crest_private.clearing_digest177(d)
    OR d.request IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',tenant,'id',d.id,
      'mode','post','input',input,'approvedBy',d.created_by,'reviewSha256',crest_private.clearing_hash177(review-'sha256'))
    OR (d.kind,d.action,d.cause,d.item_id::text,d.target_id::text,d.reverses_id::text,d.cents::text,d.effective_on::text)
       IS DISTINCT FROM (input->>'kind',input->>'action',input->>'cause',input->>'itemId',input->>'targetId',
         input->>'reversesId',input->>'cents',input->>'effectiveOn')
    OR (review->>'businessId',review->>'actorId',review->>'recoveryEpoch',review->>'inputSha256',review->>'sha256',
        review->>'itemRevision',review->'ranges',review->'lotRanges',review->>'periodId',review->>'generation',review->>'timeZone')
       IS DISTINCT FROM (tenant::text,d.created_by::text,o.recovery_epoch::text,crest_private.clearing_hash177(input),
         d.request->>'reviewSha256',(d.revision-1)::text,d.ranges,d.lot_ranges,e.period_id::text,e.period_generation::text,e.time_zone)
    OR (e.event_sequence,e.template,e.template_version,e.effective_on,e.unclassified_money_item_id)
       IS DISTINCT FROM (1,CASE d.kind WHEN 'inflow' THEN 'P35' WHEN 'claim' THEN 'P16' ELSE 'P34' END,1,d.effective_on,
        CASE WHEN d.kind='inflow' THEN d.item_id END)
    OR (g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM (d.operation_id,d.created_by,o.recovery_epoch)
    OR (o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.result,o.payload_hash)
       IS DISTINCT FROM ('finance.clearing.resolve','committed',1,1,d.created_by,receipt,
         crest_private.clearing_hash177(jsonb_build_array('finance.clearing.resolve',1,tenant,d.created_by,o.recovery_epoch,d.request)))
    OR (SELECT count(*) FROM crest.financial_events x WHERE (x.business_id,x.group_id)=(tenant,g.id))<>1
    OR EXISTS(SELECT FROM crest.money_movements x WHERE (x.business_id,x.event_id)=(tenant,event))
    OR (SELECT count(*) FROM crest_private.audit_events a WHERE
      (a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)
      =(tenant,d.operation_id,d.created_by,d.created_by,'clearing_decisions',d.id,1,d.action,input->>'reason')
      AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_REVIEW_PROOF_REQUIRED'; END IF;

  IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE (p.business_id,p.id,p.time_zone)=(tenant,e.period_id,e.time_zone)
    AND p.created_at<=g.created_at AND e.effective_on BETWEEN p.starts_on AND p.through_on
    AND (review->>'businessOn')::date BETWEEN e.effective_on AND (g.created_at AT TIME ZONE e.time_zone)::date
    AND e.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
        WHERE (l.business_id,l.period_id)=(tenant,p.id) AND l.created_at<=g.created_at),0))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_PERIOD_PROOF_REQUIRED'; END IF;
  SELECT * INTO STRICT holding FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,d.holding_mapping_id);
  SELECT * INTO STRICT suspense FROM crest.accounts WHERE (business_id,id)=(tenant,holding.account_id);
  SELECT * INTO STRICT target FROM crest.accounts WHERE (business_id,id)=(tenant,(review#>>'{target,id}')::uuid);
  IF d.cause='tax_payable_settlement' THEN
    SELECT * INTO STRICT tax FROM crest.tax_payable_mapping_versions WHERE (business_id,id)=(tenant,d.jurisdiction_mapping_id);
    IF tax.account_id<>target.id OR tax.created_at>g.created_at OR tax.effective_from>d.effective_on
       OR NOT crest_private.invoice_tax_payable_account_matches(target)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_TAX_MAPPING_REQUIRED'; END IF;
  ELSE
    SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,d.target_mapping_id);
    purpose_key:=CASE d.cause WHEN 'customer_payment' THEN 'customer_funds' WHEN 'borrowing' THEN 'debt'
      WHEN 'debt_principal' THEN 'debt' WHEN 'transfer_arrival' THEN 'transfer_transit'
      WHEN 'supplier_refund_claim' THEN 'other_receivable' WHEN 'supplier_refund_cost' THEN mapping.purpose ELSE d.cause END;
    IF mapping.account_id<>target.id OR mapping.purpose<>purpose_key OR mapping.created_at>g.created_at
      OR mapping.effective_from>d.effective_on OR NOT crest_private.fixed_finance_mapping_matches(purpose_key,target)
      OR (d.cause='supplier_refund_cost' AND (target.account_type<>'expense' OR NOT crest_private.expense_category_mapping_purpose(purpose_key)))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_TARGET_MAPPING_REQUIRED'; END IF;
  END IF;
  IF holding.purpose<>(CASE d.kind WHEN 'outflow' THEN 'suspense_outflow' WHEN 'claim' THEN 'other_receivable' ELSE 'unidentified_inflow' END)
    OR NOT crest_private.fixed_finance_mapping_matches(holding.purpose,suspense) OR holding.account_id=target.id
    OR holding.created_at>g.created_at OR holding.effective_from>d.effective_on
    OR EXISTS(SELECT FROM (VALUES(suspense.id,holding.id,review->'holding'),
        (target.id,coalesce(mapping.id,tax.id),review->'target')) expected(account_id,mapping_id,snapshot)
      LEFT JOIN LATERAL(SELECT v.* FROM crest.account_versions v
        WHERE (v.business_id,v.account_id)=(tenant,expected.account_id) AND v.created_at<=g.created_at
        ORDER BY v.version DESC LIMIT 1) active ON true
      JOIN crest.accounts a ON (a.business_id,a.id)=(tenant,expected.account_id)
      WHERE active.active IS DISTINCT FROM true OR expected.snapshot IS DISTINCT FROM
        jsonb_build_object('id',a.id,'mappingId',expected.mapping_id,'version',active.version::text,'code',a.code,'name',active.name))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_ACCOUNT_REQUIRED'; END IF;

  SELECT j.id INTO STRICT journal FROM crest.journal_entries j WHERE (j.business_id,j.event_id)=(tenant,event);
  holding_debit:=(d.kind<>'outflow')=(d.action='classify');
  IF (SELECT count(*) FROM crest.journal_lines l WHERE (l.business_id,l.entry_id)=(tenant,journal))<>2
     OR (SELECT count(*) FROM crest.journal_lines l WHERE (l.business_id,l.clearing_decision_id)=(tenant,d.id))<>2
     OR EXISTS(
       SELECT FROM (VALUES
         ('clearing_holding',suspense.id,holding.id,holding_debit,NULL::uuid),
         ('clearing_target',target.id,mapping.id,NOT holding_debit,
          CASE WHEN d.cause='customer_payment' THEN coalesce(d.reverses_id,d.id) END)
       ) expected(purpose,account_id,mapping_id,debit,lot)
       WHERE NOT EXISTS(SELECT FROM crest.journal_lines l WHERE (l.business_id,l.entry_id,l.clearing_decision_id)=(tenant,journal,d.id)
         AND (l.purpose,l.account_id,l.fixed_mapping_id,l.fund_lot_id,l.debit_cents,l.credit_cents,l.unclassified_money_item_id)
           IS NOT DISTINCT FROM (expected.purpose,expected.account_id,expected.mapping_id,expected.lot,
             CASE WHEN expected.debit THEN d.cents ELSE 0 END,CASE WHEN expected.debit THEN 0 ELSE d.cents END,
             e.unclassified_money_item_id)))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_JOURNAL_REQUIRED'; END IF;
  PERFORM crest_private.verify_clearing_root177(d,g.commit_sequence);
END $sql$;

CREATE FUNCTION crest_private.check_clearing177() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE key_id uuid; event uuid;
BEGIN
  IF TG_TABLE_NAME='clearing_decisions' THEN key_id:=NEW.id;
  ELSE key_id:=NEW.clearing_decision_id; END IF;
  SELECT d.event_id INTO STRICT event FROM crest.clearing_decisions d WHERE (d.business_id,d.id)=(NEW.business_id,key_id);
  PERFORM crest_private.verify_clearing177(NEW.business_id,event);
  RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.verify_clearing_lots177(crest.clearing_decisions,crest.unclassified_money_items),
  crest_private.verify_clearing_root177(crest.clearing_decisions,bigint),crest_private.verify_clearing177(uuid,uuid),
  crest_private.check_clearing177() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_clearing177() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER clearing_proof AFTER INSERT ON crest.clearing_decisions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_clearing177();
CREATE CONSTRAINT TRIGGER clearing_customer_proof AFTER INSERT ON crest.fund_lot_range_consumptions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.clearing_decision_id IS NOT NULL)
  EXECUTE FUNCTION crest_private.check_clearing177();
CREATE CONSTRAINT TRIGGER clearing_owner_proof AFTER INSERT ON crest.owner_contribution_movements
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.clearing_decision_id IS NOT NULL)
  EXECUTE FUNCTION crest_private.check_clearing177();
RESET ROLE;
