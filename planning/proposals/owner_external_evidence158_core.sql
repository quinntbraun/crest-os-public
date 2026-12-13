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
