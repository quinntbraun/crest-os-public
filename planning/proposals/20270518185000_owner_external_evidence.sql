-- Held nonposting external-evidence boundary; NOT registered or runtime-admitted.
-- The migration coordinator owns the transaction.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>157
 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270517185000' AND name='owner_actual_capital_return')
 OR to_regclass('crest.owner_external_envelopes') IS NOT NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;

CREATE FUNCTION crest_private.owner_external_evidence_content(body jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $content$
DECLARE item jsonb;proof jsonb;ordered jsonb;total numeric:=0;seen uuid[]:='{}';d date;amount bigint;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['externalOn','signedCents','providerStatus','rawReference','evidence','reason','allocations']
 OR body-ARRAY['externalOn','signedCents','providerStatus','rawReference','evidence','reason','allocations']<>'{}'::jsonb
 OR octet_length(body::text)>131072 OR jsonb_typeof(body->'externalOn') IS DISTINCT FROM 'string' OR body->>'externalOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 OR jsonb_typeof(body->'signedCents') IS DISTINCT FROM 'string' OR body->>'signedCents'!~'^(0|-?[1-9][0-9]{0,18})$'
 OR jsonb_typeof(body->'providerStatus') IS DISTINCT FROM 'string' OR body->>'providerStatus' NOT IN('unknown','pending','confirmed','failed','reversed')
 OR jsonb_typeof(body->'allocations') IS DISTINCT FROM 'array' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';
 END IF;
 BEGIN d:=(body->>'externalOn')::date;amount:=(body->>'signedCents')::bigint;
 EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format OR numeric_value_out_of_range THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END;
 IF d NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31' OR to_char(d,'YYYY-MM-DD')<>body->>'externalOn'
 OR jsonb_array_length(body->'allocations') NOT BETWEEN 1 AND 100 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(jsonb_build_array(body->'rawReference',body->'reason')) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'string' OR char_length(item#>>'{}') NOT BETWEEN 1 AND 1000
  OR item#>>'{}'<>btrim(item#>>'{}') OR item#>>'{}'~'[[:cntrl:]]' THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 END LOOP;
 FOR item IN SELECT value FROM jsonb_array_elements(body->'allocations') LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['id','scope','signedCents','reason','evidence']
  OR item-ARRAY['id','scope','signedCents','reason','evidence']<>'{}'::jsonb
  OR jsonb_typeof(item->'id') IS DISTINCT FROM 'string' OR item->>'id'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
  OR jsonb_typeof(item->'scope') IS DISTINCT FROM 'string' OR item->>'scope' NOT IN('business','personal','unknown')
  OR jsonb_typeof(item->'signedCents') IS DISTINCT FROM 'string' OR item->>'signedCents'!~'^-?[1-9][0-9]{0,18}$'
  OR jsonb_typeof(item->'reason') IS DISTINCT FROM 'string' OR char_length(item->>'reason') NOT BETWEEN 1 AND 1000
  OR item->>'reason'<>btrim(item->>'reason') OR item->>'reason'~'[[:cntrl:]]' THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
  IF (item->>'id')::uuid=ANY(seen) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
  seen:=array_append(seen,(item->>'id')::uuid);
  BEGIN total:=total+(item->>'signedCents')::bigint;
  EXCEPTION WHEN numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END;
 END LOOP;
 FOR proof IN SELECT body->'evidence' UNION ALL SELECT value->'evidence' FROM jsonb_array_elements(body->'allocations') LOOP
  IF jsonb_typeof(proof) IS DISTINCT FROM 'object' OR NOT proof?&ARRAY['reference','sha256'] OR proof-ARRAY['reference','sha256']<>'{}'::jsonb
  OR jsonb_typeof(proof->'reference') IS DISTINCT FROM 'string' OR char_length(proof->>'reference') NOT BETWEEN 1 AND 200
  OR proof->>'reference'<>btrim(proof->>'reference') OR proof->>'reference'~'[[:cntrl:]]'
  OR jsonb_typeof(proof->'sha256') IS DISTINCT FROM 'string' OR proof->>'sha256'!~'^[a-f0-9]{64}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 END LOOP;
 IF total<>amount THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_PARTITION_REQUIRED';END IF;
 SELECT jsonb_agg(value ORDER BY value->>'id' COLLATE "C") INTO ordered FROM jsonb_array_elements(body->'allocations');
 RETURN jsonb_set(body,'{allocations}',ordered);
END $content$;
REVOKE ALL ON FUNCTION crest_private.owner_external_evidence_content(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_evidence_content(jsonb) TO crest_finance_account_owner,crest_finance_integrity_owner;

CREATE TABLE crest.owner_external_envelopes(
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),channel_id uuid NOT NULL,
 id_namespace text NOT NULL CHECK(id_namespace~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'),
 external_id text NOT NULL CHECK(char_length(external_id)>=1 AND char_length(external_id)<=200 AND external_id=btrim(external_id) AND external_id!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,channel_id,id_namespace,external_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE TABLE crest.owner_external_evidence_revisions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,envelope_id uuid NOT NULL,sequence bigint NOT NULL CHECK(sequence>0),
 previous_revision_id uuid,channel_version_id uuid NOT NULL,content jsonb NOT NULL,
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 CHECK((sequence=1)=(previous_revision_id IS NULL)),CHECK(previous_revision_id IS DISTINCT FROM id),
 CHECK(content=crest_private.owner_external_evidence_content(content)),
 UNIQUE(business_id,id),UNIQUE(business_id,envelope_id,id),UNIQUE(business_id,envelope_id,sequence),
 UNIQUE(business_id,envelope_id,previous_revision_id),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,envelope_id) REFERENCES crest.owner_external_envelopes(business_id,id),
 FOREIGN KEY(business_id,envelope_id,previous_revision_id) REFERENCES crest.owner_external_evidence_revisions(business_id,envelope_id,id),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
DO $policies$
DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_external_envelopes','owner_external_evidence_revisions'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);
  EXECUTE format('CREATE POLICY external_evidence_read ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation);
  EXECUTE format('CREATE POLICY external_evidence_integrity ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
  EXECUTE format('CREATE POLICY external_evidence_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=%I.operation_id AND o.actor_id=%I.created_by AND o.command_type=''finance.owner.external_evidence.save'' AND o.state=''pending''))',relation,relation,relation,relation);
  EXECUTE format('CREATE TRIGGER external_evidence_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation);
 END LOOP;
END $policies$;
CREATE POLICY external_evidence_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.owner.external_evidence.save' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_evidence_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.owner.external_evidence.save' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY external_evidence_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.owner.external_evidence.save' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.owner.external_evidence.save' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY external_evidence_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.external_evidence.save');
CREATE POLICY external_evidence_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_external_evidence_revisions');
CREATE POLICY external_evidence_audit_original ON crest_private.audit_events FOR SELECT TO crest_finance_account_owner
 USING(entity_kind='owner_external_evidence_revisions' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_evidence_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='owner_external_evidence_revisions' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_owner_external_evidence_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE r crest.owner_external_evidence_revisions;e crest.owner_external_envelopes;v crest.money_channel_versions;p crest.owner_external_evidence_revisions;op record;receipt jsonb;body jsonb;
BEGIN
 IF TG_TABLE_NAME='owner_external_envelopes' THEN
  SELECT * INTO STRICT r FROM crest.owner_external_evidence_revisions WHERE business_id=NEW.business_id AND envelope_id=NEW.id AND sequence=1;
 ELSE r:=NEW;END IF;
 SELECT * INTO STRICT e FROM crest.owner_external_envelopes WHERE(business_id,id)=(r.business_id,r.envelope_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(r.business_id,r.channel_version_id);
 IF v.channel_id<>e.channel_id OR v.ownership_scope<>'mixed_personal' OR NOT v.active OR v.ownership_evidence IS NULL
 OR v.effective_from>(r.content->>'externalOn')::date OR v.id IS DISTINCT FROM(SELECT id FROM crest.money_channel_versions WHERE business_id=r.business_id AND channel_id=e.channel_id AND effective_from<=(r.content->>'externalOn')::date ORDER BY effective_from DESC LIMIT 1)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_CHANNEL_REQUIRED';END IF;
 IF r.sequence=1 THEN
  IF(e.operation_id,e.created_by) IS DISTINCT FROM(r.operation_id,r.created_by) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_CHAIN_REQUIRED';END IF;
 ELSE
  SELECT * INTO STRICT p FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id,id)=(r.business_id,r.envelope_id,r.previous_revision_id);
  IF r.sequence<>p.sequence+1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_CHAIN_REQUIRED';END IF;
 END IF;
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch
 INTO STRICT op FROM crest_private.operations WHERE(business_id,operation_id)=(r.business_id,r.operation_id);
 body:=jsonb_build_object('reference',jsonb_build_object('operationId',r.operation_id,'recoveryEpoch',op.recovery_epoch,'envelopeId',e.id,'revisionId',r.id),'channelId',v.channel_id,'channelVersion',v.version::text,'identity',jsonb_build_object('namespace',e.id_namespace,'id',e.external_id),'previousRevisionId',r.previous_revision_id,'content',r.content);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'operationId',r.operation_id,'envelopeId',e.id,'revisionId',r.id,'previousRevisionId',r.previous_revision_id,'sequence',r.sequence::text,'channelId',v.channel_id,'channelVersionId',v.id,'identity',body->'identity','content',r.content);
 IF op.command_type<>'finance.owner.external_evidence.save' OR op.state<>'committed' OR op.schema_version<>1 OR op.result_schema_version<>1 OR op.result IS DISTINCT FROM receipt
 OR op.actor_id<>r.created_by OR op.created_by<>r.created_by OR op.origin<>'manual' OR op.import_row_id IS NOT NULL
 OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.external_evidence.save',1,r.business_id,r.created_by,op.recovery_epoch,body)::text,'UTF8')),'hex')
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=(r.business_id,r.operation_id,r.created_by,'owner_external_evidence_revisions',r.id,1,'record',r.content->>'reason') AND a.created_by=r.created_by AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_AUDIT_REQUIRED';END IF;
 RETURN NULL;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_external_evidence_revision() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_external_evidence_revision() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_external_envelope_verify AFTER INSERT ON crest.owner_external_envelopes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_owner_external_evidence_revision();
CREATE CONSTRAINT TRIGGER owner_external_revision_verify AFTER INSERT ON crest.owner_external_evidence_revisions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_owner_external_evidence_revision();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_owner_external_evidence(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE ref jsonb;content jsonb;identity jsonb;auth jsonb;channel crest.money_channel_versions;root crest.owner_external_envelopes;prior crest_private.operations;previous crest.owner_external_evidence_revisions;
 operation uuid;envelope uuid;revision uuid;predecessor uuid;selected_channel_id uuid;channel_version bigint;sequence bigint;claimed uuid;payload text;receipt jsonb;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','channelId','channelVersion','identity','previousRevisionId','content']
 OR body-ARRAY['reference','channelId','channelVersion','identity','previousRevisionId','content']<>'{}'::jsonb OR octet_length(body::text)>135168
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 ref:=body->'reference';identity:=body->'identity';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','envelopeId','revisionId'] OR ref-ARRAY['operationId','recoveryEpoch','envelopeId','revisionId']<>'{}'::jsonb
 OR EXISTS(SELECT FROM jsonb_each(ref) WHERE jsonb_typeof(value) IS DISTINCT FROM 'string' OR value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$')
 OR (SELECT count(DISTINCT value) FROM jsonb_each(ref))<>4
 OR jsonb_typeof(identity) IS DISTINCT FROM 'object' OR NOT identity?&ARRAY['namespace','id'] OR identity-ARRAY['namespace','id']<>'{}'::jsonb
 OR jsonb_typeof(identity->'namespace') IS DISTINCT FROM 'string' OR identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
 OR jsonb_typeof(identity->'id') IS DISTINCT FROM 'string' OR char_length(identity->>'id') NOT BETWEEN 1 AND 200 OR identity->>'id'<>btrim(identity->>'id') OR identity->>'id'~'[[:cntrl:]]'
 OR jsonb_typeof(body->'channelId') IS DISTINCT FROM 'string' OR body->>'channelId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR jsonb_typeof(body->'channelVersion') IS DISTINCT FROM 'string' OR body->>'channelVersion'!~'^[1-9][0-9]{0,18}$'
 OR NOT(body->'previousRevisionId'='null'::jsonb OR(jsonb_typeof(body->'previousRevisionId')='string' AND body->>'previousRevisionId'~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 operation:=(ref->>'operationId')::uuid;envelope:=(ref->>'envelopeId')::uuid;revision:=(ref->>'revisionId')::uuid;predecessor:=(body->>'previousRevisionId')::uuid;
 selected_channel_id:=(body->>'channelId')::uuid;
 BEGIN channel_version:=(body->>'channelVersion')::bigint;
 EXCEPTION WHEN numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END;
 IF expected_epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>expected_epoch OR predecessor=revision THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 content:=crest_private.owner_external_evidence_content(body->'content');body:=jsonb_set(body,'{content}',content);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 payload:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_evidence.save',1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.owner.external_evidence.save',1,expected_epoch,payload,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO prior FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,operation);
  IF NOT FOUND OR prior.state<>'committed' OR(prior.recovery_epoch,prior.payload_hash) IS DISTINCT FROM(expected_epoch,payload) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',prior.result);
 END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF(content->>'externalOn')::date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business AND v.channel_id=selected_channel_id AND v.effective_from<=(content->>'externalOn')::date ORDER BY v.effective_from DESC LIMIT 1;
 IF NOT FOUND OR channel.version<>channel_version OR NOT channel.active OR channel.ownership_scope<>'mixed_personal' OR channel.ownership_evidence IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_CHANNEL_REQUIRED';END IF;
 SELECT * INTO root FROM crest.owner_external_envelopes e WHERE(e.business_id,e.id)=(requested_business,envelope);
 IF FOUND THEN
  IF(root.channel_id,root.id_namespace,root.external_id) IS DISTINCT FROM(selected_channel_id,identity->>'namespace',identity->>'id') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_IDENTITY_REQUIRED';END IF;
  SELECT * INTO previous FROM crest.owner_external_evidence_revisions r WHERE(r.business_id,r.envelope_id)=(requested_business,envelope) ORDER BY r.sequence DESC LIMIT 1;
  IF previous.id IS DISTINCT FROM predecessor OR predecessor IS NULL THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_EVIDENCE_REVISION_CHANGED';END IF;
  sequence:=previous.sequence+1;
 ELSE
  IF predecessor IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_EVIDENCE_REVISION_CHANGED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_envelopes e WHERE(e.business_id,e.channel_id,e.id_namespace,e.external_id)=(requested_business,selected_channel_id,identity->>'namespace',identity->>'id')) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='OWNER_EXTERNAL_EVIDENCE_ALREADY_RETAINED';END IF;
  INSERT INTO crest.owner_external_envelopes(id,business_id,channel_id,id_namespace,external_id,operation_id,created_by) VALUES(envelope,requested_business,selected_channel_id,identity->>'namespace',identity->>'id',operation,expected_actor);sequence:=1;
 END IF;
 INSERT INTO crest.owner_external_evidence_revisions(id,business_id,envelope_id,sequence,previous_revision_id,channel_version_id,content,operation_id,created_by)
 VALUES(revision,requested_business,envelope,sequence,predecessor,channel.id,content,operation,expected_actor);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',operation,'envelopeId',envelope,'revisionId',revision,'previousRevisionId',predecessor,'sequence',sequence::text,'channelId',selected_channel_id,'channelVersionId',channel.id,'identity',identity,'content',content);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'owner_external_evidence_revisions',revision,1,'record',content->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(requested_business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_external_evidence(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 original_epoch uuid,original_operation uuid,original_envelope uuid,original_revision uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r crest.owner_external_evidence_revisions;e crest.owner_external_envelopes;v crest.money_channel_versions;receipt jsonb;body jsonb;
BEGIN
 IF review_epoch IS NULL OR original_epoch IS NULL OR original_operation IS NULL OR original_envelope IS NULL OR original_revision IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=requested_business AND active_epoch=review_epoch) THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,original_operation);
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.actor_id<>expected_actor OR saved.command_type<>'finance.owner.external_evidence.save' OR saved.recovery_epoch<>original_epoch OR saved.state<>'committed' THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT * INTO r FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id,id,operation_id)=(requested_business,original_envelope,original_revision,original_operation);
 IF NOT FOUND THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT * INTO STRICT e FROM crest.owner_external_envelopes WHERE(business_id,id)=(requested_business,original_envelope);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(requested_business,r.channel_version_id);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'envelopeId',original_envelope,'revisionId',original_revision,'previousRevisionId',r.previous_revision_id,'sequence',r.sequence::text,'channelId',v.channel_id,'channelVersionId',v.id,'identity',jsonb_build_object('namespace',e.id_namespace,'id',e.external_id),'content',r.content);
 body:=jsonb_build_object('reference',jsonb_build_object('operationId',original_operation,'recoveryEpoch',original_epoch,'envelopeId',original_envelope,'revisionId',original_revision),'channelId',v.channel_id,'channelVersion',v.version::text,'identity',receipt->'identity','previousRevisionId',r.previous_revision_id,'content',r.content);
 IF saved.schema_version<>1 OR saved.result_schema_version<>1 OR saved.result IS DISTINCT FROM receipt
 OR saved.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.external_evidence.save',1,requested_business,expected_actor,original_epoch,body)::text,'UTF8')),'hex')
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=(requested_business,original_operation,expected_actor,expected_actor,'owner_external_evidence_revisions',original_revision,1,'record',r.content->>'reason') AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_ORIGINAL_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- BEGIN reviewed external-evidence workspace fragment
-- Held owner directory/history and explicit absent-original retirement.
-- This adds no ledger posting, reconciliation or period-closing authority.
SET LOCAL ROLE crest_schema_owner;
ALTER POLICY external_evidence_operation_read ON crest_private.operations
 USING(command_type IN('finance.owner.external_evidence.save','finance.owner.external_evidence.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
ALTER POLICY external_evidence_operation_claim ON crest_private.operations
 WITH CHECK(command_type IN('finance.owner.external_evidence.save','finance.owner.external_evidence.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
ALTER POLICY external_evidence_operation_finish ON crest_private.operations
 USING(command_type IN('finance.owner.external_evidence.save','finance.owner.external_evidence.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type IN('finance.owner.external_evidence.save','finance.owner.external_evidence.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
ALTER POLICY external_evidence_operation_integrity ON crest_private.operations
 USING(command_type IN('finance.owner.external_evidence.save','finance.owner.external_evidence.retire'));
ALTER POLICY external_evidence_audit_append ON crest_private.audit_events
 WITH CHECK(entity_kind='owner_external_evidence_revisions' AND action IN('record','retire') AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_evidence_snapshot(business uuid,revision uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
DECLARE r crest.owner_external_evidence_revisions;e crest.owner_external_envelopes;v crest.money_channel_versions;op record;body jsonb;receipt jsonb;
BEGIN
 IF business IS NULL OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_SCOPE_REQUIRED';END IF;
 SELECT * INTO r FROM crest.owner_external_evidence_revisions WHERE(business_id,id)=(business,revision);
 IF NOT FOUND THEN RETURN NULL;END IF;
 SELECT * INTO STRICT e FROM crest.owner_external_envelopes WHERE(business_id,id)=(business,r.envelope_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,r.channel_version_id);
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch INTO STRICT op FROM crest_private.operations WHERE(business_id,operation_id)=(business,r.operation_id);
 body:=jsonb_build_object('reference',jsonb_build_object('operationId',r.operation_id,'recoveryEpoch',op.recovery_epoch,'envelopeId',e.id,'revisionId',r.id),'channelId',v.channel_id,'channelVersion',v.version::text,'identity',jsonb_build_object('namespace',e.id_namespace,'id',e.external_id),'previousRevisionId',r.previous_revision_id,'content',r.content);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',r.operation_id,'envelopeId',e.id,'revisionId',r.id,'previousRevisionId',r.previous_revision_id,'sequence',r.sequence::text,'channelId',v.channel_id,'channelVersionId',v.id,'identity',body->'identity','content',r.content);
 IF v.channel_id<>e.channel_id OR v.ownership_scope<>'mixed_personal' OR NOT v.active OR v.ownership_evidence IS NULL
 OR r.content IS DISTINCT FROM crest_private.owner_external_evidence_content(r.content)
 OR op.command_type<>'finance.owner.external_evidence.save' OR op.state<>'committed' OR op.schema_version<>1 OR op.result_schema_version<>1
 OR op.result IS DISTINCT FROM receipt OR op.actor_id<>r.created_by OR op.created_by<>r.created_by OR op.origin<>'manual' OR op.import_row_id IS NOT NULL
 OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.external_evidence.save',1,business,r.created_by,op.recovery_epoch,body)::text,'UTF8')),'hex')
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=(business,r.operation_id,r.created_by,r.created_by,'owner_external_evidence_revisions',r.id,1,'record',r.content->>'reason') AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_ORIGINAL_REQUIRED';END IF;
 RETURN jsonb_build_object('reference',body->'reference','receipt',receipt,'channel',jsonb_build_object('channelId',v.channel_id,'versionId',v.id,'version',v.version::text,'label',v.label,'kind',v.kind,'providerNamespace',v.provider_namespace,'maskedSuffix',v.masked_suffix),
  'unknownAllocationCount',(SELECT count(*) FROM jsonb_array_elements(r.content->'allocations') x(item) WHERE item->>'scope'='unknown'),
  'reviewNeeded',(r.content->>'providerStatus'<>'confirmed' OR EXISTS(SELECT FROM jsonb_array_elements(r.content->'allocations') x(item) WHERE item->>'scope'='unknown')));
END $snapshot$;
REVOKE ALL ON FUNCTION crest_private.owner_external_evidence_snapshot(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_evidence_snapshot(uuid,uuid) TO crest_finance_account_owner;

CREATE FUNCTION crest_private.verify_owner_external_evidence_retirement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE r jsonb;expected jsonb;BEGIN
 IF NEW.command_type<>'finance.owner.external_evidence.retire' OR NEW.state<>'committed' THEN RETURN NULL;END IF;
 r:=NEW.result;
 IF jsonb_typeof(r) IS DISTINCT FROM 'object' OR NOT r?&ARRAY['schemaVersion','businessId','operationId','envelopeId','revisionId','originalEpoch','reviewEpoch','reason','auditEventId']
 OR r-ARRAY['schemaVersion','businessId','operationId','envelopeId','revisionId','originalEpoch','reviewEpoch','reason','auditEventId']<>'{}'::jsonb
 OR r->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR r->>'businessId' IS DISTINCT FROM NEW.business_id::text OR r->>'operationId' IS DISTINCT FROM NEW.operation_id::text OR r->>'reviewEpoch' IS DISTINCT FROM NEW.recovery_epoch::text
 OR EXISTS(SELECT FROM jsonb_each(r) WHERE key IN('envelopeId','revisionId','originalEpoch','auditEventId') AND(jsonb_typeof(value) IS DISTINCT FROM 'string' OR value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'))
 OR jsonb_typeof(r->'reason') IS DISTINCT FROM 'string' OR char_length(r->>'reason') NOT BETWEEN 1 AND 1000 OR r->>'reason'<>btrim(r->>'reason') OR r->>'reason'~'[[:cntrl:]]'
 OR(SELECT count(DISTINCT value) FROM jsonb_array_elements_text(jsonb_build_array(r->'operationId',r->'envelopeId',r->'revisionId',r->'originalEpoch')))<>4
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_RETIREMENT_REQUIRED';END IF;
 IF NEW.schema_version<>1 OR NEW.result_schema_version<>1 OR NEW.created_by<>NEW.actor_id OR NEW.origin<>'manual' OR NEW.import_row_id IS NOT NULL
 OR NEW.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.external_evidence.retire',1,NEW.business_id,NEW.actor_id,NEW.recovery_epoch,r->>'originalEpoch',r->>'operationId',r->>'envelopeId',r->>'revisionId',r->>'reason')::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE business_id=NEW.business_id AND(operation_id=NEW.operation_id OR id=(r->>'revisionId')::uuid))
 OR EXISTS(SELECT FROM crest.owner_external_envelopes WHERE business_id=NEW.business_id AND operation_id=NEW.operation_id)
 OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE business_id=NEW.business_id AND operation_id=NEW.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=((r->>'auditEventId')::uuid,NEW.business_id,NEW.operation_id,NEW.actor_id,NEW.actor_id,'owner_external_evidence_revisions',(r->>'revisionId')::uuid,1,'retire',r->>'reason') AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_RETIREMENT_REQUIRED';END IF;
 RETURN NULL;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_external_evidence_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_external_evidence_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_external_retirement_verify AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_owner_external_evidence_retirement();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_owner_external_evidence(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 original_epoch uuid,original_operation uuid,original_envelope uuid,original_revision uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r jsonb;snapshot jsonb;BEGIN
 IF review_epoch IS NULL OR original_epoch IS NULL OR original_operation IS NULL OR original_envelope IS NULL OR original_revision IS NULL
 OR original_operation IN(original_epoch,original_envelope,original_revision) OR original_epoch IN(original_envelope,original_revision) OR original_envelope=original_revision
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=requested_business AND active_epoch=review_epoch) THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,original_operation);
 IF NOT FOUND THEN
  IF EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE business_id=requested_business AND id=original_revision) THEN RETURN jsonb_build_object('state','review_required');END IF;
  RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 END IF;
 IF saved.actor_id<>expected_actor OR saved.state<>'committed' THEN RETURN jsonb_build_object('state','review_required');END IF;
 r:=saved.result;
 IF saved.command_type='finance.owner.external_evidence.retire' THEN
  IF r->>'envelopeId'<>original_envelope::text OR r->>'revisionId'<>original_revision::text OR r->>'originalEpoch'<>original_epoch::text THEN RETURN jsonb_build_object('state','review_required');END IF;
  IF saved.schema_version<>1 OR saved.result_schema_version<>1 OR r->>'reviewEpoch'<>saved.recovery_epoch::text
  OR saved.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.external_evidence.retire',1,requested_business,expected_actor,saved.recovery_epoch,original_epoch,original_operation,original_envelope,original_revision,r->>'reason')::text,'UTF8')),'hex')
  OR EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE business_id=requested_business AND(operation_id=original_operation OR id=original_revision))
  OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.action)=((r->>'auditEventId')::uuid,requested_business,original_operation,expected_actor,expected_actor,'owner_external_evidence_revisions',original_revision,'retire') AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r) AND a.reason=r->>'reason' AND a.origin='manual' AND a.import_row_id IS NULL)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_EVIDENCE_RETIREMENT_REQUIRED';END IF;
  RETURN jsonb_build_object('state','retired','receipt',r);
 END IF;
 IF saved.command_type<>'finance.owner.external_evidence.save' OR saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','review_required');END IF;
 snapshot:=crest_private.owner_external_evidence_snapshot(requested_business,original_revision);
 IF snapshot IS NULL OR snapshot->'reference'->>'operationId'<>original_operation::text OR snapshot->'reference'->>'envelopeId'<>original_envelope::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 RETURN jsonb_build_object('state','committed','receipt',snapshot->'receipt');
END $lookup$;

CREATE FUNCTION crest_commands.retire_fictional_owner_external_evidence(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 original_epoch uuid,original_operation uuid,original_envelope uuid,original_revision uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;claimed uuid;digest text;audit uuid:=gen_random_uuid();BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_owner_external_evidence($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
 IF original->>'state'<>'absent' THEN RETURN original;END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'envelopeId',original_envelope,'revisionId',original_revision,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_evidence.retire',1,requested_business,expected_actor,review_epoch,original_epoch,original_operation,original_envelope,original_revision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,original_operation,expected_actor,'finance.owner.external_evidence.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_owner_external_evidence($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);END IF;
 -- Same order as save: claim the original operation before taking finance.
 -- Waiting on a concurrent save never holds the fence that save needs to commit.
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE business_id=requested_business AND id=original_revision) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_EVIDENCE_REVISION_CHANGED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit,requested_business,original_operation,expected_actor,expected_actor,'owner_external_evidence_revisions',original_revision,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(requested_business,original_operation);
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;

CREATE FUNCTION crest_commands.read_fictional_owner_external_evidence_directory(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_channel uuid,review_filter text,after_id uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE selected record;snapshot jsonb;receipt jsonb;totals jsonb;items jsonb:='[]';more boolean:=false;last_id uuid;BEGIN
 IF review_filter IS NULL OR review_filter NOT IN('all','needs_review') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF after_id IS NOT NULL AND NOT EXISTS(SELECT FROM crest.owner_external_envelopes WHERE business_id=requested_business AND id=after_id AND(requested_channel IS NULL OR channel_id=requested_channel)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_CURSOR_REQUIRED';END IF;
 FOR selected IN
  SELECT e.id,r.id AS revision_id FROM crest.owner_external_envelopes e CROSS JOIN LATERAL(SELECT * FROM crest.owner_external_evidence_revisions x WHERE(x.business_id,x.envelope_id)=(e.business_id,e.id) ORDER BY x.sequence DESC LIMIT 1)r
  WHERE e.business_id=requested_business AND(requested_channel IS NULL OR e.channel_id=requested_channel) AND(after_id IS NULL OR e.id>after_id)
   AND(review_filter='all' OR r.content->>'providerStatus'<>'confirmed' OR EXISTS(SELECT FROM jsonb_array_elements(r.content->'allocations')a(item) WHERE item->>'scope'='unknown'))
  ORDER BY e.id LIMIT 41
 LOOP
  IF jsonb_array_length(items)=40 THEN more:=true;EXIT;END IF;
  snapshot:=crest_private.owner_external_evidence_snapshot(requested_business,selected.revision_id);receipt:=snapshot->'receipt';
  SELECT jsonb_build_object('businessCents',coalesce(sum((item->>'signedCents')::numeric) FILTER(WHERE item->>'scope'='business'),0)::text,'excludedPersonalCents',coalesce(sum((item->>'signedCents')::numeric) FILTER(WHERE item->>'scope'='personal'),0)::text,'unknownCents',coalesce(sum((item->>'signedCents')::numeric) FILTER(WHERE item->>'scope'='unknown'),0)::text)
  INTO totals FROM jsonb_array_elements(receipt->'content'->'allocations')a(item);
  items:=items||jsonb_build_array(jsonb_build_object('envelopeId',selected.id,'reference',snapshot->'reference','sequence',receipt->'sequence','externalOn',receipt->'content'->'externalOn','signedCents',receipt->'content'->'signedCents','providerStatus',receipt->'content'->'providerStatus','identity',receipt->'identity','channel',snapshot->'channel','totals',totals,'unknownAllocationCount',snapshot->'unknownAllocationCount','reviewNeeded',snapshot->'reviewNeeded'));last_id:=selected.id;
 END LOOP;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'channelId',requested_channel,'filter',review_filter,'afterId',after_id,'rows',items,'hasMore',more,'nextAfterId',CASE WHEN more THEN last_id ELSE NULL END);
END $directory$;

CREATE FUNCTION crest_commands.read_fictional_owner_external_evidence_history(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_envelope uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE selected record;items jsonb:='[]';latest bigint;last_sequence bigint;more boolean:=false;BEGIN
 IF requested_envelope IS NULL OR before_sequence IS NOT NULL AND before_sequence<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT max(sequence) INTO latest FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id)=(requested_business,requested_envelope);
 IF latest IS NULL THEN RETURN jsonb_build_object('schemaVersion',1,'state','absent','businessId',requested_business,'envelopeId',requested_envelope);END IF;
 IF before_sequence IS NOT NULL AND NOT EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id,sequence)=(requested_business,requested_envelope,before_sequence)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_EVIDENCE_CURSOR_REQUIRED';END IF;
 FOR selected IN SELECT id,sequence FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id)=(requested_business,requested_envelope) AND(before_sequence IS NULL OR sequence<before_sequence) ORDER BY sequence DESC LIMIT 11 LOOP
  IF jsonb_array_length(items)=10 THEN more:=true;EXIT;END IF;
  items:=items||jsonb_build_array(crest_private.owner_external_evidence_snapshot(requested_business,selected.id));last_sequence:=selected.sequence;
 END LOOP;
 RETURN jsonb_build_object('schemaVersion',1,'state','history','businessId',requested_business,'envelopeId',requested_envelope,'beforeSequence',before_sequence::text,'latestSequence',latest::text,'rows',items,'hasMore',more,'nextBeforeSequence',CASE WHEN more THEN last_sequence::text ELSE NULL END);
END $history$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_external_evidence_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_external_evidence_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END reviewed external-evidence workspace fragment

-- BEGIN reviewed external-evidence source fragment
-- Held external-evidence source vocabulary; generated from the pinned registered157 predecessor.
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.business_source_dictionary_v15()'::regprocedure AND proowner='crest_schema_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='592f4b46ce1a0cc6ba1175afc133aaca1c94b4cb85843da701b5ab3a39e41a51')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_SOURCE_BASELINE_REQUIRED';END IF;
END $baseline$;
CREATE FUNCTION crest_private.business_source_dictionary_v16()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v15()
 UNION ALL SELECT 'crest.owner_external_envelopes',ARRAY['id','business_id','channel_id','id_namespace','external_id','operation_id','created_by','created_at']::text[],'business_id'::text
 UNION ALL SELECT 'crest.owner_external_evidence_revisions',ARRAY['id','business_id','envelope_id','sequence','previous_revision_id','channel_version_id','content','operation_id','created_by','created_at']::text[],'business_id'::text;
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v16() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v16() TO crest_business_source_owner;
CREATE POLICY current_business_source_scope ON crest.owner_external_envelopes FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
CREATE POLICY current_business_source_scope ON crest.owner_external_evidence_revisions FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v16() WHERE source_name=ANY(ARRAY['crest.owner_external_envelopes','crest.owner_external_evidence_revisions']::text[]) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v16(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v16() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-external-evidence-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_SOURCE_SCHEMA_REQUIRED';END IF;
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
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v16(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v16(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

-- END reviewed external-evidence source fragment

-- BEGIN reviewed external-evidence runtime fragment
-- Exact held158 service permissions and distinct v30 export audit. No installation or activation.
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v158(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>158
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
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v30','sourceSchemaVersion',source_version,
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
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v158(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_external_evidence_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_external_evidence_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v16(uuid,text,text,text[],integer) TO crest_export;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v158(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;

-- END reviewed external-evidence runtime fragment
