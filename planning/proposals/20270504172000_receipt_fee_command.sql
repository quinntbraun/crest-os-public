-- HELD150. Exact149 receipt command with explicit net money and retained fee.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $baseline$ BEGIN IF encode(sha256(convert_to(pg_get_functiondef('crest_commands.record_direct_fictional_receipt_with_tip(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)'::regprocedure),'UTF8')),'hex')<>'d375889d0cf073645c5dc0f1891744ceca40a28f43fd77da603d859a5aa4912b' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_FEE_COMMAND_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE OR REPLACE FUNCTION crest_commands.record_direct_fictional_receipt_with_tip_and_fee(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, expected_epoch uuid, requested_operation uuid, requested_payment uuid, requested_customer uuid, requested_channel uuid, expected_channel_version bigint, actual_on date, gross_cents bigint, confirmation text, distinct_reason text, external_identity jsonb, applications jsonb, requested_funds_mapping uuid, requested_tip jsonb, requested_fee jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE
 auth jsonb; digest text; saved record; channel crest.money_channel_versions; period record; allocation record;
 receivable crest.receivable_items; group_id uuid; event_id uuid; journal_id uuid; origin_id uuid; partition_id uuid;
 application_id uuid; evidence_id uuid; movement_id uuid; claimed uuid; position integer:=0; used bigint:=0;
 outstanding numeric; allocated numeric; held_cents bigint; funds_account uuid; lot_id uuid;
 tip_cents bigint:=0; tip_id uuid; tip_lot crest.customer_fund_lots; saved_tip crest.tip_realizations; basis record; charge jsonb; digest_fields jsonb; receipt jsonb; output_applications jsonb:='[]'::jsonb;
 receipt_fee_cents bigint;receipt_net_cents bigint;receipt_fee_mapping crest.account_mapping_versions;receipt_base_version integer;
BEGIN
 IF requested_fee IS NULL OR jsonb_typeof(requested_fee)<>'object' OR NOT(requested_fee ?& ARRAY['cents','netCents','mappingId','confirmation']) OR(requested_fee-ARRAY['cents','netCents','mappingId','confirmation'])<>'{}'::jsonb
 OR jsonb_typeof(requested_fee->'cents') IS DISTINCT FROM 'string' OR(requested_fee->>'cents')!~'^[1-9][0-9]{0,18}$' OR(requested_fee->>'cents')::numeric>9223372036854775807
 OR jsonb_typeof(requested_fee->'netCents') IS DISTINCT FROM 'string' OR(requested_fee->>'netCents')!~'^(0|[1-9][0-9]{0,18})$' OR(requested_fee->>'netCents')::numeric>9223372036854775807
 OR jsonb_typeof(requested_fee->'mappingId') IS DISTINCT FROM 'string' OR(requested_fee->>'mappingId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR NOT crest_private.business_transfer_text(requested_fee->'confirmation',1000)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_FEE_INPUT_REQUIRED';END IF;
 receipt_fee_cents:=(requested_fee->>'cents')::bigint;receipt_net_cents:=(requested_fee->>'netCents')::bigint;
 IF gross_cents::numeric<>receipt_net_cents::numeric+receipt_fee_cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_AMOUNT_REQUIRED';END IF;
 IF requested_operation IS NULL OR requested_payment IS NULL OR requested_customer IS NULL OR requested_channel IS NULL
  OR expected_channel_version IS NULL OR expected_channel_version<1
  OR actual_on IS NULL OR actual_on<DATE '0001-01-01' OR actual_on>DATE '9999-12-31'
  OR gross_cents IS NULL OR gross_cents<=0 OR confirmation IS NULL OR char_length(confirmation) NOT BETWEEN 1 AND 1000
  OR confirmation<>btrim(confirmation) OR confirmation~'[[:cntrl:]]'
  OR (distinct_reason IS NOT NULL AND (char_length(distinct_reason) NOT BETWEEN 1 AND 1000
    OR distinct_reason<>btrim(distinct_reason) OR distinct_reason~'[[:cntrl:]]'))
  OR jsonb_typeof(applications) IS DISTINCT FROM 'object' OR octet_length(applications::text)>20000
  OR (external_identity IS NOT NULL AND (jsonb_typeof(external_identity) IS DISTINCT FROM 'object'
    OR NOT external_identity?&ARRAY['namespace','id','rawReference']
    OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
    OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string'
    OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string'
    OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string'
    OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
    OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200
    OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
    OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000)) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_INPUT_REQUIRED';
 END IF;
 IF (SELECT count(*) FROM jsonb_each(applications)) NOT BETWEEN 0 AND 180
  OR EXISTS(SELECT FROM jsonb_each(applications) a
   WHERE a.key!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR jsonb_typeof(a.value) IS DISTINCT FROM 'string' OR a.value#>>'{}'!~'^[1-9][0-9]{0,18}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_INPUT_REQUIRED';END IF;
 IF requested_tip IS NOT NULL THEN
  IF jsonb_typeof(requested_tip) IS DISTINCT FROM 'object' OR octet_length(requested_tip::text)>8192 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_TIP_INPUT_REQUIRED';END IF;
  IF NOT requested_tip?&ARRAY['tipRealizationId','cents','jurisdiction','taxProfileId','revenueMappingId','taxMappingId','confirmation']
   OR requested_tip-ARRAY['tipRealizationId','cents','jurisdiction','taxProfileId','revenueMappingId','taxMappingId','confirmation']<>'{}'::jsonb
   OR EXISTS(SELECT FROM unnest(ARRAY['tipRealizationId','taxProfileId','revenueMappingId','taxMappingId']) f(name)
    WHERE NOT (f.name='taxMappingId' AND requested_tip->f.name='null'::jsonb)
     AND (jsonb_typeof(requested_tip->f.name) IS DISTINCT FROM 'string'
      OR requested_tip->>f.name!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
   OR jsonb_typeof(requested_tip->'cents') IS DISTINCT FROM 'string' OR requested_tip->>'cents'!~'^[1-9][0-9]{0,18}$'
   OR jsonb_typeof(requested_tip->'jurisdiction') IS DISTINCT FROM 'string'
   OR char_length(requested_tip->>'jurisdiction') NOT BETWEEN 1 AND 200
   OR requested_tip->>'jurisdiction'<>btrim(requested_tip->>'jurisdiction') OR requested_tip->>'jurisdiction'~'[[:cntrl:]]'
   OR jsonb_typeof(requested_tip->'confirmation') IS DISTINCT FROM 'string'
   OR char_length(requested_tip->>'confirmation') NOT BETWEEN 1 AND 1000
   OR requested_tip->>'confirmation'<>btrim(requested_tip->>'confirmation') OR requested_tip->>'confirmation'~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_TIP_INPUT_REQUIRED';END IF;
  IF (requested_tip->>'cents')::numeric>gross_cents THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_AMOUNT_REQUIRED';END IF;
  tip_cents:=(requested_tip->>'cents')::bigint;
  tip_id:=(requested_tip->>'tipRealizationId')::uuid;
 END IF;
 SELECT coalesce(sum((a.value#>>'{}')::numeric),0) INTO allocated FROM jsonb_each(applications) a;
 IF allocated+tip_cents>gross_cents OR (allocated<gross_cents OR tip_cents>0)<>(requested_funds_mapping IS NOT NULL)
  OR (SELECT count(*) FROM jsonb_each(applications))+(tip_cents>0)::int+(allocated+tip_cents<gross_cents)::int>180
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FULL_ALLOCATION_REQUIRED';END IF;
 held_cents:=gross_cents-allocated-tip_cents;

 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest_fields:=jsonb_build_array('finance.receipt.record',1,requested_business,expected_actor,
  expected_epoch,requested_payment,requested_customer,requested_channel,expected_channel_version,actual_on,gross_cents::text,
  confirmation,distinct_reason,external_identity,applications);
 IF requested_tip IS NOT NULL THEN
  digest_fields:=jsonb_set(digest_fields,'{1}','3'::jsonb)||jsonb_build_array(requested_funds_mapping,requested_tip);
 ELSIF requested_funds_mapping IS NOT NULL THEN
  digest_fields:=jsonb_set(digest_fields,'{1}','2'::jsonb)||jsonb_build_array(requested_funds_mapping);
 END IF;
 digest_fields:=jsonb_build_array('crest.receipt-fee-request.v1',digest_fields,requested_fee);
 digest:=encode(sha256(convert_to(digest_fields::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.receipt.record',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o
  WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor
   AND o.command_type='finance.receipt.record' AND o.state='committed';
  IF NOT FOUND OR (saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM (digest,expected_epoch) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF actual_on>(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DATE_REQUIRED';
 END IF;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business
  AND v.id=crest_private.direct_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF NOT FOUND OR channel.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF channel.kind NOT IN('bank','wallet') OR channel.ownership_scope<>'dedicated_business' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_CHANNEL_REQUIRED';END IF;
 SELECT * INTO receipt_fee_mapping FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.business_transfer_mapping(requested_business,'fee',actual_on);
 IF receipt_fee_mapping.id IS NULL OR receipt_fee_mapping.id IS DISTINCT FROM(requested_fee->>'mappingId')::uuid OR receipt_fee_mapping.account_id=channel.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_MAPPING_REQUIRED';END IF;
 IF requested_funds_mapping IS NOT NULL THEN
  SELECT m.account_id INTO funds_account FROM crest.account_mapping_versions m
  WHERE (m.business_id,m.id)=(requested_business,requested_funds_mapping)
    AND m.id=crest_private.unapplication_funds_mapping(requested_business,actual_on);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED';END IF;
 END IF;

 IF requested_tip IS NOT NULL THEN
  SELECT * INTO basis FROM crest_private.fictional_tip_posting_basis(requested_business,funds_account,requested_funds_mapping,
   requested_tip->>'jurisdiction',actual_on);
  IF NOT FOUND OR (basis.profile_id,basis.revenue_mapping_id,basis.tax_mapping_id) IS DISTINCT FROM (
   (requested_tip->>'taxProfileId')::uuid,(requested_tip->>'revenueMappingId')::uuid,(requested_tip->>'taxMappingId')::uuid)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_BASIS_REQUIRED';END IF;
  IF EXISTS(SELECT FROM crest.tip_realizations t WHERE t.business_id=requested_business AND t.id=tip_id) THEN
   RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='TIP_REALIZATION_ALREADY_RECORDED';END IF;
  charge:=crest_private.finance_tax_charge(tip_cents,0,coalesce(basis.rate,0));
 END IF;

 IF EXISTS(SELECT FROM crest.payments p WHERE p.business_id=requested_business AND p.id=requested_payment) THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='DIRECT_RECEIPT_ALREADY_RECORDED';
 END IF;
 IF external_identity IS NOT NULL AND EXISTS(SELECT FROM crest.external_money_evidence ev
  WHERE ev.business_id=requested_business AND ev.provider_namespace=channel.provider_namespace
   AND ev.external_account_id=channel.account_id AND ev.id_namespace=external_identity->>'namespace'
   AND ev.external_id=external_identity->>'id') THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='DIRECT_RECEIPT_EXTERNAL_ID_ALREADY_RECORDED';
 END IF;
 -- An ID on only one side cannot establish that two similar payments differ.
 IF distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments p
   JOIN crest.money_channel_versions v ON v.business_id=p.business_id AND v.id=p.channel_version_id
   JOIN crest.financial_events e ON e.business_id=p.business_id AND e.payment_id=p.id
   LEFT JOIN crest.money_movements m ON m.business_id=e.business_id AND m.event_id=e.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(p.business_id,p.id)
   WHERE p.business_id=requested_business AND p.customer_id=requested_customer
    AND p.gross_cents=record_direct_fictional_receipt_with_tip_and_fee.gross_cents
    AND p.actual_on BETWEEN record_direct_fictional_receipt_with_tip_and_fee.actual_on-1 AND record_direct_fictional_receipt_with_tip_and_fee.actual_on+1
    AND v.kind=channel.kind AND (external_identity IS NULL OR coalesce(m.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DUPLICATE_REVIEW_REQUIRED';END IF;

 FOR allocation IN SELECT a.key::uuid AS receivable_id,(a.value#>>'{}')::bigint AS cents FROM jsonb_each(applications) a ORDER BY a.key LOOP
  SELECT r.* INTO receivable FROM crest.receivable_items r CROSS JOIN LATERAL crest_private.receivable_origin(r) i
   WHERE r.business_id=requested_business AND r.id=allocation.receivable_id AND r.customer_id=requested_customer
    AND i.effective_on<=record_direct_fictional_receipt_with_tip_and_fee.actual_on;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_RECEIVABLE_REQUIRED';END IF;
  SELECT min(remaining) INTO outstanding FROM (
   SELECT receivable.original_cents+coalesce(sum(d.signed_cents)
    FILTER(WHERE d.effective_on<=record_direct_fictional_receipt_with_tip_and_fee.actual_on),0) AS remaining
   FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   UNION ALL
   SELECT receivable.original_cents+dated.running FROM (
    SELECT d.effective_on,sum(d.signed_cents) OVER(ORDER BY d.effective_on,d.commit_sequence,d.event_sequence) AS running
    FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   ) dated WHERE dated.effective_on>record_direct_fictional_receipt_with_tip_and_fee.actual_on
  ) capacity;
  IF allocation.cents>outstanding THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_ALLOCATION_EXCEEDS_BALANCE';
  END IF;
 END LOOP;

 INSERT INTO crest.payments(id,business_id,customer_id,channel_version_id,account_id,actual_on,gross_cents,confirmation,distinct_reason,operation_id,created_by)
 VALUES(requested_payment,requested_business,requested_customer,channel.id,channel.account_id,actual_on,gross_cents,
  confirmation,distinct_reason,requested_operation,expected_actor);
 IF external_identity IS NOT NULL THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
   normalization_rule,confirmed_on,signed_cents,currency,zero_net_receipt_payment_id)
  VALUES(requested_business,channel.provider_namespace,channel.account_id,external_identity->>'namespace',external_identity->>'id',
   external_identity->>'rawReference','exact_case_v1',actual_on,receipt_net_cents,'USD',CASE WHEN receipt_net_cents=0 THEN requested_payment ELSE NULL END) RETURNING id INTO evidence_id;
 END IF;
 INSERT INTO crest.receipt_embedded_fees(business_id,payment_id,cents,net_cents,zero_net_evidence_id,mapping_id,base_schema_version,confirmation,operation_id,created_by)
 VALUES(requested_business,requested_payment,receipt_fee_cents,receipt_net_cents,CASE WHEN receipt_net_cents=0 THEN evidence_id ELSE NULL END,receipt_fee_mapping.id,CASE WHEN tip_cents>0 THEN 3 WHEN held_cents>0 THEN 2 ELSE 1 END,requested_fee->>'confirmation',requested_operation,expected_actor);
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,payment_id,tip_realization_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_payment,tip_id,period.period_id,period.generation,actual_on,auth->>'timezone','P03',1)
 RETURNING id INTO event_id;
 IF receipt_net_cents>0 THEN
 INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
 VALUES(requested_business,event_id,channel.account_id,evidence_id,receipt_net_cents) RETURNING id INTO movement_id;
 END IF;
 INSERT INTO crest.funding_origins(business_id,payment_id,customer_id,cents,currency)
 VALUES(requested_business,requested_payment,requested_customer,gross_cents,'USD') RETURNING id INTO origin_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 IF receipt_net_cents>0 THEN
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,money_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'receipt_money',receipt_net_cents,0);
 END IF;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,receipt_fee_mapping.account_id,receipt_fee_mapping.id,'receipt_fee',receipt_fee_cents,0);
 FOR allocation IN SELECT a.key::uuid AS receivable_id,(a.value#>>'{}')::bigint AS cents FROM jsonb_each(applications) a ORDER BY a.key LOOP
  position:=position+1;
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position,used+1,used+allocation.cents) RETURNING id INTO partition_id;
  used:=used+allocation.cents;
  INSERT INTO crest.allocation_events(business_id,event_id,partition_id,receivable_id,cents)
  VALUES(requested_business,event_id,partition_id,allocation.receivable_id,allocation.cents) RETURNING id INTO application_id;
  INSERT INTO crest.journal_lines(business_id,entry_id,receivable_id,account_id,allocation_event_id,purpose,debit_cents,credit_cents)
  SELECT requested_business,journal_id,r.id,r.account_id,application_id,'receipt_ar',0,allocation.cents
  FROM crest.receivable_items r WHERE r.business_id=requested_business AND r.id=allocation.receivable_id;
  output_applications:=output_applications||jsonb_build_object('id',application_id,'receivableId',allocation.receivable_id,
   'fundingPartitionId',partition_id,'cents',allocation.cents::text);
 END LOOP;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'paymentId',requested_payment,'eventId',event_id,
  'customerId',requested_customer,'channelVersionId',channel.id,'accountId',channel.account_id,'actualOn',to_char(actual_on,'YYYY-MM-DD'),
  'grossCents',gross_cents::text,'fundingOriginId',origin_id,'moneyMovementId',movement_id,'externalEvidenceId',evidence_id,
  'applications',output_applications);
 IF tip_cents>0 THEN
  position:=position+1;
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position,used+1,used+tip_cents) RETURNING id INTO partition_id;
  INSERT INTO crest.customer_fund_lots(business_id,receipt_tip_event_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents)
  VALUES(requested_business,event_id,origin_id,partition_id,requested_customer,funds_account,requested_funds_mapping,tip_cents)
  RETURNING * INTO tip_lot;
  INSERT INTO crest.tip_realizations(id,business_id,fund_lot_id,first_cent,last_cent,net_cents,tax_cents,jurisdiction,tax_profile_id,
   revenue_mapping_id,revenue_account_id,tax_mapping_id,tax_account_id,customer_intent_evidence,reason,operation_id,created_by)
  VALUES(tip_id,requested_business,tip_lot.id,used+1,used+tip_cents,(charge->>'netCents')::bigint,(charge->>'taxCents')::bigint,
   requested_tip->>'jurisdiction',basis.profile_id,basis.revenue_mapping_id,basis.revenue_account_id,basis.tax_mapping_id,basis.tax_account_id,
   requested_tip->>'confirmation',confirmation,requested_operation,expected_actor) RETURNING * INTO saved_tip;
  used:=used+tip_cents;
  IF saved_tip.net_cents>0 THEN
   INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,tip_realization_id,purpose,debit_cents,credit_cents)
   VALUES(requested_business,journal_id,saved_tip.revenue_account_id,saved_tip.revenue_mapping_id,tip_id,'tip_revenue',0,saved_tip.net_cents);
  END IF;
  IF saved_tip.tax_cents>0 THEN
   INSERT INTO crest.journal_lines(business_id,entry_id,account_id,tip_realization_id,purpose,debit_cents,credit_cents)
   VALUES(requested_business,journal_id,saved_tip.tax_account_id,tip_id,'tip_tax',0,saved_tip.tax_cents);
  END IF;
 END IF;
 IF held_cents>0 THEN
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position+1,used+1,gross_cents) RETURNING id INTO partition_id;
  INSERT INTO crest.customer_fund_lots(business_id,receipt_event_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents)
  VALUES(requested_business,event_id,origin_id,partition_id,requested_customer,funds_account,requested_funds_mapping,held_cents) RETURNING id INTO lot_id;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,fund_lot_id,purpose,debit_cents,credit_cents)
  VALUES(requested_business,journal_id,funds_account,requested_funds_mapping,lot_id,'receipt_funds',0,held_cents);
  receipt:=receipt||jsonb_build_object('schemaVersion',2,'heldFunds',jsonb_build_object(
   'lotId',lot_id,'fundingPartitionId',partition_id,'mappingId',requested_funds_mapping,'cents',held_cents::text));
 END IF;
 IF tip_cents>0 THEN
  receipt:=receipt||jsonb_build_object('schemaVersion',3,'heldFunds',receipt->'heldFunds',
    'tip',crest_private.direct_receipt_tip_snapshot(saved_tip,tip_lot));
 END IF;
 receipt_base_version:=(receipt->>'schemaVersion')::integer;
 receipt:=receipt||jsonb_build_object('schemaVersion',CASE WHEN receipt_net_cents=0 THEN 5 ELSE 4 END,'embeddedFee',jsonb_build_object('baseSchemaVersion',receipt_base_version,'cents',receipt_fee_cents::text,'netCents',receipt_net_cents::text,'mappingId',receipt_fee_mapping.id,'accountId',receipt_fee_mapping.account_id,'evidenceId',evidence_id,'confirmation',requested_fee->>'confirmation'));
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'payments',requested_payment,1,'record',confirmation,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $function$;

REVOKE ALL ON FUNCTION crest_commands.record_direct_fictional_receipt_with_tip_and_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
