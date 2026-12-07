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

RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY owner_mixed_fee_retire_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.owner.mixed_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_mixed_fee_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.owner.mixed_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_mixed_fee_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.owner.mixed_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.owner.mixed_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY owner_mixed_fee_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id AND o.id=audit_events.entity_id AND o.command_type='finance.owner.mixed_fee.retire' AND o.state='pending'));
CREATE POLICY owner_mixed_fee_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.mixed_fee.retire');
CREATE POLICY owner_mixed_fee_retire_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.id=audit_events.entity_id AND o.command_type='finance.owner.mixed_fee.retire'));

-- Separate unregistered extension after the frozen custody-only161 core.
-- Normal160 export/recovery and application admission remain closed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_funding_splits ALTER COLUMN posted_expense_id DROP NOT NULL;
ALTER TABLE crest.owner_funding_splits ADD COLUMN money_account_fee_id uuid;
ALTER TABLE crest.owner_funding_splits ADD CONSTRAINT owner_funding_typed_source CHECK(num_nonnulls(posted_expense_id,money_account_fee_id)=1);
ALTER TABLE crest.owner_funding_splits ADD CONSTRAINT owner_funding_fee_fk FOREIGN KEY(business_id,money_account_fee_id) REFERENCES crest.money_account_fees(business_id,id);
ALTER TABLE crest.owner_funding_splits ADD CONSTRAINT owner_funding_fee_unique UNIQUE(business_id,money_account_fee_id);
DO $typed$ DECLARE expression text;other_ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF strpos(expression,'money_account_fee_custody')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_TYPED_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO other_ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%_id' AND attname NOT IN('business_id','entry_id','account_id','money_account_fee_id','fixed_mapping_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(purpose=''money_account_fee_personal'' AND money_account_fee_id IS NOT NULL AND fixed_mapping_id IS NOT NULL AND debit_cents=0 AND credit_cents>0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,other_ids);
END $typed$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['money_account_fees','fee_components','external_money_evidence','financial_events','atomic_finance_groups','journal_entries','journal_lines','owner_custody_movements','owner_custody_consumptions','owner_funding_splits','owner_contribution_lots','owner_obligations'] LOOP
  EXECUTE format('CREATE POLICY owner_mixed_fee_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.mixed_fee.record'' AND o.schema_version=1 AND o.state=''pending''))',relation);
 END LOOP;
