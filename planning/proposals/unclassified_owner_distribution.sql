-- Held P34 owner-distribution classification and reversal. No runtime admission.
RESET ROLE;
DO $empty$ BEGIN IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_DISTRIBUTION_EMPTY_BASE_REQUIRED';END IF;END $empty$;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN revision bigint NOT NULL CHECK(revision>0);
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN unresolved_after bigint NOT NULL CHECK(unresolved_after>=0);
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN previous_revision bigint GENERATED ALWAYS AS(nullif(revision-1,0)) STORED;
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN previous_history_sha256 text NOT NULL CHECK(previous_history_sha256~'^[a-f0-9]{64}$');
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN history_sha256 text NOT NULL CHECK(history_sha256~'^[a-f0-9]{64}$');
ALTER TABLE crest.unclassified_outflow_resolutions ADD UNIQUE(business_id,item_id,revision);
ALTER TABLE crest.unclassified_outflow_resolutions ADD UNIQUE(business_id,item_id,revision,history_sha256);
ALTER TABLE crest.unclassified_outflow_resolutions ADD FOREIGN KEY(business_id,item_id,previous_revision,previous_history_sha256) REFERENCES crest.unclassified_outflow_resolutions(business_id,item_id,revision,history_sha256) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE crest.unclassified_owner_distribution_resolutions (
 id uuid PRIMARY KEY,business_id uuid NOT NULL,owner_mapping_id uuid NOT NULL,
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 UNIQUE(business_id,id),
 FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id),
 FOREIGN KEY(business_id,owner_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id)
);
ALTER TABLE crest.unclassified_owner_distribution_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_owner_distribution_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_owner_distribution_resolutions FROM PUBLIC;
GRANT SELECT,INSERT ON crest.unclassified_owner_distribution_resolutions,crest.unclassified_outflow_resolutions TO crest_finance_account_owner;
GRANT SELECT ON crest.unclassified_owner_distribution_resolutions TO crest_finance_integrity_owner;
CREATE POLICY distribution_integrity ON crest.unclassified_owner_distribution_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY distribution_read ON crest.unclassified_owner_distribution_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY distribution_resolution_read ON crest.unclassified_outflow_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_owner_distribution_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_owner_distribution_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_owner_distribution_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
-- P34 is owned by the immutable common source's event FK and deferred proof.
-- No nullable marker is added to previously signed shared journal/event rows.
DO $checks$ DECLARE expression text;digest text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF digest<>'fbac783621166e973ed98d0e039923657bc5402e7c6a0ea7026d160164d2d9a8' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_DISTRIBUTION_EVENT_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((%s) OR((template=''P34'' AND template_version=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'e01c64a6b3c64d6455946c0454d0c954a3ab3cefa91c5884403aeb577b8721d9' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_DISTRIBUTION_JOURNAL_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((purpose IN(''unclassified_distribution_target'',''unclassified_distribution_clearing'') AND fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
END $checks$;
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_outflow_resolutions','unclassified_owner_distribution_resolutions','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY unclassified_distribution_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.distribution'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY distribution_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.distribution' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY distribution_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.distribution' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY distribution_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.distribution' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.distribution' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY distribution_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.distribution');
CREATE POLICY distribution_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='unclassified_outflow_resolutions');
CREATE POLICY distribution_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='unclassified_outflow_resolutions' AND entity_version=1 AND action IN('classify','reverse') AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_resolution_entry(r crest.unclassified_outflow_resolutions) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $entry$
 SELECT jsonb_build_object('id',r.id,'businessId',r.business_id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'groupSequence',g.commit_sequence::text,'eventSequence',e.event_sequence,'componentSequence',r.component_sequence,'action',r.action,'cause',r.cause,'cents',r.cents::text,'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'economicOn',to_char(r.economic_on,'YYYY-MM-DD'),'reversesId',r.reverses_id,'originalSourceSha256',r.original_source_sha256,'sourceSha256',r.source_sha256,'moneyEvidence',CASE WHEN r.money_movement_id IS NULL THEN NULL ELSE jsonb_build_object('externalEvidenceId',r.external_evidence_id,'moneyMovementId',r.money_movement_id,'signedCents',mm.signed_cents::text) END) FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) LEFT JOIN crest.money_movements mm ON(mm.business_id,mm.id)=(r.business_id,r.money_movement_id) WHERE(e.business_id,e.id)=(r.business_id,r.event_id);
$entry$;
CREATE FUNCTION crest_private.unclassified_resolution_root_sha(business uuid,item uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $root$
 SELECT encode(sha256(convert_to(jsonb_build_object('profile','crest.unclassified-resolution-root.v1','businessId',i.business_id,'itemId',i.id,'originalCents',i.cents::text,'actualOn',to_char(i.actual_on,'YYYY-MM-DD'),'originalEventId',i.event_id,'originalOperationId',i.operation_id,'originalGroupSequence',g.commit_sequence::text,'originalCaptureSha256',i.request->>'sourceSha256','clearingMappingId',i.clearing_mapping_id)::text,'UTF8')),'hex') FROM crest.unclassified_money_items i JOIN crest.financial_events e ON(e.business_id,e.id)=(i.business_id,i.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(i.business_id,i.id)=(business,item) AND i.kind='outflow';
$root$;
CREATE FUNCTION crest_private.unclassified_resolution_extend_sha(prior text,entry jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $extend$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-resolution-chain.v1',prior,entry)::text,'UTF8')),'hex');
$extend$;
CREATE FUNCTION crest_private.unclassified_distribution_source_sha(business uuid,actor uuid,epoch uuid,event uuid,period uuid,generation bigint,zone text,economic_on date,clearing_mapping uuid,owner_mapping uuid,body jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-owner-distribution.v1',business,actor,epoch,event,period,generation::text,zone,to_char(economic_on,'YYYY-MM-DD'),clearing_mapping,owner_mapping,body)::text,'UTF8')),'hex');
$sha$;
CREATE FUNCTION crest_private.unclassified_distribution_receipt(r crest.unclassified_outflow_resolutions,d crest.unclassified_owner_distribution_resolutions) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'resolutionId',r.id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'body',d.request,'sourceSha256',r.source_sha256,'revision',r.revision::text,'historySha256',r.history_sha256,'unresolvedCents',r.unresolved_after::text,'moneyMovementRecorded',false);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.unclassified_resolution_entry(crest.unclassified_outflow_resolutions),crest_private.unclassified_resolution_root_sha(uuid,uuid),crest_private.unclassified_resolution_extend_sha(text,jsonb),crest_private.unclassified_distribution_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_distribution_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_owner_distribution_resolutions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_resolution_entry(crest.unclassified_outflow_resolutions),crest_private.unclassified_resolution_root_sha(uuid,uuid),crest_private.unclassified_resolution_extend_sha(text,jsonb),crest_private.unclassified_distribution_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_distribution_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_owner_distribution_resolutions) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
-- Extend the retained dispatcher only after authenticating its registered base.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE definition text;base text;changed text;prefix text:=E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND unclassified_money_item_id IS NOT NULL) THEN PERFORM crest_private.verify_unclassified_outflow_history($1,$2);RETURN;END IF;\n IF EXISTS(SELECT FROM crest.financial_events';BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 base:=replace(definition,prefix,'BEGIN IF EXISTS(SELECT FROM crest.financial_events');
 IF base=definition OR encode(sha256(convert_to(base,'UTF8')),'hex')<>'78bba020293033486b1f620dd870b4229856a3825f5f419268f8549977987bd2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_DISTRIBUTION_DISPATCH_BASE_REQUIRED';END IF;
 changed:=replace(definition,prefix,E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template=''P34'') THEN PERFORM crest_private.verify_unclassified_distribution($1,$2);RETURN;END IF;\n '||substring(prefix FROM 7));EXECUTE changed;
END $dispatch$;
CREATE FUNCTION crest_private.verify_unclassified_distribution_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE r crest.unclassified_outflow_resolutions;BEGIN
 SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(NEW.business_id,NEW.id);
 PERFORM crest_private.verify_unclassified_distribution(r.business_id,r.event_id);PERFORM crest_private.unclassified_outflow_resolution_capacity(r.business_id,r.item_id);RETURN NULL;
END $row$;
CREATE FUNCTION crest_private.verify_unclassified_distribution_operation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $operation$
DECLARE r crest.unclassified_outflow_resolutions;BEGIN
 IF(SELECT count(*) FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.operation_id,q.created_by)=(NEW.business_id,NEW.operation_id,NEW.actor_id))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_OPERATION_SOURCE_REQUIRED';END IF;
 SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);PERFORM crest_private.verify_unclassified_distribution(r.business_id,r.event_id);RETURN NULL;
END $operation$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_distribution_row(),crest_private.verify_unclassified_distribution_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_distribution_row(),crest_private.verify_unclassified_distribution_operation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER distribution_source_posted AFTER INSERT ON crest.unclassified_outflow_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_distribution_row();
CREATE CONSTRAINT TRIGGER distribution_detail_posted AFTER INSERT ON crest.unclassified_owner_distribution_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_distribution_row();
CREATE CONSTRAINT TRIGGER distribution_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.distribution' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_distribution_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_history(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,item uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;body jsonb;BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 body:=crest_private.unclassified_resolution_history(business,item,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);RETURN body;
END $read$;
CREATE FUNCTION crest_commands.record_fictional_unclassified_owner_distribution(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $record$
DECLARE auth jsonb;history jsonb;digest text;claim uuid;saved crest_private.operations;i crest.unclassified_money_items;r crest.unclassified_outflow_resolutions;d crest.unclassified_owner_distribution_resolutions;parent crest.unclassified_outflow_resolutions;m crest.account_mapping_versions;clearing crest.account_mapping_versions;a crest.accounts;period record;g uuid;group_sequence bigint;event uuid:=gen_random_uuid();journal uuid;receipt jsonb;entry jsonb;on_date date;amount bigint;remaining numeric;source_sha text;new_revision bigint;
BEGIN
 IF NOT crest_private.valid_unclassified_distribution_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch') IS DISTINCT FROM(business::text,operation::text,epoch::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_DISTRIBUTION_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.distribution',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_outflow.distribution',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.unclassified_outflow.distribution' AND o.state='committed';IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 history:=crest_private.unclassified_resolution_history(business,(body->>'itemId')::uuid,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 IF(body->>'historySha256',body->>'expectedRevision') IS DISTINCT FROM(history->>'historySha256',history->>'revision') THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_DISTRIBUTION_HISTORY_CHANGED';END IF;
 IF(body->>'expectedRevision')::bigint>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_RESOLUTION_HISTORY_CAPACITY_REQUIRED';END IF;
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,(body->>'itemId')::uuid);on_date:=(body->>'effectiveOn')::date;amount:=(body->>'cents')::bigint;
 IF on_date<i.actual_on OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 IF period.generation::text IS DISTINCT FROM body->>'expectedGeneration' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_DISTRIBUTION_PERIOD_CHANGED';END IF;
 IF body->>'action'='reverse' THEN
  SELECT * INTO parent FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,id)=(business,i.id,(body->>'reversesId')::uuid);
  IF parent.id IS NULL OR parent.action<>'classify' OR parent.cause<>'owner_distribution' OR parent.source_sha256 IS DISTINCT FROM body->>'originalSourceSha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_REVERSAL_REQUIRED';END IF;
  SELECT v.* INTO m FROM crest.account_mapping_versions v JOIN crest.unclassified_owner_distribution_resolutions x ON(x.business_id,x.owner_mapping_id)=(v.business_id,v.id) WHERE(x.business_id,x.id)=(business,parent.id);
 ELSE SELECT * INTO m FROM crest.account_mapping_versions WHERE business_id=business AND purpose='owner_draw' AND effective_from<=on_date ORDER BY effective_from DESC LIMIT 1;END IF;
 IF m.id IS NULL OR m.id::text IS DISTINCT FROM body->>'ownerMappingId' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,m.account_id);IF NOT crest_private.fixed_finance_mapping_matches('owner_draw',a) OR(SELECT active FROM crest.account_versions WHERE(business_id,account_id)=(business,a.id) ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT clearing FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,clearing.account_id);
 IF m.account_id=clearing.account_id OR NOT crest_private.fixed_finance_mapping_matches('suspense_outflow',a) OR(SELECT active FROM crest.account_versions WHERE(business_id,account_id)=(business,a.id) ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CLEARING_REQUIRED';END IF;
 remaining:=(history->>'unresolvedCents')::numeric+CASE WHEN body->>'action'='reverse' THEN amount::numeric ELSE -amount::numeric END;
 IF remaining<0 OR remaining>i.cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_ITEM_CAPACITY_REQUIRED';END IF;
 new_revision:=(history->>'revision')::bigint+1;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id,commit_sequence INTO g,group_sequence;
 source_sha:=crest_private.unclassified_distribution_source_sha(business,actor,epoch,event,period.period_id,period.generation,auth->>'timezone',i.actual_on,clearing.id,m.id,body);
 entry:=jsonb_build_object('id',body->'reference'->>'resolutionId','businessId',business,'itemId',i.id,'operationId',operation,'eventId',event,'groupSequence',group_sequence::text,'eventSequence',1,'componentSequence',1,'action',body->>'action','cause','owner_distribution','cents',amount::text,'effectiveOn',to_char(on_date,'YYYY-MM-DD'),'economicOn',to_char(i.actual_on,'YYYY-MM-DD'),'reversesId',body->'reversesId','originalSourceSha256',body->'originalSourceSha256','sourceSha256',source_sha,'moneyEvidence',NULL);
 INSERT INTO crest.unclassified_outflow_resolutions(id,business_id,item_id,event_id,component_sequence,action,cause,cents,economic_on,reverses_id,original_source_sha256,source_sha256,operation_id,created_by,revision,unresolved_after,previous_history_sha256,history_sha256) VALUES((body->'reference'->>'resolutionId')::uuid,business,i.id,event,1,body->>'action','owner_distribution',amount,i.actual_on,(body->>'reversesId')::uuid,body->>'originalSourceSha256',source_sha,operation,actor,new_revision,remaining::bigint,history->>'historySha256',crest_private.unclassified_resolution_extend_sha(history->>'historySha256',entry)) RETURNING * INTO r;
 INSERT INTO crest.unclassified_owner_distribution_resolutions(id,business_id,owner_mapping_id,request) VALUES(r.id,business,m.id,body) RETURNING * INTO d;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(event,business,g,1,period.period_id,period.generation,on_date,auth->>'timezone','P34',1);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id) VALUES(business,journal,m.account_id,'unclassified_distribution_target',CASE WHEN r.action='classify' THEN amount ELSE 0 END,CASE WHEN r.action='reverse' THEN amount ELSE 0 END,m.id),(business,journal,clearing.account_id,'unclassified_distribution_clearing',CASE WHEN r.action='reverse' THEN amount ELSE 0 END,CASE WHEN r.action='classify' THEN amount ELSE 0 END,clearing.id);
 receipt:=crest_private.unclassified_distribution_receipt(r,d);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'unclassified_outflow_resolutions',r.id,1,r.action,body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_private.unclassified_outflow_resolution_capacity(business,i.id);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid),crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_distribution_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(body)='object' AND octet_length(body::text)<=131072 AND body ?& ARRAY['schemaVersion','businessId','reference','itemId','action','cents','effectiveOn','expectedGeneration','ownerMappingId','historySha256','expectedRevision','reversesId','originalSourceSha256','evidence','reason'] AND body-ARRAY['schemaVersion','businessId','reference','itemId','action','cents','effectiveOn','expectedGeneration','ownerMappingId','historySha256','expectedRevision','reversesId','originalSourceSha256','evidence','reason']='{}'::jsonb AND body->'schemaVersion'='1'::jsonb AND crest_private.unclassified_uuid(body->'businessId') AND crest_private.unclassified_uuid(body->'itemId') AND body->>'action' IN('classify','reverse')
 AND jsonb_typeof(body->'reference')='object' AND body->'reference' ?& ARRAY['operationId','recoveryEpoch','resolutionId'] AND(body->'reference')-ARRAY['operationId','recoveryEpoch','resolutionId']='{}'::jsonb AND crest_private.unclassified_uuid(body->'reference'->'operationId') AND crest_private.unclassified_uuid(body->'reference'->'recoveryEpoch') AND crest_private.unclassified_uuid(body->'reference'->'resolutionId')
 AND CASE WHEN jsonb_typeof(body->'cents')='string' AND body->>'cents'~'^[1-9][0-9]{0,18}$' THEN(body->>'cents')::numeric<=9223372036854775807 ELSE false END
 AND CASE WHEN jsonb_typeof(body->'expectedRevision')='string' AND body->>'expectedRevision'~'^(0|[1-9][0-9]{0,18})$' THEN(body->>'expectedRevision')::numeric<9223372036854775807 ELSE false END
 AND CASE WHEN jsonb_typeof(body->'expectedGeneration')='string' AND body->>'expectedGeneration'~'^(0|[1-9][0-9]{0,18})$' THEN(body->>'expectedGeneration')::numeric<=9223372036854775807 AND mod((body->>'expectedGeneration')::numeric,2)=0 ELSE false END
 AND jsonb_typeof(body->'effectiveOn')='string' AND body->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND crest_private.unclassified_uuid(body->'ownerMappingId') AND jsonb_typeof(body->'historySha256')='string' AND body->>'historySha256'~'^[a-f0-9]{64}$'
 AND((body->>'action'='classify' AND body->'reversesId'='null'::jsonb AND body->'originalSourceSha256'='null'::jsonb) OR(body->>'action'='reverse' AND crest_private.unclassified_uuid(body->'reversesId') AND jsonb_typeof(body->'originalSourceSha256')='string' AND body->>'originalSourceSha256'~'^[a-f0-9]{64}$')) AND crest_private.unclassified_document(body->'evidence') AND crest_private.business_transfer_text(body->'reason',1000),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_distribution_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_distribution_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_unclassified_distribution(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $proof$
DECLARE r crest.unclassified_outflow_resolutions;d crest.unclassified_owner_distribution_resolutions;i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;m crest.account_mapping_versions;clearing crest.account_mapping_versions;a crest.accounts;p crest.accounting_periods;prior crest.unclassified_outflow_resolutions;parent crest.unclassified_outflow_resolutions;parent_detail crest.unclassified_owner_distribution_resolutions;previous_remaining bigint;previous_hash text;expected_remaining numeric;body jsonb;receipt jsonb;journal uuid;generation bigint;reverse boolean;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 IF(SELECT count(*) FROM crest.unclassified_outflow_resolutions x WHERE(x.business_id,x.event_id)=(business,event))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_SOURCE_REQUIRED';END IF;
 SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,event_id)=(business,event);SELECT * INTO STRICT d FROM crest.unclassified_owner_distribution_resolutions WHERE(business_id,id)=(business,r.id);SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,r.item_id);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,r.operation_id);SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,d.owner_mapping_id);SELECT * INTO STRICT clearing FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT p FROM crest.accounting_periods WHERE(business_id,id)=(business,e.period_id);
 body:=d.request;receipt:=crest_private.unclassified_distribution_receipt(r,d);reverse:=r.action='reverse';
 IF NOT crest_private.valid_unclassified_distribution_request(body) OR(r.cause,r.component_sequence,r.economic_on,r.external_evidence_id,r.money_movement_id) IS DISTINCT FROM('owner_distribution',1,i.actual_on,NULL::uuid,NULL::uuid) OR(e.template,e.template_version,e.event_sequence) IS DISTINCT FROM('P34',1,1)
 OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'reference'->>'resolutionId',body->>'itemId',body->>'action',body->>'cents',body->>'effectiveOn',body->>'expectedGeneration',body->>'ownerMappingId') IS DISTINCT FROM(business::text,r.operation_id::text,o.recovery_epoch::text,r.id::text,r.item_id::text,r.action,r.cents::text,to_char(e.effective_on,'YYYY-MM-DD'),e.period_generation::text,m.id::text)
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(r.operation_id,r.created_by,o.recovery_epoch) OR(o.command_type,o.state,o.result_schema_version,o.actor_id,o.result) IS DISTINCT FROM('finance.unclassified_outflow.distribution','committed',1,r.created_by,receipt)
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.distribution',1,business,r.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR r.source_sha256 IS DISTINCT FROM crest_private.unclassified_distribution_source_sha(business,r.created_by,o.recovery_epoch,event,p.id,e.period_generation,e.time_zone,r.economic_on,clearing.id,m.id,body)
 OR body->>'expectedRevision' IS DISTINCT FROM(r.revision-1)::text OR body->>'historySha256' IS DISTINCT FROM r.previous_history_sha256 OR r.history_sha256 IS DISTINCT FROM crest_private.unclassified_resolution_extend_sha(r.previous_history_sha256,crest_private.unclassified_resolution_entry(r))
 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1 OR EXISTS(SELECT FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 OR(SELECT count(*) FROM crest_private.audit_events x WHERE(x.business_id,x.operation_id,x.actor_id,x.entity_kind,x.entity_id,x.entity_version,x.action,x.reason)=(business,r.operation_id,r.created_by,'unclassified_outflow_resolutions',r.id,1,r.action,body->>'reason') AND x.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_SOURCE_REQUIRED';END IF;
 IF r.revision=1 THEN previous_remaining:=i.cents;previous_hash:=crest_private.unclassified_resolution_root_sha(business,i.id);
 ELSE SELECT * INTO STRICT prior FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,revision)=(business,i.id,r.revision-1);previous_remaining:=prior.unresolved_after;previous_hash:=prior.history_sha256;IF(SELECT(pg.commit_sequence,pe.event_sequence,prior.component_sequence)>=(g.commit_sequence,e.event_sequence,r.component_sequence) FROM crest.financial_events pe JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(pe.business_id,pe.id)=(business,prior.event_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CHAIN_REQUIRED';END IF;END IF;
 expected_remaining:=previous_remaining::numeric+CASE WHEN reverse THEN r.cents::numeric ELSE -r.cents::numeric END;
 IF r.previous_history_sha256 IS DISTINCT FROM previous_hash OR expected_remaining<0 OR expected_remaining>i.cents::numeric OR r.unresolved_after::numeric<>expected_remaining THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CHAIN_REQUIRED';END IF;
 IF reverse THEN SELECT * INTO STRICT parent FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,id)=(business,i.id,r.reverses_id);SELECT * INTO STRICT parent_detail FROM crest.unclassified_owner_distribution_resolutions WHERE(business_id,id)=(business,parent.id);IF parent.action<>'classify' OR parent.cause<>'owner_distribution' OR parent.source_sha256<>r.original_source_sha256 OR m.id<>parent_detail.owner_mapping_id OR(body->>'reversesId',body->>'originalSourceSha256') IS DISTINCT FROM(parent.id::text,parent.source_sha256) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_REVERSAL_REQUIRED';END IF;
 ELSE IF r.reverses_id IS NOT NULL OR r.original_source_sha256 IS NOT NULL OR m.id IS DISTINCT FROM(SELECT v.id FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose='owner_draw' AND v.effective_from<=e.effective_on AND v.created_at<=g.created_at ORDER BY v.effective_from DESC LIMIT 1) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_MAPPING_REQUIRED';END IF;END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id)=(business,p.id) AND l.created_at<=g.created_at;
 IF p.created_at>g.created_at OR p.time_zone<>e.time_zone OR e.effective_on NOT BETWEEN p.starts_on AND p.through_on OR e.effective_on<i.actual_on OR e.effective_on>(g.created_at AT TIME ZONE e.time_zone)::date OR e.period_generation<>generation OR generation%2<>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_PERIOD_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,m.account_id);IF m.purpose<>'owner_draw' OR m.created_at>g.created_at OR NOT crest_private.fixed_finance_mapping_matches('owner_draw',a) OR(SELECT v.active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(business,a.id) AND v.created_at<=g.created_at ORDER BY v.version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,clearing.account_id);IF m.account_id=clearing.account_id OR NOT crest_private.fixed_finance_mapping_matches('suspense_outflow',a) OR(SELECT v.active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(business,a.id) AND v.created_at<=g.created_at ORDER BY v.version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CLEARING_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id) AS(SELECT m.account_id,'unclassified_distribution_target'::text,CASE WHEN reverse THEN 0::bigint ELSE r.cents END,CASE WHEN reverse THEN r.cents ELSE 0::bigint END,m.id UNION ALL SELECT clearing.account_id,'unclassified_distribution_clearing',CASE WHEN reverse THEN r.cents ELSE 0::bigint END,CASE WHEN reverse THEN 0::bigint ELSE r.cents END,clearing.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_JOURNAL_REQUIRED';END IF;
END $proof$;
CREATE FUNCTION crest_private.unclassified_resolution_history(business uuid,item uuid,epoch uuid,as_of_on date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $history$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;r crest.unclassified_outflow_resolutions;rows jsonb;head text;current_revision bigint:=0;remaining bigint;body jsonb;
BEGIN
 SELECT * INTO i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,item) AND kind='outflow';IF i.id IS NULL OR epoch IS NULL OR as_of_on IS NULL OR as_of_on<i.actual_on OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,i.event_id);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);PERFORM crest_private.verify_unclassified_outflow_history(business,i.event_id);head:=crest_private.unclassified_resolution_root_sha(business,item);remaining:=crest_private.unclassified_outflow_resolution_capacity(business,item);
 FOR r IN SELECT q.* FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id)=(business,item) ORDER BY q.revision LOOP
  PERFORM crest_private.verify_unclassified_distribution(business,r.event_id);IF r.revision<>current_revision+1 OR r.previous_history_sha256<>head THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CHAIN_REQUIRED';END IF;current_revision:=r.revision;head:=r.history_sha256;
 END LOOP;
 IF current_revision>0 AND remaining<>(SELECT q.unresolved_after FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id,q.revision)=(business,item,current_revision)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CHAIN_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(crest_private.unclassified_resolution_entry(q) ORDER BY q.revision),'[]'::jsonb) INTO rows FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id)=(business,item);
 body:=jsonb_build_object('profile','crest.unclassified-outflow-resolution-history.v2','recoveryEpoch',epoch,'binding',jsonb_build_object('businessId',business,'itemId',item,'originalCents',i.cents::text,'actualOn',to_char(i.actual_on,'YYYY-MM-DD'),'groupSequence',g.commit_sequence::text,'asOfOn',to_char(as_of_on,'YYYY-MM-DD')),'entries',rows,'revision',current_revision::text,'historySha256',head,'unresolvedCents',remaining::text,'supportedCauses',jsonb_build_array('owner_distribution'),'postingAuthorized',false,'cleanCloseEligible',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_RESOLUTION_HISTORY_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_distribution(uuid,uuid),crest_private.unclassified_resolution_history(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_resolution_history(uuid,uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_unclassified_owner_distribution(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $lookup$
DECLARE saved crest_private.operations;r crest.unclassified_outflow_resolutions;d crest.unclassified_owner_distribution_resolutions;auth jsonb;receipt jsonb;BEGIN
 IF NOT crest_private.valid_unclassified_distribution_request(body) OR body->>'businessId' IS DISTINCT FROM business::text THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_DISTRIBUTION_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',body->'reference'->>'operationId',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,(body->'reference'->>'operationId')::uuid,actor) AND o.state='committed';
 IF saved.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN body->'reference'->>'recoveryEpoch'=review_epoch::text THEN 'absent' ELSE 'review_required' END);END IF;
 SELECT * INTO r FROM crest.unclassified_outflow_resolutions WHERE(business_id,id,operation_id,created_by)=(business,(body->'reference'->>'resolutionId')::uuid,saved.operation_id,actor);
 SELECT * INTO d FROM crest.unclassified_owner_distribution_resolutions WHERE(business_id,id)=(business,r.id);
 IF r.id IS NULL OR d.id IS NULL OR d.request IS DISTINCT FROM body OR saved.command_type<>'finance.unclassified_outflow.distribution' OR saved.recovery_epoch::text IS DISTINCT FROM body->'reference'->>'recoveryEpoch' THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 PERFORM crest_private.unclassified_resolution_history(business,r.item_id,review_epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 receipt:=crest_private.unclassified_distribution_receipt(r,d);IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_SOURCE_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
