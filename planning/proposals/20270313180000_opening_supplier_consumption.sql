-- HELD typed P27 vendor origins in the shared register and P15 settlement.
-- Opening liabilities do not manufacture a new supplier bill, cost or tax.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.supplier_payable_origin(p crest.supplier_payables)
RETURNS TABLE(event_id uuid,effective_on date,incurred_on date,due_on date,vendor text,
 opening_cutover_id uuid,opening_bill_id uuid,reference text,unknown_due_reason text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $origin$
 SELECT f.id,f.effective_on,(p.review->>'incurredOn')::date,(p.review->>'dueOn')::date,
  p.review->>'vendor',NULL::uuid,NULL::uuid,NULL::text,NULL::text
 FROM crest.financial_events f WHERE (f.business_id,f.supplier_payable_id)=(p.business_id,p.id)
  AND f.template='P14' AND p.bill_id IS NOT NULL AND p.opening_cutover_id IS NULL AND p.opening_bill_id IS NULL
 UNION ALL
 SELECT f.id,f.effective_on,(component.basis->'source'->>'incurredOn')::date,
  (component.basis->'source'->>'originalDueOn')::date,component.basis->'source'->>'vendor',
  cutover.id,p.opening_bill_id,component.basis->'source'->>'externalId',component.basis->'source'->>'unknownDueReason'
 FROM crest.opening_cutovers cutover
 JOIN crest.financial_events f ON f.business_id=cutover.business_id AND f.id=cutover.event_id
  AND f.template='P27' AND f.opening_cutover_id=cutover.id
 JOIN crest.opening_posted_components component ON component.business_id=cutover.business_id AND component.cutover_id=cutover.id
  AND component.supplier_payable_id=p.id AND component.source_kind='supplier_payable'
 WHERE cutover.business_id=p.business_id AND cutover.id=p.opening_cutover_id
  AND component.source_item_id=p.opening_bill_id AND p.bill_id IS NULL
  AND component.basis->'source'->>'billId'=p.opening_bill_id::text;
$origin$;
REVOKE ALL ON FUNCTION crest_private.supplier_payable_origin(crest.supplier_payables) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.supplier_payable_origin(crest.supplier_payables)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.settle_fictional_supplier_payable(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,
 requested_operation uuid,requested_settlement uuid,requested_payable uuid,requested_channel uuid,requested_channel_version bigint,
 actual_on date,paid_cents bigint,expected_remaining_cents bigint,reference_namespace text,reference_id text,
 verified_reference text,confirmation text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
 SET row_security=on SET datestyle='ISO, YMD' AS $settle$
DECLARE authority jsonb; digest text; claimed uuid; previous record; p crest.supplier_payables; channel crest.money_channel_versions;
 period record; payable_origin record; remaining bigint; settlement crest.supplier_payable_settlements; evidence_id uuid; group_id uuid; event_id uuid;
 movement_id uuid; journal_id uuid; receipt jsonb;
BEGIN
 IF requested_operation IS NULL OR requested_settlement IS NULL OR requested_payable IS NULL OR requested_channel IS NULL
  OR requested_channel_version IS NULL OR requested_channel_version<1 OR actual_on IS NULL
  OR actual_on NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31' OR paid_cents IS NULL OR paid_cents<=0
  OR expected_remaining_cents IS NULL OR expected_remaining_cents<paid_cents
  OR reference_namespace IS NULL OR reference_namespace!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
  OR reference_id IS NULL OR char_length(reference_id) NOT BETWEEN 1 AND 200 OR reference_id<>btrim(reference_id)
  OR reference_id~'[[:cntrl:]]' OR verified_reference IS NULL OR char_length(verified_reference) NOT BETWEEN 1 AND 1000
  OR verified_reference<>btrim(verified_reference) OR verified_reference~'[[:cntrl:]]'
  OR confirmation IS NULL OR char_length(confirmation) NOT BETWEEN 1 AND 1000 OR confirmation<>btrim(confirmation)
  OR confirmation~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_SETTLEMENT_INPUT_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.supplier_bill.settle',1,requested_business,expected_actor,
  expected_epoch,requested_settlement,requested_payable,requested_channel,requested_channel_version,actual_on,paid_cents,
  expected_remaining_cents,reference_namespace,reference_id,verified_reference,confirmation)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.supplier_bill.settle',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.result INTO previous FROM crest_private.operations o
  WHERE (o.business_id,o.operation_id,o.actor_id)=(requested_business,requested_operation,expected_actor)
   AND o.command_type='finance.supplier_bill.settle' AND o.recovery_epoch=expected_epoch AND o.state='committed';
  IF NOT FOUND OR previous.payload_hash IS DISTINCT FROM digest
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',previous.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT * INTO p FROM crest.supplier_payables a WHERE (a.business_id,a.id)=(requested_business,requested_payable);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_PAYABLE_REQUIRED'; END IF;
 SELECT * INTO payable_origin FROM crest_private.supplier_payable_origin(p);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_PAYABLE_REQUIRED'; END IF;
 IF actual_on<payable_origin.effective_on OR actual_on>(clock_timestamp() AT TIME ZONE (authority->>'timezone'))::date
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_ACTUAL_DATE_REQUIRED'; END IF;
 SELECT p.gross_cents-coalesce(sum(s.paid_cents),0) INTO remaining FROM crest.supplier_payable_settlements s
 WHERE (s.business_id,s.payable_id)=(requested_business,requested_payable);
 IF remaining IS DISTINCT FROM expected_remaining_cents OR paid_cents>remaining
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='SUPPLIER_SETTLEMENT_REMAINING_CHANGED'; END IF;
 SELECT v.* INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business
  AND v.id=crest_private.direct_receipt_channel(requested_business,requested_channel,actual_on,authority->>'timezone');
 IF NOT FOUND OR channel.version<>requested_channel_version
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_VERIFIED_CHANNEL_REQUIRED'; END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,authority->>'timezone');
 IF EXISTS(SELECT FROM crest.external_money_evidence e WHERE e.business_id=requested_business
  AND (e.provider_namespace,e.external_account_id,e.id_namespace,e.external_id)=
   (channel.provider_namespace,channel.account_id,reference_namespace,reference_id))
 THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='SUPPLIER_SETTLEMENT_EXTERNAL_ID_ALREADY_RECORDED'; END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
  normalization_rule,confirmed_on,signed_cents,currency)
 VALUES(requested_business,channel.provider_namespace,channel.account_id,reference_namespace,reference_id,verified_reference,
  'exact_case_v1',actual_on,-paid_cents,'USD') RETURNING id INTO evidence_id;
 INSERT INTO crest.supplier_payable_settlements(id,business_id,payable_id,operation_id,created_by,channel_version_id,evidence_id,
  actual_on,paid_cents,remaining_before_cents,confirmation)
 VALUES(requested_settlement,requested_business,requested_payable,requested_operation,expected_actor,channel.id,evidence_id,
  actual_on,paid_cents,remaining,confirmation) RETURNING * INTO settlement;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
  FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,supplier_payable_settlement_id,period_id,period_generation,
  effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_settlement,period.period_id,period.generation,actual_on,authority->>'timezone','P15',1)
 RETURNING id INTO event_id;
 INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
 VALUES(requested_business,event_id,channel.account_id,evidence_id,-paid_cents) RETURNING id INTO movement_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,supplier_payable_settlement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,p.payable_account_id,p.payable_mapping_id,requested_settlement,'supplier_settlement_payable',paid_cents,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,money_movement_id,supplier_payable_settlement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,requested_settlement,'supplier_settlement_money',0,paid_cents);
 receipt:=crest_private.supplier_settlement_receipt(settlement,event_id,movement_id);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'supplier_payable_settlements',requested_settlement,1,
  'post',confirmation,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $settle$;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_supplier_payables(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, through_on date, after_payable uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
 SET "DateStyle" TO 'ISO, YMD'
AS $function$
DECLARE authority jsonb; effective_date date; report jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 effective_date:=coalesce(through_on,(statement_timestamp() AT TIME ZONE (authority->>'timezone'))::date);
 IF effective_date NOT BETWEEN DATE '1900-01-01' AND (statement_timestamp() AT TIME ZONE (authority->>'timezone'))::date
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_PAYABLE_REPORT_DATE_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH settled AS (
  SELECT s.payable_id,sum(s.paid_cents) AS paid
  FROM crest.supplier_payable_settlements s JOIN crest.financial_events f
   ON (f.business_id,f.supplier_payable_settlement_id)=(s.business_id,s.id)
  WHERE s.business_id=requested_business AND f.effective_on<=effective_date GROUP BY s.payable_id
 ), balances AS MATERIALIZED (
  SELECT p.id,p.bill_id,source.vendor,source.incurred_on,source.due_on,source.effective_on AS opened_on,
   source.opening_cutover_id,source.opening_bill_id,source.reference,source.unknown_due_reason,
   p.gross_cents,coalesce(s.paid,0) AS settled,p.gross_cents-coalesce(s.paid,0) AS remaining
  FROM crest.supplier_payables p JOIN LATERAL crest_private.supplier_payable_origin(p) source ON true
  LEFT JOIN settled s ON s.payable_id=p.id
  WHERE p.business_id=requested_business AND source.effective_on<=effective_date
 ), control AS (
  SELECT coalesce(sum(l.credit_cents-l.debit_cents),0) AS book_balance
  FROM crest.journal_lines l JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events f ON (f.business_id,f.id)=(j.business_id,j.event_id)
  WHERE l.business_id=requested_business AND a.control_kind='payable' AND f.effective_on<=effective_date
 ), total AS (
  SELECT coalesce(sum(remaining),0) AS outstanding,count(*) FILTER(WHERE remaining>0) AS open_count,count(*) AS row_count,
   coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.id),'[]'::jsonb) AS snapshot FROM balances b
 ), page AS (
  SELECT * FROM balances WHERE after_payable IS NULL OR id>after_payable ORDER BY id LIMIT 51
 )
 SELECT jsonb_build_object('schemaVersion',CASE WHEN EXISTS(SELECT FROM balances WHERE opening_cutover_id IS NOT NULL) THEN 2 ELSE 1 END,'scope','recorded_supplier_payables','businessId',requested_business,
  'throughOn',effective_date,'openCount',total.open_count,'rowCount',total.row_count,'outstandingCents',total.outstanding::text,
  'ledgerPayableCents',control.book_balance::text,'ledgerAgrees',control.book_balance=total.outstanding,
  'sourceSha256',encode(sha256(convert_to(jsonb_build_array(requested_business,effective_date,control.book_balance,total.snapshot)::text,'UTF8')),'hex'),
  'hasMore',(SELECT count(*)>50 FROM page),'rows',(SELECT coalesce(jsonb_agg(jsonb_build_object('payableId',p.id,'billId',p.bill_id,
   'vendor',p.vendor,'incurredOn',p.incurred_on,'dueOn',p.due_on,
   'overdueDays',CASE WHEN p.remaining>0 AND p.due_on IS NULL THEN NULL WHEN p.remaining>0 THEN greatest(effective_date-p.due_on,0) ELSE 0 END,
   'grossCents',p.gross_cents::text,'paidCents',p.settled::text,'remainingCents',p.remaining::text)
   || CASE WHEN p.opening_cutover_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('opening',jsonb_build_object(
    'cutoverId',p.opening_cutover_id,'billId',p.opening_bill_id,'reference',p.reference,'openedOn',p.opened_on,
    'unknownDueReason',p.unknown_due_reason)) END ORDER BY p.id),'[]'::jsonb)
   FROM (SELECT * FROM page ORDER BY id LIMIT 50) p)) INTO report
 FROM control CROSS JOIN total;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN report;