END $policies$;
CREATE POLICY owner_mixed_fee_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.mixed_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_mixed_fee_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.mixed_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_mixed_fee_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.mixed_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.mixed_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND schema_version=1 AND result_schema_version=3);
CREATE POLICY owner_mixed_fee_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.mixed_fee.record');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_mixed_fee_slices(selected jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
BEGIN IF selected='[]'::jsonb THEN RETURN selected;END IF;RETURN crest_private.owner_custody_fee_slices(selected);END $slices$;
CREATE FUNCTION crest_private.owner_mixed_fee_personal(funding jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $personal$
BEGIN
 IF jsonb_typeof(funding) IS DISTINCT FROM 'object' OR NOT funding?&ARRAY['kind','cents','mappingId','confirmed','evidence','reason'] OR funding-ARRAY['kind','cents','mappingId','confirmed','evidence','reason']<>'{}'::jsonb
 OR jsonb_typeof(funding->'kind') IS DISTINCT FROM 'string' OR funding->>'kind' NOT IN('contribution','reimbursement_due') OR funding->'confirmed' IS DISTINCT FROM 'true'::jsonb
 OR jsonb_typeof(funding->'cents') IS DISTINCT FROM 'string' OR funding->>'cents'!~'^[1-9][0-9]{0,18}$'
 OR jsonb_typeof(funding->'mappingId') IS DISTINCT FROM 'string' OR funding->>'mappingId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR crest_private.business_transfer_text(funding->'reason',1000) IS NOT TRUE
 OR jsonb_typeof(funding->'evidence') IS DISTINCT FROM 'object' OR NOT(funding->'evidence')?&ARRAY['reference','sha256'] OR(funding->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb
 OR crest_private.business_transfer_text(funding->'evidence'->'reference',1000) IS NOT TRUE OR jsonb_typeof(funding->'evidence'->'sha256') IS DISTINCT FROM 'string' OR funding->'evidence'->>'sha256'!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_PERSONAL_FUNDING_REVIEW_REQUIRED';END IF;
 IF(funding->>'cents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_PERSONAL_FUNDING_REVIEW_REQUIRED';END IF;
 RETURN funding;
END $personal$;
CREATE FUNCTION crest_private.owner_mixed_fee_ids_retired(business uuid,fee uuid,component uuid,ignored_operation uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
 SELECT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id IS DISTINCT FROM ignored_operation AND o.command_type IN('finance.owner.custody_fee.retire','finance.owner.mixed_fee.retire','finance.money_account_fee.retire') AND o.state='committed' AND(o.result->>'feeId'=fee::text OR o.result->>'componentId'=component::text))
$retired$;
CREATE FUNCTION crest_private.owner_mixed_fee_body(fee crest.money_account_fees) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $body$
 SELECT crest_private.owner_custody_fee_body(fee)||jsonb_build_object('personalFunding',jsonb_build_object('kind',s.personal_kind,'cents',s.personal_cents::text,'mappingId',s.mapping_id,'confirmed',true,'evidence',s.evidence,'reason',s.reason))
 FROM crest.owner_funding_splits s WHERE(s.business_id,s.money_account_fee_id)=(fee.business_id,fee.id)
$body$;
CREATE FUNCTION crest_private.owner_mixed_fee_receipt(fee crest.money_account_fees) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT crest_private.money_account_fee_receipt(fee)||jsonb_build_object('schemaVersion',3,'custody',jsonb_build_object('movementId',m.id,'cents',s.custody_cents::text,'selectedSlices',crest_private.owner_mixed_fee_body(fee)->'selectedSlices'),
 'personalFunding',(crest_private.owner_mixed_fee_body(fee)->'personalFunding')||jsonb_build_object('splitId',s.id,'ownerId',s.owner_actor_id,'accountId',s.account_id,'originId',CASE WHEN s.personal_kind='contribution' THEN(SELECT l.id FROM crest.owner_contribution_lots l WHERE(l.business_id,l.source_funding_split_id)=(s.business_id,s.id)) ELSE(SELECT l.id FROM crest.owner_obligations l WHERE(l.business_id,l.source_funding_split_id)=(s.business_id,s.id)) END))
 FROM crest.owner_funding_splits s LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(s.business_id,s.event_id) WHERE(s.business_id,s.money_account_fee_id)=(fee.business_id,fee.id)
$receipt$;
REVOKE ALL ON FUNCTION crest_private.owner_mixed_fee_slices(jsonb),crest_private.owner_mixed_fee_personal(jsonb),crest_private.owner_mixed_fee_ids_retired(uuid,uuid,uuid,uuid),crest_private.owner_mixed_fee_body(crest.money_account_fees),crest_private.owner_mixed_fee_receipt(crest.money_account_fees) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_mixed_fee_slices(jsonb),crest_private.owner_mixed_fee_personal(jsonb),crest_private.owner_mixed_fee_ids_retired(uuid,uuid,uuid,uuid),crest_private.owner_mixed_fee_receipt(crest.money_account_fees) TO crest_finance_account_owner;

CREATE FUNCTION crest_private.verify_owner_mixed_money_account_fee(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events;f crest.money_account_fees;c crest.fee_components;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;g crest.atomic_finance_groups;o record;journal uuid;movement uuid;body jsonb;receipt jsonb;funding crest.owner_funding_splits;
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
 SELECT * INTO STRICT funding FROM crest.owner_funding_splits WHERE(business_id,event_id,money_account_fee_id)=(business,event,f.id);
 body:=crest_private.owner_mixed_fee_body(f);receipt:=crest_private.owner_mixed_fee_receipt(f);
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
 OR o.schema_version<>1 OR o.command_type<>'finance.owner.mixed_fee.record' OR o.actor_id<>f.created_by OR o.state<>'committed' OR o.result_schema_version<>3 OR o.result IS DISTINCT FROM receipt
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.owner.mixed_fee.record',1,business,f.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR funding.posted_expense_id IS NOT NULL OR funding.dedicated_cents<>0 OR funding.custody_cents::numeric+funding.personal_cents::numeric<>f.cents
 OR funding.owner_actor_id IS DISTINCT FROM v.owner_actor_id OR funding.account_id IN(v.account_id,m.account_id) OR funding.mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(business,CASE WHEN funding.personal_kind='contribution' THEN 'owner_contribution' ELSE 'due_owner' END,f.actual_on)
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions fm WHERE(fm.business_id,fm.id,fm.account_id)=(business,funding.mapping_id,funding.account_id))
 OR(SELECT count(*) FROM crest.owner_contribution_lots WHERE business_id=business AND event_id=event)<>(CASE WHEN funding.personal_kind='contribution' THEN 1 ELSE 0 END)
 OR(SELECT count(*) FROM crest.owner_obligations WHERE business_id=business AND event_id=event)<>(CASE WHEN funding.personal_kind='reimbursement_due' THEN 1 ELSE 0 END)
 OR(funding.personal_kind='contribution' AND NOT EXISTS(SELECT FROM crest.owner_contribution_lots l WHERE(l.business_id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_funding_split_id)=(business,event,funding.owner_actor_id,funding.account_id,funding.personal_cents,funding.id)))
 OR(funding.personal_kind='reimbursement_due' AND NOT EXISTS(SELECT FROM crest.owner_obligations l WHERE(l.business_id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_funding_split_id)=(business,event,funding.owner_actor_id,funding.account_id,funding.personal_cents,funding.id)))
 OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR(funding.custody_cents=0 AND movement IS NOT NULL) OR(funding.custody_cents>0 AND movement IS NULL) OR(SELECT count(*) FROM crest.owner_custody_movements WHERE(business_id,event_id)=(business,event))<>(CASE WHEN funding.custody_cents>0 THEN 1 ELSE 0 END) OR EXISTS(SELECT FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 OR(funding.custody_cents>0 AND NOT EXISTS(SELECT FROM crest.owner_custody_movements cm WHERE(cm.business_id,cm.id,cm.event_id,cm.channel_id,cm.channel_version_id,cm.owner_actor_id,cm.account_id,cm.evidence_id,cm.cents,cm.cause,cm.flow,cm.direction)=(business,movement,event,v.channel_id,v.id,v.owner_actor_id,v.account_id,x.id,funding.custody_cents,'fee','external','decrease')))
 OR(SELECT coalesce(sum(cs.cents::numeric),0) FROM crest.owner_custody_consumptions cs WHERE(cs.business_id,cs.movement_id)=(business,movement))<>funding.custody_cents
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,f.operation_id,f.created_by) AND a.entity_kind='money_account_fees' AND a.entity_id=f.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_SOURCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND f.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND crest_private.recorded_financial_period_valid(e.business_id,e.period_id,e.time_zone,e.effective_on,e.period_generation,e.reopened_generation))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_PERIOD_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,custody_movement_id,money_account_fee_id) AS(
 SELECT v.account_id,'money_account_fee_custody'::text,0::bigint,funding.custody_cents,NULL::uuid,movement,f.id WHERE funding.custody_cents>0
 UNION ALL SELECT funding.account_id,'money_account_fee_personal',0,funding.personal_cents,funding.mapping_id,NULL,f.id
 UNION ALL SELECT m.account_id,'money_account_fee_expense',f.cents,0,m.id,NULL,f.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,custody_movement_id,money_account_fee_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.id,l.entry_id,l.account_id)=(business,c.journal_line_id,journal,m.account_id) AND l.purpose='money_account_fee_expense')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_JOURNAL_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_ranges(business);
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_mixed_money_account_fee(uuid,uuid) FROM PUBLIC;

