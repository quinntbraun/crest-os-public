-- HELD selected custody-funded same-day P12; no normal runtime or profile adoption.
-- Fully business ordinary same-date expenses only. Mixed personal funding/AP and
-- custody owner obligations retain their existing canonical requirements, unfinished.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'receipt_custody')=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXPENSE_TYPED_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(purpose=''expense_custody'' AND custody_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
END $typed$;
GRANT SELECT,INSERT ON crest.owner_custody_consumptions TO crest_finance_account_owner;
CREATE POLICY custody_expense_consumption_read ON crest.owner_custody_consumptions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY custody_expense_append ON crest.owner_custody_movements FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND cause='cost' AND direction='decrease' AND flow='external' AND EXISTS(
 SELECT FROM crest.financial_events e JOIN crest.posted_expenses p ON p.business_id=e.business_id AND p.id=e.posted_expense_id JOIN crest_private.operations o ON o.business_id=p.business_id AND o.operation_id=p.operation_id
 WHERE e.business_id=owner_custody_movements.business_id AND e.id=owner_custody_movements.event_id AND e.template='P12' AND p.money_account_id=owner_custody_movements.account_id AND p.channel_version_id=owner_custody_movements.channel_version_id
 AND o.command_type='finance.expense.post_same_day' AND o.state='pending' AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
CREATE POLICY custody_expense_consumption_append ON crest.owner_custody_consumptions FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id JOIN crest.posted_expenses p ON p.business_id=e.business_id AND p.id=e.posted_expense_id JOIN crest_private.operations o ON o.business_id=p.business_id AND o.operation_id=p.operation_id
 WHERE m.business_id=owner_custody_consumptions.business_id AND m.id=owner_custody_consumptions.movement_id AND m.cause='cost' AND m.direction='decrease' AND o.command_type='finance.expense.post_same_day' AND o.state='pending'
 AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.post_fictional_custody_same_day_expense(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,
 expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_post uuid,requested_expense uuid,expected_revision bigint,
 requested_channel uuid,expected_channel_version bigint,expected_mapping uuid,incurred_on date,paid_on date,
 purchase_tax_treatment text,purchase_tax_cents bigint,requested_receipt uuid,missing_receipt_reason text,
 unknown_vendor_reason text,review_reason text,external_identity jsonb,selected_slices jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE
 auth jsonb; digest text; saved record; draft crest.expense_revisions; posted crest.posted_expenses;
 channel crest.money_channel_versions; mapping crest.account_mapping_versions; period record; gross bigint;
 group_id uuid; event_id uuid; journal_id uuid; evidence_id uuid; movement_id uuid; claimed uuid; receipt jsonb; selected record;
BEGIN
 IF jsonb_typeof(selected_slices) IS DISTINCT FROM 'array' OR jsonb_array_length(selected_slices) NOT BETWEEN 1 AND 256
 OR octet_length(selected_slices::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
 FOR selected IN SELECT value FROM jsonb_array_elements(selected_slices) LOOP
  IF jsonb_typeof(selected.value) IS DISTINCT FROM 'object' OR NOT selected.value?&ARRAY['lotId','offsetCents','cents']
  OR selected.value-ARRAY['lotId','offsetCents','cents']<>'{}'::jsonb
  OR jsonb_typeof(selected.value->'lotId') IS DISTINCT FROM 'string' OR selected.value->>'lotId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  OR jsonb_typeof(selected.value->'offsetCents') IS DISTINCT FROM 'string' OR selected.value->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$'
  OR jsonb_typeof(selected.value->'cents') IS DISTINCT FROM 'string' OR selected.value->>'cents'!~'^[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
  IF (selected.value->>'offsetCents')::numeric+(selected.value->>'cents')::numeric>9223372036854775807
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
 END LOOP;
 IF requested_operation IS NULL OR requested_post IS NULL OR requested_expense IS NULL OR expected_revision IS NULL OR expected_revision<1
  OR requested_channel IS NULL OR expected_channel_version IS NULL OR expected_channel_version<1 OR expected_mapping IS NULL
  OR incurred_on IS NULL OR paid_on IS NULL OR incurred_on<DATE '1900-01-01' OR incurred_on>DATE '9999-12-31'
  OR paid_on<DATE '1900-01-01' OR paid_on>DATE '9999-12-31'
  OR purchase_tax_treatment IS NULL OR purchase_tax_treatment NOT IN('none','verified_nonrecoverable')
  OR purchase_tax_cents IS NULL OR (purchase_tax_treatment='none' AND purchase_tax_cents<>0)
  OR (purchase_tax_treatment='verified_nonrecoverable' AND purchase_tax_cents<=0)
  OR (requested_receipt IS NULL) IS DISTINCT FROM (missing_receipt_reason IS NOT NULL)
  OR review_reason IS NULL OR EXISTS(SELECT FROM unnest(ARRAY[review_reason,missing_receipt_reason,unknown_vendor_reason]) AS t(value)
   WHERE t.value IS NOT NULL AND (char_length(t.value) NOT BETWEEN 1 AND 1000 OR t.value<>btrim(t.value) OR t.value~'[[:cntrl:]]'))
  OR jsonb_typeof(external_identity) IS DISTINCT FROM 'object' OR octet_length(external_identity::text)>8192
  OR NOT external_identity?&ARRAY['namespace','id','rawReference']
  OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
  OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string'
  OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string'
  OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string'
  OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
  OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200
  OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
  OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PAID_EXPENSE_INPUT_REQUIRED';END IF;
 IF incurred_on<>paid_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SAME_DATE_REQUIRED';END IF;

 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.expense.post_same_day',1,requested_business,expected_actor,
  expected_epoch,requested_post,requested_expense,expected_revision,requested_channel,expected_channel_version,expected_mapping,
  incurred_on,paid_on,purchase_tax_treatment,purchase_tax_cents,requested_receipt,missing_receipt_reason,
  unknown_vendor_reason,review_reason,external_identity,selected_slices)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.expense.post_same_day',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o
  WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor
   AND o.command_type='finance.expense.post_same_day' AND o.state='committed';
  IF NOT FOUND OR (saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM (digest,expected_epoch) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;

 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 -- The legacy editor already holds exactly this lock when appending a revision.
 PERFORM pg_advisory_xact_lock(hashtextextended(requested_business::text||requested_expense::text,0));
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO draft FROM crest.expense_revisions d WHERE d.business_id=requested_business AND d.expense_id=requested_expense
  ORDER BY d.revision DESC LIMIT 1;
 IF NOT FOUND OR draft.revision<>expected_revision OR draft.payload->'voided' IS DISTINCT FROM 'false'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_CURRENT_REVISION_REQUIRED';
 END IF;
 IF (draft.payload->>'paidOn')::date<>paid_on OR paid_on>(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SAME_DATE_REQUIRED';
 END IF;
 gross:=(draft.payload->>'amountCents')::bigint;
 IF (SELECT sum((value->>'cents')::numeric) FROM jsonb_array_elements(selected_slices))<>gross
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXACT_FUNDING_REQUIRED';END IF;
 IF purchase_tax_cents>gross THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_PURCHASE_TAX_REVIEW_REQUIRED';END IF;
 IF ((draft.payload->>'vendor') IS NULL) IS DISTINCT FROM (unknown_vendor_reason IS NOT NULL)
  OR requested_receipt IS NOT NULL AND NOT EXISTS(SELECT FROM crest.expense_receipt_revisions r
    WHERE r.business_id=requested_business AND r.receipt_id=requested_receipt AND r.revision=2
     AND r.expense_id=requested_expense AND r.expense_revision=expected_revision AND r.candidate IS NOT NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_EVIDENCE_REQUIRED';
 END IF;
 IF EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=requested_business AND (p.expense_id=requested_expense OR p.id=requested_post)) THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='PAID_EXPENSE_ALREADY_POSTED';
 END IF;
 SELECT * INTO mapping FROM crest.account_mapping_versions m WHERE m.business_id=requested_business AND m.id=expected_mapping
  AND m.id=crest_private.expense_posting_mapping(requested_business,draft.payload->>'category',incurred_on);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_ORDINARY_MAPPING_REQUIRED';END IF;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business
  AND v.id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,paid_on,auth->>'timezone');
 IF NOT FOUND OR channel.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,incurred_on,auth->>'timezone');
 IF EXISTS(SELECT FROM crest.external_money_evidence ev WHERE ev.business_id=requested_business
   AND ev.provider_namespace=channel.provider_namespace AND ev.external_account_id=channel.account_id
   AND ev.id_namespace=external_identity->>'namespace' AND ev.external_id=external_identity->>'id') THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='PAID_EXPENSE_EXTERNAL_ID_ALREADY_RECORDED';
 END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
  normalization_rule,confirmed_on,signed_cents,currency)
 VALUES(requested_business,channel.provider_namespace,channel.account_id,external_identity->>'namespace',external_identity->>'id',
  external_identity->>'rawReference','exact_case_v1',paid_on,-gross,'USD') RETURNING id INTO evidence_id;
 INSERT INTO crest.posted_expenses(id,business_id,expense_id,expense_revision,incurred_on,paid_on,gross_cents,purchase_tax_cents,
  purchase_tax_treatment,mapping_id,expense_account_id,channel_version_id,money_account_id,evidence_id,receipt_id,receipt_revision,
  missing_receipt_reason,unknown_vendor_reason,review_reason,operation_id,created_by)
 VALUES(requested_post,requested_business,requested_expense,expected_revision,incurred_on,paid_on,gross,purchase_tax_cents,
  purchase_tax_treatment,mapping.id,mapping.account_id,channel.id,channel.account_id,evidence_id,requested_receipt,
  CASE WHEN requested_receipt IS NOT NULL THEN 2 END,missing_receipt_reason,unknown_vendor_reason,review_reason,requested_operation,expected_actor)
 RETURNING * INTO posted;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,posted_expense_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_post,period.period_id,period.generation,incurred_on,auth->>'timezone','P12',1)
 RETURNING id INTO event_id;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id)
 VALUES(requested_business,event_id,channel.channel_id,channel.id,channel.account_id,channel.owner_actor_id,'decrease','cost','external',gross,evidence_id) RETURNING id INTO movement_id;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents)
 SELECT requested_business,movement_id,(value->>'lotId')::uuid,(value->>'offsetCents')::bigint,(value->>'cents')::bigint FROM jsonb_array_elements(selected_slices);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,mapping.account_id,mapping.id,'expense_cost',gross,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'expense_custody',0,gross);
 receipt:=crest_private.posted_expense_snapshot(posted,event_id,NULL)||jsonb_build_object('schemaVersion',2,'custody',jsonb_build_object('movementId',movement_id,'selectedSlices',selected_slices,'cents',gross::text));
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'posted_expenses',requested_post,1,'post',review_reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=2,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
REVOKE ALL ON FUNCTION crest_commands.post_fictional_custody_same_day_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_owner_custody_ranges(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $ranges$
BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_consumptions c JOIN crest.owner_custody_lots l ON l.business_id=c.business_id AND l.id=c.lot_id
 JOIN crest.owner_custody_movements incoming ON incoming.business_id=l.business_id AND incoming.id=l.movement_id
 JOIN crest.owner_custody_movements outgoing ON outgoing.business_id=c.business_id AND outgoing.id=c.movement_id
 JOIN crest.financial_events ie ON ie.business_id=incoming.business_id AND ie.id=incoming.event_id JOIN crest.atomic_finance_groups ig ON ig.business_id=ie.business_id AND ig.id=ie.group_id
 JOIN crest.financial_events oe ON oe.business_id=outgoing.business_id AND oe.id=outgoing.event_id JOIN crest.atomic_finance_groups og ON og.business_id=oe.business_id AND og.id=oe.group_id
 WHERE c.business_id=business AND(incoming.direction<>'increase' OR outgoing.direction<>'decrease' OR c.offset_cents::numeric+c.cents::numeric>l.cents
 OR (incoming.channel_id,incoming.account_id,incoming.owner_actor_id) IS DISTINCT FROM(outgoing.channel_id,outgoing.account_id,outgoing.owner_actor_id)
 OR (ie.effective_on,CASE WHEN incoming.cause='opening' THEN 0 ELSE 1 END,ig.commit_sequence,ie.event_sequence)>=(oe.effective_on,CASE WHEN outgoing.cause='opening' THEN 0 ELSE 1 END,og.commit_sequence,oe.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions a JOIN crest.owner_custody_consumptions b ON b.business_id=a.business_id AND b.lot_id=a.lot_id AND a.id<>b.id
 WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents::numeric AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents::numeric)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_UNSPENT_SELECTED_RANGES_REQUIRED';END IF;
 IF EXISTS(SELECT FROM(SELECT sum(CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END) OVER(PARTITION BY m.channel_id ORDER BY e.effective_on,CASE WHEN m.cause='opening' THEN 0 ELSE 1 END,g.commit_sequence,e.event_sequence ROWS UNBOUNDED PRECEDING) AS balance
 FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id WHERE m.business_id=business) balances WHERE balance<0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_DATED_CAPACITY_REQUIRED';END IF;
END $ranges$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_ranges(uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_owner_custody_same_day_expense(requested_business uuid,requested_event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events; p crest.posted_expenses; draft crest.expense_revisions; c crest.money_channel_versions;
 movement crest.owner_custody_movements; selected_slices jsonb; evidence crest.external_money_evidence; journal uuid; receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.posted_expenses WHERE business_id=requested_business AND id=e.posted_expense_id;
 SELECT * INTO draft FROM crest.expense_revisions d WHERE d.business_id=p.business_id AND d.expense_id=p.expense_id
  ORDER BY d.revision DESC LIMIT 1;
 SELECT * INTO c FROM crest.money_channel_versions WHERE business_id=p.business_id AND id=p.channel_version_id;
 SELECT * INTO movement FROM crest.owner_custody_movements WHERE business_id=p.business_id AND event_id=e.id;
 SELECT * INTO evidence FROM crest.external_money_evidence WHERE business_id=p.business_id AND id=p.evidence_id;
 SELECT j.id INTO journal FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence=1;
 SELECT o.result->'custody'->'selectedSlices' INTO selected_slices FROM crest_private.operations o WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id;
 receipt:=crest_private.posted_expense_snapshot(p,e.id,NULL)||jsonb_build_object('schemaVersion',2,'custody',jsonb_build_object('movementId',movement.id,'selectedSlices',selected_slices,'cents',p.gross_cents::text));
 IF (e.template,e.event_sequence,e.effective_on) IS DISTINCT FROM ('P12'::text,1,p.incurred_on)
  OR e.posted_at<p.created_at OR p.paid_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR draft.revision IS DISTINCT FROM p.expense_revision OR draft.payload->'voided' IS DISTINCT FROM 'false'::jsonb
  OR draft.payload->>'currency' IS DISTINCT FROM 'USD' OR (draft.payload->>'paidOn')::date IS DISTINCT FROM p.paid_on
  OR (draft.payload->>'amountCents')::bigint IS DISTINCT FROM p.gross_cents
  OR ((draft.payload->>'vendor') IS NULL) IS DISTINCT FROM (p.unknown_vendor_reason IS NOT NULL)
  OR p.mapping_id IS DISTINCT FROM crest_private.expense_posting_mapping(p.business_id,draft.payload->>'category',p.incurred_on)
  OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE m.business_id=p.business_id AND m.id=p.mapping_id
    AND m.account_id=p.expense_account_id)
  OR p.receipt_id IS NOT NULL AND NOT EXISTS(SELECT FROM crest.expense_receipt_revisions r
    WHERE r.business_id=p.business_id AND r.receipt_id=p.receipt_id AND r.revision=p.receipt_revision
     AND r.expense_id=p.expense_id AND r.expense_revision=p.expense_revision AND r.candidate IS NOT NULL)
  OR c.account_id IS DISTINCT FROM p.money_account_id
  OR c.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(p.business_id,c.channel_id,p.paid_on,e.time_zone)
  OR movement.id IS NULL OR (movement.account_id,movement.evidence_id,movement.cents,movement.channel_id,movement.channel_version_id,movement.owner_actor_id,movement.direction,movement.cause,movement.flow)
    IS DISTINCT FROM (p.money_account_id,p.evidence_id,p.gross_cents,c.channel_id,c.id,c.owner_actor_id,'decrease'::text,'cost'::text,'external'::text)
  OR EXISTS(SELECT FROM crest.money_movements m WHERE m.business_id=p.business_id AND m.event_id=e.id)
  OR selected_slices IS NULL OR jsonb_typeof(selected_slices)<>'array'
  OR (SELECT count(*) FROM jsonb_array_elements(selected_slices))<>(SELECT count(*) FROM crest.owner_custody_consumptions x WHERE x.business_id=p.business_id AND x.movement_id=movement.id)
  OR EXISTS(SELECT FROM jsonb_array_elements(selected_slices) s WHERE NOT EXISTS(SELECT FROM crest.owner_custody_consumptions x WHERE x.business_id=p.business_id AND x.movement_id=movement.id AND x.lot_id::text=s->>'lotId' AND x.offset_cents::text=s->>'offsetCents' AND x.cents::text=s->>'cents'))
  OR evidence.id IS NULL OR (evidence.provider_namespace,evidence.external_account_id,evidence.confirmed_on,evidence.signed_cents,evidence.currency)
    IS DISTINCT FROM (c.provider_namespace,p.money_account_id,p.paid_on,-p.gross_cents,'USD'::text)
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
    JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
    JOIN crest.accounting_periods period ON period.business_id=e.business_id AND period.id=e.period_id
    JOIN crest_private.audit_events a ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
    WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=p.operation_id AND g.created_by=p.created_by
     AND o.recovery_epoch=g.recovery_epoch AND o.state='committed' AND o.command_type='finance.expense.post_same_day'
     AND o.result=receipt AND a.entity_kind='posted_expenses' AND a.entity_id=p.id AND a.entity_version=1 AND a.action='post'
     AND a.reason=p.review_reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
     AND period.time_zone=e.time_zone AND e.effective_on>=period.starts_on AND e.effective_on<=period.through_on
     AND e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
      WHERE h.business_id=period.business_id AND h.period_id=period.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SOURCE_REQUIRED';END IF;

 IF (SELECT o.payload_hash FROM crest_private.operations o WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id) IS DISTINCT FROM
 encode(sha256(convert_to(jsonb_build_array('finance.expense.post_same_day',1,p.business_id,p.created_by,
 (SELECT g.recovery_epoch FROM crest.atomic_finance_groups g WHERE g.business_id=e.business_id AND g.id=e.group_id),p.id,p.expense_id,p.expense_revision,c.channel_id,c.version,p.mapping_id,
 p.incurred_on,p.paid_on,p.purchase_tax_treatment,p.purchase_tax_cents,p.receipt_id,p.missing_receipt_reason,p.unknown_vendor_reason,p.review_reason,
 jsonb_build_object('namespace',evidence.id_namespace,'id',evidence.external_id,'rawReference',evidence.raw_reference),selected_slices)::text,'UTF8')),'hex')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXPENSE_OPERATION_REQUIRED';END IF;
 IF journal IS NULL OR (SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id)<>1
  OR (SELECT count(*) FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal)<>2
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal
    AND l.purpose='expense_cost' AND l.account_id=p.expense_account_id AND l.fixed_mapping_id=p.mapping_id
    AND l.debit_cents=p.gross_cents AND l.credit_cents=0)
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal
    AND l.purpose='expense_custody' AND l.account_id=p.money_account_id AND l.custody_movement_id=movement.id
    AND l.credit_cents=p.gross_cents AND l.debit_cents=0)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
  OR EXISTS(SELECT FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_JOURNAL_REQUIRED';END IF;
END $verify$;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_sources(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE receipt_event uuid;
BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(m.cause NOT IN('opening','receipt','cost') OR m.cause='receipt' AND(m.direction<>'increase' OR m.flow<>'external') OR m.cause='cost' AND(m.direction<>'decrease' OR m.flow<>'external'))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_UNSUPPORTED';END IF;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='receipt' LOOP PERFORM crest_private.verify_owner_custody_receipt(business,receipt_event);END LOOP;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='cost' LOOP PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP;
 PERFORM crest_private.verify_owner_custody_ranges(business);
 IF EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
  JOIN crest.money_channel_versions v ON v.business_id=m.business_id AND v.id=m.channel_version_id JOIN crest.accounts a ON a.business_id=m.business_id AND a.id=m.account_id
  LEFT JOIN crest.opening_posted_components c ON c.business_id=m.business_id AND c.id=m.opening_component_id
  LEFT JOIN crest.opening_cutovers o ON o.business_id=c.business_id AND o.id=c.cutover_id
  WHERE m.business_id=business AND m.cause='opening' AND(m.cause<>'opening' OR m.flow<>'opening' OR m.direction<>'increase' OR e.template<>'P27' OR c.id IS NULL OR c.source_kind<>'owner_custody'
   OR o.event_id IS DISTINCT FROM e.id OR c.account_id<>m.account_id OR c.debit_cents<>m.cents OR c.credit_cents<>0 OR v.channel_id<>m.channel_id OR v.account_id<>m.account_id OR v.owner_actor_id<>m.owner_actor_id
   OR m.channel_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelId' OR v.version::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelVersion'
   OR m.owner_actor_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'ownerId' OR c.basis->'source'->'detail'->>'scope' IS DISTINCT FROM 'business_only'
   OR NOT v.active OR v.effective_from>e.effective_on OR o.cutover_on IS DISTINCT FROM e.effective_on
   OR v.ownership_scope<>'mixed_personal' OR a.control_kind IS DISTINCT FROM 'owner_custody' OR a.account_type<>'asset' OR a.normal_side<>'debit' OR a.report_role<>'owner_custody'))
 OR EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(
  (SELECT coalesce(sum(l.cents::numeric),0) FROM crest.owner_custody_lots l WHERE l.business_id=m.business_id AND l.movement_id=m.id)<>CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE 0 END
  OR (SELECT coalesce(sum(c.cents::numeric),0) FROM crest.owner_custody_consumptions c WHERE c.business_id=m.business_id AND c.movement_id=m.id)<>CASE WHEN m.direction='decrease' THEN m.cents::numeric ELSE 0 END
  OR (SELECT coalesce(sum(j.debit_cents::numeric-j.credit_cents::numeric),0) FROM crest.journal_lines j JOIN crest.journal_entries entry ON entry.business_id=j.business_id AND entry.id=j.entry_id
   WHERE entry.business_id=m.business_id AND entry.event_id=m.event_id AND j.account_id=m.account_id)<>CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_CONSERVATION_REQUIRED';END IF;
 -- Every owner-custody component from an opening captured by this hook must have
 -- its exact lot; no arbitrary seed or extra negative custody is admitted.
 IF EXISTS(SELECT FROM crest.opening_posted_components c
 WHERE c.business_id=business AND c.source_kind='owner_custody' AND NOT EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=c.business_id AND m.opening_component_id=c.id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_OPENING_INVENTORY_REQUIRED';END IF;
END $verify$;

REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_same_day_expense(uuid,uuid) FROM PUBLIC;
-- Keep the original dedicated proof intact; callers and deferred triggers use the dispatcher.
ALTER FUNCTION crest_private.verify_same_day_expense(uuid,uuid) RENAME TO verify_dedicated_same_day_expense;
CREATE FUNCTION crest_private.verify_same_day_expense(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2 AND cause='cost') THEN PERFORM crest_private.verify_owner_custody_same_day_expense($1,$2);PERFORM crest_private.verify_owner_custody_sources($1);ELSE PERFORM crest_private.verify_dedicated_same_day_expense($1,$2);END IF;END $dispatch$;
REVOKE ALL ON FUNCTION crest_private.verify_same_day_expense(uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
