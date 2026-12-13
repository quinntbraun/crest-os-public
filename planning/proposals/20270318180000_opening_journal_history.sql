-- HELD version17 journal: explicit typed source references and immutable order.
-- Existing wire versions remain unchanged. Cursor pages bind to one full scope.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.fictional_journal_body_v17(
 requested_business uuid,through_on date,requested_account uuid,after_line uuid,page_limit integer,expected_source_sha256 text
) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $journal$
DECLARE body jsonb; found_cursor boolean; source_sha text;
BEGIN
 IF page_limit IS NULL OR page_limit NOT BETWEEN 1 AND 100
  OR (after_line IS NULL) IS DISTINCT FROM (expected_source_sha256 IS NULL)
  OR (expected_source_sha256 IS NOT NULL AND expected_source_sha256!~'^[a-f0-9]{64}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF requested_account IS NOT NULL AND NOT EXISTS(SELECT FROM crest.accounts WHERE business_id=requested_business AND id=requested_account)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_ACCOUNT_REQUIRED'; END IF;
 WITH ledger AS MATERIALIZED (
  SELECT line.id AS line_id,event.id AS event_id,entry.id AS entry_id,event.effective_on,
   CASE WHEN event.template='P27' THEN 0 ELSE 1 END AS opening_order,groups.commit_sequence,event.event_sequence,entry.entry_sequence,
   event.template,line.purpose,line.account_id,account.code,version.name,line.debit_cents,line.credit_cents,
   groups.operation_id,
   jsonb_build_object('kind',CASE WHEN event.refund_transfer_adjustment_id IS NOT NULL THEN 'refund_transfer_adjustment' ELSE CASE event.template
    WHEN 'P01' THEN 'invoice' WHEN 'P02' THEN 'invoice' WHEN 'P03' THEN 'payment'
    WHEN 'P04' THEN 'fund_application' WHEN 'P05' THEN 'unapplication' WHEN 'P06' THEN 'tip_realization'
    WHEN 'P07' THEN 'invoice_credit' WHEN 'P08' THEN 'service_refund' WHEN 'P09' THEN 'excess_return'
    WHEN 'P10' THEN 'tip_return' WHEN 'P11' THEN CASE WHEN event.collection_failure_id IS NOT NULL THEN 'collection_failure'
     WHEN event.collection_failure_recredit_id IS NOT NULL THEN 'collection_failure_recredit' ELSE 'collection_failure_settlement' END
    WHEN 'P12' THEN 'posted_expense' WHEN 'P14' THEN 'supplier_payable' WHEN 'P15' THEN 'supplier_settlement'
    WHEN 'P27' THEN 'opening_cutover' END END,
    'id',coalesce(event.invoice_id,event.payment_id,event.fund_application_id,event.unapplication_id,event.tip_realization_id,
     event.invoice_credit_id,event.service_refund_id,event.excess_return_id,event.tip_return_id,event.refund_transfer_adjustment_id,event.collection_failure_id,
     event.collection_failure_recredit_id,event.collection_failure_settlement_id,event.posted_expense_id,
     event.supplier_payable_id,event.supplier_payable_settlement_id,event.opening_cutover_id))
    ||CASE WHEN event.template='P27' THEN jsonb_build_object('componentId',component.id,'componentKind',component.source_kind,
      'sourceId',component.source_id,'sourceItemId',component.source_item_id,'sourceVersion',component.basis->>'sourceVersion',
      'sourceSha256',component.basis->>'sourceSha256') ELSE '{}'::jsonb END AS source,
   refs.value AS source_references,
   sum(line.debit_cents::numeric-line.credit_cents::numeric) OVER(PARTITION BY line.account_id
    ORDER BY event.effective_on,CASE WHEN event.template='P27' THEN 0 ELSE 1 END,groups.commit_sequence,
     event.event_sequence,entry.entry_sequence,line.id ROWS UNBOUNDED PRECEDING)::text AS running_balance
  FROM crest.journal_lines line
  JOIN crest.journal_entries entry ON entry.business_id=line.business_id AND entry.id=line.entry_id
  JOIN crest.financial_events event ON event.business_id=entry.business_id AND event.id=entry.event_id
  JOIN crest.atomic_finance_groups groups ON groups.business_id=event.business_id AND groups.id=event.group_id
  JOIN crest.accounts account ON account.business_id=line.business_id AND account.id=line.account_id
  JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE v.business_id=account.business_id AND v.account_id=account.id
   ORDER BY v.version DESC LIMIT 1) version ON true
  LEFT JOIN crest.opening_posted_components component ON component.business_id=line.business_id AND component.id=line.opening_component_id
  LEFT JOIN crest.customer_fund_applications application ON application.business_id=event.business_id AND application.id=event.fund_application_id
  LEFT JOIN crest.receivable_items receivable ON receivable.business_id=line.business_id AND receivable.id=coalesce(line.receivable_id,application.receivable_id)
  LEFT JOIN crest.excess_receipt_returns returned ON returned.business_id=event.business_id AND returned.id=event.excess_return_id
  LEFT JOIN crest.refund_transfer_adjustments adjustment ON adjustment.business_id=event.business_id AND adjustment.id=event.refund_transfer_adjustment_id
  LEFT JOIN crest.customer_fund_lots lot ON lot.business_id=line.business_id AND lot.id=coalesce(line.fund_lot_id,application.fund_lot_id,returned.fund_lot_id,adjustment.fund_lot_id)
  LEFT JOIN crest.supplier_payable_settlements settlement ON settlement.business_id=event.business_id AND settlement.id=event.supplier_payable_settlement_id
  LEFT JOIN crest.supplier_payables payable ON payable.business_id=line.business_id AND payable.id=coalesce(line.supplier_payable_id,settlement.payable_id)
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(jsonb_build_object('kind',r.kind,'id',r.id) ORDER BY r.kind COLLATE "C",r.id),'[]'::jsonb) AS value
   FROM(SELECT DISTINCT kind,id FROM(VALUES
    ('invoice',coalesce(event.invoice_id,receivable.invoice_id)),('invoice_item',line.invoice_item_id),('payment',event.payment_id),
    ('posted_expense',event.posted_expense_id),('receivable',receivable.id),('money_movement',line.money_movement_id),
    ('allocation',line.allocation_event_id),('unapplication',coalesce(line.unapplication_id,event.unapplication_id)),
    ('fund_lot',lot.id),('funding_origin',lot.origin_id),('funding_partition',lot.parent_partition_id),
    ('fund_application',coalesce(line.fund_application_id,event.fund_application_id)),('tip_realization',coalesce(line.tip_realization_id,event.tip_realization_id)),
    ('invoice_credit',event.invoice_credit_id),('service_refund',event.service_refund_id),('excess_return',event.excess_return_id),('tip_return',event.tip_return_id),
    ('collection_failure',event.collection_failure_id),('collection_failure_component',line.collection_failure_component_id),
    ('refund_transfer_adjustment',event.refund_transfer_adjustment_id),('collection_failure_recredit',event.collection_failure_recredit_id),
    ('prior_refund_event',adjustment.prior_event_id),('original_refund_event',adjustment.original_event_id),
    ('collection_failure_settlement',event.collection_failure_settlement_id),('collection_failure_settlement_component',line.collection_failure_settlement_component_id),
    ('supplier_bill',payable.bill_id),('supplier_payable',payable.id),('supplier_settlement',settlement.id),
    ('opening_cutover',event.opening_cutover_id),('opening_cutover',lot.opening_cutover_id),('opening_cutover',payable.opening_cutover_id),
    ('opening_component',component.id),('opening_source',component.source_id),('opening_item',component.source_item_id),
    ('opening_receivable_origin',receivable.opening_origin_id),('opening_funds_item',lot.opening_item_id),('opening_supplier_bill',payable.opening_bill_id),
    ('customer',coalesce(receivable.customer_id,lot.customer_id,component.customer_id))
   ) candidate(kind,id) WHERE id IS NOT NULL) r
  ) refs
  WHERE line.business_id=requested_business AND event.effective_on<=through_on
   AND (requested_account IS NULL OR line.account_id=requested_account)
 ), ordered AS MATERIALIZED (
  SELECT *,row_number() OVER(ORDER BY effective_on,opening_order,commit_sequence,event_sequence,entry_sequence,line_id) AS position
  FROM ledger
 ), snapshot AS (
  SELECT encode(sha256(convert_to(jsonb_build_array(requested_business,through_on,requested_account,
   coalesce(jsonb_agg(to_jsonb(ordered) ORDER BY position),'[]'::jsonb))::text,'UTF8')),'hex') AS sha FROM ordered
 ), page AS MATERIALIZED (
  SELECT * FROM ordered WHERE after_line IS NULL OR position>(SELECT position FROM ordered WHERE line_id=after_line)
  ORDER BY position LIMIT page_limit+1
 ), listed AS (
  SELECT * FROM page ORDER BY position LIMIT page_limit
 )
 SELECT jsonb_build_object('rows',(SELECT coalesce(jsonb_agg(jsonb_build_object(
  'lineId',line_id,'eventId',event_id,'entryId',entry_id,'effectiveOn',effective_on,'commitSequence',commit_sequence::text,
  'eventSequence',event_sequence::text,'entrySequence',entry_sequence::text,'template',template,'purpose',purpose,
  'accountId',account_id,'code',code,'name',name,'debitCents',debit_cents::text,'creditCents',credit_cents::text,
  'runningBalanceCents',running_balance,'operationId',operation_id,'source',source,'references',source_references) ORDER BY position),'[]'::jsonb) FROM listed),
  'hasMore',(SELECT count(*)>page_limit FROM page),'nextAfterLineId',CASE WHEN(SELECT count(*)>page_limit FROM page)
    THEN(SELECT line_id FROM listed ORDER BY position DESC LIMIT 1) END,'sourceSha256',snapshot.sha),
  after_line IS NULL OR EXISTS(SELECT FROM ordered WHERE line_id=after_line),snapshot.sha
 INTO body,found_cursor,source_sha FROM snapshot;
 IF NOT found_cursor THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF expected_source_sha256 IS NOT NULL AND expected_source_sha256<>source_sha
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='FINANCE_REPORT_SNAPSHOT_CHANGED'; END IF;
 RETURN body;
END $journal$;
REVOKE ALL ON FUNCTION crest_private.fictional_journal_body_v17(uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_journal_body_v17(uuid,date,uuid,uuid,integer,text) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_journal_v17(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date,
 requested_account uuid,after_line uuid,page_limit integer,expected_source_sha256 text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.fictional_opening_report_context(requested_business,selected,zone)||
  crest_private.fictional_journal_body_v17(requested_business,selected,requested_account,after_line,page_limit,expected_source_sha256)
  ||jsonb_build_object('schemaVersion',17) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_journal_v17(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_journal_v17(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) TO crest_finance_preview;