CREATE FUNCTION crest_private.verify_owner_mixed_money_account_fee_history(business uuid,event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE e crest.financial_events;f crest.money_account_fees;c crest.fee_components;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;g crest.atomic_finance_groups;o record;journal uuid;movement uuid;body jsonb;receipt jsonb;funding crest.owner_funding_splits;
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
 SELECT * INTO STRICT funding FROM crest.owner_funding_splits WHERE(business_id,event_id,money_account_fee_id)=(business,event,f.id);
 body:=crest_private.owner_mixed_fee_body(f);receipt:=crest_private.owner_mixed_fee_receipt(f);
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
 OR o.schema_version<>1 OR o.command_type<>'finance.owner.mixed_fee.record' OR o.actor_id<>f.created_by OR o.state<>'committed' OR o.result_schema_version<>3 OR o.result IS DISTINCT FROM receipt
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.owner.mixed_fee.record',1,business,f.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR funding.posted_expense_id IS NOT NULL OR funding.dedicated_cents<>0 OR funding.custody_cents::numeric+funding.personal_cents::numeric<>f.cents
 OR funding.owner_actor_id IS DISTINCT FROM v.owner_actor_id OR funding.account_id IN(v.account_id,m.account_id) OR NOT EXISTS(SELECT FROM crest.account_mapping_versions fm JOIN crest.accounts fa ON(fa.business_id,fa.id)=(fm.business_id,fm.account_id)
 WHERE(fm.business_id,fm.id,fm.account_id)=(business,funding.mapping_id,funding.account_id) AND fm.purpose=CASE WHEN funding.personal_kind='contribution' THEN 'owner_contribution' ELSE 'due_owner' END AND fm.effective_from<=f.actual_on
 AND fm.id=(SELECT dated.id FROM crest.account_mapping_versions dated WHERE dated.business_id=business AND dated.purpose=fm.purpose AND dated.effective_from<=f.actual_on ORDER BY dated.effective_from DESC LIMIT 1)
 AND crest_private.fixed_finance_mapping_matches(fm.purpose,fa))
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions fm WHERE(fm.business_id,fm.id,fm.account_id)=(business,funding.mapping_id,funding.account_id))
 OR(SELECT count(*) FROM crest.owner_contribution_lots WHERE business_id=business AND event_id=event)<>(CASE WHEN funding.personal_kind='contribution' THEN 1 ELSE 0 END)
 OR(SELECT count(*) FROM crest.owner_obligations WHERE business_id=business AND event_id=event)<>(CASE WHEN funding.personal_kind='reimbursement_due' THEN 1 ELSE 0 END)
 OR(funding.personal_kind='contribution' AND NOT EXISTS(SELECT FROM crest.owner_contribution_lots l WHERE(l.business_id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_funding_split_id)=(business,event,funding.owner_actor_id,funding.account_id,funding.personal_cents,funding.id)))
 OR(funding.personal_kind='reimbursement_due' AND NOT EXISTS(SELECT FROM crest.owner_obligations l WHERE(l.business_id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_funding_split_id)=(business,event,funding.owner_actor_id,funding.account_id,funding.personal_cents,funding.id)))
 OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR(funding.custody_cents=0 AND movement IS NOT NULL) OR(funding.custody_cents>0 AND movement IS NULL) OR(SELECT count(*) FROM crest.owner_custody_movements WHERE(business_id,event_id)=(business,event))<>(CASE WHEN funding.custody_cents>0 THEN 1 ELSE 0 END) OR EXISTS(SELECT FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 OR(funding.custody_cents>0 AND NOT EXISTS(SELECT FROM crest.owner_custody_movements cm WHERE(cm.business_id,cm.id,cm.event_id,cm.channel_id,cm.channel_version_id,cm.owner_actor_id,cm.account_id,cm.evidence_id,cm.cents,cm.cause,cm.flow,cm.direction)=(business,movement,event,v.channel_id,v.id,v.owner_actor_id,v.account_id,x.id,funding.custody_cents,'fee','external','decrease')))
 OR(SELECT coalesce(sum(cs.cents::numeric),0) FROM crest.owner_custody_consumptions cs WHERE(cs.business_id,cs.movement_id)=(business,movement))<>funding.custody_cents
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,f.operation_id,f.created_by) AND a.entity_kind='money_account_fees' AND a.entity_id=f.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_SOURCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND f.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND e.reopened_generation IS NOT DISTINCT FROM nullif(e.period_generation,0) AND(e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id,k.generation,k.state)=(p.business_id,p.id,e.period_generation,'reopened'))))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_PERIOD_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,custody_movement_id,money_account_fee_id) AS(
 SELECT v.account_id,'money_account_fee_custody'::text,0::bigint,funding.custody_cents,NULL::uuid,movement,f.id WHERE funding.custody_cents>0
 UNION ALL SELECT funding.account_id,'money_account_fee_personal',0,funding.personal_cents,funding.mapping_id,NULL,f.id
 UNION ALL SELECT m.account_id,'money_account_fee_expense',f.cents,0,m.id,NULL,f.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,custody_movement_id,money_account_fee_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.id,l.entry_id,l.account_id)=(business,c.journal_line_id,journal,m.account_id) AND l.purpose='money_account_fee_expense')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_JOURNAL_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_ranges(business);
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_mixed_money_account_fee_history(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.check_owner_mixed_fee_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved record;decision jsonb;
BEGIN
 SELECT o.id,o.business_id,o.operation_id,o.actor_id,o.command_type,o.schema_version,o.recovery_epoch,o.payload_hash,o.state,o.result_schema_version,o.result INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.owner.mixed_fee.retire' THEN RETURN NULL;END IF;
 decision:=saved.result;
 IF saved.state<>'committed' OR saved.schema_version<>1 OR saved.result_schema_version<>1
 OR decision->>'originalEpoch' IS NULL OR decision->>'feeId' IS NULL OR decision->>'componentId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'feeId',(decision->>'feeId')::uuid,'componentId',(decision->>'componentId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR crest_private.owner_mixed_fee_ids_retired(saved.business_id,(decision->>'feeId')::uuid,(decision->>'componentId')::uuid,saved.operation_id)
 OR EXISTS(SELECT FROM crest.money_account_fees l WHERE l.business_id=saved.business_id AND(l.operation_id=saved.operation_id OR l.id=(decision->>'feeId')::uuid OR l.fee_component_id=(decision->>'componentId')::uuid))
 OR EXISTS(SELECT FROM crest.fee_components c WHERE c.business_id=saved.business_id AND(c.operation_id=saved.operation_id OR c.id=(decision->>'componentId')::uuid))
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id) AND a.id::text=decision->>'auditEventId' AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL
  AND char_length(a.reason)>=1 AND char_length(a.reason)<=1000 AND a.reason=btrim(a.reason) AND a.reason!~'[[:cntrl:]]'
  AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision)
  AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.mixed_fee.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_owner_mixed_fee_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_mixed_fee_retirement() TO crest_schema_owner;
