-- The single-event verifier remains authoritative at posting. Compare the same
-- dedicated P12 inputs in sets for reporting, including immutable operation and
-- audit receipts. Other roots (including every custody or split expense) retain
-- the exact per-event verification path.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_report_expenses179(business uuid, through_on date)
RETURNS void
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
SET row_security = on
AS $checks$
DECLARE invalid boolean;
BEGIN
 IF business IS NULL OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid
    OR through_on IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='OWNER_REPORT_SCOPE_REQUIRED'; END IF;
 WITH dedicated AS MATERIALIZED (
   SELECT e.id,e.posted_expense_id AS expense_id
   FROM crest.financial_events e
   WHERE e.business_id=business AND e.effective_on<=through_on AND e.template='P12' AND e.posted_expense_id IS NOT NULL
     AND NOT EXISTS (SELECT FROM crest.owner_funding_splits s WHERE (s.business_id,s.event_id)=(business,e.id))
     AND NOT EXISTS (SELECT FROM crest.owner_custody_movements m WHERE (m.business_id,m.event_id)=(business,e.id) AND m.cause='cost')
 ), periods AS MATERIALIZED (
   SELECT DISTINCT e.period_id,e.time_zone,e.effective_on,e.period_generation,e.reopened_generation
   FROM dedicated d JOIN crest.financial_events e ON (e.business_id,e.id)=(business,d.id)
 ), axes AS MATERIALIZED (
   SELECT DISTINCT p.mapping_id,p.expense_account_id,p.money_account_id,p.incurred_on,p.paid_on,
      draft.payload->>'category' AS category,c.channel_id,c.id AS channel_version,e.time_zone
   FROM dedicated d
   JOIN crest.financial_events e ON (e.business_id,e.id)=(business,d.id)
   JOIN crest.posted_expenses p ON (p.business_id,p.id)=(business,d.expense_id)
   JOIN crest.expense_revisions draft ON (draft.business_id,draft.expense_id,draft.revision)=(business,p.expense_id,p.expense_revision)
   JOIN crest.money_channel_versions c ON (c.business_id,c.id)=(business,p.channel_version_id)
 ), sources AS (
   SELECT count(*) FILTER(WHERE
      p.id IS NULL OR (e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM (1,1,p.incurred_on)
      OR e.zero_effect_reason IS NOT NULL OR e.posted_at<p.created_at OR p.paid_on>(e.posted_at AT TIME ZONE e.time_zone)::date
      OR draft.revision IS DISTINCT FROM p.expense_revision OR draft.payload->'voided' IS DISTINCT FROM 'false'::jsonb
      OR draft.payload->>'currency' IS DISTINCT FROM 'USD' OR (draft.payload->>'paidOn')::date IS DISTINCT FROM p.paid_on
      OR (draft.payload->>'amountCents')::bigint IS DISTINCT FROM p.gross_cents
      OR ((draft.payload->>'vendor') IS NULL) IS DISTINCT FROM (p.unknown_vendor_reason IS NOT NULL)
      OR c.account_id IS DISTINCT FROM p.money_account_id
      OR movement.id IS NULL OR (movement.account_id,movement.evidence_id,movement.signed_cents)
         IS DISTINCT FROM (p.money_account_id,p.evidence_id,-p.gross_cents)
      OR evidence.id IS NULL OR (evidence.provider_namespace,evidence.external_account_id,evidence.confirmed_on,evidence.signed_cents,evidence.currency)
         IS DISTINCT FROM (c.provider_namespace,p.money_account_id,p.paid_on,-p.gross_cents,'USD'::text)
      OR p.receipt_id IS NOT NULL AND r.candidate IS NULL
      OR later.expense_id IS NOT NULL)>0 OR count(*)<>(SELECT count(*) FROM dedicated) AS broken
   FROM dedicated d
   JOIN crest.financial_events e ON (e.business_id,e.id)=(business,d.id)
   LEFT JOIN crest.posted_expenses p ON (p.business_id,p.id)=(business,d.expense_id)
   LEFT JOIN crest.expense_revisions draft ON (draft.business_id,draft.expense_id,draft.revision)=(business,p.expense_id,p.expense_revision)
   LEFT JOIN crest.expense_revisions later ON (later.business_id,later.expense_id)=(business,p.expense_id) AND later.revision>p.expense_revision
   LEFT JOIN crest.money_channel_versions c ON (c.business_id,c.id)=(business,p.channel_version_id)
   LEFT JOIN crest.money_movements movement ON (movement.business_id,movement.event_id)=(business,d.id)
   LEFT JOIN crest.external_money_evidence evidence ON (evidence.business_id,evidence.id)=(business,p.evidence_id)
   LEFT JOIN crest.expense_receipt_revisions r ON r.business_id=business AND r.receipt_id=p.receipt_id
      AND r.revision=p.receipt_revision AND r.expense_id=p.expense_id AND r.expense_revision=p.expense_revision
 ), ledger AS (
   SELECT d.id, count(*) AS lines, count(*) FILTER(WHERE j.entry_sequence=1 AND l.purpose='expense_cost'
     AND l.account_id=p.expense_account_id AND l.fixed_mapping_id=p.mapping_id AND l.debit_cents=p.gross_cents AND l.credit_cents=0) AS cost,
     count(*) FILTER(WHERE j.entry_sequence=1 AND l.purpose='expense_money'
     AND l.account_id=p.money_account_id AND l.money_movement_id=m.id AND l.credit_cents=p.gross_cents AND l.debit_cents=0) AS money
   FROM dedicated d
   LEFT JOIN crest.posted_expenses p ON (p.business_id,p.id)=(business,d.expense_id)
   LEFT JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(business,d.id)
   LEFT JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(business,j.id)
   LEFT JOIN crest.money_movements m ON (m.business_id,m.event_id)=(business,d.id)
   GROUP BY d.id
 ), receipts AS (
   SELECT count(*) FILTER (WHERE g.id IS NULL OR o.operation_id IS NULL OR a.entity_id IS NULL
     OR o.result IS DISTINCT FROM crest_private.posted_expense_snapshot(p,d.id,m.id)
     OR a.delta IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',o.result)
     OR a.reason IS DISTINCT FROM p.review_reason
   )>0 OR count(*)<>(SELECT count(*) FROM dedicated) AS broken
   FROM dedicated d
   JOIN crest.financial_events e ON (e.business_id,e.id)=(business,d.id)
   JOIN crest.posted_expenses p ON (p.business_id,p.id)=(business,d.expense_id)
   JOIN crest.money_movements m ON (m.business_id,m.event_id)=(business,d.id)
   LEFT JOIN crest.atomic_finance_groups g ON (g.business_id,g.id,g.operation_id,g.created_by)=(business,e.group_id,p.operation_id,p.created_by)
   LEFT JOIN crest_private.operations o ON (o.business_id,o.operation_id,o.actor_id,o.recovery_epoch)=(business,g.operation_id,g.created_by,g.recovery_epoch)
     AND o.state='committed' AND o.command_type='finance.expense.post_same_day'
   LEFT JOIN crest_private.audit_events a ON (a.business_id,a.operation_id,a.actor_id,a.entity_id)=(business,o.operation_id,o.actor_id,p.id)
     AND a.entity_kind='posted_expenses' AND a.entity_version=1 AND a.action='post'
 )
 SELECT (SELECT broken FROM sources) OR (SELECT broken FROM receipts)
    OR (SELECT count(*) FROM periods x WHERE NOT crest_private.recorded_financial_period_valid(
       business,x.period_id,x.time_zone,x.effective_on,x.period_generation,x.reopened_generation))>0
    OR (SELECT count(*) FROM axes x WHERE x.mapping_id IS DISTINCT FROM crest_private.expense_posting_mapping(business,x.category,x.incurred_on)
       OR x.channel_version IS DISTINCT FROM crest_private.direct_receipt_channel(business,x.channel_id,x.paid_on,x.time_zone)
       OR NOT EXISTS(SELECT FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.id=x.mapping_id AND v.account_id=x.expense_account_id))>0
    OR (SELECT count(*) FROM ledger WHERE lines<>2 OR cost<>1 OR money<>1)>0
    OR (SELECT count(*) FROM crest.invoice_tax_payable_movements t JOIN dedicated d ON t.business_id=business AND t.event_id=d.id)>0
    OR (SELECT count(*) FROM crest.clearing_decisions c JOIN dedicated d ON c.business_id=business AND c.event_id=d.id)>0
    OR (SELECT count(*) FROM crest.unclassified_inflow_returns r JOIN dedicated d ON r.business_id=business AND r.event_id=d.id)>0
    OR (SELECT count(*) FROM crest.allocation_events a JOIN dedicated d ON a.business_id=business AND a.event_id=d.id)>0
 INTO invalid;
 IF invalid IS NOT FALSE THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SOURCE_REQUIRED'; END IF;
END
$checks$;
REVOKE ALL ON FUNCTION crest_private.verify_report_expenses179(uuid,date) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;
