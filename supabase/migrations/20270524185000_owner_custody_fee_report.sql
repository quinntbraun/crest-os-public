-- Registered164 source-only custody-fee reporting correction. No install authority.
-- Reuses unchanged v20 business and finance34 data formats; binds their source to164.

-- Held164 report correction on exact registered163. No owner installation.
-- Preserve dedicated-bank verification. Mixed-personal receipts retain their
-- original custody, fee, allocation, journal, payload and audit verification.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_receipt_fee_history(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND NOT prosecdef AND provolatile='s' AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='13acb8c99427f82c3d339c7080243e064fc5cf618f4fe188ffdf21b81ac3d66d')
 OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_owner_custody_receipt_with_fee(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='0147259d2a990521c468579b631d1750d01a06249ef7c9d0c0925a6679d9b857') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_FEE_REPORT_BASELINE_REQUIRED';END IF;
END $baseline$;
CREATE FUNCTION crest_private.verify_owner_custody_receipt_fee_history(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.owner_custody_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;
 receipt_fee crest.receipt_embedded_fees;receipt_evidence uuid;net_money bigint;fee_account uuid;digest_fields jsonb;digest_apps jsonb;digest_tip jsonb;expected_digest text;custody_lot uuid;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO STRICT receipt_fee FROM crest.receipt_embedded_fees WHERE(business_id,payment_id)=(p.business_id,p.id);
 net_money:=receipt_fee.net_cents;
 SELECT account_id INTO fee_account FROM crest.account_mapping_versions WHERE(business_id,id)=(p.business_id,receipt_fee.mapping_id) AND purpose='fee' AND id=crest_private.transfer_report_mapping(p.business_id,'fee',p.actual_on);
 IF fee_account IS NULL OR fee_account=p.account_id OR receipt_fee.cents::numeric+net_money::numeric<>p.gross_cents::numeric OR(receipt_fee.operation_id,receipt_fee.created_by) IS DISTINCT FROM(p.operation_id,p.created_by) OR receipt_fee.created_at<p.created_at OR receipt_fee.created_at>e.posted_at THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.owner_custody_movements WHERE business_id=requested_business AND event_id=e.id;
 IF net_money>0 THEN SELECT id INTO STRICT custody_lot FROM crest.owner_custody_lots WHERE business_id=requested_business AND movement_id=movement.id;END IF;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 IF net_money>0 AND(movement.channel_id,movement.channel_version_id,movement.owner_actor_id,movement.direction,movement.cause,movement.flow) IS DISTINCT FROM(channel.channel_id,channel.id,channel.owner_actor_id,'increase'::text,'receipt'::text,'external'::text) OR net_money=0 AND EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=requested_business AND m.event_id=requested_event) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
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
    AND crest_private.recorded_financial_period_valid(e.business_id,e.period_id,e.time_zone,e.effective_on,e.period_generation,e.reopened_generation))
  OR root.id IS NULL OR (root.customer_id,root.cents) IS DISTINCT FROM (p.customer_id,p.gross_cents)
  OR(net_money>0 AND(movement.id IS NULL OR (movement.account_id,movement.cents) IS DISTINCT FROM (p.account_id,net_money)))
  OR(net_money=0 AND EXISTS(SELECT FROM crest.money_movements z WHERE(z.business_id,z.event_id)=(p.business_id,e.id)))
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR receipt_evidence IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents,money.zero_net_receipt_payment_id)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,net_money,CASE WHEN net_money=0 THEN p.id ELSE NULL::uuid END)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   LEFT JOIN crest.owner_custody_movements custody_before ON custody_before.business_id=e_before.business_id AND custody_before.event_id=e_before.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(earlier.business_id,earlier.id)
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (receipt_evidence IS NULL OR coalesce(movement_before.evidence_id,custody_before.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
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
    AND line.custody_movement_id=movement.id AND line.money_movement_id IS NULL AND line.purpose='receipt_custody' AND line.account_id=movement.account_id AND line.debit_cents=movement.cents))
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
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',NULL,'externalEvidenceId',receipt_evidence,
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
 expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',7,'custody',jsonb_build_object('baseSchemaVersion',receipt_fee.base_schema_version,'movementId',movement.id,'lotId',custody_lot,'cents',net_money::text));
 IF EXISTS(SELECT FROM crest.money_movements m WHERE m.business_id=requested_business AND m.event_id=requested_event) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_BANK_MOVEMENT_FORBIDDEN';END IF;
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $function$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_receipt_fee_history(uuid,uuid) FROM PUBLIC;
CREATE OR REPLACE FUNCTION crest_private.verify_receipt_fee_history(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.money_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;
 receipt_fee crest.receipt_embedded_fees;receipt_evidence uuid;net_money bigint;fee_account uuid;digest_fields jsonb;digest_apps jsonb;digest_tip jsonb;expected_digest text;
BEGIN
 IF EXISTS(SELECT FROM crest.financial_events report_event JOIN crest.payments report_payment ON(report_payment.business_id,report_payment.id)=(report_event.business_id,report_event.payment_id) JOIN crest.money_channel_versions report_channel ON(report_channel.business_id,report_channel.id)=(report_payment.business_id,report_payment.channel_version_id) WHERE(report_event.business_id,report_event.id)=(requested_business,requested_event) AND report_channel.ownership_scope='mixed_personal') THEN
  PERFORM crest_private.verify_owner_custody_receipt_fee_history(requested_business,requested_event);RETURN;
 END IF;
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
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- Exact-source normal finance34 handoff.
RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v164(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>164
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v34','sourceSchemaVersion',source_version,
   'appReleaseId',app_release,'businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,
   'observedAt',observed_at,'manifestSha256',manifest_digest,'archiveSha256',archive_digest,'archiveBytes',archive_bytes);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.export_access',1,expected_epoch,
  encode(sha256(convert_to(scope::text,'UTF8')),'hex'),expected_actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'finance_export_accesses',operation,1,'authorized_handoff',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,
  'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=operation AND actor_id=expected_actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $handoff$;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v164(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v164(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;
