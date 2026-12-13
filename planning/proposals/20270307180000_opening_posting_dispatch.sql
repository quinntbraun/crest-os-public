-- HELD source dispatch. Ordinary143 bodies below are retained verbatim,
-- with only the disjoint opening branch inserted. No existing branch is removed.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;

CREATE OR REPLACE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE saved crest.financial_events;
BEGIN
 SELECT e.* INTO saved FROM crest.financial_events e WHERE e.business_id=requested_business AND e.id=requested_event;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_POSTING_EVENT_REQUIRED'; END IF;
 -- BEGIN OPENING DISPATCH
 IF saved.opening_cutover_id IS NOT NULL THEN
  PERFORM crest_private.verify_opening_posting(saved.business_id,saved.opening_cutover_id);RETURN;
 END IF;
 -- END OPENING DISPATCH
 IF saved.collection_failure_settlement_id IS NOT NULL THEN
  PERFORM crest_private.verify_collection_failure_settlement(saved.business_id,saved.id);
  RETURN;
 END IF;
 IF saved.collection_failure_recredit_id IS NOT NULL THEN
  PERFORM crest_private.verify_collection_failure_held_recredit(saved.business_id,saved.id);
  RETURN;
 END IF;
 IF saved.refund_transfer_adjustment_id IS NOT NULL THEN
  PERFORM crest_private.verify_fictional_refund_transfer_adjustment(saved.business_id,saved.id);
  RETURN;
 END IF;
 CASE saved.template
  WHEN 'P01','P02' THEN PERFORM crest_private.verify_invoice_posting(saved.business_id,saved.invoice_id);
  WHEN 'P03' THEN PERFORM crest_private.verify_direct_receipt(saved.business_id,saved.id);
  WHEN 'P04' THEN PERFORM crest_private.verify_fictional_fund_application(saved.business_id,saved.id);
  WHEN 'P05' THEN PERFORM crest_private.verify_fictional_unapplication(saved.business_id,saved.id);
  WHEN 'P06' THEN PERFORM crest_private.verify_fictional_tip_realization(saved.business_id,saved.id);
  WHEN 'P07' THEN PERFORM crest_private.verify_fictional_invoice_credit(saved.business_id,saved.id);
  WHEN 'P08' THEN PERFORM crest_private.verify_fictional_service_refund(saved.business_id,saved.id);
  WHEN 'P09' THEN PERFORM crest_private.verify_fictional_excess_return(saved.business_id,saved.id);
  WHEN 'P10' THEN PERFORM crest_private.verify_fictional_tip_return(saved.business_id,saved.id);
  WHEN 'P11' THEN PERFORM crest_private.verify_fictional_collection_failure(saved.business_id,saved.id);
  WHEN 'P12' THEN PERFORM crest_private.verify_same_day_expense(saved.business_id,saved.id);
  WHEN 'P14' THEN PERFORM crest_private.verify_supplier_payable_accrual(saved.business_id,saved.id);
  WHEN 'P15' THEN PERFORM crest_private.verify_supplier_payable_settlement(saved.business_id,saved.id);
  ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_POSTING_TEMPLATE_NOT_SUPPORTED';
 END CASE;
END $function$;


CREATE OR REPLACE FUNCTION crest_private.verify_finance_posting_rows()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE source_event uuid;
BEGIN
 -- BEGIN OPENING DISPATCH
 IF TG_TABLE_NAME='receivable_items' THEN
  IF NEW.opening_origin_id IS NOT NULL THEN
   PERFORM crest_private.verify_opening_posting(NEW.business_id,(SELECT o.cutover_id FROM crest.opening_receivable_origins o WHERE o.business_id=NEW.business_id AND o.id=NEW.opening_origin_id));RETURN NULL;
  END IF;
 END IF;
 -- END OPENING DISPATCH
 CASE TG_TABLE_NAME
  WHEN 'invoices' THEN
   SELECT e.id INTO source_event FROM crest.financial_events e
   WHERE e.business_id=NEW.business_id AND e.invoice_id=NEW.id;
  WHEN 'receivable_items' THEN
   SELECT e.id INTO source_event FROM crest.financial_events e
   WHERE e.business_id=NEW.business_id AND e.invoice_id=NEW.invoice_id;
  WHEN 'financial_events' THEN
   source_event:=NEW.id;
  WHEN 'invoice_tax_payable_movements','journal_entries' THEN
   source_event:=NEW.event_id;
  WHEN 'journal_lines' THEN
   SELECT e.event_id INTO source_event FROM crest.journal_entries e
   WHERE e.business_id=NEW.business_id AND e.id=NEW.entry_id;
  ELSE
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_POSTING_SOURCE_NOT_SUPPORTED';
 END CASE;
 -- Keep the original deferred diagnostic for invoice-only callers.
 IF source_event IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='INVOICE_POSTING_EVENT_REQUIRED';
 END IF;
 PERFORM crest_private.verify_finance_event_posting(NEW.business_id,source_event);
 RETURN NULL;
END $function$;


