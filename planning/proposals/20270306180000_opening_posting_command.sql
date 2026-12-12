-- HELD complete synthetic P27 writer. No HTTP/runtime activation or migration
-- registration. Export/recovery, ordinary consumers, reports and corrections
-- must be completed before adoption and real business use.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.opening_post_write_context(business uuid)
RETURNS boolean LANGUAGE sql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
 SELECT business=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
  SELECT FROM crest_private.operations o WHERE o.business_id=business
   AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
   AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
   AND o.command_type='finance.opening.post' AND o.state='pending')
$context$;
CREATE POLICY opening_post_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND command_type='finance.opening.post');
CREATE POLICY opening_post_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening.post'
  AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_post_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening.post' AND state='pending')
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening.post' AND state='committed');
CREATE POLICY opening_post_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND entity_kind='opening_cutovers' AND entity_version=1 AND action='post' AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL);
DO $writes$
DECLARE relation text;
BEGIN
 FOREACH relation IN ARRAY ARRAY['opening_cutovers','opening_posted_components','opening_receivable_origins'] LOOP
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
  EXECUTE format('CREATE POLICY opening_post_read ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation);
  EXECUTE format('CREATE POLICY opening_post_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(crest_private.opening_post_write_context(business_id))',relation);
 END LOOP;
 FOREACH relation IN ARRAY ARRAY['atomic_finance_groups','financial_events','journal_entries','journal_lines','receivable_items',
  'funding_origins','funding_partitions','customer_fund_lots','supplier_payables'] LOOP
  EXECUTE format('GRANT INSERT ON crest.%I TO crest_finance_account_owner',relation);
  EXECUTE format('CREATE POLICY opening_post_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(crest_private.opening_post_write_context(business_id))',relation);
 END LOOP;
END $writes$;

CREATE FUNCTION crest_commands.post_fictional_opening_journal(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,approval uuid,source_hash text,plan_hash text,
 period_id uuid,period_generation bigint,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE digest text; claimed uuid; existing crest_private.operations; approved crest.opening_journal_approvals;
 context jsonb; closure jsonb; plan jsonb; components jsonb; component jsonb; root jsonb;
 saved crest.opening_cutovers; period crest.accounting_periods; current_generation bigint;
 cutover uuid; group_uuid uuid:=gen_random_uuid(); event_uuid uuid:=gen_random_uuid(); entry_uuid uuid:=gen_random_uuid();
 new_component uuid; new_ar uuid; new_lot uuid; new_payable uuid; new_origin uuid; root_uuid uuid; partition_uuid uuid;
 root_customer uuid; mapping_uuid uuid; partition_position integer; first_cent bigint; last_cent bigint; receipt jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_CONTEXT_FRESH_READ_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR approval IS NULL OR source_hash IS NULL OR source_hash!~'^[a-f0-9]{64}$'
  OR plan_hash IS NULL OR plan_hash!~'^[a-f0-9]{64}$' OR period_id IS NULL OR period_generation IS NULL OR period_generation<0 OR period_generation%2<>0
  OR reason IS NULL OR crest_private.opening_worksheet_note(to_jsonb(reason)) IS NOT TRUE THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_POSTING_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening.post',1,business,actor,epoch,approval,source_hash,plan_hash,period_id,period_generation,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening.post',1,epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor;
  IF existing.id IS NULL OR(existing.command_type,existing.state,existing.recovery_epoch,existing.payload_hash)
   IS DISTINCT FROM('finance.opening.post','committed',epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF EXISTS(SELECT FROM crest.opening_cutovers c WHERE c.business_id=business) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_PRIMARY_ALREADY_RECORDED'; END IF;
 SELECT * INTO approved FROM crest.opening_journal_approvals a WHERE a.business_id=business AND a.id=approval;
 IF approved.id IS NULL OR(approved.recovery_epoch,approved.source_material_sha256,approved.plan_sha256) IS DISTINCT FROM(epoch,source_hash,plan_hash) THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_APPROVAL_PREVIEW_CHANGED'; END IF;
 context:=approved.source_material->'context';cutover:=approved.cutover_id;
 closure:=crest_commands.resolve_fictional_opening_journal_sources($1,$2,$3,$4,$5,$6,$7,$8,$9,
  (context->>'worksheetRevision')::bigint,coalesce((context->'receivables'->>'revision')::bigint,0),
  (context->>'customerFundsRevision')::bigint,(context->>'supplierPayablesRevision')::bigint,
  (context->>'supplierAllocationsRevision')::bigint,(context->>'balanceDetailsRevision')::bigint,cutover,approved.plan->'basis'->'reviews');
 plan:=crest_private.opening_journal_plan_from_sources(closure);
 IF closure->>'materialSha256' IS DISTINCT FROM source_hash OR plan IS DISTINCT FROM approved.plan THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_APPROVAL_PREVIEW_CHANGED'; END IF;
 components:=crest_private.opening_posting_components(closure,plan);
 SELECT * INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=post_fictional_opening_journal.period_id;
 SELECT coalesce(max(l.generation),0) INTO current_generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id;
 IF period.id IS NULL OR NOT period.opening_boundary OR period.starts_on::text IS DISTINCT FROM context->>'cutoverOn'
  OR period.time_zone IS DISTINCT FROM context->>'timeZone' OR current_generation IS DISTINCT FROM period_generation OR current_generation%2<>0
  OR(context->>'cutoverAt')::timestamptz>clock_timestamp()
  OR EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=business AND e.effective_on<(context->>'cutoverOn')::date) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_PERIOD_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.opening_cutovers(id,business_id,approval_id,group_id,event_id,cutover_on,cutover_at,time_zone,recovery_epoch,operation_id,audit_event_id,posted_by)
 VALUES(cutover,business,approval,group_uuid,event_uuid,(context->>'cutoverOn')::date,(context->>'cutoverAt')::timestamptz,context->>'timeZone',epoch,operation,gen_random_uuid(),actor) RETURNING * INTO saved;
 INSERT INTO crest.atomic_finance_groups(id,business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT group_uuid,business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,opening_cutover_id,period_id,period_generation,effective_on,time_zone,template,template_version,zero_effect_reason)
 VALUES(event_uuid,business,group_uuid,1,cutover,period.id,current_generation,saved.cutover_on,saved.time_zone,'P27',1,CASE WHEN jsonb_array_length(components)=0 THEN 'verified_zero_opening' END);
 IF jsonb_array_length(components)>0 THEN INSERT INTO crest.journal_entries(id,business_id,event_id,entry_sequence) VALUES(entry_uuid,business,event_uuid,1); END IF;
 FOR root IN SELECT value FROM jsonb_array_elements(context->'customerFunds'->'evidence'->'roots') LOOP
  SELECT CASE WHEN count(DISTINCT i->>'customerId')=1 THEN min(i->>'customerId')::uuid END INTO root_customer FROM jsonb_array_elements(root->'items') i;
  INSERT INTO crest.funding_origins(id,business_id,customer_id,cents,currency,opening_root_id,opening_cutover_id)
  VALUES(gen_random_uuid(),business,root_customer,(root->>'heldCents')::bigint,'USD',(root->>'rootId')::uuid,cutover);
 END LOOP;
 FOR component IN SELECT value FROM jsonb_array_elements(components) LOOP
  new_component:=gen_random_uuid();new_ar:=NULL;new_lot:=NULL;new_payable:=NULL;mapping_uuid:=NULL;
  IF component->>'kind' IN('receivable','customer_funds','supplier_payable','opening_equity') THEN
   SELECT(m->>'id')::uuid INTO mapping_uuid FROM jsonb_array_elements(context->'mappings') m
    WHERE m->>'purpose'=CASE component->>'kind' WHEN 'receivable' THEN 'ar' WHEN 'supplier_payable' THEN 'payable' ELSE component->>'kind' END;
  END IF;
  IF component->>'kind'='receivable' THEN
   new_ar:=gen_random_uuid();new_origin:=gen_random_uuid();
   INSERT INTO crest.opening_receivable_origins(id,business_id,cutover_id,component_id,customer_id,charge_evidence_sha256,legacy_reference)
   VALUES(new_origin,business,cutover,new_component,(component->>'customerId')::uuid,component->'source'->'chargeEvidence'->>'sha256',component->'source'->>'legacyReference');
   INSERT INTO crest.receivable_items(id,business_id,opening_origin_id,account_id,customer_id,original_cents,due_on)
   VALUES(new_ar,business,new_origin,(component->>'accountId')::uuid,(component->>'customerId')::uuid,
    (component->'source'->>'remainingCents')::bigint,(component->'source'->>'originalDueOn')::date);
  ELSIF component->>'kind'='customer_funds' THEN
   new_lot:=gen_random_uuid();partition_uuid:=gen_random_uuid();
   SELECT o.id INTO STRICT root_uuid FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_cutover_id=cutover AND o.opening_root_id=(component->'source'->'root'->>'rootId')::uuid;
   SELECT count(*)+1,coalesce(max(p.last_cent),0)+1 INTO partition_position,first_cent FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=root_uuid;
   last_cent:=first_cent+(component->'source'->'item'->>'heldCents')::bigint-1;
   INSERT INTO crest.funding_partitions(id,business_id,origin_id,position,first_cent,last_cent) VALUES(partition_uuid,business,root_uuid,partition_position,first_cent,last_cent);
   INSERT INTO crest.customer_fund_lots(id,business_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents,opening_cutover_id,opening_item_id,opening_refundable_cents,opening_refund_evidence)
   VALUES(new_lot,business,root_uuid,partition_uuid,(component->>'customerId')::uuid,(component->>'accountId')::uuid,mapping_uuid,
    (component->'source'->'item'->>'heldCents')::bigint,cutover,(component->>'sourceItemId')::uuid,
    (component->'source'->'item'->>'refundableCeilingCents')::bigint,component->'source'->'item'->'refundEvidence');
  ELSIF component->>'kind'='supplier_payable' THEN
   new_payable:=gen_random_uuid();
   INSERT INTO crest.supplier_payables(id,business_id,opening_bill_id,opening_cutover_id,payable_account_id,payable_mapping_id,gross_cents,review,duplicate_payable_ids,distinct_reason,operation_id,created_by)
   VALUES(new_payable,business,(component->>'sourceItemId')::uuid,cutover,(component->>'accountId')::uuid,mapping_uuid,
    (component->'source'->>'remainingCents')::bigint,jsonb_build_object('profile','crest.opening-payable-reference.v1','cutoverId',cutover,'billId',component->>'sourceItemId'),ARRAY[]::uuid[],NULL,operation,actor);
  END IF;
  INSERT INTO crest.opening_posted_components(id,business_id,cutover_id,plan_sequence,component_sequence,source_kind,source_id,account_id,account_version,
   fixed_mapping_id,customer_id,source_item_id,debit_cents,credit_cents,receivable_id,fund_lot_id,supplier_payable_id,basis)
  VALUES(new_component,business,cutover,(component->>'planSequence')::integer,(component->>'componentSequence')::integer,component->>'kind',
   (component->>'sourceId')::uuid,(component->>'accountId')::uuid,(component->>'accountVersion')::bigint,mapping_uuid,
   (component->>'customerId')::uuid,(component->>'sourceItemId')::uuid,(component->>'debitCents')::bigint,(component->>'creditCents')::bigint,new_ar,new_lot,new_payable,component);
  INSERT INTO crest.journal_lines(business_id,entry_id,opening_component_id,account_id,fixed_mapping_id,receivable_id,fund_lot_id,supplier_payable_id,purpose,debit_cents,credit_cents)
  VALUES(business,entry_uuid,new_component,(component->>'accountId')::uuid,mapping_uuid,new_ar,new_lot,new_payable,'opening_'||(component->>'kind'),(component->>'debitCents')::bigint,(component->>'creditCents')::bigint);
 END LOOP;
 receipt:=crest_private.opening_cutover_receipt(saved);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(saved.audit_event_id,business,operation,actor,actor,'opening_cutovers',cutover,1,'post',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;

CREATE FUNCTION crest_commands.lookup_fictional_opening_posting(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE existing crest_private.operations;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR original_epoch IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_POSTING_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor AND o.command_type='finance.opening.post' AND o.state='committed';
 IF existing.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF existing.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 RETURN jsonb_build_object('state','committed','receipt',existing.result);
END $lookup$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_post_write_context(uuid) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.post_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,text,uuid,bigint,text) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.lookup_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.opening_post_write_context(uuid),
 crest_commands.post_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,text,uuid,bigint,text),
 crest_commands.lookup_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.post_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,text,uuid,bigint,text),
 crest_commands.lookup_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
