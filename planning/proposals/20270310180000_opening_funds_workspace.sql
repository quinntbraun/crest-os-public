-- HELD typed opening application receipts and explicit receivable selection.
-- Original invoice-bound reader and all nonopening receipt shapes remain valid.
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.fictional_fund_application_receipt(a crest.customer_fund_applications,l crest.customer_fund_lots,
 e crest.financial_events,r crest.receivable_items)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
DECLARE stock record; charge record; fund_source jsonb; receivable_source jsonb;
BEGIN
 IF l.opening_cutover_id IS NULL AND r.opening_origin_id IS NULL THEN
  RETURN (SELECT jsonb_build_object('schemaVersion',CASE WHEN l.collection_failure_settlement_component_id IS NOT NULL THEN 4 WHEN l.collection_failure_recredit_event_id IS NOT NULL THEN 3 WHEN l.receipt_event_id IS NOT NULL THEN 2 ELSE 1 END,'businessId',a.business_id,'fundApplicationId',a.id,'operationId',a.operation_id,
  'eventId',e.id,'fundLotId',l.id,'unapplicationId',l.unapplication_id,'fundingOriginId',l.origin_id,
  'parentPartitionId',l.parent_partition_id,'customerId',l.customer_id,'receivableId',r.id,'invoiceId',r.invoice_id,
  'arAccountId',r.account_id,'fundsAccountId',l.account_id,'mappingId',l.mapping_id,
  'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'firstCent',a.first_cent::text,'lastCent',a.last_cent::text,
  'cents',(a.last_cent-a.first_cent+1)::text,'reason',a.reason)
 || CASE WHEN l.collection_failure_settlement_component_id IS NOT NULL THEN jsonb_build_object(
   'collectionFailureSettlementEventId',(SELECT event_id FROM crest_private.customer_fund_lot_origin(l)),
   'collectionFailureSettlementComponentId',l.collection_failure_settlement_component_id)
   WHEN l.collection_failure_recredit_event_id IS NOT NULL THEN jsonb_build_object('collectionFailureRecreditEventId',l.collection_failure_recredit_event_id)
   WHEN l.receipt_event_id IS NOT NULL THEN jsonb_build_object('receiptEventId',l.receipt_event_id) ELSE '{}'::jsonb END);
 END IF;
 SELECT * INTO STRICT stock FROM crest_private.customer_fund_lot_origin(l);
 SELECT * INTO STRICT charge FROM crest_private.receivable_origin(r);
 IF l.opening_cutover_id IS NOT NULL THEN
  fund_source:=jsonb_build_object('kind','opening','cutoverId',l.opening_cutover_id,'itemId',l.opening_item_id,'eventId',stock.event_id);
 ELSIF l.unapplication_id IS NOT NULL THEN fund_source:=jsonb_build_object('kind','release','unapplicationId',l.unapplication_id,'eventId',stock.event_id);
 ELSIF l.collection_failure_settlement_component_id IS NOT NULL THEN fund_source:=jsonb_build_object('kind','collection_failure_settlement','componentId',l.collection_failure_settlement_component_id,'eventId',stock.event_id);
 ELSIF l.collection_failure_recredit_event_id IS NOT NULL THEN fund_source:=jsonb_build_object('kind','collection_failure_recredit','eventId',stock.event_id);
 ELSIF l.receipt_event_id IS NOT NULL THEN fund_source:=jsonb_build_object('kind','receipt','eventId',stock.event_id);
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_SOURCE_REQUIRED'; END IF;
 IF charge.source_kind='opening' THEN receivable_source:=jsonb_build_object('kind','opening','originId',charge.opening_origin_id,
  'cutoverId',charge.cutover_id,'reference',charge.legacy_reference,'effectiveOn',to_char(charge.effective_on,'YYYY-MM-DD'));
 ELSE receivable_source:=jsonb_build_object('kind','invoice','invoiceId',r.invoice_id,'reference',charge.invoice_number,'effectiveOn',to_char(charge.effective_on,'YYYY-MM-DD')); END IF;
 RETURN jsonb_build_object('schemaVersion',5,'businessId',a.business_id,'fundApplicationId',a.id,'operationId',a.operation_id,
  'eventId',e.id,'fundLotId',l.id,'unapplicationId',l.unapplication_id,'fundingOriginId',l.origin_id,
  'parentPartitionId',l.parent_partition_id,'customerId',l.customer_id,'receivableId',r.id,'invoiceId',r.invoice_id,
  'arAccountId',r.account_id,'fundsAccountId',l.account_id,'mappingId',l.mapping_id,
  'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'firstCent',a.first_cent::text,'lastCent',a.last_cent::text,
  'cents',(a.last_cent-a.first_cent+1)::text,'reason',a.reason,'fundSource',fund_source,'receivableSource',receivable_source);
