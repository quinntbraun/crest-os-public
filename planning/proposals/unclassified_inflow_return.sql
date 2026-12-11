-- Held P35 returns. Assemble after the exact initial-posting and range proposals.
-- The existing P35 source field remains the immutable parent association;
-- each additional event must have its own unique, independently verified return.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $parent$ DECLARE name text;BEGIN
 SELECT conname INTO STRICT name FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND contype='u' AND pg_get_constraintdef(oid,false)='UNIQUE (business_id, unclassified_money_item_id)';
 EXECUTE format('ALTER TABLE crest.financial_events DROP CONSTRAINT %I',name);
END $parent$;
CREATE UNIQUE INDEX unclassified_outflow_event_single_source ON crest.financial_events(business_id,unclassified_money_item_id) WHERE unclassified_money_item_id IS NOT NULL AND template<>'P35';
CREATE TABLE crest.unclassified_inflow_returns(
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),item_id uuid NOT NULL,funding_origin_id uuid NOT NULL,
 action text NOT NULL CHECK(action IN('return','bank_recredit')),cents bigint NOT NULL CHECK(cents>0),effective_on date NOT NULL CHECK(effective_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 ranges jsonb NOT NULL CHECK(jsonb_typeof(ranges)='array' AND jsonb_array_length(ranges)>0 AND jsonb_array_length(ranges)<=10000 AND octet_length(ranges::text)<=1048576),
 event_id uuid NOT NULL,money_movement_id uuid NOT NULL,evidence_id uuid NOT NULL,channel_version_id uuid NOT NULL,clearing_mapping_id uuid NOT NULL,
 reverses_id uuid,original_source_sha256 text,revision bigint NOT NULL CHECK(revision>0),unidentified_after bigint NOT NULL CHECK(unidentified_after>=0),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),source_version smallint NOT NULL DEFAULT 1 CHECK(source_version=1),source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),review_context jsonb NOT NULL CHECK(jsonb_typeof(review_context)='object' AND octet_length(review_context::text)<=16777216),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id),UNIQUE(business_id,money_movement_id),UNIQUE(business_id,evidence_id),UNIQUE(business_id,operation_id),UNIQUE(business_id,item_id,revision),
 CHECK((action='return' AND reverses_id IS NULL AND original_source_sha256 IS NULL) OR(action='bank_recredit' AND reverses_id IS NOT NULL AND reverses_id<>id AND original_source_sha256~'^[a-f0-9]{64}$')),
 FOREIGN KEY(business_id,item_id) REFERENCES crest.unclassified_money_items(business_id,id),
 FOREIGN KEY(business_id,funding_origin_id) REFERENCES crest.funding_origins(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,money_movement_id) REFERENCES crest.money_movements(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,evidence_id) REFERENCES crest.external_money_evidence(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,clearing_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,reverses_id) REFERENCES crest.unclassified_inflow_returns(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX unclassified_inflow_returns_parent ON crest.unclassified_inflow_returns(business_id,reverses_id);
ALTER TABLE crest.unclassified_inflow_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_inflow_returns FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_inflow_returns FROM PUBLIC;
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_inflow_returns FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_inflow_returns FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_inflow_returns FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.unclassified_inflow_returns TO crest_finance_account_owner;
GRANT SELECT ON crest.unclassified_inflow_returns TO crest_finance_integrity_owner;
CREATE POLICY inflow_return_read ON crest.unclassified_inflow_returns FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY inflow_return_integrity ON crest.unclassified_inflow_returns FOR SELECT TO crest_finance_integrity_owner USING(true);
DO $append$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_inflow_returns','external_money_evidence','money_movements','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY inflow_return_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_inflow.return'' AND o.state=''pending''))',source);
 END LOOP;