CREATE OR REPLACE FUNCTION crest_private.verify_direct_receipt_rows()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE source_event uuid;
BEGIN
 -- BEGIN OPENING DISPATCH
 IF TG_TABLE_NAME='funding_origins' THEN
  IF NEW.opening_cutover_id IS NOT NULL THEN PERFORM crest_private.verify_opening_posting(NEW.business_id,NEW.opening_cutover_id);RETURN NULL; END IF;
 ELSIF TG_TABLE_NAME='funding_partitions' THEN
  IF EXISTS(SELECT FROM crest.funding_origins o WHERE o.business_id=NEW.business_id AND o.id=NEW.origin_id AND o.opening_cutover_id IS NOT NULL) THEN
   PERFORM crest_private.verify_opening_posting(NEW.business_id,(SELECT o.opening_cutover_id FROM crest.funding_origins o WHERE o.business_id=NEW.business_id AND o.id=NEW.origin_id));RETURN NULL;
  END IF;
 END IF;
 -- END OPENING DISPATCH
 CASE TG_TABLE_NAME
  WHEN 'payments' THEN SELECT id INTO source_event FROM crest.financial_events WHERE business_id=NEW.business_id AND payment_id=NEW.id;
  WHEN 'external_money_evidence' THEN
   SELECT event_id INTO source_event FROM crest.money_movements WHERE business_id=NEW.business_id AND evidence_id=NEW.id;
   IF source_event IS NULL THEN
    SELECT e.id INTO source_event FROM crest.refund_transfer_embedded_fees f
    JOIN crest.financial_events e ON (e.business_id,e.refund_transfer_adjustment_id)=(f.business_id,f.adjustment_id)
    WHERE (f.business_id,f.component_evidence_id)=(NEW.business_id,NEW.id);
   ELSIF EXISTS(SELECT FROM crest.refund_transfer_embedded_fees f WHERE (f.business_id,f.component_evidence_id)=(NEW.business_id,NEW.id)) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='REFUND_TRANSFER_FEE_EVIDENCE_REQUIRED';
   END IF;
  WHEN 'money_movements' THEN
   IF EXISTS(SELECT FROM crest.refund_transfer_embedded_fees f WHERE (f.business_id,f.component_evidence_id)=(NEW.business_id,NEW.evidence_id)) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='REFUND_TRANSFER_FEE_EVIDENCE_REQUIRED';
   END IF;
   source_event:=NEW.event_id;
  WHEN 'funding_origins' THEN SELECT id INTO source_event FROM crest.financial_events WHERE business_id=NEW.business_id AND payment_id=NEW.payment_id;
  WHEN 'funding_partitions' THEN
   SELECT e.id INTO source_event FROM crest.funding_origins root JOIN crest.financial_events e
    ON (e.business_id,e.payment_id)=(root.business_id,root.payment_id)
   WHERE (root.business_id,root.id)=(NEW.business_id,NEW.origin_id);
  WHEN 'allocation_events' THEN
   SELECT id INTO source_event FROM crest.financial_events WHERE business_id=NEW.business_id AND id=NEW.event_id AND template='P03';
  ELSE source_event:=NEW.event_id;
 END CASE;
 IF source_event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_finance_event_posting(NEW.business_id,source_event);
 RETURN NULL;
END $function$;


CREATE OR REPLACE FUNCTION crest_private.verify_fictional_unapplication_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE source uuid; event_id uuid;
BEGIN
 -- BEGIN OPENING DISPATCH
 IF TG_TABLE_NAME='customer_fund_lots' THEN
  IF NEW.opening_cutover_id IS NOT NULL THEN PERFORM crest_private.verify_opening_posting(NEW.business_id,NEW.opening_cutover_id);RETURN NULL; END IF;
 END IF;
 -- END OPENING DISPATCH
 IF TG_TABLE_NAME='allocation_unapplications' THEN
  source:=NEW.id;
 ELSIF NEW.collection_failure_settlement_component_id IS NOT NULL THEN
  SELECT e.id INTO event_id FROM crest.collection_failure_settlement_components c JOIN crest.financial_events e
   ON (e.business_id,e.collection_failure_settlement_id)=(c.business_id,c.settlement_id)
  WHERE (c.business_id,c.id)=(NEW.business_id,NEW.collection_failure_settlement_component_id);
  PERFORM crest_private.verify_collection_failure_settlement(NEW.business_id,event_id);
  RETURN NULL;
 ELSIF NEW.collection_failure_recredit_event_id IS NOT NULL THEN
  PERFORM crest_private.verify_collection_failure_held_recredit(NEW.business_id,NEW.collection_failure_recredit_event_id);
  RETURN NULL;
 ELSIF NEW.receipt_event_id IS NOT NULL OR NEW.receipt_tip_event_id IS NOT NULL THEN
  PERFORM crest_private.verify_direct_receipt(NEW.business_id,coalesce(NEW.receipt_event_id,NEW.receipt_tip_event_id));
  RETURN NULL;
 ELSE
  source:=NEW.unapplication_id;
 END IF;
 SELECT e.id INTO event_id FROM crest.financial_events e WHERE e.business_id=NEW.business_id AND e.unapplication_id=source;
 IF event_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNAPPLICATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_fictional_unapplication(NEW.business_id,event_id);
 RETURN NULL;
END $verify$;

CREATE OR REPLACE FUNCTION crest_private.verify_supplier_payable_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $require$
DECLARE event uuid;
BEGIN
 -- BEGIN OPENING DISPATCH
 IF NEW.opening_cutover_id IS NOT NULL THEN PERFORM crest_private.verify_opening_posting(NEW.business_id,NEW.opening_cutover_id);RETURN NULL; END IF;
 -- END OPENING DISPATCH
 SELECT f.id INTO event FROM crest.financial_events f WHERE (f.business_id,f.supplier_payable_id)=(NEW.business_id,NEW.id);
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_EVENT_REQUIRED'; END IF;
 PERFORM crest_private.verify_supplier_payable_accrual(NEW.business_id,event);
 RETURN NULL;
END $require$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
