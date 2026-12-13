-- HELD exact per-payable opening/P15 control in the existing report verifier.
-- No aggregate-only acceptance; each source/account/date/amount must tie once.
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_supplier_payables_report(requested_business uuid,through_on date)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 IF EXISTS(
  WITH source AS (
   SELECT p.id AS source_id,p.id AS payable_id,p.payable_account_id AS account_id,
    origin_source.effective_on,p.gross_cents::numeric AS cents
   FROM crest.supplier_payables p JOIN LATERAL crest_private.supplier_payable_origin(p) origin_source ON true
   WHERE p.business_id=requested_business AND origin_source.effective_on<=through_on
   UNION ALL
   SELECT s.id,s.payable_id,p.payable_account_id,s.actual_on,-s.paid_cents::numeric
   FROM crest.supplier_payable_settlements s
   JOIN crest.supplier_payables p ON (p.business_id,p.id)=(s.business_id,s.payable_id)
   WHERE s.business_id=requested_business AND s.actual_on<=through_on
  ), ledger AS (
   SELECT coalesce(e.supplier_payable_id,e.supplier_payable_settlement_id,l.supplier_payable_id) AS source_id,
    coalesce(e.supplier_payable_id,s.payable_id,l.supplier_payable_id) AS payable_id,l.account_id,e.effective_on,
    sum(l.credit_cents::numeric-l.debit_cents::numeric) AS cents,count(*) AS line_count
   FROM crest.financial_events e JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
   JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
   JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
   LEFT JOIN crest.supplier_payable_settlements s ON (s.business_id,s.id)=(e.business_id,e.supplier_payable_settlement_id)
   WHERE e.business_id=requested_business AND e.effective_on<=through_on AND a.control_kind='payable'
   GROUP BY 1,2,3,4
  ), remaining AS (
   SELECT payable_id,sum(cents) AS cents FROM source GROUP BY payable_id
  )
  SELECT FROM source s FULL JOIN ledger l
   ON (l.source_id,l.payable_id,l.account_id,l.effective_on,l.cents)=(s.source_id,s.payable_id,s.account_id,s.effective_on,s.cents)
  WHERE s.source_id IS NULL OR l.source_id IS NULL OR l.line_count<>1
  UNION ALL
  SELECT FROM remaining WHERE cents<0
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_SUPPLIER_PAYABLE_CONTROL_FAILED'; END IF;
END $verify$;
RESET ROLE;
