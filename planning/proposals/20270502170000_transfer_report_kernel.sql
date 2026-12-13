-- Held149 transfer-aware report source verification. No posted source changes.
RESET ROLE;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_private.fictional_opening_report_context(uuid,date,text)') AND proowner='crest_schema_owner'::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='c8cae90da6e560cd7eb3bbf787111938e7381335bdcd8c7e6117ab2b565da2e5') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_REPORT_BASELINE_REQUIRED';END IF;
END $baseline$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.transfer_report_channel(business uuid,channel uuid,on_date date,zone text) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $channel$
 SELECT v.id FROM(SELECT c.* FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,channel) AND c.effective_from<=on_date ORDER BY c.effective_from DESC,c.version DESC LIMIT 1)v JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id) WHERE v.active AND v.ownership_scope='dedicated_business' AND v.kind IN('bank','wallet') AND a.account_type='asset' AND a.normal_side='debit' AND a.control_kind=v.kind AND a.currency='USD' AND a.report_role='money' AND CASE WHEN v.kind='bank' THEN a.code~'^100[0-9]([.-][A-Za-z0-9]+)*$' ELSE a.code~'^(1030|1040|1050|1090)([.-][A-Za-z0-9]+)*$' END;
$channel$;
REVOKE ALL ON FUNCTION crest_private.transfer_report_channel(uuid,uuid,date,text) FROM PUBLIC;
CREATE FUNCTION crest_private.transfer_report_mapping(business uuid,purpose text,on_date date) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT m.id FROM(SELECT v.* FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose=$2 AND v.effective_from<=on_date ORDER BY v.effective_from DESC LIMIT 1)m JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id) WHERE $2 IN('transfer_transit','fee') AND crest_private.fixed_finance_mapping_matches($2,a);
$mapping$;
REVOKE ALL ON FUNCTION crest_private.transfer_report_mapping(uuid,text,date) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_business_transfer_history(business uuid,event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE e crest.financial_events;l crest.business_transfer_legs;t crest.business_money_transfers;initial crest.business_transfer_legs;
 origin crest.money_channel_versions;destination crest.money_channel_versions;
 transit crest.account_mapping_versions;fee crest.account_mapping_versions;journal uuid;expected_receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT l FROM crest.business_transfer_legs WHERE(business_id,id)=(business,e.business_transfer_leg_id);
 SELECT * INTO STRICT t FROM crest.business_money_transfers WHERE(business_id,id)=(business,l.transfer_id);
 SELECT * INTO initial FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,t.id) AND kind IN('dispatch','same_day');
 SELECT * INTO origin FROM crest.money_channel_versions WHERE(business_id,id)=(business,l.origin_version_id);
 SELECT * INTO destination FROM crest.money_channel_versions WHERE(business_id,id)=(business,l.destination_version_id);
 SELECT * INTO transit FROM crest.account_mapping_versions WHERE(business_id,id)=(business,l.transit_mapping_id);
 SELECT * INTO fee FROM crest.account_mapping_versions WHERE(business_id,id)=(business,l.fee_mapping_id);
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 expected_receipt:=crest_private.business_transfer_receipt(l);
 IF initial.id IS NULL OR(initial.gross_cents,initial.operation_id,initial.created_by) IS DISTINCT FROM(t.gross_cents,t.operation_id,t.created_by)
  OR(initial.kind='same_day' AND l.id<>initial.id) OR l.actual_on<initial.actual_on
  OR(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM
   (CASE l.kind WHEN 'dispatch' THEN 'P17' WHEN 'same_day' THEN 'P19' ELSE 'P18' END,1,1,l.actual_on)
  OR e.posted_at<l.created_at OR l.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR(origin.channel_id,destination.channel_id,origin.account_id,destination.account_id) IS DISTINCT FROM
   (t.origin_channel_id,t.destination_channel_id,t.origin_account_id,t.destination_account_id)
  OR l.origin_version_id IS DISTINCT FROM(CASE WHEN l.kind='arrival' THEN initial.origin_version_id ELSE crest_private.transfer_report_channel(business,t.origin_channel_id,l.actual_on,e.time_zone) END)
  OR l.destination_version_id IS DISTINCT FROM(CASE WHEN l.kind='return' THEN initial.destination_version_id ELSE crest_private.transfer_report_channel(business,t.destination_channel_id,l.actual_on,e.time_zone) END)
  OR(l.kind<>'same_day' AND(l.transit_mapping_id IS DISTINCT FROM crest_private.transfer_report_mapping(business,'transfer_transit',l.actual_on)
    OR transit.account_id IS DISTINCT FROM(SELECT m.account_id FROM crest.account_mapping_versions m WHERE(m.business_id,m.id)=(business,initial.transit_mapping_id))))
  OR(l.fee_cents>0 AND l.fee_mapping_id IS DISTINCT FROM crest_private.transfer_report_mapping(business,'fee',l.actual_on))
  OR transit.account_id IN(t.origin_account_id,t.destination_account_id) OR fee.account_id IN(t.origin_account_id,t.destination_account_id,transit.account_id)
  OR (SELECT count(*) FROM crest.business_transfer_legs s WHERE(s.business_id,s.transfer_id)=(business,t.id))>10000
  OR (SELECT coalesce(sum(s.gross_cents::numeric),0) FROM crest.business_transfer_legs s WHERE(s.business_id,s.transfer_id)=(business,t.id) AND s.kind IN('arrival','return'))>t.gross_cents
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest_private.operations o ON(o.business_id,o.operation_id,o.actor_id)=(g.business_id,g.operation_id,g.created_by)
   JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
   JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
   WHERE(g.business_id,g.id,g.operation_id,g.created_by)=(business,e.group_id,l.operation_id,l.created_by)
    AND o.command_type='finance.business_transfer.record' AND o.state='committed' AND o.recovery_epoch=g.recovery_epoch
    AND o.result=expected_receipt AND expected_receipt IS NOT NULL
    AND a.entity_kind='business_transfer_legs' AND a.entity_id=l.id AND a.entity_version=1 AND a.action='record' AND a.reason=l.reason
    AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected_receipt)
    AND e.time_zone=p.time_zone AND l.actual_on BETWEEN p.starts_on AND p.through_on
    AND (e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id,k.generation)=(p.business_id,p.id,e.period_generation) AND k.state='reopened'))
    AND e.period_generation%2=0)
  OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_SOURCE_REQUIRED';END IF;
 -- Check the complete movement set in both directions, including source ownership.
 IF EXISTS(WITH expected(account_id,evidence_id,signed_cents) AS(
  SELECT t.origin_account_id,l.outflow_evidence_id,-l.gross_cents WHERE l.kind IN('dispatch','same_day')
  UNION ALL SELECT CASE WHEN l.kind='return' THEN t.origin_account_id ELSE t.destination_account_id END,l.inflow_evidence_id,l.net_cents WHERE l.net_cents>0
 ),actual AS(SELECT account_id,evidence_id,signed_cents FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR EXISTS(SELECT FROM crest.money_movements m LEFT JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(m.business_id,m.evidence_id)
  WHERE(m.business_id,m.event_id)=(business,event) AND(m.business_transfer_leg_id IS DISTINCT FROM l.id OR x.id IS NULL
   OR(x.external_account_id,x.signed_cents,x.confirmed_on,x.provider_namespace) IS DISTINCT FROM
    (m.account_id,m.signed_cents,l.actual_on,CASE WHEN m.signed_cents<0 OR l.kind='return' THEN origin.provider_namespace ELSE destination.provider_namespace END)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_MONEY_REQUIRED';END IF;
 -- No caller-supplied journal. Exact source-derived nonzero rows only.
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,business_transfer_leg_id) AS(
  SELECT t.origin_account_id,'transfer_origin_money'::text,0::bigint,l.gross_cents,NULL::uuid,m.id,l.id FROM crest.money_movements m
   WHERE(m.business_id,m.event_id)=(business,event) AND m.signed_cents<0
  UNION ALL SELECT m.account_id,CASE WHEN l.kind='return' THEN 'transfer_origin_money' ELSE 'transfer_destination_money' END,l.net_cents,0,NULL,m.id,l.id FROM crest.money_movements m WHERE(m.business_id,m.event_id)=(business,event) AND m.signed_cents>0
  UNION ALL SELECT transit.account_id,'transfer_transit',CASE WHEN l.kind='dispatch' THEN l.gross_cents ELSE 0 END,CASE WHEN l.kind='dispatch' THEN 0 ELSE l.gross_cents END,l.transit_mapping_id,NULL,l.id WHERE l.kind<>'same_day'
  UNION ALL SELECT fee.account_id,'transfer_fee',l.fee_cents,0,l.fee_mapping_id,NULL,l.id WHERE l.fee_cents>0
 ),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,business_transfer_leg_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_JOURNAL_REQUIRED';END IF;
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_business_transfer_history(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_opening_transfer_history(business uuid,event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE e crest.financial_events;s crest.opening_transfer_settlements;c crest.opening_posted_components;cutover crest.opening_cutovers;
 target crest.money_channel_versions;fee crest.account_mapping_versions;entry uuid;receipt jsonb;prior numeric;total numeric;amount numeric;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT s FROM crest.opening_transfer_settlements WHERE(business_id,id)=(business,e.opening_transfer_settlement_id);
 SELECT * INTO STRICT c FROM crest.opening_posted_components WHERE(business_id,id)=(business,s.component_id);
 SELECT * INTO STRICT cutover FROM crest.opening_cutovers WHERE(business_id,id)=(business,c.cutover_id);
 SELECT * INTO target FROM crest.money_channel_versions WHERE(business_id,id)=(business,s.target_version_id);
 SELECT * INTO fee FROM crest.account_mapping_versions WHERE(business_id,id)=(business,s.fee_mapping_id);
 SELECT id INTO entry FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 amount:=c.debit_cents::numeric-c.credit_cents::numeric;
 SELECT coalesce(sum(x.gross_cents::numeric),0) INTO total FROM crest.opening_transfer_settlements x WHERE(x.business_id,x.component_id)=(business,c.id);
 SELECT coalesce(sum(x.gross_cents::numeric),0) INTO prior FROM crest.opening_transfer_settlements x
 JOIN crest.financial_events xe ON(xe.business_id,xe.opening_transfer_settlement_id)=(x.business_id,x.id)
 JOIN crest.atomic_finance_groups xg ON(xg.business_id,xg.id)=(xe.business_id,xe.group_id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE(x.business_id,x.component_id)=(business,c.id) AND xg.commit_sequence<g.commit_sequence;
 receipt:=crest_private.opening_transfer_receipt(s);
 IF c.source_kind<>'transfer_transit' OR c.debit_cents<=0 OR c.credit_cents<>0 OR total>amount OR s.expected_remaining_cents::numeric<>amount-prior
 OR(SELECT count(*) FROM crest.opening_transfer_settlements x WHERE(x.business_id,x.component_id)=(business,c.id))>10000
 OR s.actual_on<cutover.cutover_on OR s.created_at<cutover.posted_at OR e.time_zone<>cutover.time_zone
 OR(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P18',1,1,s.actual_on)
 OR e.posted_at<s.created_at OR s.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR target.id IS NULL OR target.id IS DISTINCT FROM crest_private.transfer_report_channel(business,target.channel_id,s.actual_on,e.time_zone)
 OR target.account_id IS DISTINCT FROM(c.basis->'source'->'detail'->>CASE WHEN s.kind='return' THEN 'originAccountId' ELSE 'destinationAccountId' END)::uuid
 OR target.account_id=c.account_id OR(s.fee_cents>0 AND(s.fee_mapping_id IS DISTINCT FROM crest_private.transfer_report_mapping(business,'fee',s.actual_on) OR fee.account_id IN(c.account_id,target.account_id)))
 OR entry IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,e.group_id))<>1
 OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
  JOIN crest_private.operations o ON(o.business_id,o.operation_id,o.actor_id)=(g.business_id,g.operation_id,g.created_by)
  JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
  JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
  WHERE(g.business_id,g.id,g.operation_id,g.created_by)=(business,e.group_id,s.operation_id,s.created_by)
   AND o.command_type='finance.opening_transfer.record' AND o.state='committed' AND o.schema_version=1 AND o.result_schema_version=1
   AND o.recovery_epoch=g.recovery_epoch AND o.result=receipt AND receipt IS NOT NULL
   AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.opening_transfer.record',1,business,s.created_by,o.recovery_epoch,crest_private.opening_transfer_body(s))::text,'UTF8')),'hex')
   AND a.entity_kind='opening_transfer_settlements' AND a.entity_id=s.id AND a.entity_version=1 AND a.action='record' AND a.reason=s.reason
   AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
   AND e.time_zone=p.time_zone AND s.actual_on>=p.starts_on AND s.actual_on<=p.through_on
   AND (e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id,k.generation)=(p.business_id,p.id,e.period_generation) AND k.state='reopened')) AND e.period_generation%2=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_SOURCE_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,evidence_id,signed_cents) AS(SELECT target.account_id,s.inflow_evidence_id,s.net_cents WHERE s.net_cents>0),
 actual AS(SELECT account_id,evidence_id,signed_cents FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR EXISTS(SELECT FROM crest.money_movements m LEFT JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(m.business_id,m.evidence_id)
 WHERE(m.business_id,m.event_id)=(business,event) AND(m.opening_transfer_settlement_id IS DISTINCT FROM s.id OR x.id IS NULL
 OR(x.external_account_id,x.signed_cents,x.confirmed_on,x.provider_namespace,x.normalization_rule,x.currency) IS DISTINCT FROM(target.account_id,s.net_cents,s.actual_on,target.provider_namespace,'exact_case_v1','USD')))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_MONEY_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,money_movement_id,fixed_mapping_id,opening_transfer_settlement_id) AS(
 SELECT c.account_id,'opening_transfer_transit'::text,0::bigint,s.gross_cents,NULL::uuid,NULL::uuid,s.id
 UNION ALL SELECT target.account_id,'opening_transfer_money',s.net_cents,0,m.id,NULL,s.id FROM crest.money_movements m WHERE(m.business_id,m.event_id)=(business,event)
 UNION ALL SELECT fee.account_id,'opening_transfer_fee',s.fee_cents,0,NULL,fee.id,s.id WHERE s.fee_cents>0
 ),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,money_movement_id,fixed_mapping_id,opening_transfer_settlement_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,entry))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_JOURNAL_REQUIRED';END IF;
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_opening_transfer_history(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_transfer_report_sources(requested_business uuid,through_on date) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
DECLARE e record;BEGIN
 IF requested_business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_REPORT_BUSINESS_REQUIRED';END IF;
 FOR e IN SELECT id,business_transfer_leg_id,opening_transfer_settlement_id FROM crest.financial_events WHERE business_id=requested_business AND effective_on<=through_on AND template IN('P17','P18','P19') LOOP
 IF e.business_transfer_leg_id IS NOT NULL AND e.opening_transfer_settlement_id IS NULL THEN PERFORM crest_private.verify_business_transfer_history(requested_business,e.id);
 ELSIF e.opening_transfer_settlement_id IS NOT NULL AND e.business_transfer_leg_id IS NULL THEN PERFORM crest_private.verify_opening_transfer_history(requested_business,e.id);
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='TRANSFER_REPORT_SOURCE_REQUIRED';END IF;END LOOP;END $sources$;
REVOKE ALL ON FUNCTION crest_private.verify_transfer_report_sources(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_transfer_report_sources(uuid,date) TO crest_schema_owner,crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.fictional_opening_report_context(requested_business uuid,through_on date,zone text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $function$
DECLARE event_count bigint; coverage_start date;
BEGIN
 IF through_on<DATE '1900-01-01' OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM crest_private.verify_opening_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);
 SELECT count(*),min(e.effective_on) INTO event_count,coverage_start FROM crest.financial_events e
 WHERE e.business_id=requested_business AND e.effective_on<=through_on;
 IF EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=requested_business AND e.effective_on<=through_on
  AND (NOT (
   (e.template_version IN(1,2,3) AND e.template IN('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12'))
   OR (true AND e.template_version=1 AND e.template IN('P14','P15','P17','P18','P19','P27'))))) THEN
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
RESET ROLE;
