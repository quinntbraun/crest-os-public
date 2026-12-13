-- HELD explicit personal funding of ordinary same-date business costs; no adoption.
-- Personal election creates exactly one contribution origin or owner obligation.
-- Settlement/capital-return/correction writers stay closed until exact capacity integration.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_funding_splits(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,event_id uuid NOT NULL,posted_expense_id uuid NOT NULL,owner_actor_id uuid NOT NULL,
 custody_cents bigint NOT NULL CHECK(custody_cents>=0),dedicated_cents bigint NOT NULL DEFAULT 0 CHECK(dedicated_cents=0),personal_cents bigint NOT NULL CHECK(personal_cents>0),
 personal_kind text NOT NULL CHECK(personal_kind IN('contribution','reimbursement_due')),mapping_id uuid NOT NULL,account_id uuid NOT NULL,
 evidence jsonb NOT NULL CHECK(jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference') BETWEEN 1 AND 1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[0-9a-f]{64}$'),
 reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id),UNIQUE(business_id,posted_expense_id),FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),FOREIGN KEY(business_id,posted_expense_id) REFERENCES crest.posted_expenses(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),FOREIGN KEY(business_id,mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id));
CREATE TABLE crest.owner_contribution_lots(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,event_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,cents bigint NOT NULL CHECK(cents>0),source_funding_split_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),UNIQUE(business_id,id),UNIQUE(business_id,source_funding_split_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),FOREIGN KEY(business_id,source_funding_split_id) REFERENCES crest.owner_funding_splits(business_id,id));
CREATE TABLE crest.owner_obligations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,event_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,cents bigint NOT NULL CHECK(cents>0),source_funding_split_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),UNIQUE(business_id,id),UNIQUE(business_id,source_funding_split_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),FOREIGN KEY(business_id,source_funding_split_id) REFERENCES crest.owner_funding_splits(business_id,id));

DO $tables$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_funding_splits','owner_contribution_lots','owner_obligations'] LOOP
 EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
 EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);EXECUTE format('CREATE POLICY owner_funding_integrity_read ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
 EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
 EXECUTE format('CREATE POLICY owner_funding_owner_read ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation);
 EXECUTE format('CREATE POLICY owner_funding_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id WHERE e.business_id=%I.business_id AND e.id=%I.event_id AND e.template=''P12'' AND o.command_type=''finance.expense.post_same_day'' AND o.state=''pending'' AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid))',relation,relation,relation);
 EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation||'_retained',relation);
 END LOOP;
END $tables$;
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'expense_custody')=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_TYPED_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(purpose=''expense_owner_funding'' AND fixed_mapping_id IS NOT NULL AND debit_cents=0 AND credit_cents>0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
END $typed$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands,crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_funding_mapping(business uuid,purpose text,on_date date)
RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT m.id FROM(SELECT v.* FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose=$2
 AND v.effective_from<=on_date ORDER BY v.effective_from DESC LIMIT 1)m
 JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id)
 WHERE $2 IN('owner_contribution','due_owner') AND crest_private.fixed_finance_mapping_matches($2,a)
 AND(SELECT v.active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1);