END $append$;
CREATE POLICY inflow_return_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_inflow.return' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY inflow_return_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_inflow.return' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_inflow.return' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY inflow_return_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_inflow.return');
CREATE POLICY inflow_return_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='unclassified_inflow_returns');
CREATE POLICY inflow_return_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='unclassified_inflow_returns' AND entity_version=1 AND action='record' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
DO $journal$ DECLARE expression text;others text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','unclassified_money_item_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR(unclassified_money_item_id IS NOT NULL AND num_nonnulls(%s)=0 AND ((purpose=''unclassified_inflow_return_clearing'' AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL) OR(purpose=''unclassified_inflow_return_money'' AND fixed_mapping_id IS NULL AND money_movement_id IS NOT NULL)) AND ((debit_cents>0 AND credit_cents=0) OR(debit_cents=0 AND credit_cents>0))) IS TRUE)',expression,others);
END $journal$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_inflow_return_request(body jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
DECLARE r jsonb;x jsonb;day date;BEGIN
 IF body IS NULL OR jsonb_typeof(body)<>'object' THEN RETURN false;END IF;
 IF octet_length(body::text)>131072 OR NOT body?&ARRAY['schemaVersion','businessId','reference','itemId','fundingOriginId','action','cents','effectiveOn','channel','expectedRevision','sourceSha256','rangeSelectionSha256','reversesId','originalSourceSha256','externalEvidence','confirmation','approval','reason'] OR body-ARRAY['schemaVersion','businessId','reference','itemId','fundingOriginId','action','cents','effectiveOn','channel','expectedRevision','sourceSha256','rangeSelectionSha256','reversesId','originalSourceSha256','externalEvidence','confirmation','approval','reason']<>'{}'::jsonb THEN RETURN false;END IF;
 r:=body->'reference';x:=body->'externalEvidence';
 IF coalesce(body->'schemaVersion'='1'::jsonb AND crest_private.unclassified_uuid(body->'businessId') AND crest_private.unclassified_uuid(body->'itemId') AND crest_private.unclassified_uuid(body->'fundingOriginId') AND body->>'action' IN('return','bank_recredit') AND jsonb_typeof(body->'cents')='string' AND body->>'cents'~'^[1-9][0-9]{0,18}$' AND jsonb_typeof(body->'expectedRevision')='string' AND body->>'expectedRevision'~'^(0|[1-9][0-9]{0,18})$' AND jsonb_typeof(body->'effectiveOn')='string' AND body->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND jsonb_typeof(body->'sourceSha256')='string' AND body->>'sourceSha256'~'^[a-f0-9]{64}$' AND jsonb_typeof(body->'rangeSelectionSha256')='string' AND body->>'rangeSelectionSha256'~'^[a-f0-9]{64}$' AND crest_private.business_transfer_text(body->'reason',1000),false) IS NOT TRUE THEN RETURN false;END IF;
 BEGIN day:=(body->>'effectiveOn')::date;IF day<DATE '1900-01-01' OR day>DATE '9999-12-31' OR(body->>'cents')::numeric>9223372036854775807 OR(body->>'expectedRevision')::numeric>=9223372036854775807 THEN RETURN false;END IF;EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format OR numeric_value_out_of_range THEN RETURN false;END;
 IF coalesce(jsonb_typeof(r)='object' AND r?&ARRAY['operationId','recoveryEpoch','returnId','moneyMovementId'] AND r-ARRAY['operationId','recoveryEpoch','returnId','moneyMovementId']='{}'::jsonb AND crest_private.unclassified_uuid(r->'operationId') AND crest_private.unclassified_uuid(r->'recoveryEpoch') AND crest_private.unclassified_uuid(r->'returnId') AND crest_private.unclassified_uuid(r->'moneyMovementId'),false) IS NOT TRUE THEN RETURN false;END IF;
 IF(SELECT count(DISTINCT value) FROM jsonb_each(r))<>4 THEN RETURN false;END IF;
 IF coalesce(jsonb_typeof(body->'channel')='object' AND body->'channel'?&ARRAY['channelId','version'] AND(body->'channel')-ARRAY['channelId','version']='{}'::jsonb AND crest_private.unclassified_uuid(body->'channel'->'channelId') AND jsonb_typeof(body->'channel'->'version')='string' AND body->'channel'->>'version'~'^[1-9][0-9]{0,18}$',false) IS NOT TRUE THEN RETURN false;END IF;
 IF(body->'channel'->>'version')::numeric>9223372036854775807 THEN RETURN false;END IF;
 IF body->>'action'='return' THEN IF body->'reversesId'<>'null'::jsonb OR body->'originalSourceSha256'<>'null'::jsonb THEN RETURN false;END IF;ELSE IF NOT crest_private.unclassified_uuid(body->'reversesId') OR body->'reversesId'=r->'returnId' OR jsonb_typeof(body->'originalSourceSha256')<>'string' OR(body->>'originalSourceSha256')!~'^[a-f0-9]{64}$' THEN RETURN false;END IF;END IF;
 RETURN coalesce(jsonb_typeof(x)='object' AND x?&ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence'] AND x-ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(x->'envelopeId') AND crest_private.business_transfer_text(x->'rawReference',1000) AND x->>'confirmedOn'=body->>'effectiveOn' AND x->>'signedCents'=CASE WHEN body->>'action'='return' THEN '-'||(body->>'cents') ELSE body->>'cents' END AND x->>'providerStatus'='confirmed' AND crest_private.unclassified_document(x->'evidence')
 AND jsonb_typeof(x->'identity')='object' AND x->'identity'?&ARRAY['namespace','id'] AND(x->'identity')-ARRAY['namespace','id']='{}'::jsonb AND jsonb_typeof(x->'identity'->'namespace')='string' AND x->'identity'->>'namespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' AND crest_private.business_transfer_text(x->'identity'->'id',200)
 AND jsonb_typeof(body->'confirmation')='object' AND body->'confirmation'?&ARRAY['kind','confirmed','evidence'] AND(body->'confirmation')-ARRAY['kind','confirmed','evidence']='{}'::jsonb AND body->'confirmation'->>'kind'=CASE WHEN body->>'action'='return' THEN 'mistaken_incoming' ELSE 'linked_bank_recredit' END AND body->'confirmation'->'confirmed'='true'::jsonb AND crest_private.unclassified_document(body->'confirmation'->'evidence')
 AND jsonb_typeof(body->'approval')='object' AND body->'approval'?&ARRAY['actorId','evidence'] AND(body->'approval')-ARRAY['actorId','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'approval'->'actorId') AND crest_private.unclassified_document(body->'approval'->'evidence'),false);
END $valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_inflow_return_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_inflow_return_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_inflow_return_context(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,item uuid,channel uuid,on_date date,action_kind text,requested_cents bigint,parent_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;context jsonb;BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 context:=crest_private.unclassified_inflow_return_context(business,actor,epoch,item,channel,on_date,action_kind,requested_cents,parent_id,auth->>'timezone');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 RETURN context;
END $read$;
CREATE FUNCTION crest_commands.record_fictional_unclassified_inflow_return(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $record$
DECLARE auth jsonb;context jsonb;banking jsonb;digest text;claim uuid;saved crest_private.operations;r crest.unclassified_inflow_returns;g uuid;journal uuid;receipt jsonb;sign integer;
BEGIN
 IF NOT crest_private.valid_unclassified_inflow_return_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'approval'->>'actorId') IS DISTINCT FROM(business::text,operation::text,epoch::text,actor::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.return',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_inflow.return',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN
  SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.unclassified_inflow.return' AND o.state='committed';
  IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 -- A competing committed return invalidates review before capacity is evaluated.
 IF(body->>'expectedRevision')::bigint<>(SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,(body->>'itemId')::uuid)) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SOURCE_CHANGED';END IF;
 context:=crest_private.unclassified_inflow_return_context(business,actor,epoch,(body->>'itemId')::uuid,(body->'channel'->>'channelId')::uuid,(body->>'effectiveOn')::date,body->>'action',(body->>'cents')::bigint,(body->>'reversesId')::uuid,auth->>'timezone');banking:=context->'banking';
 IF body->>'sourceSha256' IS DISTINCT FROM context->>'sourceSha256' OR body->>'rangeSelectionSha256' IS DISTINCT FROM context->'selection'->>'sha256' OR body->>'expectedRevision' IS DISTINCT FROM context->>'revision' OR body->>'fundingOriginId' IS DISTINCT FROM context->'root'->>'fundingOriginId' OR body->'channel'->>'version' IS DISTINCT FROM banking->'channel'->'channel'->>'version' OR(body->>'action'='bank_recredit' AND body->>'originalSourceSha256' IS DISTINCT FROM context->'parent'->>'sourceSha256') THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SOURCE_CHANGED';END IF;
 r.id:=(body->'reference'->>'returnId')::uuid;r.business_id:=business;r.item_id:=(body->>'itemId')::uuid;r.funding_origin_id:=(body->>'fundingOriginId')::uuid;r.action:=body->>'action';r.cents:=(body->>'cents')::bigint;r.effective_on:=(body->>'effectiveOn')::date;r.ranges:=context->'selection'->'ranges';r.event_id:=gen_random_uuid();r.money_movement_id:=(body->'reference'->>'moneyMovementId')::uuid;r.evidence_id:=(body->'externalEvidence'->>'envelopeId')::uuid;r.channel_version_id:=(banking->'channel'->>'versionId')::uuid;r.clearing_mapping_id:=(banking->'clearingMapping'->>'id')::uuid;r.reverses_id:=(body->>'reversesId')::uuid;r.original_source_sha256:=body->>'originalSourceSha256';r.revision:=(context->>'revision')::bigint+1;sign:=CASE WHEN r.action='return' THEN -1 ELSE 1 END;r.unidentified_after:=(context->>'unidentifiedCents')::bigint+sign*r.cents;r.operation_id:=operation;r.created_by:=actor;r.created_at:=clock_timestamp();r.source_version:=1;r.request:=body;r.review_context:=crest_private.compact_unclassified_inflow_return_context(context);r.source_sha256:=crest_private.unclassified_inflow_return_digest(r);
 INSERT INTO crest.external_money_evidence(id,business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(r.evidence_id,business,banking->'channel'->'channel'->>'providerNamespace',(banking->'channel'->'channel'->>'accountId')::uuid,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',r.effective_on,sign*r.cents,'USD');
 INSERT INTO crest.unclassified_inflow_returns SELECT r.*;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id INTO g;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,unclassified_money_item_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(r.event_id,business,g,1,r.item_id,(banking->'period'->>'id')::uuid,(banking->'period'->>'generation')::bigint,r.effective_on,auth->>'timezone','P35',1);
 INSERT INTO crest.money_movements(id,business_id,event_id,account_id,evidence_id,signed_cents,unclassified_money_item_id) VALUES(r.money_movement_id,business,r.event_id,(banking->'channel'->'channel'->>'accountId')::uuid,r.evidence_id,sign*r.cents,r.item_id);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,r.event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,unclassified_money_item_id) VALUES(business,journal,(banking->'clearingMapping'->>'accountId')::uuid,'unclassified_inflow_return_clearing',CASE WHEN sign=-1 THEN r.cents ELSE 0 END,CASE WHEN sign=1 THEN r.cents ELSE 0 END,r.clearing_mapping_id,r.item_id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,unclassified_money_item_id) VALUES(business,journal,(banking->'channel'->'channel'->>'accountId')::uuid,'unclassified_inflow_return_money',CASE WHEN sign=1 THEN r.cents ELSE 0 END,CASE WHEN sign=-1 THEN r.cents ELSE 0 END,r.money_movement_id,r.item_id);
 receipt:=crest_private.unclassified_inflow_return_receipt(r);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'unclassified_inflow_returns',r.id,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
CREATE FUNCTION crest_commands.lookup_fictional_unclassified_inflow_return(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r crest.unclassified_inflow_returns;BEGIN
 IF NOT crest_private.valid_unclassified_inflow_return_request(body) OR(body->>'businessId',body->'approval'->>'actorId') IS DISTINCT FROM(business::text,actor::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',body->'reference'->>'operationId',true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,(body->'reference'->>'operationId')::uuid,actor) AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN body->'reference'->>'recoveryEpoch'=review_epoch::text THEN 'absent' ELSE 'review_required' END);END IF;
 SELECT * INTO r FROM crest.unclassified_inflow_returns WHERE(business_id,id,operation_id,created_by)=(business,(body->'reference'->>'returnId')::uuid,saved.operation_id,actor);
 IF r.id IS NULL OR saved.command_type<>'finance.unclassified_inflow.return' OR saved.recovery_epoch::text IS DISTINCT FROM body->'reference'->>'recoveryEpoch' OR r.request IS DISTINCT FROM body OR saved.result IS DISTINCT FROM crest_private.unclassified_inflow_return_receipt(r) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_inflow_return_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,date,text,bigint,uuid),crest_commands.record_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_unclassified_inflow_return(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $proof$
DECLARE r crest.unclassified_inflow_returns;i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;x crest.external_money_evidence;v crest.money_channel_versions;m crest.account_mapping_versions;context jsonb;receipt jsonb;journal uuid;sign integer;
BEGIN
 SELECT * INTO STRICT r FROM crest.unclassified_inflow_returns WHERE(business_id,event_id)=(business,event);
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,r.item_id);
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,r.operation_id);
 SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,r.evidence_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,r.channel_version_id);
 SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,r.clearing_mapping_id);
 IF NOT crest_private.valid_unclassified_inflow_return_request(r.request) OR r.source_version<>1 OR r.source_sha256<>crest_private.unclassified_inflow_return_digest(r) OR(i.kind,i.funding_origin_id,i.currency) IS DISTINCT FROM('inflow',r.funding_origin_id,'USD') OR r.effective_on<i.actual_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SOURCE_REQUIRED';END IF;
 context:=crest_private.unclassified_inflow_return_context(business,r.created_by,o.recovery_epoch,r.item_id,v.channel_id,r.effective_on,r.action,r.cents,r.reverses_id,e.time_zone,g.commit_sequence,(r.review_context->>'businessOn')::date);
 IF r.review_context IS DISTINCT FROM crest_private.compact_unclassified_inflow_return_context(context) OR r.request->>'sourceSha256' IS DISTINCT FROM context->>'sourceSha256' OR r.request->>'rangeSelectionSha256' IS DISTINCT FROM context->'selection'->>'sha256' OR r.ranges IS DISTINCT FROM context->'selection'->'ranges' OR r.revision<>(context->>'revision')::bigint+1 OR r.unidentified_after IS DISTINCT FROM ((context->>'unidentifiedCents')::bigint+CASE WHEN r.action='return' THEN -r.cents ELSE r.cents END) OR(r.review_context->>'businessOn')::date<r.effective_on OR(r.review_context->>'businessOn')::date>(g.created_at AT TIME ZONE e.time_zone)::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_REVIEW_REQUIRED';END IF;
 IF(r.request->>'businessId',r.request->'reference'->>'operationId',r.request->'reference'->>'recoveryEpoch',r.request->'reference'->>'returnId',r.request->'reference'->>'moneyMovementId',r.request->>'itemId',r.request->>'fundingOriginId',r.request->>'action',r.request->>'cents',r.request->>'effectiveOn',r.request->'channel'->>'channelId',r.request->'channel'->>'version',r.request->>'expectedRevision',r.request->>'reversesId',r.request->>'originalSourceSha256',r.request->'approval'->>'actorId') IS DISTINCT FROM(business::text,r.operation_id::text,o.recovery_epoch::text,r.id::text,r.money_movement_id::text,r.item_id::text,r.funding_origin_id::text,r.action,r.cents::text,to_char(r.effective_on,'YYYY-MM-DD'),v.channel_id::text,v.version::text,(r.revision-1)::text,r.reverses_id::text,r.original_source_sha256,r.created_by::text) OR(r.action='bank_recredit' AND r.original_source_sha256 IS DISTINCT FROM context->'parent'->>'sourceSha256') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_BODY_REQUIRED';END IF;
 receipt:=crest_private.unclassified_inflow_return_receipt(r);sign:=CASE WHEN r.action='return' THEN -1 ELSE 1 END;
 IF(e.template,e.template_version,e.event_sequence,e.effective_on,e.unclassified_money_item_id,e.period_id::text,e.period_generation::text) IS DISTINCT FROM('P35',1,1,r.effective_on,r.item_id,context->'banking'->'period'->>'id',context->'banking'->'period'->>'generation') OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(r.operation_id,r.created_by,o.recovery_epoch) OR(o.command_type,o.actor_id,o.state,o.result_schema_version,o.result) IS DISTINCT FROM('finance.unclassified_inflow.return',r.created_by,'committed',1,receipt) OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.return',1,business,r.created_by,o.recovery_epoch,r.request)::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_OPERATION_REQUIRED';END IF;
 IF(r.channel_version_id::text,r.clearing_mapping_id::text) IS DISTINCT FROM(context->'banking'->'channel'->>'versionId',context->'banking'->'clearingMapping'->>'id') OR(x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,r.request->'externalEvidence'->'identity'->>'namespace',r.request->'externalEvidence'->'identity'->>'id',r.request->'externalEvidence'->>'rawReference','exact_case_v1',r.effective_on,sign*r.cents,'USD') OR r.evidence_id::text IS DISTINCT FROM r.request->'externalEvidence'->>'envelopeId' OR NOT EXISTS(SELECT FROM crest.money_movements z WHERE(z.business_id,z.id,z.event_id,z.account_id,z.evidence_id,z.signed_cents,z.unclassified_money_item_id)=(business,r.money_movement_id,event,v.account_id,r.evidence_id,sign*r.cents,r.item_id)) OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_MONEY_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id) AS(SELECT m.account_id,'unclassified_inflow_return_clearing'::text,CASE WHEN sign=-1 THEN r.cents ELSE 0 END,CASE WHEN sign=1 THEN r.cents ELSE 0 END,m.id,NULL::uuid,r.item_id UNION ALL SELECT v.account_id,'unclassified_inflow_return_money',CASE WHEN sign=1 THEN r.cents ELSE 0 END,CASE WHEN sign=-1 THEN r.cents ELSE 0 END,NULL,r.money_movement_id,r.item_id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_JOURNAL_REQUIRED';END IF;
 IF(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=(business,r.operation_id,r.created_by,r.created_by,'unclassified_inflow_returns',r.id,1,'record',r.request->>'reason') AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt) AND a.origin='manual' AND a.import_row_id IS NULL)<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_AUDIT_REQUIRED';END IF;
END $proof$;
CREATE FUNCTION crest_private.check_unclassified_inflow_return() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $check$
DECLARE target_event uuid;BEGIN
 IF TG_TABLE_NAME='unclassified_inflow_returns' THEN target_event:=NEW.event_id;
 ELSE SELECT r.event_id INTO target_event FROM crest.unclassified_inflow_returns r WHERE(r.business_id,r.operation_id,r.created_by)=(NEW.business_id,NEW.operation_id,NEW.actor_id);END IF;
 IF target_event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_unclassified_inflow_return(NEW.business_id,target_event);RETURN NULL;
END $check$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_inflow_return(uuid,uuid),crest_private.check_unclassified_inflow_return() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_inflow_return() TO crest_schema_owner;
DO $dispatch$ DECLARE definition text;body text;changed text;at integer;BEGIN
 SELECT pg_get_functiondef(p.oid),p.prosrc INTO STRICT definition,body FROM pg_proc p WHERE p.oid='crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 at:=strpos(body,'BEGIN');IF at=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_DISPATCH_REQUIRED';END IF;
 changed:=substring(body FROM 1 FOR at+4)||' IF EXISTS(SELECT FROM crest.unclassified_inflow_returns WHERE business_id=$1 AND event_id=$2) THEN PERFORM crest_private.verify_unclassified_inflow_return($1,$2);RETURN;END IF;'||substring(body FROM at+5);
 EXECUTE replace(definition,body,changed);
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER inflow_return_posted AFTER INSERT ON crest.unclassified_inflow_returns DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_unclassified_inflow_return();
CREATE CONSTRAINT TRIGGER inflow_return_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_inflow.return' AND NEW.state='committed') EXECUTE FUNCTION crest_private.check_unclassified_inflow_return();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_inflow_return_digest(r crest.unclassified_inflow_returns) RETURNS text LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO,YMD' AS $digest$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-inflow-return-source.v1',r.source_version,r.business_id,r.id,r.item_id,r.funding_origin_id,r.action,r.cents::text,r.effective_on,r.ranges,r.event_id,r.money_movement_id,r.evidence_id,r.channel_version_id,r.clearing_mapping_id,r.reverses_id,r.original_source_sha256,r.revision::text,r.unidentified_after::text,r.operation_id,r.created_by,r.created_at,r.request,r.review_context)::text,'UTF8')),'hex');
$digest$;
CREATE FUNCTION crest_private.unclassified_inflow_return_receipt(r crest.unclassified_inflow_returns) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'returnId',r.id,'itemId',r.item_id,'fundingOriginId',r.funding_origin_id,'operationId',r.operation_id,'eventId',r.event_id,'moneyMovementId',r.money_movement_id,'externalEvidenceId',r.evidence_id,'body',r.request,'ranges',r.ranges,'revision',r.revision::text,'unidentifiedCents',r.unidentified_after::text,'sourceSha256',r.source_sha256);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.unclassified_inflow_return_digest(crest.unclassified_inflow_returns),crest_private.unclassified_inflow_return_receipt(crest.unclassified_inflow_returns) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_inflow_return_digest(crest.unclassified_inflow_returns),crest_private.unclassified_inflow_return_receipt(crest.unclassified_inflow_returns) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.unclassified_inflow_return_context(business uuid,actor uuid,epoch uuid,item uuid,channel uuid,on_date date,action_kind text,requested_cents bigint,parent_id uuid,zone text,before_sequence bigint DEFAULT NULL,captured_on date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $context$
DECLARE i crest.unclassified_money_items;parent crest.unclassified_inflow_returns;banking jsonb;history jsonb;material jsonb;selection jsonb:='[]';available_json jsonb;initial_sequence bigint;used nummultirange;available nummultirange;eligible nummultirange;parent_live nummultirange;later_restored nummultirange;part numrange;from_cent numeric;take_cents numeric;left_cents numeric;unidentified numeric;active_sum numeric;union_sum numeric;revision bigint;
BEGIN
 IF business IS NULL OR actor IS NULL OR epoch IS NULL OR item IS NULL OR channel IS NULL OR on_date IS NULL OR requested_cents IS NULL OR requested_cents<=0 OR action_kind IS NULL OR zone IS NULL OR action_kind NOT IN('return','bank_recredit') OR(action_kind='return')<>(parent_id IS NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id,kind)=(business,item,'inflow');
 SELECT g.commit_sequence INTO STRICT initial_sequence FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(e.business_id,e.id)=(business,i.event_id);
 IF on_date<i.actual_on OR i.funding_origin_id IS NULL OR i.currency<>'USD' OR EXISTS(SELECT FROM crest.customer_fund_lots f WHERE(f.business_id,f.origin_id)=(business,i.funding_origin_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_ROOT_REQUIRED';END IF;
 IF(SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,item))>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_HISTORY_CAPACITY_REQUIRED';END IF;
 IF EXISTS(WITH prior AS(SELECT r.source_version,r.source_sha256,r.revision,crest_private.unclassified_inflow_return_digest(r) AS computed_sha,row_number() OVER(ORDER BY g.commit_sequence,e.event_sequence,r.id) AS ordinal FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence)) SELECT FROM prior r WHERE r.source_version<>1 OR r.source_sha256<>r.computed_sha OR r.revision<>r.ordinal) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_HISTORY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'businessId',r.business_id,'itemId',r.item_id,'fundingOriginId',r.funding_origin_id,'operationId',r.operation_id,'eventId',r.event_id,'groupSequence',g.commit_sequence::text,'eventSequence',e.event_sequence,'componentSequence',1,'action',CASE WHEN r.action='return' THEN 'classify' ELSE 'reverse' END,'cause','mistaken_return','cents',r.cents::text,'effectiveOn',r.effective_on,'ranges',r.ranges,'reversesId',r.reverses_id,'originalSourceSha256',r.original_source_sha256,'sourceSha256',r.source_sha256) ORDER BY g.commit_sequence,e.event_sequence,r.id),'[]') INTO history
 FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
 revision:=jsonb_array_length(history);
 WITH prior AS(SELECT r.* FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence)),
 recredits AS(SELECT reverses_id,range_agg(crest_private.unclassified_inflow_ranges(i.cents,ranges)) AS restored FROM prior WHERE action='bank_recredit' GROUP BY reverses_id),
 active AS(SELECT p.id,crest_private.unclassified_inflow_ranges(i.cents,p.ranges)-coalesce(c.restored,'{}'::nummultirange) AS portions FROM prior p LEFT JOIN recredits c ON c.reverses_id=p.id WHERE p.action='return')
 SELECT coalesce(range_agg(portions),'{}'::nummultirange),coalesce(sum((SELECT coalesce(sum(upper(s)-lower(s)),0) FROM unnest(portions) s)),0) INTO used,active_sum FROM active;
 SELECT coalesce(sum(upper(s)-lower(s)),0) INTO union_sum FROM unnest(used) s;
 IF active_sum<>union_sum OR union_sum>i.cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_OVERLAP_REQUIRED';END IF;
 available:=nummultirange(numrange(0,i.cents::numeric,'[)'))-used;unidentified:=i.cents::numeric-union_sum;
 IF action_kind='return' THEN
  SELECT coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,r.ranges)),'{}'::nummultirange) INTO later_restored FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id,r.action)=(business,item,'bank_recredit') AND r.effective_on>on_date AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
  eligible:=available-later_restored;
 ELSE
  SELECT r.* INTO STRICT parent FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.id,r.item_id,r.action)=(business,parent_id,item,'return') AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
  IF parent.funding_origin_id<>i.funding_origin_id OR parent.effective_on>on_date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_PARENT_REQUIRED';END IF;
  SELECT crest_private.unclassified_inflow_ranges(i.cents,parent.ranges)-coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,r.ranges)),'{}'::nummultirange) INTO parent_live FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.reverses_id,r.action)=(business,parent_id,'bank_recredit') AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
  eligible:=parent_live;
 END IF;
 left_cents:=requested_cents;
 FOR part IN SELECT s FROM unnest(eligible) s ORDER BY lower(s) LOOP
  EXIT WHEN left_cents=0;from_cent:=lower(part);take_cents:=least(left_cents,upper(part)-from_cent);
  selection:=selection||jsonb_build_array(jsonb_build_object('offsetCents',from_cent::text,'cents',take_cents::text));left_cents:=left_cents-take_cents;
 END LOOP;
 IF left_cents<>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CAPACITY_REQUIRED';END IF;
 banking:=crest_private.unclassified_money_source_context(business,actor,epoch,'inflow',channel,on_date,zone);
 IF before_sequence IS NOT NULL THEN
  IF captured_on IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CAPTURE_REQUIRED';END IF;
  banking:=(banking-'sourceSha256')||jsonb_build_object('externalEvidence',crest_private.unclassified_prior_economic_identities(business,before_sequence),'businessOn',captured_on);
  banking:=banking||jsonb_build_object('sourceSha256',encode(sha256(convert_to(banking::text,'UTF8')),'hex'));
 END IF;
 IF(banking->'clearingMapping'->>'accountId')::uuid IS DISTINCT FROM(SELECT account_id FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CONTROL_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('offsetCents',lower(s)::text,'cents',(upper(s)-lower(s))::text) ORDER BY lower(s)),'[]') INTO available_json FROM unnest(available) s;
 material:=jsonb_build_object('profile','crest.unclassified-inflow-return-context.v1','businessId',business,'ownerActorId',actor,'recoveryEpoch',epoch,'businessOn',banking->'businessOn','root',jsonb_build_object('itemId',i.id,'fundingOriginId',i.funding_origin_id,'originalCents',i.cents::text,'actualOn',i.actual_on,'initialEventId',i.event_id,'groupSequence',initial_sequence::text,'originalEvidenceSha256',i.evidence_sha256),'action',action_kind,'cents',requested_cents::text,'effectiveOn',on_date,'banking',banking,'history',history,'revision',revision::text,'unidentifiedCents',unidentified::text,'availableRanges',available_json,'parent',CASE WHEN parent_id IS NULL THEN 'null'::jsonb ELSE jsonb_build_object('returnId',parent.id,'effectiveOn',parent.effective_on,'sourceSha256',parent.source_sha256) END,'selection',jsonb_build_object('cents',requested_cents::text,'ranges',selection,'sha256',encode(sha256(convert_to(selection::text,'UTF8')),'hex')));
 IF octet_length(material::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CONTEXT_CAPACITY_REQUIRED';END IF;
 RETURN material||jsonb_build_object('sourceSha256',encode(sha256(convert_to(material::text,'UTF8')),'hex'));
END $context$;
REVOKE ALL ON FUNCTION crest_private.unclassified_inflow_return_context(uuid,uuid,uuid,uuid,uuid,date,text,bigint,uuid,text,bigint,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_inflow_return_context(uuid,uuid,uuid,uuid,uuid,date,text,bigint,uuid,text,bigint,date) TO crest_finance_integrity_owner;
CREATE FUNCTION crest_private.compact_unclassified_inflow_return_context(context jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $compact$
 SELECT(context-ARRAY['history','availableRanges','banking','selection'])||jsonb_build_object('historyCount',jsonb_array_length(context->'history'),'externalEvidenceCount',jsonb_array_length(context->'banking'->'externalEvidence'),'banking',(context->'banking')-'externalEvidence','selection',(context->'selection')-'ranges');
$compact$;
REVOKE ALL ON FUNCTION crest_private.compact_unclassified_inflow_return_context(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.compact_unclassified_inflow_return_context(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