RESET ROLE;SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_mixed_fee_retirement_verify AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.owner.mixed_fee.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.check_owner_mixed_fee_retirement();
RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_owner_mixed_fee(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE auth jsonb;digest text;claimed uuid;saved crest_private.operations;key text;fee jsonb;cents bigint;on_date date;v crest.money_channel_versions;m crest.account_mapping_versions;f crest.money_account_fees;period record;evidence uuid;group_id uuid;event_id uuid;journal uuid;movement uuid;line uuid;source_sha text;receipt jsonb;selected_slices jsonb;personal_funding jsonb;custody_cents bigint;personal_cents bigint;funding_id uuid;origin_id uuid;owner_mapping crest.account_mapping_versions;
BEGIN
 personal_funding:=crest_private.owner_mixed_fee_personal(body->'personalFunding');
 personal_cents:=(personal_funding->>'cents')::bigint;
 selected_slices:=crest_private.owner_mixed_fee_slices(body->'selectedSlices');
 body:=jsonb_set(body,'{selectedSlices}',selected_slices);
 IF body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>80000 OR operation IS NULL
 OR NOT(body ?& ARRAY['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason','selectedSlices','personalFunding']) OR(body-ARRAY['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason','selectedSlices','personalFunding'])<>'{}'::jsonb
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
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.mixed_fee.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.owner.mixed_fee.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.owner.mixed_fee.record' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF crest_private.owner_mixed_fee_ids_retired(business,(body->>'feeId')::uuid,(body->>'componentId')::uuid,NULL) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_FEE_IDS_RETIRED';END IF;
 on_date:=(body->>'actualOn')::date;cents:=(body->>'cents')::bigint;
 IF on_date<DATE '1900-01-01' OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=business AND id=crest_private.owner_custody_receipt_channel(business,(body->>'channelId')::uuid,on_date,auth->>'timezone');
 IF v.id IS NULL OR v.version IS DISTINCT FROM(body->>'channelVersion')::bigint OR v.kind NOT IN('bank','wallet','cash') OR v.ownership_scope<>'mixed_personal' OR(v.provider_namespace,v.account_id::text) IS DISTINCT FROM(fee->>'providerNamespace',fee->>'externalAccountId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_CHANNEL_REQUIRED';END IF;
 SELECT * INTO m FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'fee',on_date);
 IF m.id IS NULL OR m.account_id=v.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_MAPPING_REQUIRED';END IF;
 SELECT coalesce(sum((part->>'cents')::numeric),0)::bigint INTO custody_cents FROM jsonb_array_elements(selected_slices) part;
 SELECT * INTO owner_mapping FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.owner_funding_mapping(business,CASE WHEN personal_funding->>'kind'='contribution' THEN 'owner_contribution' ELSE 'due_owner' END,on_date);
 IF owner_mapping.id IS NULL OR owner_mapping.id IS DISTINCT FROM(personal_funding->>'mappingId')::uuid OR owner_mapping.account_id IN(v.account_id,m.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_PERSONAL_FUNDING_MAPPING_REQUIRED';END IF;
 IF custody_cents::numeric+personal_cents::numeric<>cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_FEE_EXACT_FUNDING_REQUIRED';END IF;
 IF crest_private.has_unattributed_embedded_fees(business) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_EXISTING_IDENTITIES_REQUIRED';END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(business,v.provider_namespace,v.account_id,body->'debitEvidence'->>'namespace',body->'debitEvidence'->>'id',body->'debitEvidence'->>'rawReference','exact_case_v1',on_date,-cents,'USD') RETURNING id INTO evidence;
 INSERT INTO crest.money_account_fees(id,business_id,actual_on,channel_version_id,fee_mapping_id,cents,debit_evidence_id,fee_component_id,debit_confirmation,operation_id,created_by) VALUES((body->>'feeId')::uuid,business,on_date,v.id,m.id,cents,evidence,(body->>'componentId')::uuid,body->'debitEvidence'->>'confirmation',operation,actor) RETURNING * INTO f;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,money_account_fee_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(business,group_id,1,f.id,period.period_id,period.generation,on_date,auth->>'timezone','P20',1) RETURNING id INTO event_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.owner_funding_splits(business_id,event_id,money_account_fee_id,owner_actor_id,custody_cents,personal_cents,personal_kind,mapping_id,account_id,evidence,reason)
 VALUES(business,event_id,f.id,v.owner_actor_id,custody_cents,personal_cents,personal_funding->>'kind',owner_mapping.id,owner_mapping.account_id,personal_funding->'evidence',personal_funding->>'reason') RETURNING id INTO funding_id;
 IF personal_funding->>'kind'='contribution' THEN
 INSERT INTO crest.owner_contribution_lots(business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id) VALUES(business,event_id,v.owner_actor_id,owner_mapping.account_id,personal_cents,funding_id) RETURNING id INTO origin_id;
 ELSE
 INSERT INTO crest.owner_obligations(business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id) VALUES(business,event_id,v.owner_actor_id,owner_mapping.account_id,personal_cents,funding_id) RETURNING id INTO origin_id;
 END IF;
 IF custody_cents>0 THEN
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id) VALUES(business,event_id,v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease','fee','external',custody_cents,evidence) RETURNING id INTO movement;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents) SELECT business,movement,(part->>'lotId')::uuid,(part->>'offsetCents')::bigint,(part->>'cents')::bigint FROM jsonb_array_elements(selected_slices) part;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,custody_movement_id,money_account_fee_id) VALUES(business,journal,v.account_id,'money_account_fee_custody',0,custody_cents,movement,f.id);
 END IF;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_account_fee_id) VALUES(business,journal,owner_mapping.account_id,'money_account_fee_personal',0,personal_cents,owner_mapping.id,f.id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_account_fee_id) VALUES(business,journal,m.account_id,'money_account_fee_expense',cents,0,m.id,f.id) RETURNING id INTO line;
 source_sha:=crest_private.money_account_fee_source_sha(f,fee,body->'feeEvidence',body->>'reason');
 INSERT INTO crest.fee_components(id,business_id,event_id,journal_line_id,cents,mode,provider_namespace,economic_account_id,id_namespace,external_id,normalization_rule,source_sha256,evidence_reference,evidence_sha256,reason,operation_id,created_by) VALUES(f.fee_component_id,business,event_id,line,cents,'standalone',v.provider_namespace,v.account_id,fee->>'namespace',fee->>'id','exact_case_v1',source_sha,body->'feeEvidence'->>'reference',body->'feeEvidence'->>'sha256',body->>'reason',operation,actor);
 receipt:=crest_private.owner_mixed_fee_receipt(f);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'money_account_fees',f.id,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=3,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_owner_mixed_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_owner_mixed_fee_original(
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
 ELSIF saved.command_type='finance.owner.mixed_fee.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'feeId',saved.result->>'componentId') IS DISTINCT FROM(original_epoch::text,fee::text,component::text) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','retired','receipt',saved.result);END IF;
 ELSIF saved.command_type<>'finance.owner.mixed_fee.record' OR saved.recovery_epoch<>original_epoch THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSE
  SELECT * INTO l FROM crest.money_account_fees WHERE(business_id,id,fee_component_id,operation_id,created_by)=(business,fee,component,operation,actor);
  IF l.id IS NULL OR saved.result IS DISTINCT FROM crest_private.owner_mixed_fee_receipt(l) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','committed','receipt',saved.result);END IF;
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN result;
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_mixed_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_owner_mixed_fee_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,fee uuid,component uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid;event_id uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR fee IS NULL OR component IS NULL OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_ORIGINAL_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 PERFORM ctl.id FROM crest_private.finance_controls ctl WHERE ctl.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 IF crest_private.owner_mixed_fee_ids_retired(business,fee,component,operation) OR EXISTS(SELECT FROM crest.money_account_fees f WHERE f.business_id=business AND f.operation_id<>operation AND(f.id=fee OR f.fee_component_id=component)) OR EXISTS(SELECT FROM crest.fee_components c WHERE c.business_id=business AND c.id=component AND c.operation_id<>operation) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'feeId',fee,'componentId',component,'auditEventId',event_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.mixed_fee.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.owner.mixed_fee.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_commands.lookup_fictional_owner_mixed_fee_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_mixed_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE definition text;changed text;signature text;target text;BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_owner_funding_row()'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='637957c3aae5a693077502e3c39d37b567eb8441f2c0c8553292f9e4a5f183ba') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_FUNDING_BASELINE_REQUIRED';END IF;
 SELECT replace(pg_get_functiondef('crest_private.verify_owner_funding_row()'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,'BEGIN IF nullif(to_jsonb(NEW)',E'BEGIN IF EXISTS(SELECT FROM crest.owner_funding_splits s WHERE(s.business_id,s.event_id)=(NEW.business_id,NEW.event_id) AND s.money_account_fee_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_mixed_money_account_fee(NEW.business_id,NEW.event_id);RETURN NULL;END IF; IF nullif(to_jsonb(NEW)');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_FUNDING_DISPATCH_REQUIRED';END IF;EXECUTE changed;
 FOREACH signature IN ARRAY ARRAY['verify_owner_custody_money_account_fee','verify_owner_custody_money_account_fee_history'] LOOP
  target:=replace(signature,'owner_custody','owner_mixed');
  SELECT replace(pg_get_functiondef(('crest_private.'||signature||'(uuid,uuid)')::regprocedure),E'\r\n',E'\n') INTO definition;
  changed:=replace(definition,E'BEGIN\n SELECT * INTO STRICT e',E'BEGIN\n IF EXISTS(SELECT FROM crest.owner_funding_splits s WHERE(s.business_id,s.event_id)=(business,event) AND s.money_account_fee_id IS NOT NULL) THEN PERFORM crest_private.'||target||E'(business,event);RETURN;END IF;\n SELECT * INTO STRICT e');
  IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_DISPATCH_REQUIRED';END IF;EXECUTE changed;
 END LOOP;
END $dispatch$;
-- An entirely personal fee has neither bank nor custody movement. Its external
-- debit is still a real typed source, resolved through the fee and funding row.
DO $evidence$ DECLARE definition text;changed text;needle text:='IF source_event IS NULL THEN SELECT e.id INTO source_event FROM crest.financial_events e JOIN crest.posted_expenses p ON p.business_id=e.business_id AND p.id=e.posted_expense_id JOIN crest.owner_funding_splits f ON f.business_id=e.business_id AND f.event_id=e.id WHERE p.business_id=NEW.business_id AND p.evidence_id=NEW.id;END IF;';BEGIN
 SELECT replace(pg_get_functiondef(p.oid),E'\r\n',E'\n') INTO STRICT definition FROM pg_proc p WHERE p.oid='crest_private.verify_direct_receipt_rows()'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF length(definition)-length(replace(definition,needle,''))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_EVIDENCE_BASELINE_REQUIRED';END IF;
 changed:=replace(definition,needle,needle||' IF source_event IS NULL THEN SELECT e.id INTO source_event FROM crest.financial_events e JOIN crest.money_account_fees fee ON(fee.business_id,fee.id)=(e.business_id,e.money_account_fee_id) JOIN crest.owner_funding_splits s ON(s.business_id,s.event_id,s.money_account_fee_id)=(e.business_id,e.id,fee.id) WHERE(fee.business_id,fee.debit_evidence_id)=(NEW.business_id,NEW.id) AND e.template=''P20'';END IF;');
 EXECUTE changed;
END $evidence$;
-- Reserve absent standalone fee identities across all three funding commands.
-- Existing record paths cannot bypass a mixed-fee retirement by changing the
-- command kind. All normal finance writes already share the finance fence.
CREATE FUNCTION crest_private.check_owner_fee_reserved_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $reserved$
DECLARE fee uuid;component uuid;BEGIN
 IF TG_TABLE_NAME='money_account_fees' THEN fee:=NEW.id;component:=NEW.fee_component_id;ELSE component:=NEW.id;END IF;
 IF crest_private.owner_mixed_fee_ids_retired(NEW.business_id,fee,component,NULL) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FEE_IDS_RETIRED';END IF;
 RETURN NEW;
END $reserved$;
REVOKE ALL ON FUNCTION crest_private.check_owner_fee_reserved_identity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_fee_reserved_identity() TO crest_schema_owner;
RESET ROLE;SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_fee_reserved_identity BEFORE INSERT ON crest.money_account_fees FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_fee_reserved_identity();
CREATE TRIGGER owner_fee_component_reserved_identity BEFORE INSERT ON crest.fee_components FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_fee_reserved_identity();
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- Explicit fee-origin personal matching. Existing financial events are retained;
-- matching remains a nonposting allocation of original source cents.
RESET ROLE;GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;SET LOCAL ROLE crest_finance_integrity_owner;
DO $component$ DECLARE definition text;changed text;needle text:=E' ELSIF requested_kind=''receipt_gross'' THEN';BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.owner_external_match_component(uuid,text,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='1c0213b9e774520fcfc1edf8b78aa826083d8a92f901e72fa75f7070d671fb85') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_MATCH_COMPONENT_BASELINE_REQUIRED';END IF;
 SELECT replace(pg_get_functiondef('crest_private.owner_external_match_component(uuid,text,uuid)'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,needle,$new$
  IF result IS NULL THEN
   SELECT jsonb_build_object('id',s.id,'eventId',e.id,'channelId',v.channel_id,'ownerId',s.owner_actor_id,'accountId',v.account_id,'effectiveOn',e.effective_on,'signedCents',(-s.personal_cents)::text,'fundingElection',s.personal_kind,'evidenceId',fee.debit_evidence_id)
   INTO result FROM crest.owner_funding_splits s JOIN crest.financial_events e ON(e.business_id,e.id,e.money_account_fee_id)=(s.business_id,s.event_id,s.money_account_fee_id)
   JOIN crest.money_account_fees fee ON(fee.business_id,fee.id)=(s.business_id,s.money_account_fee_id)
   JOIN crest.money_channel_versions v ON(v.business_id,v.id,v.owner_actor_id)=(fee.business_id,fee.channel_version_id,s.owner_actor_id)
   JOIN crest_private.operations o ON(o.business_id,o.operation_id)=(fee.business_id,fee.operation_id)
   WHERE(s.business_id,s.id)=(requested_business,component) AND s.posted_expense_id IS NULL AND e.template='P20' AND e.effective_on=fee.actual_on AND v.ownership_scope='mixed_personal'
    AND s.personal_kind IN('contribution','reimbursement_due') AND s.personal_cents>0 AND s.custody_cents::numeric+s.personal_cents::numeric=fee.cents AND s.dedicated_cents=0
    AND o.command_type='finance.owner.mixed_fee.record' AND o.state='committed' AND o.schema_version=1 AND o.result_schema_version=3;
  END IF;
 ELSIF requested_kind='receipt_gross' THEN$new$);
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_MATCH_COMPONENT_DISPATCH_REQUIRED';END IF;EXECUTE changed;
END $component$;
DO $workspace$ DECLARE definition text;changed text;needle text:=E'   SELECT ''receipt_gross'',p.id FROM crest.payments p';BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.owner_external_match_workspace_data(uuid,uuid,date,date)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='30d2a698471ed0ec39661eb09f1cdc96e502d75b72317084b98582c43f9cb1e2') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_MATCH_WORKSPACE_BASELINE_REQUIRED';END IF;
 SELECT replace(pg_get_functiondef('crest_private.owner_external_match_workspace_data(uuid,uuid,date,date)'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,needle,$new$   SELECT 'personal_funding',s.id FROM crest.owner_funding_splits s
    JOIN crest.money_account_fees fee ON(fee.business_id,fee.id)=(s.business_id,s.money_account_fee_id)
    JOIN crest.money_channel_versions channel ON(channel.business_id,channel.id)=(fee.business_id,fee.channel_version_id)
    JOIN crest.financial_events e ON(e.business_id,e.id,e.money_account_fee_id)=(s.business_id,s.event_id,fee.id)
    WHERE s.business_id=requested_business AND s.posted_expense_id IS NULL AND channel.channel_id=root.channel_id AND e.template='P20' AND e.effective_on BETWEEN from_on AND through_on
   UNION ALL
   SELECT 'receipt_gross',p.id FROM crest.payments p$new$);
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_MATCH_WORKSPACE_DISPATCH_REQUIRED';END IF;EXECUTE changed;
END $workspace$;
DO $directory$ DECLARE definition text;changed text;BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.owner_money_directory_v2(uuid,text,date,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='78aaa057bbcfed19b23a55ef584fc6f6327fa558ab5572eb98468c60c8db61c6') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_DIRECTORY_BASELINE_REQUIRED';END IF;
 SELECT replace(pg_get_functiondef('crest_private.owner_money_directory_v2(uuid,text,date,uuid)'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,'WHEN c.source_correction_id IS NULL THEN ''owner_paid_expense''','WHEN c.source_correction_id IS NULL THEN CASE WHEN EXISTS(SELECT FROM crest.owner_funding_splits fs WHERE(fs.business_id,fs.id)=(c.business_id,c.source_funding_split_id) AND fs.money_account_fee_id IS NOT NULL) THEN ''owner_paid_fee'' ELSE ''owner_paid_expense'' END');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_CONTRIBUTION_LABEL_REQUIRED';END IF;definition:=changed;
 changed:=replace(definition,'WHEN o.source_correction_id IS NOT NULL THEN ''funding_correction'' ELSE ''owner_paid_expense'' END','WHEN o.source_correction_id IS NOT NULL THEN ''funding_correction'' WHEN EXISTS(SELECT FROM crest.owner_funding_splits fs WHERE(fs.business_id,fs.id)=(o.business_id,o.source_funding_split_id) AND fs.money_account_fee_id IS NOT NULL) THEN ''owner_paid_fee'' ELSE ''owner_paid_expense'' END');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_OBLIGATION_LABEL_REQUIRED';END IF;EXECUTE changed;
END $directory$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(money_account_fee_id) ON crest.owner_funding_splits TO crest_business_source_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v19() RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.owner_funding_splits' THEN fields||ARRAY['money_account_fee_id'] ELSE fields END,business_column FROM crest_private.business_source_dictionary_v18()
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v19() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v19() TO crest_business_source_owner;
CREATE FUNCTION crest_commands.business_source_page_v19(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v19() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-mixed-fee-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_funding_splits','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
 SELECT array_agg(a.attname::text ORDER BY k.position) INTO pk FROM pg_index i
  CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
  JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number WHERE i.indrelid=source_oid AND i.indisprimary;
 IF pk IS NULL OR cardinality(pk)>16 OR after_key IS NOT NULL AND cardinality(after_key)<>cardinality(pk)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
  THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
  ELSE format('t.%I::text',field) END),',' ORDER BY position),
  jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
  FROM unnest(d.fields) WITH ORDINALITY f(field,position) JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field;
 SELECT 'ARRAY['||string_agg(format('t.%I::text',field),',' ORDER BY position)||']::text[]' INTO key_sql FROM unnest(pk) WITH ORDINALITY f(field,position);
 EXECUTE format('SELECT coalesce(jsonb_agg(value ORDER BY key COLLATE "C"),''[]''::jsonb),coalesce(jsonb_agg(to_jsonb(key) ORDER BY key COLLATE "C"),''[]''::jsonb) FROM (SELECT %s AS key,jsonb_build_object(%s) AS value FROM %s t WHERE t.%I=$1 AND ($2::text[] IS NULL OR (%s COLLATE "C")>($2::text[] COLLATE "C")) ORDER BY %s COLLATE "C" LIMIT $3) bounded',key_sql,projection,source_oid::regclass,d.business_column,key_sql,key_sql)
  INTO data,keys USING requested_business,after_key,page_size+1;
 IF jsonb_array_length(data)>page_size THEN data:=data-page_size;next_cursor:=keys->(page_size-1); END IF;
 IF octet_length(data::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;ALTER FUNCTION crest_commands.business_source_page_v19(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v19(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

-- Intended161 permissions and authenticated original outcome reads. This is
-- source-only until migration/source-format/runtime adoption is complete.
RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $lookups$ DECLARE pin jsonb;signature text;definition text;changed text;needle text:='PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,''finance.post'',true);';BEGIN
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"name":"lookup_fictional_money_account_fee_original","sha256":"0cfce6649160335dcd632c3fdd544bd32f86a933aaefcf2f62c1ab3a542ad87f"},{"name":"lookup_fictional_owner_custody_fee_original","sha256":"03337737593ee488b7879a42af71193a4c8f15da5eb162cfe675f711be52cbaa"},{"name":"lookup_fictional_owner_mixed_fee_original","sha256":"c216d1dea899fb95241059b507d4616209278cc4ce9d8e96733f9028d3d7e325"}]'::jsonb) LOOP
  signature:='crest_commands.'||(pin->>'name')||'(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid)';
  IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=pin->>'sha256') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FEE161_LOOKUP_BASELINE_REQUIRED';END IF;
  SELECT replace(pg_get_functiondef(signature::regprocedure),E'\r\n',E'\n') INTO definition;
  IF length(definition)-length(replace(definition,needle,''))<>2*length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FEE161_LOOKUP_FENCE_BASELINE_REQUIRED';END IF;
  changed:=replace(definition,needle,'PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);');
  changed:=replace(changed,' SELECT * INTO saved FROM crest_private.operations o',E' IF NOT EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=business AND active_epoch=review_epoch) THEN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''OWNER_FEE_CURRENT_REVIEW_REQUIRED'';END IF;\n SELECT * INTO saved FROM crest_private.operations o');
  IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FEE161_LOOKUP_DISPATCH_REQUIRED';END IF;EXECUTE changed;
 END LOOP;
END $lookups$;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_owner_custody_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.record_fictional_owner_mixed_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_custody_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid),crest_commands.lookup_fictional_owner_mixed_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_custody_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text),crest_commands.retire_fictional_owner_mixed_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v19(uuid,text,text,text[],integer) TO crest_export;

RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v161(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>161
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
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v33','sourceSchemaVersion',source_version,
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
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v161(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v161(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;