$mapping$;
REVOKE ALL ON FUNCTION crest_private.owner_funding_mapping(uuid,text,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_funding_mapping(uuid,text,date) TO crest_finance_integrity_owner;
CREATE FUNCTION crest_commands.post_fictional_mixed_owner_expense(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,
 expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_post uuid,requested_expense uuid,expected_revision bigint,
 requested_channel uuid,expected_channel_version bigint,expected_mapping uuid,incurred_on date,paid_on date,
 purchase_tax_treatment text,purchase_tax_cents bigint,requested_receipt uuid,missing_receipt_reason text,
 unknown_vendor_reason text,review_reason text,external_identity jsonb,selected_slices jsonb,personal_funding jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE
 auth jsonb; digest text; saved record; draft crest.expense_revisions; posted crest.posted_expenses;
 channel crest.money_channel_versions; mapping crest.account_mapping_versions; period record; gross bigint;
 group_id uuid; event_id uuid; journal_id uuid; evidence_id uuid; movement_id uuid; claimed uuid; receipt jsonb; selected record; custody_cents bigint;personal_cents bigint;funding_id uuid;origin_id uuid;owner_mapping crest.account_mapping_versions;
BEGIN
 IF jsonb_typeof(personal_funding) IS DISTINCT FROM 'object' OR NOT personal_funding?&ARRAY['kind','cents','mappingId','confirmed','evidence','reason']
 OR personal_funding-ARRAY['kind','cents','mappingId','confirmed','evidence','reason']<>'{}'::jsonb
 OR personal_funding->>'kind' NOT IN('contribution','reimbursement_due') OR jsonb_typeof(personal_funding->'kind') IS DISTINCT FROM 'string'
 OR personal_funding->'confirmed' IS DISTINCT FROM 'true'::jsonb
 OR jsonb_typeof(personal_funding->'cents') IS DISTINCT FROM 'string' OR personal_funding->>'cents'!~'^[1-9][0-9]{0,18}$'
 OR jsonb_typeof(personal_funding->'mappingId') IS DISTINCT FROM 'string' OR personal_funding->>'mappingId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR jsonb_typeof(personal_funding->'reason') IS DISTINCT FROM 'string' OR char_length(personal_funding->>'reason') NOT BETWEEN 1 AND 1000
 OR personal_funding->>'reason'<>btrim(personal_funding->>'reason') OR personal_funding->>'reason'~'[[:cntrl:]]'
 OR jsonb_typeof(personal_funding->'evidence') IS DISTINCT FROM 'object' OR NOT(personal_funding->'evidence')?&ARRAY['reference','sha256']
 OR (personal_funding->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(personal_funding->'evidence'->'reference') IS DISTINCT FROM 'string' OR char_length(personal_funding->'evidence'->>'reference') NOT BETWEEN 1 AND 1000
 OR personal_funding->'evidence'->>'reference'<>btrim(personal_funding->'evidence'->>'reference') OR personal_funding->'evidence'->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(personal_funding->'evidence'->'sha256') IS DISTINCT FROM 'string' OR personal_funding->'evidence'->>'sha256'!~'^[0-9a-f]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_PERSONAL_FUNDING_REVIEW_REQUIRED';END IF;
 personal_cents:=(personal_funding->>'cents')::bigint;
 IF jsonb_typeof(selected_slices) IS DISTINCT FROM 'array' OR jsonb_array_length(selected_slices) NOT BETWEEN 0 AND 256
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
  unknown_vendor_reason,review_reason,external_identity,selected_slices,personal_funding)::text,'UTF8')),'hex');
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
 custody_cents:=(SELECT coalesce(sum((value->>'cents')::numeric),0) FROM jsonb_array_elements(selected_slices));
 IF custody_cents::numeric+personal_cents::numeric<>gross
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
 SELECT * INTO owner_mapping FROM crest.account_mapping_versions m WHERE m.business_id=requested_business
 AND m.id=crest_private.owner_funding_mapping(requested_business,CASE WHEN personal_funding->>'kind'='contribution' THEN 'owner_contribution' ELSE 'due_owner' END,paid_on);
 IF owner_mapping.id IS NULL OR owner_mapping.id IS DISTINCT FROM(personal_funding->>'mappingId')::uuid OR owner_mapping.account_id=channel.account_id
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_PERSONAL_FUNDING_MAPPING_REQUIRED';END IF;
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
 INSERT INTO crest.owner_funding_splits(business_id,event_id,posted_expense_id,owner_actor_id,custody_cents,personal_cents,personal_kind,mapping_id,account_id,evidence,reason)
 VALUES(requested_business,event_id,requested_post,channel.owner_actor_id,custody_cents,personal_cents,personal_funding->>'kind',owner_mapping.id,owner_mapping.account_id,personal_funding->'evidence',personal_funding->>'reason') RETURNING id INTO funding_id;
 IF personal_funding->>'kind'='contribution' THEN
 INSERT INTO crest.owner_contribution_lots(business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id) VALUES(requested_business,event_id,channel.owner_actor_id,owner_mapping.account_id,personal_cents,funding_id) RETURNING id INTO origin_id;
 ELSE
 INSERT INTO crest.owner_obligations(business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id) VALUES(requested_business,event_id,channel.owner_actor_id,owner_mapping.account_id,personal_cents,funding_id) RETURNING id INTO origin_id;
 END IF;
 IF custody_cents>0 THEN
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id)
 VALUES(requested_business,event_id,channel.channel_id,channel.id,channel.account_id,channel.owner_actor_id,'decrease','cost','external',custody_cents,evidence_id) RETURNING id INTO movement_id;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents)
 SELECT requested_business,movement_id,(value->>'lotId')::uuid,(value->>'offsetCents')::bigint,(value->>'cents')::bigint FROM jsonb_array_elements(selected_slices);
 END IF;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,mapping.account_id,mapping.id,'expense_cost',gross,0);
 IF custody_cents>0 THEN
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'expense_custody',0,custody_cents);
 END IF;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,owner_mapping.account_id,owner_mapping.id,'expense_owner_funding',0,personal_cents);
 receipt:=crest_private.posted_expense_snapshot(posted,event_id,NULL)||jsonb_build_object('schemaVersion',3,'custody',jsonb_build_object('movementId',movement_id,'selectedSlices',selected_slices,'cents',custody_cents::text),'personalFunding',personal_funding||jsonb_build_object('splitId',funding_id,'originId',origin_id,'ownerId',channel.owner_actor_id,'accountId',owner_mapping.account_id));
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'posted_expenses',requested_post,1,'post',review_reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=3,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
REVOKE ALL ON FUNCTION crest_commands.post_fictional_mixed_owner_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands,crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_mixed_owner_expense(requested_business uuid,requested_event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events; p crest.posted_expenses; draft crest.expense_revisions; c crest.money_channel_versions;
 movement crest.owner_custody_movements; selected_slices jsonb; evidence crest.external_money_evidence; journal uuid; receipt jsonb; funding crest.owner_funding_splits;origin_id uuid;personal_funding jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.posted_expenses WHERE business_id=requested_business AND id=e.posted_expense_id;
 SELECT * INTO draft FROM crest.expense_revisions d WHERE d.business_id=p.business_id AND d.expense_id=p.expense_id
  ORDER BY d.revision DESC LIMIT 1;
 SELECT * INTO c FROM crest.money_channel_versions WHERE business_id=p.business_id AND id=p.channel_version_id;
 SELECT * INTO movement FROM crest.owner_custody_movements WHERE business_id=p.business_id AND event_id=e.id;
 SELECT * INTO evidence FROM crest.external_money_evidence WHERE business_id=p.business_id AND id=p.evidence_id;
 SELECT j.id INTO journal FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence=1;
 SELECT * INTO STRICT funding FROM crest.owner_funding_splits WHERE business_id=p.business_id AND event_id=e.id;
 IF funding.personal_kind='contribution' THEN SELECT id INTO origin_id FROM crest.owner_contribution_lots WHERE business_id=p.business_id AND source_funding_split_id=funding.id AND (event_id,owner_actor_id,account_id,cents)=(e.id,funding.owner_actor_id,funding.account_id,funding.personal_cents);
 ELSE SELECT id INTO origin_id FROM crest.owner_obligations WHERE business_id=p.business_id AND source_funding_split_id=funding.id AND (event_id,owner_actor_id,account_id,cents)=(e.id,funding.owner_actor_id,funding.account_id,funding.personal_cents);END IF;
 personal_funding:=jsonb_build_object('kind',funding.personal_kind,'cents',funding.personal_cents::text,'mappingId',funding.mapping_id,'confirmed',true,'evidence',funding.evidence,'reason',funding.reason);
 IF origin_id IS NULL OR funding.posted_expense_id<>p.id OR funding.owner_actor_id IS DISTINCT FROM c.owner_actor_id
 OR funding.custody_cents::numeric+funding.personal_cents::numeric<>p.gross_cents
 OR funding.mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(p.business_id,CASE WHEN funding.personal_kind='contribution' THEN 'owner_contribution' ELSE 'due_owner' END,p.paid_on)
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE m.business_id=p.business_id AND m.id=funding.mapping_id AND m.account_id=funding.account_id)
 OR EXISTS(SELECT FROM crest.owner_contribution_lots l WHERE l.business_id=p.business_id AND l.source_funding_split_id=funding.id AND funding.personal_kind<>'contribution')
 OR EXISTS(SELECT FROM crest.owner_obligations o WHERE o.business_id=p.business_id AND o.source_funding_split_id=funding.id AND funding.personal_kind<>'reimbursement_due')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_SOURCE_REQUIRED';END IF;
 SELECT o.result->'custody'->'selectedSlices' INTO selected_slices FROM crest_private.operations o WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id;
 receipt:=crest_private.posted_expense_snapshot(p,e.id,NULL)||jsonb_build_object('schemaVersion',3,'custody',jsonb_build_object('movementId',movement.id,'selectedSlices',selected_slices,'cents',funding.custody_cents::text),'personalFunding',personal_funding||jsonb_build_object('splitId',funding.id,'originId',origin_id,'ownerId',funding.owner_actor_id,'accountId',funding.account_id));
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
  OR funding.custody_cents=0 AND movement.id IS NOT NULL OR funding.custody_cents>0 AND(movement.id IS NULL OR (movement.account_id,movement.evidence_id,movement.cents,movement.channel_id,movement.channel_version_id,movement.owner_actor_id,movement.direction,movement.cause,movement.flow)
    IS DISTINCT FROM (p.money_account_id,p.evidence_id,funding.custody_cents,c.channel_id,c.id,c.owner_actor_id,'decrease'::text,'cost'::text,'external'::text))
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
 jsonb_build_object('namespace',evidence.id_namespace,'id',evidence.external_id,'rawReference',evidence.raw_reference),selected_slices,personal_funding)::text,'UTF8')),'hex')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXPENSE_OPERATION_REQUIRED';END IF;
 IF journal IS NULL OR (SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id)<>1
  OR (SELECT count(*) FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal)<>(CASE WHEN funding.custody_cents>0 THEN 3 ELSE 2 END)
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal
    AND l.purpose='expense_cost' AND l.account_id=p.expense_account_id AND l.fixed_mapping_id=p.mapping_id
    AND l.debit_cents=p.gross_cents AND l.credit_cents=0)
  OR funding.custody_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal
    AND l.purpose='expense_custody' AND l.account_id=p.money_account_id AND l.custody_movement_id=movement.id
    AND l.credit_cents=funding.custody_cents AND l.debit_cents=0)
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal AND l.purpose='expense_owner_funding' AND l.account_id=funding.account_id AND l.fixed_mapping_id=funding.mapping_id AND l.credit_cents=funding.personal_cents AND l.debit_cents=0)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
  OR EXISTS(SELECT FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_JOURNAL_REQUIRED';END IF;
 IF (SELECT coalesce(sum(x.cents::numeric),0) FROM crest.owner_custody_consumptions x WHERE x.business_id=p.business_id AND x.movement_id=movement.id)<>funding.custody_cents
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_SOURCE_REQUIRED';END IF;
END $verify$;
DO $evidence$ DECLARE definition text;needle text:='IF source_event IS NULL THEN SELECT event_id INTO source_event FROM crest.owner_custody_movements WHERE business_id=NEW.business_id AND evidence_id=NEW.id;END IF;';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_direct_receipt_rows()'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF definition IS NULL OR strpos(definition,needle)=0 OR(length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FUNDING_EVIDENCE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,needle||'
   IF source_event IS NULL THEN SELECT e.id INTO source_event FROM crest.financial_events e JOIN crest.posted_expenses p ON p.business_id=e.business_id AND p.id=e.posted_expense_id JOIN crest.owner_funding_splits f ON f.business_id=e.business_id AND f.event_id=e.id WHERE p.business_id=NEW.business_id AND p.evidence_id=NEW.id;END IF;');
END $evidence$;
REVOKE ALL ON FUNCTION crest_private.verify_mixed_owner_expense(uuid,uuid) FROM PUBLIC;
ALTER FUNCTION crest_private.verify_owner_custody_same_day_expense(uuid,uuid) RENAME TO verify_unmixed_custody_same_day_expense;
CREATE FUNCTION crest_private.verify_owner_custody_same_day_expense(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.owner_funding_splits WHERE business_id=$1 AND event_id=$2) THEN PERFORM crest_private.verify_mixed_owner_expense($1,$2);ELSE PERFORM crest_private.verify_unmixed_custody_same_day_expense($1,$2);END IF;END $dispatch$;
CREATE OR REPLACE FUNCTION crest_private.verify_same_day_expense(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.owner_funding_splits WHERE business_id=$1 AND event_id=$2) OR EXISTS(SELECT FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2 AND cause='cost') THEN PERFORM crest_private.verify_owner_custody_same_day_expense($1,$2);PERFORM crest_private.verify_owner_custody_sources($1);ELSE PERFORM crest_private.verify_dedicated_same_day_expense($1,$2);END IF;END $dispatch$;
CREATE FUNCTION crest_private.verify_owner_funding_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_mixed_owner_expense(NEW.business_id,NEW.event_id);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_same_day_expense(uuid,uuid),crest_private.verify_same_day_expense(uuid,uuid),crest_private.verify_owner_funding_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_funding_row() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
DO $triggers$ DECLARE relation text;BEGIN FOREACH relation IN ARRAY ARRAY['owner_funding_splits','owner_contribution_lots','owner_obligations'] LOOP EXECUTE format('CREATE CONSTRAINT TRIGGER %I AFTER INSERT ON crest.%I DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_owner_funding_row()',relation||'_complete',relation);END LOOP;END $triggers$;
RESET ROLE;
REVOKE EXECUTE ON FUNCTION crest_private.verify_owner_funding_row() FROM crest_schema_owner;
