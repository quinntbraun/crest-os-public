-- HELD150 historical fee report source proof; no posted history changes.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.fee_report_mapping(business uuid,purpose text,on_date date) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT m.id FROM(SELECT v.* FROM crest.account_mapping_versions v WHERE v.business_id=$1 AND v.purpose=$2 AND v.effective_from<=$3 ORDER BY v.effective_from DESC LIMIT 1)m
 JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id) WHERE $2 IN('customer_funds','tips_revenue') AND crest_private.fixed_finance_mapping_matches($2,a);
$mapping$;
REVOKE ALL ON FUNCTION crest_private.fee_report_mapping(uuid,text,date) FROM PUBLIC;
CREATE FUNCTION crest_private.fee_report_tip_basis(l crest.customer_fund_lots,scope_jurisdiction text,on_date date)
RETURNS TABLE(profile_id uuid,treatment text,rate numeric,revenue_mapping_id uuid,revenue_account_id uuid,tax_mapping_id uuid,tax_account_id uuid)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $basis$
 SELECT p.id,p.treatment,p.rate,revenue.id,revenue.account_id,tax.id,tax.account_id
 FROM(SELECT v.* FROM crest.tax_profiles v WHERE v.business_id=l.business_id AND v.jurisdiction=$2 AND v.applicability='tip' AND v.service_id IS NULL AND v.effective_from<=$3 ORDER BY v.effective_from DESC LIMIT 1)p
 JOIN crest.account_mapping_versions held ON(held.business_id,held.id,held.account_id)=(l.business_id,l.mapping_id,l.account_id) AND held.id=crest_private.fee_report_mapping(l.business_id,'customer_funds',$3)
 JOIN crest.account_mapping_versions revenue ON(revenue.business_id,revenue.id)=(l.business_id,crest_private.fee_report_mapping(l.business_id,'tips_revenue',$3))
 LEFT JOIN LATERAL(SELECT v.id,v.account_id FROM crest.tax_payable_mapping_versions v JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id) WHERE v.business_id=l.business_id AND v.jurisdiction=$2 AND v.effective_from<=$3 AND a.code='2100' AND a.account_type='liability' AND a.normal_side='credit' AND a.control_kind='tax_payable' AND a.currency='USD' ORDER BY v.effective_from DESC LIMIT 1)tax ON p.treatment='inclusive_single'
 WHERE p.synthetic AND p.verification_evidence IS NOT NULL AND(p.treatment='non_taxable' OR p.treatment='inclusive_single' AND tax.id IS NOT NULL);
$basis$;
REVOKE ALL ON FUNCTION crest_private.fee_report_tip_basis(crest.customer_fund_lots,text,date) FROM PUBLIC;

DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_private.verify_money_account_fee(uuid,uuid)') AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='e432feb263ae11a2ceec60afb6e8b3b537a02b6808c0e48670e6163f1f7e5287') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_REPORT_HISTORY_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_private.verify_money_account_fee_history(business uuid,event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE e crest.financial_events;f crest.money_account_fees;c crest.fee_components;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;g crest.atomic_finance_groups;o record;journal uuid;movement uuid;body jsonb;receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT f FROM crest.money_account_fees WHERE(business_id,id)=(business,e.money_account_fee_id);
 SELECT * INTO STRICT c FROM crest.fee_components WHERE(business_id,id)=(business,f.fee_component_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,f.channel_version_id);
 SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,f.fee_mapping_id);
 SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,f.debit_evidence_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 SELECT id,business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,state,result_schema_version,result INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,f.operation_id);
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 SELECT id INTO movement FROM crest.money_movements WHERE(business_id,event_id)=(business,event);
 body:=crest_private.money_account_fee_body(f);receipt:=crest_private.money_account_fee_receipt(f);
 IF(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P20',1,1,f.actual_on)
 OR e.posted_at<f.created_at OR f.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(c.mode,c.event_id,c.cents,c.operation_id,c.created_by) IS DISTINCT FROM('standalone',e.id,f.cents,f.operation_id,f.created_by)
 OR(c.provider_namespace,c.economic_account_id) IS DISTINCT FROM(v.provider_namespace,v.account_id)
 OR c.source_sha256 IS DISTINCT FROM crest_private.money_account_fee_source_sha(f,body->'economicFee',body->'feeEvidence',c.reason)
 OR(v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business')
 OR v.id IS DISTINCT FROM crest_private.transfer_report_channel(business,v.channel_id,f.actual_on,e.time_zone)
 OR m.id IS DISTINCT FROM crest_private.transfer_report_mapping(business,'fee',f.actual_on) OR m.account_id=v.account_id
 OR(x.provider_namespace,x.external_account_id,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,'exact_case_v1',f.actual_on,-f.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(f.operation_id,f.created_by,o.recovery_epoch)
 OR o.command_type<>'finance.money_account_fee.record' OR o.actor_id<>f.created_by OR o.state<>'committed' OR o.result_schema_version<>1 OR o.result IS DISTINCT FROM receipt
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.money_account_fee.record',1,business,f.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR movement IS NULL OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1
 OR NOT EXISTS(SELECT FROM crest.money_movements mm WHERE(mm.business_id,mm.id,mm.event_id,mm.account_id,mm.evidence_id,mm.signed_cents,mm.money_account_fee_id)=(business,movement,event,v.account_id,x.id,-f.cents,f.id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,f.operation_id,f.created_by) AND a.entity_kind='money_account_fees' AND a.entity_id=f.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_SOURCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND f.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND e.reopened_generation IS NOT DISTINCT FROM nullif(e.period_generation,0) AND(e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id,k.generation,k.state)=(p.business_id,p.id,e.period_generation,'reopened'))))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_PERIOD_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,money_account_fee_id) AS(
 SELECT v.account_id,'money_account_fee_money'::text,0::bigint,f.cents,NULL::uuid,movement,f.id
 UNION ALL SELECT m.account_id,'money_account_fee_expense',f.cents,0,m.id,NULL,f.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,money_account_fee_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.id,l.entry_id,l.account_id)=(business,c.journal_line_id,journal,m.account_id) AND l.purpose='money_account_fee_expense')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_JOURNAL_REQUIRED';END IF;
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_money_account_fee_history(uuid,uuid) FROM PUBLIC;

DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_private.verify_direct_receipt_with_fee(uuid,uuid)') AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='2802212ce590302252e95f5f92b1c84cab8a0101e157ee4e0c57b861ade32440') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_REPORT_HISTORY_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_private.verify_receipt_fee_history(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.money_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;
 receipt_fee crest.receipt_embedded_fees;receipt_evidence uuid;net_money bigint;fee_account uuid;digest_fields jsonb;digest_apps jsonb;digest_tip jsonb;expected_digest text;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO STRICT receipt_fee FROM crest.receipt_embedded_fees WHERE(business_id,payment_id)=(p.business_id,p.id);
 net_money:=receipt_fee.net_cents;
 SELECT account_id INTO fee_account FROM crest.account_mapping_versions WHERE(business_id,id)=(p.business_id,receipt_fee.mapping_id) AND purpose='fee' AND id=crest_private.transfer_report_mapping(p.business_id,'fee',p.actual_on);
 IF fee_account IS NULL OR fee_account=p.account_id OR receipt_fee.cents::numeric+net_money::numeric<>p.gross_cents::numeric OR(receipt_fee.operation_id,receipt_fee.created_by) IS DISTINCT FROM(p.operation_id,p.created_by) OR receipt_fee.created_at<p.created_at OR receipt_fee.created_at>e.posted_at THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.money_movements WHERE business_id=requested_business AND event_id=e.id;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 receipt_evidence:=coalesce(movement.evidence_id,receipt_fee.zero_net_evidence_id);
 IF receipt_evidence IS NOT NULL THEN
  SELECT * INTO money FROM crest.external_money_evidence WHERE business_id=requested_business AND id=receipt_evidence;
 END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=requested_business AND event_id=e.id AND entry_sequence=1;
 IF (e.template,e.event_sequence,e.effective_on) IS DISTINCT FROM ('P03'::text,1,p.actual_on)
  OR e.posted_at<p.created_at OR p.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
   JOIN crest.accounting_periods ap ON ap.business_id=e.business_id AND ap.id=e.period_id
   JOIN crest_private.audit_events a ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
   WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=p.operation_id AND g.created_by=p.created_by
    AND g.recovery_epoch=o.recovery_epoch AND o.command_type='finance.receipt.record' AND o.state='committed'
    AND a.entity_kind='payments' AND a.entity_id=p.id AND a.entity_version=1 AND a.action='record'
    AND a.reason=p.confirmation AND a.delta->'after'=o.result AND o.result->>'paymentId'=p.id::text
    AND o.result->>'eventId'=e.id::text AND o.result->>'grossCents'=p.gross_cents::text
    AND e.time_zone=ap.time_zone AND p.actual_on>=ap.starts_on AND p.actual_on<=ap.through_on
    AND e.period_generation%2=0 AND e.reopened_generation IS NOT DISTINCT FROM nullif(e.period_generation,0) AND(e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id,l.generation,l.state)=(ap.business_id,ap.id,e.period_generation,'reopened'))))
  OR root.id IS NULL OR (root.customer_id,root.cents) IS DISTINCT FROM (p.customer_id,p.gross_cents)
  OR(net_money>0 AND(movement.id IS NULL OR (movement.account_id,movement.signed_cents) IS DISTINCT FROM (p.account_id,net_money)))
  OR(net_money=0 AND EXISTS(SELECT FROM crest.money_movements z WHERE(z.business_id,z.event_id)=(p.business_id,e.id)))
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.transfer_report_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR receipt_evidence IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents,money.zero_net_receipt_payment_id)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,net_money,CASE WHEN net_money=0 THEN p.id ELSE NULL::uuid END)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(earlier.business_id,earlier.id)
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (receipt_evidence IS NULL OR coalesce(movement_before.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
  OR journal IS NULL OR EXISTS(SELECT FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence<>1)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED'; END IF;

 SELECT * INTO held FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_event_id=e.id;
 SELECT * INTO tip_lot FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_tip_event_id=e.id;
 IF (e.tip_realization_id IS NULL)<>(tip_lot.id IS NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  SELECT * INTO STRICT tip FROM crest.tip_realizations WHERE (business_id,id)=(e.business_id,e.tip_realization_id);
  SELECT * INTO basis FROM crest_private.fee_report_tip_basis(tip_lot,tip.jurisdiction,e.effective_on);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_BASIS_REQUIRED';END IF;
  charge:=crest_private.finance_tax_charge(tip.inclusive_cents,0,coalesce(basis.rate,0));
  IF (tip.fund_lot_id,tip.operation_id,tip.created_by,tip.reason) IS DISTINCT FROM (tip_lot.id,p.operation_id,p.created_by,p.confirmation)
   OR tip.created_at<e.posted_at
   OR (tip_lot.origin_id,tip_lot.customer_id,tip_lot.original_cents) IS DISTINCT FROM (root.id,p.customer_id,tip.inclusive_cents)
   OR tip_lot.mapping_id IS DISTINCT FROM crest_private.fee_report_mapping(e.business_id,'customer_funds',e.effective_on)
   OR (tip.tax_profile_id,tip.revenue_mapping_id,tip.revenue_account_id,tip.tax_mapping_id,tip.tax_account_id,tip.net_cents,tip.tax_cents)
    IS DISTINCT FROM (basis.profile_id,basis.revenue_mapping_id,basis.revenue_account_id,basis.tax_mapping_id,basis.tax_account_id,
     (charge->>'netCents')::bigint,(charge->>'taxCents')::bigint)
   OR NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.parent_partition_id,root.id,tip.first_cent,tip.last_cent))
   OR NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.fund_lot_id,x.tip_realization_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.id,tip.id,tip.first_cent,tip.last_cent))
   OR (tip.net_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.fixed_mapping_id,x.credit_cents)=(e.business_id,journal,'tip_revenue',tip.id,tip.revenue_account_id,tip.revenue_mapping_id,tip.net_cents)))
   OR (tip.tax_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.credit_cents)=(e.business_id,journal,'tip_tax',tip.id,tip.tax_account_id,tip.tax_cents)))
   OR EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id)=(e.business_id,journal,tip_lot.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';END IF;
 END IF;
 IF held.id IS NOT NULL AND ((held.origin_id,held.customer_id) IS DISTINCT FROM (root.id,p.customer_id)
  OR held.mapping_id IS DISTINCT FROM crest_private.fee_report_mapping(e.business_id,'customer_funds',e.effective_on)
  OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE (m.business_id,m.id,m.account_id)=(e.business_id,held.mapping_id,held.account_id))
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id,x.account_id,x.fixed_mapping_id,x.credit_cents)
   =(e.business_id,journal,held.id,held.account_id,held.mapping_id,held.original_cents) AND x.purpose='receipt_funds'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)
  OR EXISTS(SELECT FROM (
    SELECT x.*,lag(x.last_cent::numeric,1,0::numeric) OVER(ORDER BY x.position) AS prior,
     row_number() OVER(ORDER BY x.position) AS ordinal
    FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id
   ) x LEFT JOIN crest.allocation_events a ON a.business_id=x.business_id AND a.partition_id=x.id
   LEFT JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
   LEFT JOIN LATERAL crest_private.receivable_origin(r) i ON true
   LEFT JOIN crest.financial_events invoice_event ON invoice_event.business_id=r.business_id AND invoice_event.id=i.event_id
   LEFT JOIN crest.atomic_finance_groups original_group ON original_group.business_id=invoice_event.business_id
    AND original_group.id=invoice_event.group_id
   LEFT JOIN crest.atomic_finance_groups receipt_group ON receipt_group.business_id=e.business_id AND receipt_group.id=e.group_id
   LEFT JOIN crest.journal_lines line ON line.business_id=a.business_id AND line.allocation_event_id=a.id
   WHERE x.position<>x.ordinal OR x.first_cent::numeric<>x.prior+1 OR x.last_cent>root.cents
    OR CASE WHEN x.id=held.parent_partition_id THEN a.id IS NOT NULL OR x.last_cent<>root.cents
       OR held.original_cents<>x.last_cent-x.first_cent+1
      WHEN x.id=tip_lot.parent_partition_id THEN a.id IS NOT NULL
       OR x.last_cent<>root.cents-coalesce(held.original_cents,0)
      ELSE (a.event_id,a.cents,r.customer_id) IS DISTINCT FROM (e.id,x.last_cent-x.first_cent+1,p.customer_id)
    OR i.effective_on>p.actual_on OR original_group.id IS NULL OR receipt_group.id IS NULL
    OR original_group.commit_sequence>=receipt_group.commit_sequence
    OR (line.entry_id,line.account_id,line.receivable_id,line.credit_cents) IS DISTINCT FROM (journal,r.account_id,r.id,a.cents)
    OR NOT crest_private.receivable_has_nonnegative_history(r.business_id,r.id,r.original_cents) END)
  OR (SELECT max(x.last_cent) FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)<>root.cents
  OR EXISTS(SELECT FROM crest.allocation_events a JOIN crest.funding_partitions x
    ON x.business_id=a.business_id AND x.id=a.partition_id WHERE a.business_id=e.business_id AND a.event_id=e.id AND x.origin_id<>root.id)
  OR(net_money>0 AND NOT EXISTS(SELECT FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal
    AND line.money_movement_id=movement.id AND line.account_id=movement.account_id AND line.debit_cents=movement.signed_cents))
  OR (SELECT count(*) FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal)
   <>1+(net_money>0)::int+(held.id IS NOT NULL)::int+coalesce((tip.net_cents>0)::int,0)+coalesce((tip.tax_cents>0)::int,0)+(SELECT count(*) FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
 SELECT o.result INTO STRICT operation_result FROM crest_private.operations o
 WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id AND o.actor_id=p.created_by;
 SELECT jsonb_agg(jsonb_build_object('id',a.id,'receivableId',a.receivable_id,
  'fundingPartitionId',x.id,'cents',a.cents::text) ORDER BY x.position) INTO expected_applications
 FROM crest.allocation_events a JOIN crest.funding_partitions x ON x.business_id=a.business_id AND x.id=a.partition_id
 WHERE a.business_id=e.business_id AND a.event_id=e.id;
 expected_receipt:=jsonb_build_object('schemaVersion',1,'businessId',p.business_id,'paymentId',p.id,'eventId',e.id,
  'customerId',p.customer_id,'channelVersionId',p.channel_version_id,'accountId',p.account_id,'actualOn',to_char(p.actual_on,'YYYY-MM-DD'),
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',movement.id,'externalEvidenceId',receipt_evidence,
  'applications',coalesce(expected_applications,'[]'::jsonb));
 IF held.id IS NOT NULL THEN
  IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id)=(e.business_id,held.parent_partition_id,root.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',2,'heldFunds',jsonb_build_object(
   'lotId',held.id,'fundingPartitionId',held.parent_partition_id,'mappingId',held.mapping_id,'cents',held.original_cents::text));
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',3,'heldFunds',expected_receipt->'heldFunds',
   'tip',crest_private.direct_receipt_tip_snapshot(tip,tip_lot));
 END IF;
 IF receipt_fee.base_schema_version IS DISTINCT FROM(expected_receipt->>'schemaVersion')::integer
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.entry_id,l.account_id,l.fixed_mapping_id,l.debit_cents,l.credit_cents,l.purpose)=(p.business_id,journal,fee_account,receipt_fee.mapping_id,receipt_fee.cents,0,'receipt_fee') AND l.money_movement_id IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
 SELECT coalesce(jsonb_object_agg(a.receivable_id::text,a.cents::text),'{}'::jsonb) INTO digest_apps FROM crest.allocation_events a WHERE(a.business_id,a.event_id)=(p.business_id,e.id);
 digest_fields:=jsonb_build_array('finance.receipt.record',1,p.business_id,p.created_by,(SELECT recovery_epoch FROM crest_private.operations WHERE(business_id,operation_id)=(p.business_id,p.operation_id)),p.id,p.customer_id,channel.channel_id,channel.version,p.actual_on,p.gross_cents::text,p.confirmation,p.distinct_reason,CASE WHEN receipt_evidence IS NULL THEN NULL ELSE jsonb_build_object('namespace',money.id_namespace,'id',money.external_id,'rawReference',money.raw_reference) END,digest_apps);
 IF tip_lot.id IS NOT NULL THEN
 digest_tip:=jsonb_build_object('tipRealizationId',tip.id,'cents',tip.inclusive_cents::text,'jurisdiction',tip.jurisdiction,'taxProfileId',tip.tax_profile_id,'revenueMappingId',tip.revenue_mapping_id,'taxMappingId',tip.tax_mapping_id,'confirmation',tip.customer_intent_evidence);
 digest_fields:=jsonb_set(digest_fields,'{1}','3'::jsonb)||jsonb_build_array(tip_lot.mapping_id,digest_tip);
 ELSIF held.id IS NOT NULL THEN digest_fields:=jsonb_set(digest_fields,'{1}','2'::jsonb)||jsonb_build_array(held.mapping_id);END IF;
 expected_digest:=encode(sha256(convert_to(jsonb_build_array('crest.receipt-fee-request.v1',digest_fields,jsonb_build_object('cents',receipt_fee.cents::text,'netCents',receipt_fee.net_cents::text,'mappingId',receipt_fee.mapping_id,'confirmation',receipt_fee.confirmation))::text,'UTF8')),'hex');
 IF expected_digest IS DISTINCT FROM(SELECT payload_hash FROM crest_private.operations WHERE(business_id,operation_id,actor_id)=(p.business_id,p.operation_id,p.created_by)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_OPERATION_REQUIRED';END IF;
 expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',CASE WHEN net_money=0 THEN 5 ELSE 4 END,'embeddedFee',jsonb_build_object('baseSchemaVersion',receipt_fee.base_schema_version,'cents',receipt_fee.cents::text,'netCents',receipt_fee.net_cents::text,'mappingId',receipt_fee.mapping_id,'accountId',fee_account,'evidenceId',receipt_evidence,'confirmation',receipt_fee.confirmation));
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_receipt_fee_history(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_fee_report_sources(business uuid,through_on date) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
DECLARE e record;c crest.fee_components;source jsonb;receipt jsonb;total numeric;
BEGIN
 FOR e IN SELECT f.* FROM crest.financial_events f WHERE f.business_id=business AND f.effective_on<=through_on AND(f.template='P20' OR EXISTS(SELECT FROM crest.receipt_embedded_fees r WHERE(r.business_id,r.payment_id)=(f.business_id,f.payment_id))) LOOP
  IF e.template='P20' THEN PERFORM crest_private.verify_money_account_fee_history(business,e.id);
  ELSIF e.template='P03' THEN
   PERFORM crest_private.verify_receipt_fee_history(business,e.id);
   IF NOT EXISTS(SELECT FROM crest.receipt_embedded_fees f JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(f.business_id,e.id) JOIN crest.journal_lines l ON(l.business_id,l.entry_id,l.purpose)=(j.business_id,j.id,'receipt_fee') WHERE(f.business_id,f.payment_id)=(business,e.payment_id) AND f.cents=(SELECT sum(x.cents::numeric) FROM crest.fee_components x WHERE(x.business_id,x.event_id,x.journal_line_id,x.mode)=(business,e.id,l.id,'embedded'))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_REPORT_COMPONENT_REQUIRED';END IF;
  ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_REPORT_SOURCE_REQUIRED';END IF;
 END LOOP;
 FOR c IN SELECT x.* FROM crest.fee_components x JOIN crest.financial_events f ON(f.business_id,f.id)=(x.business_id,x.event_id) WHERE x.business_id=business AND x.mode='embedded' AND f.effective_on<=through_on LOOP
  source:=crest_private.embedded_fee_line(business,c.event_id,c.journal_line_id);receipt:=crest_private.fee_component_receipt(c);
  SELECT sum(x.cents::numeric) INTO total FROM crest.fee_components x WHERE(x.business_id,x.journal_line_id)=(business,c.journal_line_id);
  IF source IS NULL OR source->>'sourceSha256' IS DISTINCT FROM c.source_sha256 OR total>(source->>'cents')::numeric OR c.expected_remaining_cents>(source->>'cents')::numeric
   OR NOT crest_private.fee_economic_account_matches(business,c.event_id,c.economic_account_id,c.provider_namespace)
   OR EXISTS(WITH sequence AS(SELECT x.expected_remaining_cents,lag(x.expected_remaining_cents-x.cents) OVER(ORDER BY x.expected_remaining_cents DESC) AS previous_remaining FROM crest.fee_components x WHERE(x.business_id,x.journal_line_id,x.mode)=(business,c.journal_line_id,'embedded')) SELECT FROM sequence WHERE expected_remaining_cents IS DISTINCT FROM coalesce(previous_remaining,(source->>'cents')::bigint))
   OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,c.operation_id,c.created_by) AND o.command_type='finance.fee.attribute' AND o.state='committed' AND o.result_schema_version=1 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.fee.attribute',1,business,c.created_by,o.recovery_epoch,crest_private.fee_component_body(c))::text,'UTF8')),'hex'))
   OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,c.operation_id,c.created_by) AND a.entity_kind='fee_components' AND a.entity_id=c.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_REPORT_COMPONENT_REQUIRED';END IF;
 END LOOP;
END $sources$;
REVOKE ALL ON FUNCTION crest_private.verify_fee_report_sources(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_fee_report_sources(uuid,date) TO crest_schema_owner,crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_private.fictional_opening_report_context(uuid,date,text)') AND proowner='crest_schema_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='c0bcea3d4529b64e99267bfb4d9b63fb1f65c4f18d9edeea27a5662ef111fc17') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_REPORT_HISTORY_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_private.fictional_fee_report_context(requested_business uuid,through_on date,zone text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
DECLARE event_count bigint; coverage_start date;
BEGIN
 IF through_on<DATE '1900-01-01' OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM crest_private.verify_opening_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_fee_report_sources(requested_business,through_on);
 SELECT count(*),min(e.effective_on) INTO event_count,coverage_start FROM crest.financial_events e
 WHERE e.business_id=requested_business AND e.effective_on<=through_on;
 IF EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=requested_business AND e.effective_on<=through_on
  AND (NOT (
   (e.template_version IN(1,2,3) AND e.template IN('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12'))
   OR (true AND e.template_version=1 AND e.template IN('P14','P15','P17','P18','P19','P20','P27'))))) THEN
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
 RETURN jsonb_build_object('schemaVersion',13,'businessId',requested_business,'currency','USD','timeZone',zone,
  'throughOn',to_char(through_on,'YYYY-MM-DD'),'observedAt',
  to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'postedEventCount',event_count::text,'coverageStart',to_char(coverage_start,'YYYY-MM-DD'),
  'refundDue',crest_private.fictional_refund_due_body(requested_business,through_on),
  'coverage',jsonb_build_object('complete',false,'openingBalancesIncluded',EXISTS(SELECT FROM crest.opening_cutovers c WHERE c.business_id=requested_business AND c.cutover_on<=through_on),'reconciliationVerified',false,
   'templates',jsonb_build_array('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12')||
    CASE WHEN true THEN jsonb_build_array('P14','P15','P17','P18','P19','P20','P27') ELSE '[]'::jsonb END),
  'controls',jsonb_build_object('ledgerBalanced',true,'receivablesTie',true,'moneyMovementsTie',true,'customerFundsTie',true,'taxPayableTie',true)||
   CASE WHEN true THEN jsonb_build_object('supplierPayablesTie',true,'openingSourcesTie',true,'feeSourcesTie',true) ELSE '{}'::jsonb END);
END $context$;
REVOKE ALL ON FUNCTION crest_private.fictional_fee_report_context(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_fee_report_context(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_trial_balance_v13(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.fictional_fee_report_context(requested_business,selected,zone)||
  crest_private.fictional_trial_balance_body(requested_business,selected) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_trial_balance_v13(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_recorded_income_statement_v4(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,from_on date,through_on date) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $income$
DECLARE authority jsonb; zone text; result jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=authority->>'timezone';
 IF from_on IS NULL OR through_on IS NULL OR from_on<DATE '1900-01-01'
    OR through_on<from_on OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH context AS MATERIALIZED (
  SELECT crest_private.fictional_fee_report_context(requested_business,through_on,zone) AS value
 ), movements AS (
  SELECT l.account_id,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
  FROM crest.financial_events e
  JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
  JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
  WHERE e.business_id=requested_business AND e.effective_on BETWEEN from_on AND through_on AND e.template<>'P27'
  GROUP BY l.account_id
 ), accounts AS (
  SELECT a.id,a.code,a.account_type,v.name,v.active,m.debit,m.credit
  FROM movements m JOIN crest.accounts a ON a.business_id=requested_business AND a.id=m.account_id
  JOIN LATERAL (
   SELECT name,active FROM crest.account_versions v
   WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY version DESC LIMIT 1
  ) v ON true
  WHERE a.account_type IN ('revenue','contra_revenue','expense')
 ), lines AS (
  SELECT *,credit-debit AS income,CASE
   WHEN account_type='revenue' AND code='4000' THEN 'service_revenue'
   WHEN account_type='revenue' AND code='4100' THEN 'tips_revenue'
   WHEN account_type='revenue' THEN 'other_income'
   WHEN account_type='contra_revenue' AND code='4900' THEN 'discounts'
   WHEN account_type='contra_revenue' AND code='4910' THEN 'returns'
   WHEN account_type='contra_revenue' THEN 'other_contra_revenue'
   ELSE 'expense'
  END AS section FROM accounts
 )
 SELECT jsonb_build_object(
  'schemaVersion',4,'businessId',requested_business,'currency','USD',
  'timeZone',zone,'observedAt',context.value->'observedAt',
  'fromOn',to_char(from_on,'YYYY-MM-DD'),'throughOn',context.value->'throughOn',
  'coverageStart',context.value->'coverageStart','coverage',context.value->'coverage',
  'controls',context.value->'controls',
  'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'section',section,'accountId',id,'code',code,'name',name,'active',active,
   'debitCents',debit::text,'creditCents',credit::text,'incomeCents',income::text
  ) ORDER BY section COLLATE "C",code COLLATE "C",id) FROM lines),'[]'::jsonb),
  'netIncomeCents',(SELECT coalesce(sum(income),0)::text FROM lines)
 ) INTO result FROM context;
 IF jsonb_array_length(result->'rows')>5000 THEN
  RAISE EXCEPTION USING ERRCODE='54000', MESSAGE='FINANCE_REPORT_ACCOUNT_LIMIT';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $income$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v4(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_controls_v3(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $controls$
DECLARE auth jsonb; period crest.accounting_periods; current_generation bigint; today date; as_of date; checked jsonb; rows jsonb; body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED'; END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='PERIOD_CLOSE_READ_COMMITTED_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(l.generation),0) INTO current_generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF current_generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT'; END IF;
 today:=(clock_timestamp() AT TIME ZONE period.time_zone)::date;as_of:=least(today,period.through_on);
 IF as_of<period.starts_on THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_NOT_STARTED'; END IF;
 checked:=crest_private.fictional_fee_report_context(business,as_of,period.time_zone);
 IF checked->'controls'->'taxPayableTie' IS DISTINCT FROM 'true'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_TAX_CONTROL_REQUIRED'; END IF;
 WITH lines AS MATERIALIZED (
  SELECT l.account_id,l.debit_cents,l.credit_cents,l.opening_component_id,l.money_movement_id,l.purpose,e.effective_on,
   (l.opening_component_id IS NOT NULL OR l.money_movement_id IS NOT NULL OR
    (l.purpose='transfer_transit' AND EXISTS(SELECT FROM crest.business_transfer_legs t JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(t.business_id,t.transit_mapping_id) WHERE(t.business_id,t.id)=(business,l.business_transfer_leg_id) AND e.business_transfer_leg_id=t.id AND e.opening_transfer_settlement_id IS NULL AND m.account_id=l.account_id AND m.purpose='transfer_transit' AND t.actual_on=e.effective_on AND t.kind IN('dispatch','arrival','return') AND e.template=CASE WHEN t.kind='dispatch' THEN 'P17' ELSE 'P18' END AND l.debit_cents=CASE WHEN t.kind='dispatch' THEN t.gross_cents ELSE 0 END AND l.credit_cents=CASE WHEN t.kind='dispatch' THEN 0 ELSE t.gross_cents END)) OR
    (l.purpose='opening_transfer_transit' AND EXISTS(SELECT FROM crest.opening_transfer_settlements t JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(t.business_id,t.component_id) JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id) WHERE(t.business_id,t.id)=(business,l.opening_transfer_settlement_id) AND e.opening_transfer_settlement_id=t.id AND e.business_transfer_leg_id IS NULL AND c.source_kind='transfer_transit' AND c.account_id=l.account_id AND t.actual_on=e.effective_on AND t.actual_on>=o.cutover_on AND e.template='P18' AND l.debit_cents=0 AND l.credit_cents=t.gross_cents)) OR
    (l.purpose='collection_failure_money' AND EXISTS(SELECT FROM crest.collection_failures f
     WHERE(f.business_id,f.id,f.money_account_id)=(business,e.collection_failure_id,l.account_id) AND f.kind='recording_error'))) AS covered
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=business AND e.effective_on<=as_of
 ),ledger AS (
  SELECT account_id,sum(debit_cents::numeric-credit_cents) AS cents,count(*) FILTER(WHERE NOT covered) AS uncovered,
   count(*) FILTER(WHERE effective_on>=period.starts_on) AS period_count FROM lines GROUP BY account_id
 ),opening AS (
  SELECT c.account_id,sum(c.debit_cents::numeric-c.credit_cents) AS cents,count(*) AS n
  FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE c.business_id=business AND o.cutover_on<=as_of GROUP BY c.account_id
 ),money AS (
  SELECT m.account_id,sum(m.signed_cents::numeric) AS cents,count(*) AS n FROM crest.money_movements m
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=business AND e.effective_on<=as_of GROUP BY m.account_id
 ),corrections AS (
  SELECT f.money_account_id AS account_id,-sum(f.cents::numeric) AS cents,count(*) AS n FROM crest.collection_failures f
  JOIN crest.financial_events e ON(e.business_id,e.collection_failure_id)=(f.business_id,f.id)
  WHERE f.business_id=business AND f.kind='recording_error' AND e.effective_on<=as_of GROUP BY f.money_account_id
 ),transfer_activity AS (
  SELECT m.account_id,sum(CASE WHEN t.kind='dispatch' THEN t.gross_cents::numeric ELSE -t.gross_cents::numeric END) AS cents,count(*) AS n
  FROM crest.business_transfer_legs t JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(t.business_id,t.id)
  JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(t.business_id,t.transit_mapping_id)
  WHERE t.business_id=business AND t.kind IN('dispatch','arrival','return') AND e.effective_on<=as_of AND m.purpose='transfer_transit' GROUP BY m.account_id
  UNION ALL
  SELECT c.account_id,-sum(t.gross_cents::numeric),count(*) FROM crest.opening_transfer_settlements t
  JOIN crest.financial_events e ON(e.business_id,e.opening_transfer_settlement_id)=(t.business_id,t.id)
  JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(t.business_id,t.component_id)
  JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE t.business_id=business AND c.source_kind='transfer_transit' AND e.effective_on<=as_of AND o.cutover_on<=as_of GROUP BY c.account_id
 ),transfers AS (SELECT account_id,sum(cents) AS cents,sum(n) AS n FROM transfer_activity GROUP BY account_id
 ),candidates AS (
  SELECT a.id,a.code,v.name,a.control_kind,a.normal_side,a.account_type,a.report_role,
   CASE WHEN a.control_kind='tax_payable' THEN 'tax_classification'
    WHEN a.control_kind IN('cash','checks') THEN 'cash_and_checks'
    WHEN a.control_kind='transfer_transit' THEN 'transit'
    WHEN a.control_kind='owner_custody' THEN 'owner_custody'
    WHEN a.account_type='liability' THEN 'debt_and_other_liabilities' ELSE 'assets_and_prepaids' END AS requirement,
   coalesce(l.cents,0) AS book,coalesce(o.cents,0) AS opening_cents,coalesce(o.n,0) AS opening_count,
   coalesce(m.cents,0) AS money_cents,coalesce(m.n,0) AS money_count,coalesce(c.cents,0) AS correction_cents,
   coalesce(c.n,0) AS correction_count,coalesce(t.cents,0) AS transfer_cents,coalesce(t.n,0) AS transfer_count,coalesce(l.uncovered,0) AS uncovered,coalesce(l.period_count,0) AS period_count,
   EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id
    AND ch.effective_from<=as_of AND ch.active AND ch.kind IN('cash','checks') AND NOT EXISTS(
     SELECT FROM crest.money_channel_versions later WHERE later.business_id=ch.business_id AND later.channel_id=ch.channel_id
      AND later.effective_from>ch.effective_from AND later.effective_from<=as_of)) AS physical_channel
  FROM crest.accounts a JOIN LATERAL(SELECT r.name FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true
  LEFT JOIN ledger l ON l.account_id=a.id LEFT JOIN opening o ON o.account_id=a.id LEFT JOIN money m ON m.account_id=a.id LEFT JOIN corrections c ON c.account_id=a.id LEFT JOIN transfers t ON t.account_id=a.id
  WHERE a.business_id=business AND(a.control_kind IN('tax_payable','cash','checks','transfer_transit','owner_custody','fixed_asset','accumulated_depreciation','prepaid','debt','due_owner')
   OR(a.control_kind IS NULL AND a.account_type IN('asset','liability')))
   AND((a.created_at AT TIME ZONE period.time_zone)::date<=as_of OR l.account_id IS NOT NULL OR o.account_id IS NOT NULL OR m.account_id IS NOT NULL
    OR EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id AND ch.effective_from<=as_of))
  ORDER BY a.id LIMIT 513
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',x.id,'code',x.code,'name',x.name,'controlKind',x.control_kind,'normalSide',x.normal_side,'accountType',x.account_type,'reportRole',x.report_role,
  'requirement',x.requirement,'bookCents',x.book::text,'openingCents',x.opening_cents::text,'openingComponentCount',x.opening_count::text,
  'moneyCents',x.money_cents::text,'moneyMovementCount',x.money_count::text,'recordingErrorCents',x.correction_cents::text,'recordingErrorCount',x.correction_count::text,
  'transferCents',x.transfer_cents::text,'transferLegCount',x.transfer_count::text,
  'periodLineCount',x.period_count::text,'uncoveredLineCount',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE x.uncovered::text END,
  'sourceCents',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE(x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents)::text END,
  'sourceState',CASE WHEN x.control_kind='tax_payable' THEN 'kernel_verified' WHEN x.uncovered>0 THEN 'unavailable'
   WHEN x.book<>x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents THEN 'mismatch'
   WHEN x.control_kind IN('cash','owner_custody','transfer_transit') AND x.book<0 THEN 'economic_violation' ELSE 'matched' END,
  'activePhysicalChannel',x.physical_channel,'evidenceRequired',x.book<>0 OR x.opening_count>0 OR x.period_count>0 OR x.physical_channel
 ) ORDER BY x.id),'[]'::jsonb) INTO rows FROM candidates x;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-balance-control-inventory.v2','businessId',business,'periodId',period.id,
  'periodGeneration',current_generation::text,'periodState',CASE WHEN current_generation%2=1 THEN 'locked' ELSE 'open' END,
  'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'asOfOn',as_of,'observedBusinessOn',today,
  'periodElapsed',period.through_on<today,'rows',rows,'arithmeticInventoryComplete',true,'taxArithmeticVerified',true,
  'physicalEvidenceVerified',false,'classificationReviewVerified',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to((body-'observedBusinessOn')::text,'UTF8')),'hex'));
END $controls$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
