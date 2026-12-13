-- HELD opening-aware report kernel. Legacy report versions retain their
-- existing template admission; no old result is relabeled as opening-complete.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_opening_posting_history(business uuid,cutover uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE saved crest.opening_cutovers; approved crest.opening_journal_approvals; event crest.financial_events;
 journal crest.journal_entries; operation record; audit record; expected jsonb; actual jsonb; row crest.opening_posted_components;
 ar record; lot record; payable record; root jsonb; funding crest.funding_origins; expected_customer uuid;
 quantity numeric; n bigint; root_items bigint; period crest.accounting_periods;
BEGIN
 SELECT * INTO saved FROM crest.opening_cutovers c WHERE c.business_id=business AND c.id=cutover;
 IF saved.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_SOURCE_REQUIRED'; END IF;
 SELECT * INTO approved FROM crest.opening_journal_approvals a WHERE a.business_id=business AND a.id=saved.approval_id;
 SELECT * INTO event FROM crest.financial_events e WHERE e.business_id=business AND e.id=saved.event_id;
 SELECT * INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=event.period_id;
 IF approved.id IS NULL OR event.id IS NULL OR period.id IS NULL
  OR(approved.cutover_id,approved.recovery_epoch) IS DISTINCT FROM(saved.id,saved.recovery_epoch)
  OR(saved.cutover_on::text,saved.cutover_at,saved.time_zone) IS DISTINCT FROM
   (approved.source_material->'basis'->>'cutoverOn',(approved.source_material->'basis'->>'cutoverAt')::timestamptz,approved.source_material->'basis'->>'timeZone')
  OR(event.opening_cutover_id,event.group_id,event.event_sequence,event.template,event.template_version,event.effective_on,event.time_zone)
   IS DISTINCT FROM(saved.id,saved.group_id,1,'P27',1,saved.cutover_on,saved.time_zone)
  OR period.starts_on<>saved.cutover_on OR NOT period.opening_boundary OR period.time_zone<>saved.time_zone
  OR event.effective_on>period.through_on OR NOT(event.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks l
   WHERE l.business_id=business AND l.period_id=period.id AND l.generation=event.period_generation AND l.state='reopened'))
  OR event.period_generation%2<>0 OR event.posted_at<saved.cutover_at OR event.posted_at<saved.posted_at
  OR EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=business AND e.effective_on<saved.cutover_on)
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.id=saved.group_id
   AND(g.operation_id,g.created_by,g.recovery_epoch)=(saved.operation_id,saved.posted_by,saved.recovery_epoch))
  OR(SELECT count(*) FROM crest.financial_events e WHERE e.business_id=business AND e.group_id=saved.group_id)<>1 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_EVENT_REQUIRED'; END IF;
 SELECT o.id,o.actor_id,o.created_by,o.command_type,o.state,o.recovery_epoch,o.result_schema_version,o.result INTO operation
  FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=saved.operation_id;
 SELECT a.id,a.actor_id,a.created_by,a.operation_id,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.delta,a.origin INTO audit
  FROM crest_private.audit_events a WHERE a.business_id=business AND a.id=saved.audit_event_id;
 IF operation.id IS NULL OR audit.id IS NULL OR(operation.actor_id,operation.created_by,operation.command_type,operation.state,operation.recovery_epoch,operation.result_schema_version)
   IS DISTINCT FROM(saved.posted_by,saved.posted_by,'finance.opening.post','committed',saved.recovery_epoch,1)
  OR operation.result IS DISTINCT FROM crest_private.opening_cutover_receipt(saved)
  OR(audit.actor_id,audit.created_by,audit.operation_id,audit.entity_kind,audit.entity_id,audit.entity_version,audit.action,audit.origin)
   IS DISTINCT FROM(saved.posted_by,saved.posted_by,saved.operation_id,'opening_cutovers',saved.id,1::bigint,'post','manual')
  OR audit.reason IS NULL OR audit.delta IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',crest_private.opening_cutover_receipt(saved)) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_AUDIT_REQUIRED'; END IF;
 expected:=crest_private.opening_posting_components(jsonb_build_object('profile','crest.opening-source-closure.v1',
  'fullSourceClosureVerified',true,'material',approved.source_material),approved.plan);
 SELECT coalesce(jsonb_agg(c.basis ORDER BY c.plan_sequence,c.component_sequence),'[]') INTO actual
  FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover;
 IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_COMPONENTS_REQUIRED'; END IF;
 n:=jsonb_array_length(expected);
 SELECT * INTO journal FROM crest.journal_entries j WHERE j.business_id=business AND j.event_id=event.id AND j.entry_sequence=1;
 IF(n=0 AND(event.zero_effect_reason IS DISTINCT FROM 'verified_zero_opening' OR journal.id IS NOT NULL))
  OR(n>0 AND(event.zero_effect_reason IS NOT NULL OR journal.id IS NULL))
  OR(SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=business AND j.event_id=event.id)<>(CASE WHEN n=0 THEN 0 ELSE 1 END)
  OR(SELECT count(*) FROM crest.journal_lines l WHERE l.business_id=business AND l.entry_id=journal.id)<>n
  OR EXISTS(SELECT FROM crest.opening_posted_components c LEFT JOIN crest.journal_lines l
   ON l.business_id=c.business_id AND l.opening_component_id=c.id
   WHERE c.business_id=business AND c.cutover_id=cutover AND(l.id IS NULL OR
    (l.entry_id,l.account_id,l.fixed_mapping_id,l.receivable_id,l.fund_lot_id,l.supplier_payable_id,l.debit_cents,l.credit_cents,l.purpose)
    IS DISTINCT FROM(journal.id,c.account_id,c.fixed_mapping_id,c.receivable_id,c.fund_lot_id,c.supplier_payable_id,c.debit_cents,c.credit_cents,'opening_'||c.source_kind))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_JOURNAL_REQUIRED'; END IF;
 FOR row IN SELECT * FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover LOOP
  IF row.source_kind IN('receivable','customer_funds','supplier_payable','opening_equity') THEN
   IF row.fixed_mapping_id IS NULL OR NOT EXISTS(SELECT FROM jsonb_array_elements(approved.source_material->'context'->'mappings') m
    WHERE m->>'id'=row.fixed_mapping_id::text AND m->>'accountId'=row.account_id::text
     AND m->>'purpose'=CASE row.source_kind WHEN 'receivable' THEN 'ar' WHEN 'supplier_payable' THEN 'payable' ELSE row.source_kind END) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_MAPPING_REQUIRED'; END IF;
  ELSIF row.fixed_mapping_id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_MAPPING_REQUIRED'; END IF;
  IF row.source_kind='receivable' THEN
   SELECT r.*,o.cutover_id,o.component_id,o.customer_id AS origin_customer,o.charge_evidence_sha256,o.legacy_reference INTO ar
    FROM crest.receivable_items r JOIN crest.opening_receivable_origins o ON o.business_id=r.business_id AND o.id=r.opening_origin_id
    WHERE r.business_id=business AND r.id=row.receivable_id;
   IF ar.id IS NULL OR ar.invoice_id IS NOT NULL
    OR(ar.cutover_id,ar.component_id,ar.customer_id,ar.origin_customer,ar.account_id,ar.original_cents,ar.due_on,ar.charge_evidence_sha256,ar.legacy_reference)
    IS DISTINCT FROM(cutover,row.id,row.customer_id,row.customer_id,row.account_id,(row.basis->'source'->>'remainingCents')::bigint,
     (row.basis->'source'->>'originalDueOn')::date,row.basis->'source'->'chargeEvidence'->>'sha256',row.basis->'source'->>'legacyReference') THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_RECEIVABLE_REQUIRED'; END IF;
  ELSIF row.source_kind='customer_funds' THEN
   SELECT l.*,o.opening_root_id,o.opening_cutover_id AS root_cutover,o.payment_id,p.origin_id AS partition_origin,
    p.first_cent,p.last_cent INTO lot FROM crest.customer_fund_lots l
    JOIN crest.funding_origins o ON o.business_id=l.business_id AND o.id=l.origin_id
    JOIN crest.funding_partitions p ON p.business_id=l.business_id AND p.id=l.parent_partition_id
    WHERE l.business_id=business AND l.id=row.fund_lot_id;
   IF lot.id IS NULL OR lot.payment_id IS NOT NULL
    OR(lot.opening_cutover_id,lot.root_cutover,lot.opening_root_id,lot.opening_item_id,lot.customer_id,lot.account_id,lot.mapping_id,
     lot.original_cents,lot.opening_refundable_cents,lot.opening_refund_evidence,lot.partition_origin,lot.last_cent-lot.first_cent+1)
    IS DISTINCT FROM(cutover,cutover,(row.basis->'source'->'root'->>'rootId')::uuid,row.source_item_id,row.customer_id,row.account_id,row.fixed_mapping_id,
     (row.basis->'source'->'item'->>'heldCents')::bigint,(row.basis->'source'->'item'->>'refundableCeilingCents')::bigint,
     row.basis->'source'->'item'->'refundEvidence',lot.origin_id,(row.basis->'source'->'item'->>'heldCents')::bigint) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_FUNDS_REQUIRED'; END IF;
  ELSIF row.source_kind='supplier_payable' THEN
   SELECT * INTO payable FROM crest.supplier_payables p WHERE p.business_id=business AND p.id=row.supplier_payable_id;
   IF payable.id IS NULL OR num_nonnulls(payable.bill_id,payable.bill_revision,payable.original_id)<>0
    OR(payable.opening_cutover_id,payable.opening_bill_id,payable.payable_account_id,payable.payable_mapping_id,payable.gross_cents,payable.operation_id,payable.created_by)
    IS DISTINCT FROM(cutover,row.source_item_id,row.account_id,row.fixed_mapping_id,(row.basis->'source'->>'remainingCents')::bigint,saved.operation_id,saved.posted_by)
    OR payable.review IS DISTINCT FROM jsonb_build_object('profile','crest.opening-payable-reference.v1','cutoverId',cutover,'billId',row.source_item_id)
    OR cardinality(payable.duplicate_payable_ids)<>0 OR payable.distinct_reason IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_PAYABLE_REQUIRED'; END IF;
  END IF;
 END LOOP;
 -- Reject orphan shared rows and preserve the exact retained root inventory.
 IF(SELECT count(*) FROM crest.opening_receivable_origins o WHERE o.business_id=business AND o.cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='receivable')
  OR(SELECT count(*) FROM crest.customer_fund_lots l WHERE l.business_id=business AND l.opening_cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='customer_funds')
  OR(SELECT count(*) FROM crest.supplier_payables p WHERE p.business_id=business AND p.opening_cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='supplier_payable')
  OR(SELECT count(*) FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_cutover_id=cutover)
   <>coalesce(jsonb_array_length(approved.source_material->'context'->'customerFunds'->'evidence'->'roots'),0) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_ORIGIN_INVENTORY_REQUIRED'; END IF;
 FOR root IN SELECT value FROM jsonb_array_elements(approved.source_material->'context'->'customerFunds'->'evidence'->'roots') LOOP
  SELECT * INTO funding FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_root_id=(root->>'rootId')::uuid AND o.opening_cutover_id=cutover;
  SELECT CASE WHEN count(DISTINCT i->>'customerId')=1 THEN min(i->>'customerId')::uuid END INTO expected_customer FROM jsonb_array_elements(root->'items') i;
  IF funding.id IS NULL OR(funding.cents,funding.currency,funding.customer_id) IS DISTINCT FROM((root->>'heldCents')::bigint,'USD',expected_customer)
   OR(SELECT count(*) FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=funding.id)<>jsonb_array_length(root->'items')
   OR EXISTS(SELECT FROM(SELECT p.position,p.first_cent,p.last_cent,row_number() OVER(ORDER BY p.position) AS expected_position,
     coalesce(lag(p.last_cent) OVER(ORDER BY p.position),0)+1 AS expected_first FROM crest.funding_partitions p
     WHERE p.business_id=business AND p.origin_id=funding.id) p WHERE p.position<>p.expected_position OR p.first_cent<>p.expected_first)
   OR EXISTS(SELECT FROM crest.funding_partitions p LEFT JOIN crest.customer_fund_lots l
     ON l.business_id=p.business_id AND l.parent_partition_id=p.id AND l.opening_cutover_id=cutover
     WHERE p.business_id=business AND p.origin_id=funding.id
      AND(l.id IS NULL OR l.opening_item_id::text IS DISTINCT FROM root->'items'->(p.position-1)->>'itemId'))
   OR(SELECT max(p.last_cent) FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=funding.id) IS DISTINCT FROM funding.cents THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_ROOT_COVERAGE_REQUIRED'; END IF;
 END LOOP;
END $verify$;

REVOKE ALL ON FUNCTION crest_private.verify_opening_posting_history(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_opening_report_sources(requested_business uuid,through_on date)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
DECLARE cutover uuid;
BEGIN
 IF requested_business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_REPORT_BUSINESS_REQUIRED'; END IF;
 FOR cutover IN SELECT c.id FROM crest.opening_cutovers c WHERE c.business_id=requested_business AND c.cutover_on<=through_on LOOP
  PERFORM crest_private.verify_opening_posting_history(requested_business,cutover);
 END LOOP;
END $sources$;
REVOKE ALL ON FUNCTION crest_private.verify_opening_report_sources(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_opening_report_sources(uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.fictional_opening_report_context(requested_business uuid, through_on date, zone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE event_count bigint; coverage_start date;
BEGIN
 IF through_on<DATE '1900-01-01' OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM crest_private.verify_opening_report_sources(requested_business,through_on);
 SELECT count(*),min(e.effective_on) INTO event_count,coverage_start FROM crest.financial_events e
 WHERE e.business_id=requested_business AND e.effective_on<=through_on;
 IF EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=requested_business AND e.effective_on<=through_on
  AND (NOT (
   (e.template_version IN(1,2,3) AND e.template IN('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12'))
   OR (true AND e.template_version=1 AND e.template IN('P14','P15','P27'))))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TEMPLATE_REVIEW_REQUIRED';
 END IF;
 IF EXISTS(
  SELECT FROM crest.financial_events e LEFT JOIN crest.journal_entries j
   ON j.business_id=e.business_id AND j.event_id=e.id
  LEFT JOIN LATERAL(SELECT count(*) AS n,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
   FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=j.id) amounts ON true
  WHERE e.business_id=requested_business AND e.effective_on<=through_on
   AND ((e.zero_effect_reason IS NULL AND (j.id IS NULL OR amounts.n<2 OR amounts.debit IS DISTINCT FROM amounts.credit))
    OR (e.zero_effect_reason IS NOT NULL AND j.id IS NOT NULL))
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_LEDGER_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT r.id,r.account_id,r.original_cents::numeric+coalesce((
    SELECT sum(d.signed_cents) FROM crest_private.receivable_posted_deltas(r.business_id,r.id) d WHERE d.effective_on<=through_on
   ),0) AS outstanding
   FROM crest.receivable_items r JOIN LATERAL crest_private.receivable_origin(r) issue ON true
   WHERE r.business_id=requested_business AND issue.effective_on<=through_on
  ), ledger AS (
   SELECT l.receivable_id,l.account_id,sum(l.debit_cents::numeric-l.credit_cents::numeric) AS balance
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.receivable_id IS NOT NULL AND e.effective_on<=through_on
   GROUP BY l.receivable_id,l.account_id
  )
  SELECT FROM booked b FULL JOIN ledger l ON l.receivable_id=b.id AND l.account_id=b.account_id
  WHERE b.id IS NULL OR l.receivable_id IS NULL OR b.outstanding<0 OR b.outstanding IS DISTINCT FROM l.balance
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_RECEIVABLE_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH source AS (
   SELECT m.id,m.event_id,m.account_id,m.signed_cents FROM crest.money_movements m
   JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on
  ), ledger AS (
   SELECT l.money_movement_id,j.event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS net
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.money_movement_id IS NOT NULL AND e.effective_on<=through_on
  )
  SELECT FROM source s FULL JOIN ledger l ON l.money_movement_id=s.id AND l.event_id=s.event_id AND l.account_id=s.account_id
  WHERE s.id IS NULL OR l.money_movement_id IS NULL OR s.signed_cents IS DISTINCT FROM l.net
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 -- A no-movement correction adjusts the recorded account. It must match the
 -- retained source and ties independently of the verified external-movement rows.
 IF EXISTS(
  WITH corrections AS (
   SELECT e.id AS event_id,s.money_account_id AS account_id,-s.cents::numeric AS cents
   FROM crest.collection_failures s
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(s.business_id,s.id)
   WHERE s.business_id=requested_business AND s.kind='recording_error' AND e.effective_on<=through_on
  ), ledger AS (
   SELECT e.id AS event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE l.business_id=requested_business AND l.purpose='collection_failure_money'
    AND l.money_movement_id IS NULL AND e.effective_on<=through_on
  )
  SELECT FROM corrections c FULL JOIN ledger l ON (l.event_id,l.account_id)=(c.event_id,c.account_id)
  WHERE c.event_id IS NULL OR l.event_id IS NULL OR c.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH ordinary_lots AS (
   SELECT l.id,l.account_id,l.original_cents::numeric-coalesce((
    SELECT sum(a.last_cent::numeric-a.first_cent+1) FROM crest.fund_lot_range_consumptions a
    JOIN crest.financial_events applied ON applied.business_id=a.business_id
     AND ((a.fund_application_id IS NOT NULL AND applied.fund_application_id=a.fund_application_id)
      OR (a.tip_realization_id IS NOT NULL AND applied.tip_realization_id=a.tip_realization_id)
      OR (a.service_refund_id IS NOT NULL AND applied.service_refund_id=a.service_refund_id)
      OR (a.excess_return_id IS NOT NULL AND applied.excess_return_id=a.excess_return_id)
      OR (a.collection_failure_component_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.collection_failure_components c
       WHERE (c.business_id,c.id,c.collection_failure_id)=(a.business_id,a.collection_failure_component_id,applied.collection_failure_id))))
    WHERE a.business_id=l.business_id AND a.fund_lot_id=l.id AND applied.effective_on<=through_on
   ),0) AS available FROM crest.customer_fund_lots l
   JOIN crest.financial_events e ON e.business_id=l.business_id AND (e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id OR e.id=l.receipt_tip_event_id OR e.id=l.collection_failure_recredit_event_id OR (e.template='P27' AND e.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR EXISTS(SELECT FROM crest.collection_failure_settlement_components cc
    WHERE (cc.business_id,cc.id,cc.settlement_id)=(l.business_id,l.collection_failure_settlement_component_id,e.collection_failure_settlement_id)))
   WHERE l.business_id=requested_business AND e.effective_on<=through_on
  ), refund_due AS (
   SELECT q.fund_lot_id,q.account_id,sum(q.remaining_cents) AS cents
   FROM crest_private.fictional_refund_due_amounts(requested_business,through_on) q
   GROUP BY q.fund_lot_id,q.account_id
  ), journal AS (
   SELECT l.fund_lot_id,l.account_id,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NULL),0) AS ordinary,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NOT NULL),0) AS refund_due
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND e.effective_on<=through_on AND l.fund_lot_id IS NOT NULL
   GROUP BY l.fund_lot_id,l.account_id
  )
  SELECT FROM ordinary_lots a FULL JOIN journal j ON (j.fund_lot_id,j.account_id)=(a.id,a.account_id)
  FULL JOIN refund_due d ON (d.fund_lot_id,d.account_id)=
   (coalesce(a.id,j.fund_lot_id),coalesce(a.account_id,j.account_id))
  WHERE a.id IS NULL OR a.available<0 OR a.available IS DISTINCT FROM coalesce(j.ordinary,0)
   OR coalesce(d.cents,0)<0 OR coalesce(d.cents,0) IS DISTINCT FROM coalesce(j.refund_due,0)
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CUSTOMER_FUNDS_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents
   FROM crest.opening_posted_components component JOIN crest.opening_cutovers cutover
    ON cutover.business_id=component.business_id AND cutover.id=component.cutover_id
   WHERE component.business_id=requested_business AND component.source_kind='tax_liability' AND cutover.cutover_on<=through_on
   GROUP BY component.account_id
   UNION ALL
   SELECT m.account_id,sum(m.cents::numeric) AS cents
   FROM crest.invoice_tax_payable_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on GROUP BY m.account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN crest.financial_events e ON e.business_id=t.business_id AND e.tip_realization_id=t.id
   WHERE t.business_id=requested_business AND t.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(r.tax_cents::numeric)
   FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.tip_return_id)=(r.business_id,r.id) AND e.template='P10'
   WHERE r.business_id=requested_business AND r.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.collection_failure_components c
   JOIN crest.tip_realizations t ON (t.business_id,t.id)=(c.business_id,c.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(c.business_id,c.collection_failure_id)
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT c.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.invoice_credits c JOIN crest.financial_events e ON e.business_id=c.business_id AND e.invoice_credit_id=c.id
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY c.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN LATERAL crest_private.tip_generation_posting(t) posted ON posted.effective_on<=through_on
   WHERE t.business_id=requested_business AND t.restored_settlement_component_id IS NOT NULL AND t.tax_cents>0 GROUP BY t.tax_account_id
  ), source AS (
   SELECT account_id,sum(cents) AS cents FROM booked GROUP BY account_id
  ), ledger AS (
   SELECT l.account_id,sum(l.credit_cents::numeric-l.debit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   JOIN crest.accounts a ON a.business_id=l.business_id AND a.id=l.account_id
   WHERE l.business_id=requested_business AND a.control_kind='tax_payable' AND e.effective_on<=through_on
   GROUP BY l.account_id
  )
  SELECT FROM source s FULL JOIN ledger l ON l.account_id=s.account_id
  WHERE s.account_id IS NULL OR l.account_id IS NULL OR s.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TAX_CONTROL_FAILED';END IF;
 IF true THEN
  PERFORM crest_private.verify_supplier_payables_report(requested_business,through_on);
 END IF;
 RETURN jsonb_build_object('schemaVersion',12,'businessId',requested_business,'currency','USD','timeZone',zone,
  'throughOn',to_char(through_on,'YYYY-MM-DD'),'observedAt',
  to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'postedEventCount',event_count::text,'coverageStart',to_char(coverage_start,'YYYY-MM-DD'),
  'refundDue',crest_private.fictional_refund_due_body(requested_business,through_on),
  'coverage',jsonb_build_object('complete',false,'openingBalancesIncluded',EXISTS(SELECT FROM crest.opening_cutovers c WHERE c.business_id=requested_business AND c.cutover_on<=through_on),'reconciliationVerified',false,
   'templates',jsonb_build_array('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12')||
    CASE WHEN true THEN jsonb_build_array('P14','P15','P27') ELSE '[]'::jsonb END),
  'controls',jsonb_build_object('ledgerBalanced',true,'receivablesTie',true,'moneyMovementsTie',true,'customerFundsTie',true,'taxPayableTie',true)||
   CASE WHEN true THEN jsonb_build_object('supplierPayablesTie',true,'openingSourcesTie',true) ELSE '{}'::jsonb END);
END $function$;

REVOKE ALL ON FUNCTION crest_private.fictional_opening_report_context(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_opening_report_context(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_trial_balance_v12(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.fictional_opening_report_context(requested_business,selected,zone)||
  crest_private.fictional_trial_balance_body(requested_business,selected) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_trial_balance_v12(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_trial_balance_v12(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;