END $function$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_supplier_payable_settlement(requested_business uuid,requested_event uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events; s crest.supplier_payable_settlements; p crest.supplier_payables;
 g crest.atomic_finance_groups; m crest.money_movements; evidence crest.external_money_evidence;
 channel crest.money_channel_versions; payable_origin record; source_group crest.atomic_finance_groups; journal_id uuid; expected jsonb; previous_total numeric;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events f WHERE (f.business_id,f.id)=(requested_business,requested_event);
 SELECT * INTO STRICT s FROM crest.supplier_payable_settlements a
  WHERE (a.business_id,a.id)=(requested_business,e.supplier_payable_settlement_id);
 SELECT * INTO STRICT p FROM crest.supplier_payables a WHERE (a.business_id,a.id)=(requested_business,s.payable_id);
 SELECT * INTO STRICT payable_origin FROM crest_private.supplier_payable_origin(p);
 SELECT origin_group.* INTO STRICT source_group FROM crest.atomic_finance_groups origin_group
 JOIN crest.financial_events origin_event ON origin_event.business_id=origin_group.business_id AND origin_event.group_id=origin_group.id
 WHERE origin_event.business_id=requested_business AND origin_event.id=payable_origin.event_id;
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups a WHERE (a.business_id,a.id)=(requested_business,e.group_id);
 SELECT * INTO STRICT m FROM crest.money_movements a WHERE (a.business_id,a.event_id)=(requested_business,requested_event);
 SELECT * INTO STRICT evidence FROM crest.external_money_evidence a WHERE (a.business_id,a.id)=(requested_business,s.evidence_id);
 SELECT * INTO STRICT channel FROM crest.money_channel_versions a WHERE (a.business_id,a.id)=(requested_business,s.channel_version_id);
 SELECT j.id INTO STRICT journal_id FROM crest.journal_entries j WHERE (j.business_id,j.event_id,j.entry_sequence)=(requested_business,requested_event,1);
 SELECT coalesce(sum(earlier.paid_cents),0) INTO previous_total
 FROM crest.supplier_payable_settlements earlier JOIN crest.financial_events f
  ON (f.business_id,f.supplier_payable_settlement_id)=(earlier.business_id,earlier.id)
 JOIN crest.atomic_finance_groups prior ON (prior.business_id,prior.id)=(f.business_id,f.group_id)
 WHERE (earlier.business_id,earlier.payable_id)=(s.business_id,s.payable_id) AND prior.commit_sequence<g.commit_sequence;
 IF e.template<>'P15' OR e.template_version<>1 OR e.event_sequence<>1 OR e.effective_on<>s.actual_on
  OR s.actual_on<payable_origin.effective_on OR g.commit_sequence<=source_group.commit_sequence OR (g.operation_id,g.created_by) IS DISTINCT FROM (s.operation_id,s.created_by)
  OR p.gross_cents-previous_total<>s.remaining_before_cents OR s.paid_cents>s.remaining_before_cents
  OR (m.account_id,m.evidence_id,m.signed_cents) IS DISTINCT FROM (channel.account_id,s.evidence_id,-s.paid_cents)
  OR (evidence.provider_namespace,evidence.external_account_id,evidence.confirmed_on,evidence.signed_cents,evidence.currency)
   IS DISTINCT FROM (channel.provider_namespace,channel.account_id,s.actual_on,-s.paid_cents,'USD')
  OR (SELECT count(*) FROM crest.financial_events f WHERE (f.business_id,f.group_id)=(g.business_id,g.id))<>1
  OR (SELECT count(*) FROM crest.journal_entries j WHERE (j.business_id,j.event_id)=(e.business_id,e.id))<>1
  OR (SELECT count(*) FROM crest.journal_lines l WHERE (l.business_id,l.entry_id)=(s.business_id,journal_id))<>2
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE (l.business_id,l.entry_id,l.supplier_payable_settlement_id)=(s.business_id,journal_id,s.id)
    AND (l.purpose,l.account_id,l.fixed_mapping_id,l.debit_cents,l.credit_cents)=
     ('supplier_settlement_payable',p.payable_account_id,p.payable_mapping_id,s.paid_cents,0))
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE (l.business_id,l.entry_id,l.supplier_payable_settlement_id)=(s.business_id,journal_id,s.id)
    AND (l.purpose,l.account_id,l.money_movement_id,l.debit_cents,l.credit_cents)=
     ('supplier_settlement_money',m.account_id,m.id,0,s.paid_cents))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_LEDGER_PROOF_REQUIRED'; END IF;
 expected:=crest_private.supplier_settlement_receipt(s,e.id,m.id);
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a
  ON (a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
  WHERE (o.business_id,o.operation_id,o.actor_id)=(s.business_id,s.operation_id,s.created_by)
   AND o.command_type='finance.supplier_bill.settle' AND o.recovery_epoch=g.recovery_epoch AND o.state='committed'
   AND o.result=expected AND a.entity_kind='supplier_payable_settlements' AND a.entity_id=s.id AND a.entity_version=1
   AND a.action='post' AND a.reason=s.confirmation AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_AUDIT_PROOF_REQUIRED'; END IF;
END $verify$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