END $snapshot$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_receivable_funds_application_options(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, requested_customer uuid, requested_receivable uuid, reviewed_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; selected date; today date; invoice_date date; r crest.receivable_items; source_ar record; origin jsonb;
 outstanding numeric; lots jsonb; open_period boolean;
BEGIN
 IF requested_customer IS NULL OR requested_receivable IS NULL OR
  (reviewed_on IS NOT NULL AND (reviewed_on<DATE '1900-01-01' OR reviewed_on>DATE '9999-12-31')) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FUND_APPLICATION_INPUT_REQUIRED';
 END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 today:=(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
 selected:=coalesce(reviewed_on,today);
 IF selected>today THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT * INTO r FROM crest.receivable_items item WHERE item.business_id=requested_business
  AND item.id=requested_receivable AND item.customer_id=requested_customer;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT * INTO STRICT source_ar FROM crest_private.receivable_origin(r);
 invoice_date:=source_ar.effective_on;
 IF source_ar.source_kind='opening' THEN origin:=jsonb_build_object('kind','opening','originId',source_ar.opening_origin_id,'cutoverId',source_ar.cutover_id,'reference',source_ar.legacy_reference,'effectiveOn',to_char(invoice_date,'YYYY-MM-DD'));
 ELSE origin:=jsonb_build_object('kind','invoice','invoiceId',r.invoice_id,'reference',source_ar.invoice_number,'effectiveOn',to_char(invoice_date,'YYYY-MM-DD')); END IF;
 IF selected<invoice_date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_DATE_REQUIRED';END IF;
 SELECT min(remaining) INTO outstanding FROM (
  SELECT r.original_cents+coalesce(sum(d.signed_cents) FILTER(WHERE d.effective_on<=selected),0) AS remaining
  FROM crest_private.receivable_posted_deltas(requested_business,r.id) d
  UNION ALL
  SELECT r.original_cents+dated.running FROM (
   SELECT d.effective_on,sum(d.signed_cents) OVER(ORDER BY d.effective_on,d.commit_sequence,d.event_sequence) AS running
   FROM crest_private.receivable_posted_deltas(requested_business,r.id) d
  ) dated WHERE dated.effective_on>selected
 ) capacity;
 SELECT coalesce(jsonb_agg(jsonb_build_object('fundLotId',available.id,'heldOn',to_char(available.effective_on,'YYYY-MM-DD'),
   'availableRanges',available.ranges) ORDER BY available.effective_on,available.id),'[]'::jsonb) INTO lots
 FROM (
  SELECT l.id,e.effective_on,ranges.available_ranges AS ranges
  FROM crest.customer_fund_lots l
  CROSS JOIN LATERAL crest_private.customer_fund_lot_origin(l) source_lot
  JOIN crest.financial_events e ON e.business_id=l.business_id AND e.id=source_lot.event_id
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(jsonb_build_object('firstCent',gap.first_cent::text,'lastCent',gap.last_cent::text)
     ORDER BY gap.first_cent),'[]'::jsonb) AS available_ranges
   FROM (
    SELECT spans.previous_end+1 AS first_cent,spans.next_start-1 AS last_cent
    FROM (
     SELECT lag(boundary.last_cent,1,source_lot.first_cent::numeric-1) OVER(ORDER BY boundary.first_cent) AS previous_end,
      boundary.first_cent AS next_start
     FROM (
      SELECT a.first_cent::numeric,a.last_cent::numeric FROM crest.fund_lot_range_consumptions a
       WHERE a.business_id=l.business_id AND a.fund_lot_id=l.id
      UNION ALL SELECT source_lot.last_cent::numeric+1,NULL::numeric
     ) boundary
    ) spans WHERE spans.previous_end+1<spans.next_start ORDER BY spans.previous_end LIMIT 181
   ) gap
  ) ranges
  WHERE l.business_id=requested_business AND l.customer_id=requested_customer AND e.effective_on<=selected
   AND crest_private.fund_application_controls_active(l,r) AND jsonb_array_length(ranges.available_ranges)>0
  ORDER BY e.effective_on,l.id LIMIT 181
 ) available;
 IF jsonb_array_length(lots)>180 OR EXISTS(SELECT FROM jsonb_array_elements(lots) lot
   WHERE jsonb_array_length(lot->'availableRanges')>180)
 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='FUND_APPLICATION_OPTIONS_LIMIT';END IF;
 SELECT EXISTS(SELECT FROM crest.accounting_periods a
  LEFT JOIN LATERAL (SELECT h.state FROM crest.accounting_period_locks h
   WHERE h.business_id=a.business_id AND h.period_id=a.id ORDER BY h.generation DESC LIMIT 1) last_lock ON true
  WHERE a.business_id=requested_business AND a.time_zone=auth->>'timezone'
   AND selected>=a.starts_on AND selected<=a.through_on AND last_lock.state IS DISTINCT FROM 'locked') INTO open_period;
 RETURN jsonb_build_object('state','review','schemaVersion',2,'businessId',requested_business,'customerId',requested_customer,
  'invoiceId',r.invoice_id,'receivableId',r.id,'receivableSource',origin,'effectiveOn',to_char(selected,'YYYY-MM-DD'),
  'availableBalanceCents',greatest(outstanding,0)::text,'openPeriod',open_period,'lots',lots);
END $function$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_receivable_funds_application_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_receivable_funds_application_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date) TO crest_finance_preview;
