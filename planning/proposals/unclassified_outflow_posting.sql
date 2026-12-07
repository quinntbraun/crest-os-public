-- Held P33 construction. No runtime grant, registration or release admission.
RESET ROLE;
DO $empty$ BEGIN
 IF EXISTS(SELECT FROM crest.unclassified_money_items) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_EMPTY_BASE_REQUIRED';END IF;
END $empty$;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.unclassified_money_items ADD COLUMN request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072);
ALTER TABLE crest.unclassified_money_items ADD COLUMN review_context jsonb NOT NULL CHECK(jsonb_typeof(review_context)='object' AND octet_length(review_context::text)<=131072);
ALTER TABLE crest.financial_events ADD COLUMN unclassified_money_item_id uuid;
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,unclassified_money_item_id);
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,unclassified_money_item_id) REFERENCES crest.unclassified_money_items(business_id,id);
ALTER TABLE crest.journal_lines ADD COLUMN unclassified_money_item_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,unclassified_money_item_id) REFERENCES crest.unclassified_money_items(business_id,id);
ALTER TABLE crest.money_movements ADD COLUMN unclassified_money_item_id uuid;
ALTER TABLE crest.money_movements ADD FOREIGN KEY(business_id,unclassified_money_item_id) REFERENCES crest.unclassified_money_items(business_id,id);
DO $checks$ DECLARE expression text;digest text;other_ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF digest<>'fcf501ade5e5f27d76fe4f792e44650a6b572b976bafa43612118550a261a6e2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_EVENT_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO other_ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id','unclassified_money_item_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((unclassified_money_item_id IS NULL AND (%s)) OR(unclassified_money_item_id IS NOT NULL AND (template=''P33'' AND template_version=1 AND event_sequence=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,other_ids);
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'a471a357668de6a8a1245a5c755e5867b69860d4ee8fa553419984920ef13ded' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_JOURNAL_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO other_ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','unclassified_money_item_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((unclassified_money_item_id IS NULL AND (%s)) OR(unclassified_money_item_id IS NOT NULL AND (num_nonnulls(%s)=0 AND ((purpose=''unclassified_outflow_clearing'' AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL AND debit_cents>0 AND credit_cents=0) OR(purpose=''unclassified_outflow_money'' AND fixed_mapping_id IS NULL AND money_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0))) IS TRUE))',expression,other_ids);
END $checks$;
GRANT SELECT,INSERT ON crest.unclassified_money_items TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.business_transfer_text(jsonb,integer) TO crest_finance_integrity_owner;
CREATE POLICY unclassified_outflow_read ON crest.unclassified_money_items FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_money_items','external_money_evidence','money_movements','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY unclassified_outflow_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.record'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY unclassified_outflow_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_outflow_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.record' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_outflow_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.record' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.record' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_outflow_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.record');
CREATE POLICY unclassified_outflow_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='unclassified_money_items');
CREATE POLICY unclassified_outflow_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='unclassified_money_items' AND entity_version=1 AND action='record' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.unclassified_uuid(value jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(value)='string' AND value#>>'{}'~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false);
$valid$;
CREATE FUNCTION crest_private.unclassified_document(value jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(value)='object' AND value ?& ARRAY['reference','sha256'] AND value-ARRAY['reference','sha256']='{}'::jsonb AND crest_private.business_transfer_text(value->'reference',200) AND jsonb_typeof(value->'sha256')='string' AND value->>'sha256'~'^[a-f0-9]{64}$',false);
$valid$;
CREATE FUNCTION crest_private.valid_unclassified_outflow_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(body)='object' AND octet_length(body::text)<=131072 AND body ?& ARRAY['schemaVersion','businessId','reference','kind','actualOn','sourceSha256','channel','cents','externalEvidence','approval','resolutionTask','reason'] AND body-ARRAY['schemaVersion','businessId','reference','kind','actualOn','sourceSha256','channel','cents','externalEvidence','approval','resolutionTask','reason']='{}'::jsonb AND body->'schemaVersion'='1'::jsonb AND body->>'kind'='outflow'
 AND crest_private.unclassified_uuid(body->'businessId') AND jsonb_typeof(body->'actualOn')='string' AND body->>'actualOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND jsonb_typeof(body->'sourceSha256')='string' AND body->>'sourceSha256'~'^[a-f0-9]{64}$'
 AND CASE WHEN jsonb_typeof(body->'cents')='string' AND body->>'cents'~'^[1-9][0-9]{0,18}$' THEN (body->>'cents')::numeric<=9223372036854775807 ELSE false END AND crest_private.business_transfer_text(body->'reason',1000)
 AND jsonb_typeof(body->'reference')='object' AND body->'reference' ?& ARRAY['operationId','recoveryEpoch','itemId','fundingOriginId'] AND (body->'reference')-ARRAY['operationId','recoveryEpoch','itemId','fundingOriginId']='{}'::jsonb AND crest_private.unclassified_uuid(body->'reference'->'operationId') AND crest_private.unclassified_uuid(body->'reference'->'recoveryEpoch') AND crest_private.unclassified_uuid(body->'reference'->'itemId') AND body->'reference'->'fundingOriginId'='null'::jsonb AND body->'reference'->>'operationId'<>body->'reference'->>'recoveryEpoch' AND body->'reference'->>'operationId'<>body->'reference'->>'itemId' AND body->'reference'->>'recoveryEpoch'<>body->'reference'->>'itemId'
 AND jsonb_typeof(body->'channel')='object' AND body->'channel' ?& ARRAY['channelId','version'] AND (body->'channel')-ARRAY['channelId','version']='{}'::jsonb AND crest_private.unclassified_uuid(body->'channel'->'channelId') AND jsonb_typeof(body->'channel'->'version')='string' AND body->'channel'->>'version'~'^[1-9][0-9]{0,18}$'
 AND jsonb_typeof(body->'externalEvidence')='object' AND body->'externalEvidence' ?& ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence'] AND (body->'externalEvidence')-ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'externalEvidence'->'envelopeId') AND crest_private.business_transfer_text(body->'externalEvidence'->'rawReference',1000) AND body->'externalEvidence'->>'confirmedOn'=body->>'actualOn' AND body->'externalEvidence'->>'signedCents'='-'||(body->>'cents') AND body->'externalEvidence'->>'providerStatus'='confirmed' AND crest_private.unclassified_document(body->'externalEvidence'->'evidence')
 AND jsonb_typeof(body->'externalEvidence'->'identity')='object' AND body->'externalEvidence'->'identity' ?& ARRAY['namespace','id'] AND (body->'externalEvidence'->'identity')-ARRAY['namespace','id']='{}'::jsonb AND jsonb_typeof(body->'externalEvidence'->'identity'->'namespace')='string' AND body->'externalEvidence'->'identity'->>'namespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' AND crest_private.business_transfer_text(body->'externalEvidence'->'identity'->'id',200)
 AND jsonb_typeof(body->'approval')='object' AND body->'approval' ?& ARRAY['actorId','evidence'] AND (body->'approval')-ARRAY['actorId','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'approval'->'actorId') AND crest_private.unclassified_document(body->'approval'->'evidence')
 AND jsonb_typeof(body->'resolutionTask')='object' AND body->'resolutionTask' ?& ARRAY['taskId','assignedActorId','dueOn','reason'] AND (body->'resolutionTask')-ARRAY['taskId','assignedActorId','dueOn','reason']='{}'::jsonb AND crest_private.unclassified_uuid(body->'resolutionTask'->'taskId') AND crest_private.unclassified_uuid(body->'resolutionTask'->'assignedActorId') AND jsonb_typeof(body->'resolutionTask'->'dueOn')='string' AND body->'resolutionTask'->>'dueOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND crest_private.business_transfer_text(body->'resolutionTask'->'reason',1000),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.unclassified_uuid(jsonb),crest_private.unclassified_document(jsonb),crest_private.valid_unclassified_outflow_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_uuid(jsonb),crest_private.unclassified_document(jsonb),crest_private.valid_unclassified_outflow_request(jsonb),crest_private.unclassified_money_source_context(uuid,uuid,uuid,text,uuid,date,text) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_outflow_receipt(item crest.unclassified_money_items) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',item.business_id,'itemId',item.id,'operationId',item.operation_id,'eventId',item.event_id,'moneyMovementId',item.money_movement_id,'body',item.request,'classificationResolved',false,'cleanCloseEligible',false);
$receipt$;
CREATE FUNCTION crest_private.verify_unclassified_outflow(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $proof$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;body jsonb;receipt jsonb;journal uuid;captured jsonb;fresh jsonb;identities jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,e.unclassified_money_item_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,i.operation_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,i.channel_version_id);SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,i.evidence_id);
 body:=i.request;receipt:=crest_private.unclassified_outflow_receipt(i);captured:=i.review_context;
 IF NOT crest_private.valid_unclassified_outflow_request(body) OR(i.kind,i.currency,i.funding_origin_id) IS DISTINCT FROM('outflow','USD',NULL::uuid) OR(e.template,e.template_version,e.event_sequence,e.effective_on,i.event_id) IS DISTINCT FROM('P33',1,1,i.actual_on,e.id)
 OR(body->>'businessId',body->'reference'->>'itemId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'channel'->>'channelId',body->'channel'->>'version',body->>'actualOn',body->>'cents',body->'externalEvidence'->>'envelopeId',body->>'reason') IS DISTINCT FROM(business::text,i.id::text,i.operation_id::text,o.recovery_epoch::text,v.channel_id::text,v.version::text,to_char(i.actual_on,'YYYY-MM-DD'),i.cents::text,x.id::text,i.reason)
 OR(body->'approval'->>'actorId',body->'approval'->'evidence'->>'reference',body->'approval'->'evidence'->>'sha256',body->'resolutionTask'->>'taskId',body->'resolutionTask'->>'assignedActorId',body->'resolutionTask'->>'dueOn',body->'resolutionTask'->>'reason',body->'externalEvidence'->'evidence'->>'reference',body->'externalEvidence'->'evidence'->>'sha256') IS DISTINCT FROM(i.created_by::text,i.approval_reference,i.approval_sha256,i.resolution_task_id::text,i.created_by::text,to_char(i.resolution_due_on,'YYYY-MM-DD'),i.resolution_reason,i.evidence_reference,i.evidence_sha256)
 OR(x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',i.actual_on,-i.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(i.operation_id,i.created_by,o.recovery_epoch) OR(o.command_type,o.actor_id,o.state,o.result_schema_version,o.result) IS DISTINCT FROM('finance.unclassified_outflow.record',i.created_by,'committed',1,receipt)
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.record',1,business,i.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR captured->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256'
 OR NOT EXISTS(SELECT FROM crest.money_movements mm WHERE(mm.business_id,mm.id,mm.event_id,mm.account_id,mm.evidence_id,mm.signed_cents,mm.unclassified_money_item_id)=(business,i.money_movement_id,event,v.account_id,x.id,-i.cents,i.id)) OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1
 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=(business,i.operation_id,i.created_by,'unclassified_money_items',i.id,1,'record',i.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_SOURCE_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',prior_evidence.business_id,'providerNamespace',prior_evidence.provider_namespace,'accountId',prior_evidence.external_account_id,'envelopeId',prior_evidence.id,'identity',jsonb_build_object('namespace',prior_evidence.id_namespace,'id',prior_evidence.external_id)) ORDER BY prior_evidence.id),'[]'::jsonb) INTO identities FROM crest.external_money_evidence prior_evidence WHERE prior_evidence.business_id=business AND EXISTS(SELECT FROM crest.money_movements mm JOIN crest.financial_events pe ON(pe.business_id,pe.id)=(mm.business_id,mm.event_id) JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(mm.business_id,mm.evidence_id)=(prior_evidence.business_id,prior_evidence.id) AND pg.commit_sequence<g.commit_sequence);
 fresh:=crest_private.unclassified_money_source_context(business,i.created_by,o.recovery_epoch,'outflow',v.channel_id,i.actual_on,e.time_zone);
 fresh:=(fresh-'sourceSha256')||jsonb_build_object('externalEvidence',identities,'businessOn',captured->'businessOn');
 IF (captured-'sourceSha256'-'externalEvidenceCount') IS DISTINCT FROM(fresh-'externalEvidence') OR captured->'externalEvidenceCount' IS DISTINCT FROM to_jsonb(jsonb_array_length(identities)) OR captured->>'sourceSha256' IS DISTINCT FROM encode(sha256(convert_to(((captured-'sourceSha256'-'externalEvidenceCount')||jsonb_build_object('externalEvidence',identities))::text,'UTF8')),'hex') OR(captured->>'businessOn')::date<i.actual_on OR(captured->>'businessOn')::date>(g.created_at AT TIME ZONE e.time_zone)::date OR(e.period_id::text,e.period_generation::text,i.clearing_mapping_id::text,i.channel_version_id::text) IS DISTINCT FROM(captured->'period'->>'id',captured->'period'->>'generation',captured->'clearingMapping'->>'id',captured->'channel'->>'versionId')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_REVIEW_SOURCE_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id) AS(SELECT m.account_id,'unclassified_outflow_clearing'::text,i.cents,0::bigint,m.id,NULL::uuid,i.id UNION ALL SELECT v.account_id,'unclassified_outflow_money',0,i.cents,NULL,i.money_movement_id,i.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_JOURNAL_REQUIRED';END IF;
END $proof$;
CREATE FUNCTION crest_private.verify_unclassified_outflow_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $item$
BEGIN PERFORM crest_private.verify_unclassified_outflow(NEW.business_id,NEW.event_id);RETURN NULL;END $item$;
CREATE FUNCTION crest_private.require_unclassified_outflow_row_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE expected uuid;BEGIN
 IF TG_TABLE_NAME='money_movements' THEN SELECT unclassified_money_item_id INTO expected FROM crest.financial_events WHERE(business_id,id)=(NEW.business_id,NEW.event_id);
 ELSE SELECT e.unclassified_money_item_id INTO expected FROM crest.financial_events e JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);END IF;
 IF NEW.unclassified_money_item_id IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_ROW_OWNER_REQUIRED';END IF;RETURN NEW;
END $row$;
CREATE FUNCTION crest_private.verify_unclassified_outflow_operation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $operation$
DECLARE item crest.unclassified_money_items;BEGIN
 SELECT * INTO item FROM crest.unclassified_money_items WHERE(business_id,operation_id,created_by)=(NEW.business_id,NEW.operation_id,NEW.actor_id);
 IF item.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_OPERATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_unclassified_outflow(item.business_id,item.event_id);RETURN NULL;
END $operation$;
REVOKE ALL ON FUNCTION crest_private.require_unclassified_outflow_row_owner(),crest_private.verify_unclassified_outflow_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.require_unclassified_outflow_row_owner(),crest_private.verify_unclassified_outflow_operation() TO crest_schema_owner;
REVOKE ALL ON FUNCTION crest_private.unclassified_outflow_receipt(crest.unclassified_money_items),crest_private.verify_unclassified_outflow(uuid,uuid),crest_private.verify_unclassified_outflow_item() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_outflow_receipt(crest.unclassified_money_items) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_outflow_item() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE definition text;changed text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'78bba020293033486b1f620dd870b4229856a3825f5f419268f8549977987bd2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_DISPATCH_BASE_REQUIRED';END IF;
 changed:=replace(definition,'BEGIN IF EXISTS(SELECT FROM crest.financial_events',E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND unclassified_money_item_id IS NOT NULL) THEN PERFORM crest_private.verify_unclassified_outflow($1,$2);RETURN;END IF;\n IF EXISTS(SELECT FROM crest.financial_events');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_DISPATCH_BASE_REQUIRED';END IF;EXECUTE changed;
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_outflow_posted AFTER INSERT ON crest.unclassified_money_items DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_outflow_item();
CREATE TRIGGER unclassified_outflow_row_owner BEFORE INSERT ON crest.money_movements FOR EACH ROW EXECUTE FUNCTION crest_private.require_unclassified_outflow_row_owner();
CREATE TRIGGER unclassified_outflow_row_owner BEFORE INSERT ON crest.journal_lines FOR EACH ROW EXECUTE FUNCTION crest_private.require_unclassified_outflow_row_owner();
CREATE CONSTRAINT TRIGGER unclassified_outflow_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.record' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_outflow_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_unclassified_outflow(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $record$
DECLARE auth jsonb;context jsonb;digest text;claim uuid;saved crest_private.operations;i crest.unclassified_money_items;g uuid;event uuid:=gen_random_uuid();movement uuid:=gen_random_uuid();journal uuid;evidence uuid;receipt jsonb;
BEGIN
 IF NOT crest_private.valid_unclassified_outflow_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'approval'->>'actorId',body->'resolutionTask'->>'assignedActorId') IS DISTINCT FROM(business::text,operation::text,epoch::text,actor::text,actor::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_OUTFLOW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_outflow.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.unclassified_outflow.record' AND o.state='committed';IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 context:=crest_private.unclassified_money_source_context(business,actor,epoch,'outflow',(body->'channel'->>'channelId')::uuid,(body->>'actualOn')::date,auth->>'timezone');
 IF context->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256' OR context->'channel'->'channel'->>'version' IS DISTINCT FROM body->'channel'->>'version' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_OUTFLOW_SOURCE_CHANGED';END IF;
 evidence:=(body->'externalEvidence'->>'envelopeId')::uuid;
 INSERT INTO crest.external_money_evidence(id,business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(evidence,business,context->'channel'->'channel'->>'providerNamespace',(context->'channel'->'channel'->>'accountId')::uuid,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',(body->>'actualOn')::date,-(body->>'cents')::bigint,'USD');
 INSERT INTO crest.unclassified_money_items(id,business_id,kind,actual_on,cents,currency,channel_version_id,clearing_mapping_id,evidence_id,event_id,money_movement_id,funding_origin_id,evidence_reference,evidence_sha256,approved_by,approval_reference,approval_sha256,resolution_task_id,resolution_assigned_actor_id,resolution_due_on,resolution_reason,reason,operation_id,created_by,request,review_context) VALUES((body->'reference'->>'itemId')::uuid,business,'outflow',(body->>'actualOn')::date,(body->>'cents')::bigint,'USD',(context->'channel'->>'versionId')::uuid,(context->'clearingMapping'->>'id')::uuid,evidence,event,movement,NULL,body->'externalEvidence'->'evidence'->>'reference',body->'externalEvidence'->'evidence'->>'sha256',actor,body->'approval'->'evidence'->>'reference',body->'approval'->'evidence'->>'sha256',(body->'resolutionTask'->>'taskId')::uuid,actor,(body->'resolutionTask'->>'dueOn')::date,body->'resolutionTask'->>'reason',body->>'reason',operation,actor,body,(context-'externalEvidence')||jsonb_build_object('externalEvidenceCount',jsonb_array_length(context->'externalEvidence'))) RETURNING * INTO i;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id INTO g;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,unclassified_money_item_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(event,business,g,1,i.id,(context->'period'->>'id')::uuid,(context->'period'->>'generation')::bigint,i.actual_on,auth->>'timezone','P33',1);
 INSERT INTO crest.money_movements(id,business_id,event_id,account_id,evidence_id,signed_cents,unclassified_money_item_id) VALUES(movement,business,event,(context->'channel'->'channel'->>'accountId')::uuid,evidence,-i.cents,i.id);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,unclassified_money_item_id) VALUES(business,journal,(context->'clearingMapping'->>'accountId')::uuid,'unclassified_outflow_clearing',i.cents,0,i.clearing_mapping_id,i.id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,unclassified_money_item_id) VALUES(business,journal,(context->'channel'->'channel'->>'accountId')::uuid,'unclassified_outflow_money',0,i.cents,movement,i.id);
 receipt:=crest_private.unclassified_outflow_receipt(i);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'unclassified_money_items',i.id,1,'record',i.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
CREATE FUNCTION crest_commands.lookup_fictional_unclassified_outflow_original(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid,item uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;i crest.unclassified_money_items;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR item IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_OUTFLOW_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 SELECT * INTO i FROM crest.unclassified_money_items WHERE(business_id,id,operation_id,created_by)=(business,item,operation,actor);
 IF i.id IS NULL OR saved.command_type<>'finance.unclassified_outflow.record' OR saved.recovery_epoch<>original_epoch OR saved.result IS DISTINCT FROM crest_private.unclassified_outflow_receipt(i) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_outflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
