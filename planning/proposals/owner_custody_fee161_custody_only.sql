RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY owner_custody_fee_retire_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.owner.custody_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_custody_fee_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.owner.custody_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_custody_fee_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.owner.custody_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.owner.custody_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY owner_custody_fee_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id AND o.id=audit_events.entity_id AND o.command_type='finance.owner.custody_fee.retire' AND o.state='pending'));
CREATE POLICY owner_custody_fee_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.custody_fee.retire');
CREATE POLICY owner_custody_fee_retire_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.id=audit_events.entity_id AND o.command_type='finance.owner.custody_fee.retire'));

-- Unregistered161 construction on exact registered160. No runtime grants.
-- ACCOUNTING26.3: a real fee funded wholly from selected business custody.
-- Personal funding, source/profile adoption and owner activation remain separate.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $typed$ DECLARE expression text;other_ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF strpos(expression,'money_account_fee_money')=0 OR strpos(expression,'custody_movement_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_TYPED_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO other_ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%_id' AND attname NOT IN('business_id','entry_id','account_id','money_account_fee_id','custody_movement_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(purpose=''money_account_fee_custody'' AND money_account_fee_id IS NOT NULL AND custody_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,other_ids);
END $typed$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['money_account_fees','fee_components','external_money_evidence','financial_events','atomic_finance_groups','journal_entries','journal_lines','owner_custody_movements','owner_custody_consumptions'] LOOP
  EXECUTE format('CREATE POLICY owner_custody_fee_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.custody_fee.record'' AND o.schema_version=1 AND o.state=''pending''))',relation);
 END LOOP;
END $policies$;
CREATE POLICY owner_custody_fee_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.custody_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_custody_fee_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.custody_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_custody_fee_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.custody_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.custody_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND schema_version=1 AND result_schema_version=2);
CREATE POLICY owner_custody_fee_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.custody_fee.record');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_fee_slices(selected jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
DECLARE part jsonb;result jsonb;BEGIN
 IF jsonb_typeof(selected) IS DISTINCT FROM 'array' OR jsonb_array_length(selected) NOT BETWEEN 1 AND 256 OR octet_length(selected::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_FEE_SLICES_REQUIRED';END IF;
 FOR part IN SELECT value FROM jsonb_array_elements(selected) LOOP
  IF jsonb_typeof(part) IS DISTINCT FROM 'object' OR NOT part?&ARRAY['lotId','offsetCents','cents'] OR part-ARRAY['lotId','offsetCents','cents']<>'{}'::jsonb
   OR jsonb_typeof(part->'lotId') IS DISTINCT FROM 'string' OR part->>'lotId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   OR jsonb_typeof(part->'offsetCents') IS DISTINCT FROM 'string' OR part->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$'
   OR jsonb_typeof(part->'cents') IS DISTINCT FROM 'string' OR part->>'cents'!~'^[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_FEE_SLICES_REQUIRED';END IF;
  IF(part->>'offsetCents')::numeric+(part->>'cents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_FEE_SLICES_REQUIRED';END IF;
 END LOOP;
 IF(SELECT sum((value->>'cents')::numeric) FROM jsonb_array_elements(selected))>9223372036854775807 OR EXISTS(
  SELECT FROM jsonb_array_elements(selected) WITH ORDINALITY a(part,n) CROSS JOIN jsonb_array_elements(selected) WITH ORDINALITY b(part,n)
  WHERE a.n<b.n AND a.part->>'lotId'=b.part->>'lotId' AND numrange((a.part->>'offsetCents')::numeric,(a.part->>'offsetCents')::numeric+(a.part->>'cents')::numeric,'[)')&&numrange((b.part->>'offsetCents')::numeric,(b.part->>'offsetCents')::numeric+(b.part->>'cents')::numeric,'[)'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_FEE_SLICES_REQUIRED';END IF;
 SELECT jsonb_agg(value ORDER BY(value->>'lotId')::uuid,(value->>'offsetCents')::numeric) INTO result FROM jsonb_array_elements(selected);RETURN result;
END $slices$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_fee_slices(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_fee_slices(jsonb) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_custody_fee_ids_retired(business uuid,fee uuid,component uuid,ignored_operation uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
 SELECT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id IS DISTINCT FROM ignored_operation AND o.command_type='finance.owner.custody_fee.retire' AND o.state='committed' AND(o.result->>'feeId'=fee::text OR o.result->>'componentId'=component::text))
$retired$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_fee_ids_retired(uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_fee_ids_retired(uuid,uuid,uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_custody_fee_body(fee crest.money_account_fees) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $body$
 SELECT crest_private.money_account_fee_body(fee)||jsonb_build_object('selectedSlices',coalesce(jsonb_agg(jsonb_build_object('lotId',s.lot_id,'offsetCents',s.offset_cents::text,'cents',s.cents::text) ORDER BY s.lot_id,s.offset_cents),'[]'::jsonb))
 FROM crest.financial_events e JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(e.business_id,e.id) JOIN crest.owner_custody_consumptions s ON(s.business_id,s.movement_id)=(m.business_id,m.id)
 WHERE(e.business_id,e.money_account_fee_id)=(fee.business_id,fee.id)
$body$;
CREATE FUNCTION crest_private.owner_custody_fee_receipt(fee crest.money_account_fees) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT crest_private.money_account_fee_receipt(fee)||jsonb_build_object('schemaVersion',2,'custody',jsonb_build_object('movementId',m.id,'cents',m.cents::text,'selectedSlices',crest_private.owner_custody_fee_body(fee)->'selectedSlices'))
 FROM crest.financial_events e JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(e.business_id,e.id) WHERE(e.business_id,e.money_account_fee_id)=(fee.business_id,fee.id)
$receipt$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_fee_body(crest.money_account_fees),crest_private.owner_custody_fee_receipt(crest.money_account_fees) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_fee_receipt(crest.money_account_fees) TO crest_finance_account_owner;

CREATE FUNCTION crest_private.verify_owner_custody_money_account_fee(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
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
 SELECT id INTO movement FROM crest.owner_custody_movements WHERE(business_id,event_id)=(business,event);
 body:=crest_private.owner_custody_fee_body(f);receipt:=crest_private.owner_custody_fee_receipt(f);
 IF(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P20',1,1,f.actual_on)
 OR e.posted_at<f.created_at OR f.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(c.mode,c.event_id,c.cents,c.operation_id,c.created_by) IS DISTINCT FROM('standalone',e.id,f.cents,f.operation_id,f.created_by)
 OR(c.provider_namespace,c.economic_account_id) IS DISTINCT FROM(v.provider_namespace,v.account_id)
 OR c.source_sha256 IS DISTINCT FROM crest_private.money_account_fee_source_sha(f,body->'economicFee',body->'feeEvidence',c.reason)
 OR(v.kind NOT IN('bank','wallet','cash') OR v.ownership_scope<>'mixed_personal')
 OR v.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(business,v.channel_id,f.actual_on,e.time_zone)
 OR m.id IS DISTINCT FROM crest_private.business_transfer_mapping(business,'fee',f.actual_on) OR m.account_id=v.account_id
 OR(x.provider_namespace,x.external_account_id,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,'exact_case_v1',f.actual_on,-f.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(f.operation_id,f.created_by,o.recovery_epoch)
 OR o.schema_version<>1 OR o.command_type<>'finance.owner.custody_fee.record' OR o.actor_id<>f.created_by OR o.state<>'committed' OR o.result_schema_version<>2 OR o.result IS DISTINCT FROM receipt
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_fee.record',1,business,f.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR movement IS NULL OR(SELECT count(*) FROM crest.owner_custody_movements WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(SELECT FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 OR NOT EXISTS(SELECT FROM crest.owner_custody_movements cm WHERE(cm.business_id,cm.id,cm.event_id,cm.channel_id,cm.channel_version_id,cm.owner_actor_id,cm.account_id,cm.evidence_id,cm.cents,cm.cause,cm.flow,cm.direction)=(business,movement,event,v.channel_id,v.id,v.owner_actor_id,v.account_id,x.id,f.cents,'fee','external','decrease'))
 OR(SELECT coalesce(sum(cs.cents::numeric),0) FROM crest.owner_custody_consumptions cs WHERE(cs.business_id,cs.movement_id)=(business,movement))<>f.cents
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,f.operation_id,f.created_by) AND a.entity_kind='money_account_fees' AND a.entity_id=f.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_SOURCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND f.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND crest_private.recorded_financial_period_valid(e.business_id,e.period_id,e.time_zone,e.effective_on,e.period_generation,e.reopened_generation))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_PERIOD_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,custody_movement_id,money_account_fee_id) AS(
 SELECT v.account_id,'money_account_fee_custody'::text,0::bigint,f.cents,NULL::uuid,movement,f.id
 UNION ALL SELECT m.account_id,'money_account_fee_expense',f.cents,0,m.id,NULL,f.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,custody_movement_id,money_account_fee_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.id,l.entry_id,l.account_id)=(business,c.journal_line_id,journal,m.account_id) AND l.purpose='money_account_fee_expense')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_JOURNAL_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_ranges(business);
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_money_account_fee(uuid,uuid) FROM PUBLIC;

CREATE FUNCTION crest_private.verify_owner_custody_money_account_fee_history(business uuid,event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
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
 SELECT id INTO movement FROM crest.owner_custody_movements WHERE(business_id,event_id)=(business,event);
 body:=crest_private.owner_custody_fee_body(f);receipt:=crest_private.owner_custody_fee_receipt(f);
 IF(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P20',1,1,f.actual_on)
 OR e.posted_at<f.created_at OR f.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(c.mode,c.event_id,c.cents,c.operation_id,c.created_by) IS DISTINCT FROM('standalone',e.id,f.cents,f.operation_id,f.created_by)
 OR(c.provider_namespace,c.economic_account_id) IS DISTINCT FROM(v.provider_namespace,v.account_id)
 OR c.source_sha256 IS DISTINCT FROM crest_private.money_account_fee_source_sha(f,body->'economicFee',body->'feeEvidence',c.reason)
 OR(v.kind NOT IN('bank','wallet','cash') OR v.ownership_scope<>'mixed_personal')
 OR NOT v.active OR v.effective_from>f.actual_on OR v.id IS DISTINCT FROM(SELECT dated.id FROM crest.money_channel_versions dated WHERE dated.business_id=business AND dated.channel_id=v.channel_id AND dated.effective_from<=f.actual_on ORDER BY dated.effective_from DESC,dated.version DESC LIMIT 1)
 OR NOT EXISTS(SELECT FROM crest.accounts a WHERE(a.business_id,a.id,a.control_kind,a.account_type,a.normal_side,a.report_role)=(business,v.account_id,'owner_custody','asset','debit','owner_custody'))
 OR NOT crest_private.opening_channel_approved(v,f.actual_on,e.time_zone)
 OR m.id IS DISTINCT FROM crest_private.transfer_report_mapping(business,'fee',f.actual_on) OR m.account_id=v.account_id
 OR(x.provider_namespace,x.external_account_id,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,'exact_case_v1',f.actual_on,-f.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(f.operation_id,f.created_by,o.recovery_epoch)
 OR o.schema_version<>1 OR o.command_type<>'finance.owner.custody_fee.record' OR o.actor_id<>f.created_by OR o.state<>'committed' OR o.result_schema_version<>2 OR o.result IS DISTINCT FROM receipt
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_fee.record',1,business,f.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR movement IS NULL OR(SELECT count(*) FROM crest.owner_custody_movements WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(SELECT FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 OR NOT EXISTS(SELECT FROM crest.owner_custody_movements cm WHERE(cm.business_id,cm.id,cm.event_id,cm.channel_id,cm.channel_version_id,cm.owner_actor_id,cm.account_id,cm.evidence_id,cm.cents,cm.cause,cm.flow,cm.direction)=(business,movement,event,v.channel_id,v.id,v.owner_actor_id,v.account_id,x.id,f.cents,'fee','external','decrease'))
 OR(SELECT coalesce(sum(cs.cents::numeric),0) FROM crest.owner_custody_consumptions cs WHERE(cs.business_id,cs.movement_id)=(business,movement))<>f.cents
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,f.operation_id,f.created_by) AND a.entity_kind='money_account_fees' AND a.entity_id=f.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_SOURCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND f.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND e.reopened_generation IS NOT DISTINCT FROM nullif(e.period_generation,0) AND(e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id,k.generation,k.state)=(p.business_id,p.id,e.period_generation,'reopened'))))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_PERIOD_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,custody_movement_id,money_account_fee_id) AS(
 SELECT v.account_id,'money_account_fee_custody'::text,0::bigint,f.cents,NULL::uuid,movement,f.id
 UNION ALL SELECT m.account_id,'money_account_fee_expense',f.cents,0,m.id,NULL,f.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,custody_movement_id,money_account_fee_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.id,l.entry_id,l.account_id)=(business,c.journal_line_id,journal,m.account_id) AND l.purpose='money_account_fee_expense')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_JOURNAL_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_ranges(business);
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_money_account_fee_history(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.check_owner_custody_fee_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved record;decision jsonb;
BEGIN
 SELECT o.id,o.business_id,o.operation_id,o.actor_id,o.command_type,o.schema_version,o.recovery_epoch,o.payload_hash,o.state,o.result_schema_version,o.result INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.owner.custody_fee.retire' THEN RETURN NULL;END IF;
 decision:=saved.result;
 IF saved.state<>'committed' OR saved.schema_version<>1 OR saved.result_schema_version<>1
 OR decision->>'originalEpoch' IS NULL OR decision->>'feeId' IS NULL OR decision->>'componentId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'feeId',(decision->>'feeId')::uuid,'componentId',(decision->>'componentId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR crest_private.owner_custody_fee_ids_retired(saved.business_id,(decision->>'feeId')::uuid,(decision->>'componentId')::uuid,saved.operation_id)
 OR EXISTS(SELECT FROM crest.money_account_fees l WHERE l.business_id=saved.business_id AND(l.operation_id=saved.operation_id OR l.id=(decision->>'feeId')::uuid OR l.fee_component_id=(decision->>'componentId')::uuid))
 OR EXISTS(SELECT FROM crest.fee_components c WHERE(c.business_id,c.operation_id)=(saved.business_id,saved.operation_id))
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id) AND a.id::text=decision->>'auditEventId' AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL
  AND char_length(a.reason)>=1 AND char_length(a.reason)<=1000 AND a.reason=btrim(a.reason) AND a.reason!~'[[:cntrl:]]'
  AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision)
  AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_fee.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_owner_custody_fee_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_custody_fee_retirement() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_custody_fee_retirement_verify AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.owner.custody_fee.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.check_owner_custody_fee_retirement();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_owner_custody_fee(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE auth jsonb;digest text;claimed uuid;saved crest_private.operations;key text;fee jsonb;cents bigint;on_date date;v crest.money_channel_versions;m crest.account_mapping_versions;f crest.money_account_fees;period record;evidence uuid;group_id uuid;event_id uuid;journal uuid;movement uuid;line uuid;source_sha text;receipt jsonb;selected_slices jsonb;
BEGIN
 selected_slices:=crest_private.owner_custody_fee_slices(body->'selectedSlices');
 body:=jsonb_set(body,'{selectedSlices}',selected_slices);
 IF body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>80000 OR operation IS NULL
 OR NOT(body ?& ARRAY['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason','selectedSlices']) OR(body-ARRAY['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason','selectedSlices'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'reason',1000) OR NOT crest_private.business_transfer_identity_valid(body->'debitEvidence')
 OR jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string' OR(body->>'actualOn')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;
 FOREACH key IN ARRAY ARRAY['feeId','componentId','channelId'] LOOP IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;END LOOP;
 FOREACH key IN ARRAY ARRAY['cents','channelVersion'] LOOP IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[1-9][0-9]{0,18}$' OR(body->>key)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;END LOOP;
 fee:=body->'economicFee';
 IF jsonb_typeof(fee) IS DISTINCT FROM 'object' OR NOT(fee ?& ARRAY['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule']) OR(fee-ARRAY['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule'])<>'{}'::jsonb
 OR fee->>'businessId' IS DISTINCT FROM business::text OR jsonb_typeof(fee->'providerNamespace') IS DISTINCT FROM 'string' OR(fee->>'providerNamespace')!~'^[a-z][a-z0-9_-]{0,63}$'
 OR jsonb_typeof(fee->'externalAccountId') IS DISTINCT FROM 'string' OR(fee->>'externalAccountId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR jsonb_typeof(fee->'namespace') IS DISTINCT FROM 'string' OR(fee->>'namespace')!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' OR NOT crest_private.business_transfer_text(fee->'id',200) OR fee->>'normalizationRule' IS DISTINCT FROM 'exact_case_v1'
 OR jsonb_typeof(body->'feeEvidence') IS DISTINCT FROM 'object' OR NOT(body->'feeEvidence' ?& ARRAY['reference','sha256']) OR((body->'feeEvidence')-ARRAY['reference','sha256'])<>'{}'::jsonb OR NOT crest_private.business_transfer_text(body->'feeEvidence'->'reference',200)
 OR jsonb_typeof(body->'feeEvidence'->'sha256') IS DISTINCT FROM 'string' OR(body->'feeEvidence'->>'sha256')!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_fee.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.owner.custody_fee.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.owner.custody_fee.record' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF crest_private.owner_custody_fee_ids_retired(business,(body->>'feeId')::uuid,(body->>'componentId')::uuid,NULL) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_FEE_IDS_RETIRED';END IF;
 on_date:=(body->>'actualOn')::date;cents:=(body->>'cents')::bigint;
 IF on_date<DATE '1900-01-01' OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=business AND id=crest_private.owner_custody_receipt_channel(business,(body->>'channelId')::uuid,on_date,auth->>'timezone');
 IF v.id IS NULL OR v.version IS DISTINCT FROM(body->>'channelVersion')::bigint OR v.kind NOT IN('bank','wallet','cash') OR v.ownership_scope<>'mixed_personal' OR(v.provider_namespace,v.account_id::text) IS DISTINCT FROM(fee->>'providerNamespace',fee->>'externalAccountId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_CHANNEL_REQUIRED';END IF;
 SELECT * INTO m FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'fee',on_date);
 IF m.id IS NULL OR m.account_id=v.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_MAPPING_REQUIRED';END IF;
 IF(SELECT sum((part->>'cents')::numeric) FROM jsonb_array_elements(selected_slices) part)<>cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_FEE_EXACT_FUNDING_REQUIRED';END IF;
 IF crest_private.has_unattributed_embedded_fees(business) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_EXISTING_IDENTITIES_REQUIRED';END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(business,v.provider_namespace,v.account_id,body->'debitEvidence'->>'namespace',body->'debitEvidence'->>'id',body->'debitEvidence'->>'rawReference','exact_case_v1',on_date,-cents,'USD') RETURNING id INTO evidence;
 INSERT INTO crest.money_account_fees(id,business_id,actual_on,channel_version_id,fee_mapping_id,cents,debit_evidence_id,fee_component_id,debit_confirmation,operation_id,created_by) VALUES((body->>'feeId')::uuid,business,on_date,v.id,m.id,cents,evidence,(body->>'componentId')::uuid,body->'debitEvidence'->>'confirmation',operation,actor) RETURNING * INTO f;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,money_account_fee_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(business,group_id,1,f.id,period.period_id,period.generation,on_date,auth->>'timezone','P20',1) RETURNING id INTO event_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id) VALUES(business,event_id,v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease','fee','external',cents,evidence) RETURNING id INTO movement;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents) SELECT business,movement,(part->>'lotId')::uuid,(part->>'offsetCents')::bigint,(part->>'cents')::bigint FROM jsonb_array_elements(selected_slices) part;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,custody_movement_id,money_account_fee_id) VALUES(business,journal,v.account_id,'money_account_fee_custody',0,cents,movement,f.id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_account_fee_id) VALUES(business,journal,m.account_id,'money_account_fee_expense',cents,0,m.id,f.id) RETURNING id INTO line;
 source_sha:=crest_private.money_account_fee_source_sha(f,fee,body->'feeEvidence',body->>'reason');
 INSERT INTO crest.fee_components(id,business_id,event_id,journal_line_id,cents,mode,provider_namespace,economic_account_id,id_namespace,external_id,normalization_rule,source_sha256,evidence_reference,evidence_sha256,reason,operation_id,created_by) VALUES(f.fee_component_id,business,event_id,line,cents,'standalone',v.provider_namespace,v.account_id,fee->>'namespace',fee->>'id','exact_case_v1',source_sha,body->'feeEvidence'->>'reference',body->'feeEvidence'->>'sha256',body->>'reason',operation,actor);
 receipt:=crest_private.owner_custody_fee_receipt(f);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'money_account_fees',f.id,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=2,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_owner_custody_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_owner_custody_fee_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,fee uuid,component uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;l crest.money_account_fees;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR fee IS NULL OR component IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF saved.command_type='finance.owner.custody_fee.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'feeId',saved.result->>'componentId') IS DISTINCT FROM(original_epoch::text,fee::text,component::text) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','retired','receipt',saved.result);END IF;
 ELSIF saved.command_type<>'finance.owner.custody_fee.record' OR saved.recovery_epoch<>original_epoch THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSE
  SELECT * INTO l FROM crest.money_account_fees WHERE(business_id,id,fee_component_id,operation_id,created_by)=(business,fee,component,operation,actor);
  IF l.id IS NULL OR saved.result IS DISTINCT FROM crest_private.owner_custody_fee_receipt(l) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','committed','receipt',saved.result);END IF;
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN result;
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_custody_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_owner_custody_fee_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,fee uuid,component uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid;event_id uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR fee IS NULL OR component IS NULL OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_ORIGINAL_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 PERFORM ctl.id FROM crest_private.finance_controls ctl WHERE ctl.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 IF crest_private.owner_custody_fee_ids_retired(business,fee,component,operation) OR EXISTS(SELECT FROM crest.money_account_fees f WHERE f.business_id=business AND f.operation_id<>operation AND(f.id=fee OR f.fee_component_id=component)) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'feeId',fee,'componentId',component,'auditEventId',event_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_fee.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.owner.custody_fee.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_commands.lookup_fictional_owner_custody_fee_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_custody_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $baseline$ DECLARE pin jsonb;p oid;definition text;changed text;BEGIN
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"signature":"crest_private.verify_money_account_fee(uuid,uuid)","sha256":"8515c039ee814f2f60d357d652198c13a9a405faa99b1d0784605df79ed7b1c4"},{"signature":"crest_private.verify_money_account_fee_history(uuid,uuid)","sha256":"62a6b29b46b9417ac9f89b53bb5526b39cd940d0ca2968424ddc78ed318791dd"},{"signature":"crest_private.verify_owner_custody_sources(uuid)","sha256":"8d3bbeec8eee7c3a726614180d5016d29e685217ad18468d5ffda3e3398211a9"}]'::jsonb) LOOP
  p:=to_regprocedure(pin->>'signature');
  IF p IS NULL OR NOT EXISTS(SELECT FROM pg_proc WHERE oid=p AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=pin->>'sha256') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_ROUTINE_BASELINE_REQUIRED',CONSTRAINT=pin->>'signature';END IF;
 END LOOP;
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"signature":"crest_private.verify_money_account_fee(uuid,uuid)","target":"verify_owner_custody_money_account_fee"},{"signature":"crest_private.verify_money_account_fee_history(uuid,uuid)","target":"verify_owner_custody_money_account_fee_history"}]'::jsonb) LOOP
  SELECT replace(pg_get_functiondef(to_regprocedure(pin->>'signature')),E'\r\n',E'\n') INTO definition;
  changed:=replace(definition,E'BEGIN\n SELECT * INTO STRICT e',E'BEGIN\n IF EXISTS(SELECT FROM crest.financial_events event_source JOIN crest.money_account_fees fee_source ON(fee_source.business_id,fee_source.id)=(event_source.business_id,event_source.money_account_fee_id) JOIN crest.money_channel_versions channel_source ON(channel_source.business_id,channel_source.id)=(fee_source.business_id,fee_source.channel_version_id) WHERE(event_source.business_id,event_source.id)=(business,event) AND channel_source.ownership_scope=''mixed_personal'') THEN PERFORM crest_private.'||(pin->>'target')||E'(business,event);RETURN;END IF;\n SELECT * INTO STRICT e');
  IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_DISPATCH_BASELINE_REQUIRED';END IF;EXECUTE changed;
 END LOOP;
 SELECT replace(pg_get_functiondef('crest_private.verify_owner_custody_sources(uuid)'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,'''capital_return_reversal'',''contribution'')','''capital_return_reversal'',''contribution'',''fee'')');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_SOURCE_BASELINE_REQUIRED';END IF;
 definition:=changed;
 changed:=replace(definition,'PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP;','PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP; FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''fee'' LOOP PERFORM crest_private.verify_owner_custody_money_account_fee_history(business,receipt_event);END LOOP;');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_SOURCE_BASELINE_REQUIRED';END IF;EXECUTE changed;
END $baseline$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
