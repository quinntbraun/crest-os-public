-- Held163 original-bound alias actions. Not registered or normally executable.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270522185000' AND name='fee_original_current')
 OR to_regclass('crest.owner_external_alias_actions') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_external_alias_actions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),sequence bigint NOT NULL CHECK(sequence>0),
 action_kind text NOT NULL CHECK(action_kind IN('link','release')),alias_envelope_id uuid NOT NULL,alias_revision_id uuid NOT NULL,
 canonical_envelope_id uuid NOT NULL,canonical_revision_id uuid NOT NULL,target_link_id uuid,body jsonb NOT NULL,
 operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,sequence),UNIQUE(business_id,operation_id),
 CHECK(alias_envelope_id<>canonical_envelope_id),CHECK(alias_revision_id<>canonical_revision_id),CHECK((action_kind='release')=(target_link_id IS NOT NULL)),CHECK(target_link_id IS DISTINCT FROM id),
 FOREIGN KEY(business_id,alias_envelope_id,alias_revision_id) REFERENCES crest.owner_external_evidence_revisions(business_id,envelope_id,id),
 FOREIGN KEY(business_id,canonical_envelope_id,canonical_revision_id) REFERENCES crest.owner_external_evidence_revisions(business_id,envelope_id,id),
 FOREIGN KEY(business_id,target_link_id) REFERENCES crest.owner_external_alias_actions(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE UNIQUE INDEX owner_external_alias_single_release ON crest.owner_external_alias_actions(business_id,target_link_id) WHERE action_kind='release';
CREATE INDEX owner_external_alias_sources ON crest.owner_external_alias_actions(business_id,alias_envelope_id,sequence);
CREATE INDEX owner_external_alias_targets ON crest.owner_external_alias_actions(business_id,canonical_envelope_id,sequence);
ALTER TABLE crest.owner_external_alias_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_alias_actions FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON crest.owner_external_alias_actions TO crest_finance_account_owner;
GRANT SELECT ON crest.owner_external_alias_actions TO crest_finance_integrity_owner;
CREATE POLICY external_alias_read ON crest.owner_external_alias_actions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY external_alias_integrity ON crest.owner_external_alias_actions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY external_alias_append ON crest.owner_external_alias_actions FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
 AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(owner_external_alias_actions.business_id,owner_external_alias_actions.operation_id,owner_external_alias_actions.created_by) AND o.state='pending' AND o.command_type='finance.owner.external_alias.'||owner_external_alias_actions.action_kind));
CREATE TRIGGER external_alias_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_external_alias_actions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE POLICY external_alias_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_alias_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY external_alias_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY external_alias_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release'));
CREATE POLICY external_alias_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_external_alias_actions');
CREATE POLICY external_alias_audit_original ON crest_private.audit_events FOR SELECT TO crest_finance_account_owner USING(entity_kind='owner_external_alias_actions' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_alias_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_external_alias_actions' AND action IN('record','release') AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_body(value jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $body$
DECLARE name text;ref jsonb;proof jsonb;
BEGIN
 IF jsonb_typeof(value) IS DISTINCT FROM 'object' OR NOT value?&ARRAY['reference','actionKind','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId','targetLinkId','evidence','reason'] OR value-ARRAY['reference','actionKind','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId','targetLinkId','evidence','reason']<>'{}'::jsonb OR octet_length(value::text)>8192 OR jsonb_typeof(value->'actionKind') IS DISTINCT FROM 'string' OR value->>'actionKind' NOT IN('link','release')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 ref:=value->'reference';proof:=value->'evidence';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','actionId'] OR ref-ARRAY['operationId','recoveryEpoch','actionId']<>'{}'::jsonb
 OR EXISTS(SELECT FROM jsonb_each(ref) field WHERE jsonb_typeof(field.value) IS DISTINCT FROM 'string' OR field.value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT field.value) FROM jsonb_each(ref) field)<>3
 OR jsonb_typeof(proof) IS DISTINCT FROM 'object' OR NOT proof?&ARRAY['reference','sha256'] OR proof-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(proof->'reference') IS DISTINCT FROM 'string' OR char_length(proof->>'reference') NOT BETWEEN 1 AND 200 OR proof->>'reference'<>btrim(proof->>'reference') OR proof->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(proof->'sha256') IS DISTINCT FROM 'string' OR proof->>'sha256'!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(value->'reason') IS DISTINCT FROM 'string' OR char_length(value->>'reason') NOT BETWEEN 1 AND 1000 OR value->>'reason'<>btrim(value->>'reason') OR value->>'reason'~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 FOREACH name IN ARRAY ARRAY['aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId'] LOOP
  IF jsonb_typeof(value->name) IS DISTINCT FROM 'string' OR value->>name!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 END LOOP;
 IF value->>'aliasEnvelopeId'=value->>'canonicalEnvelopeId' OR value->>'aliasRevisionId'=value->>'canonicalRevisionId'
 OR(value->>'actionKind'='link' AND value->'targetLinkId'<>'null'::jsonb)
 OR(value->>'actionKind'='release' AND(jsonb_typeof(value->'targetLinkId') IS DISTINCT FROM 'string' OR value->>'targetLinkId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR value->>'targetLinkId'=ref->>'actionId'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 RETURN value;
END $body$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_body(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_body(jsonb) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_external_alias_source_proof(business uuid,alias_envelope uuid,alias_revision uuid,canonical_envelope uuid,canonical_revision uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $source$
DECLARE a jsonb;c jsonb;ab numeric;ap numeric;cb numeric;cp numeric;
BEGIN
 a:=crest_private.owner_external_evidence_snapshot(business,alias_revision);c:=crest_private.owner_external_evidence_snapshot(business,canonical_revision);
 IF a->'reference'->>'envelopeId' IS DISTINCT FROM alias_envelope::text OR c->'reference'->>'envelopeId' IS DISTINCT FROM canonical_envelope::text OR alias_envelope=canonical_envelope
 OR(a->'channel'->>'channelId',a->'channel'->>'kind',a->'channel'->>'providerNamespace',a->'channel'->>'maskedSuffix') IS DISTINCT FROM(c->'channel'->>'channelId',c->'channel'->>'kind',c->'channel'->>'providerNamespace',c->'channel'->>'maskedSuffix')
 OR(a->'receipt'->'content'->>'externalOn',a->'receipt'->'content'->>'signedCents') IS DISTINCT FROM(c->'receipt'->'content'->>'externalOn',c->'receipt'->'content'->>'signedCents')
 OR a->'receipt'->'content'->>'providerStatus'<>'confirmed' OR c->'receipt'->'content'->>'providerStatus'<>'confirmed'
 OR EXISTS(SELECT FROM crest.money_channel_versions va JOIN crest.money_channel_versions vc ON vc.business_id=va.business_id WHERE va.business_id=business AND va.id=(a->'receipt'->>'channelVersionId')::uuid AND vc.id=(c->'receipt'->>'channelVersionId')::uuid AND((va.owner_actor_id,va.account_id,va.ownership_scope) IS DISTINCT FROM(vc.owner_actor_id,vc.account_id,vc.ownership_scope) OR va.ownership_scope<>'mixed_personal'))
 OR EXISTS(SELECT FROM jsonb_array_elements(a->'receipt'->'content'->'allocations') x WHERE x->>'scope'='unknown') OR EXISTS(SELECT FROM jsonb_array_elements(c->'receipt'->'content'->'allocations') x WHERE x->>'scope'='unknown')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_REQUIRED';END IF;
 SELECT coalesce(sum((x->>'signedCents')::numeric) FILTER(WHERE x->>'scope'='business'),0),coalesce(sum((x->>'signedCents')::numeric) FILTER(WHERE x->>'scope'='personal'),0) INTO ab,ap FROM jsonb_array_elements(a->'receipt'->'content'->'allocations') x;
 SELECT coalesce(sum((x->>'signedCents')::numeric) FILTER(WHERE x->>'scope'='business'),0),coalesce(sum((x->>'signedCents')::numeric) FILTER(WHERE x->>'scope'='personal'),0) INTO cb,cp FROM jsonb_array_elements(c->'receipt'->'content'->'allocations') x;
 IF(ab,ap) IS DISTINCT FROM(cb,cp) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('sourceSha256',encode(sha256(convert_to(jsonb_build_array(a,c)::text,'UTF8')),'hex'),'externalOn',a->'receipt'->'content'->>'externalOn','signedCents',a->'receipt'->'content'->>'signedCents','businessCents',ab::text,'excludedPersonalCents',ap::text);
END $source$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_source_proof(uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_source_proof(uuid,uuid,uuid,uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_action_receipt(business uuid,action uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE a crest.owner_external_alias_actions;t crest.owner_external_alias_actions;o record;proof jsonb;expected_receipt jsonb;command text;audit_action text;
BEGIN
 SELECT * INTO STRICT a FROM crest.owner_external_alias_actions WHERE(business_id,id)=(business,action);
 IF a.sequence<>(SELECT count(*) FROM crest.owner_external_alias_actions WHERE business_id=business AND sequence<=a.sequence) OR a.body IS DISTINCT FROM crest_private.owner_external_alias_body(a.body)
 OR(a.body->'reference'->>'operationId',a.body->'reference'->>'recoveryEpoch',a.body->'reference'->>'actionId',a.body->>'actionKind',a.body->>'aliasEnvelopeId',a.body->>'aliasRevisionId',a.body->>'canonicalEnvelopeId',a.body->>'canonicalRevisionId',a.body->>'targetLinkId') IS DISTINCT FROM(a.operation_id::text,a.recovery_epoch::text,a.id::text,a.action_kind,a.alias_envelope_id::text,a.alias_revision_id::text,a.canonical_envelope_id::text,a.canonical_revision_id::text,a.target_link_id::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_HISTORY_REQUIRED';END IF;
 IF a.action_kind='link' THEN proof:=crest_private.owner_external_alias_source_proof(business,a.alias_envelope_id,a.alias_revision_id,a.canonical_envelope_id,a.canonical_revision_id);audit_action:='record';
 ELSE
  SELECT * INTO STRICT t FROM crest.owner_external_alias_actions WHERE(business_id,id)=(business,a.target_link_id);
  IF t.action_kind<>'link' OR t.sequence>=a.sequence OR(t.alias_envelope_id,t.alias_revision_id,t.canonical_envelope_id,t.canonical_revision_id) IS DISTINCT FROM(a.alias_envelope_id,a.alias_revision_id,a.canonical_envelope_id,a.canonical_revision_id)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_HISTORY_REQUIRED';END IF;
  PERFORM crest_private.owner_external_alias_action_receipt(business,t.id);proof:='{}';audit_action:='release';
 END IF;
 command:='finance.owner.external_alias.'||a.action_kind;
 expected_receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'actionId',a.id,'actionKind',a.action_kind,'sequence',a.sequence::text,'operationId',a.operation_id,'recoveryEpoch',a.recovery_epoch,
  'aliasEnvelopeId',a.alias_envelope_id,'aliasRevisionId',a.alias_revision_id,'canonicalEnvelopeId',a.canonical_envelope_id,'canonicalRevisionId',a.canonical_revision_id,'targetLinkId',a.target_link_id,'body',a.body,'proof',proof);
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,a.operation_id);
 IF(o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.created_by,o.origin,o.recovery_epoch) IS DISTINCT FROM(command,'committed'::text,1,1,a.created_by,a.created_by,'manual'::text,a.recovery_epoch)
 OR o.import_row_id IS NOT NULL OR o.result IS DISTINCT FROM expected_receipt OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array(command,1,business,a.created_by,a.recovery_epoch,a.body)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE business_id=business AND operation_id=a.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events e WHERE(e.business_id,e.operation_id,e.actor_id,e.created_by,e.entity_kind,e.entity_id,e.entity_version,e.action,e.reason,e.origin)=(business,a.operation_id,a.created_by,a.created_by,'owner_external_alias_actions',a.id,1,audit_action,a.body->>'reason','manual') AND e.import_row_id IS NULL AND e.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected_receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_AUDIT_REQUIRED';END IF;
 RETURN expected_receipt;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_action_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_action_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_owner_external_alias_action() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.owner_external_alias_action_receipt(NEW.business_id,NEW.id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_external_alias_action() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_external_alias_action() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_external_alias_verify AFTER INSERT ON crest.owner_external_alias_actions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_owner_external_alias_action();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_owner_external_alias_action() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE target crest.owner_external_alias_actions;
BEGIN
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 IF NEW.action_kind='link' THEN
  IF NEW.alias_revision_id IS DISTINCT FROM(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=NEW.business_id AND r.envelope_id=NEW.alias_envelope_id ORDER BY r.sequence DESC LIMIT 1)
  OR NEW.canonical_revision_id IS DISTINCT FROM(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=NEW.business_id AND r.envelope_id=NEW.canonical_envelope_id ORDER BY r.sequence DESC LIMIT 1)
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_CHANGED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=NEW.business_id AND a.action_kind='link'
   AND(a.alias_envelope_id IN(NEW.alias_envelope_id,NEW.canonical_envelope_id) OR a.canonical_envelope_id=NEW.alias_envelope_id)
   AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id)))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_CHAIN_REQUIRED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_match_actions m WHERE m.business_id=NEW.business_id AND m.envelope_id=NEW.alias_envelope_id AND m.action_kind='match' AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(m.business_id,m.id)))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_RELEASE_REQUIRED';END IF;
 ELSE
  SELECT * INTO STRICT target FROM crest.owner_external_alias_actions WHERE(business_id,id)=(NEW.business_id,NEW.target_link_id);
  IF target.action_kind<>'link' OR(target.alias_envelope_id,target.alias_revision_id,target.canonical_envelope_id,target.canonical_revision_id) IS DISTINCT FROM(NEW.alias_envelope_id,NEW.alias_revision_id,NEW.canonical_envelope_id,NEW.canonical_revision_id)
  OR EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE(a.business_id,a.target_link_id)=(NEW.business_id,target.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_RELEASE_REQUIRED';END IF;
 END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.lock_owner_external_alias_action() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_owner_external_alias_action() TO crest_schema_owner;
CREATE FUNCTION crest_private.refuse_owner_external_alias_match() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $match$
BEGIN
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NEW.action_kind='match' AND EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=NEW.business_id AND a.alias_envelope_id=NEW.envelope_id AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_RELEASE_REQUIRED';END IF;
 RETURN NEW;
END $match$;
REVOKE ALL ON FUNCTION crest_private.refuse_owner_external_alias_match() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.refuse_owner_external_alias_match() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_external_alias_fence BEFORE INSERT ON crest.owner_external_alias_actions FOR EACH ROW EXECUTE FUNCTION crest_private.lock_owner_external_alias_action();
CREATE TRIGGER owner_external_alias_match_fence BEFORE INSERT ON crest.owner_external_match_actions FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_owner_external_alias_match();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_owner_external_alias(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE operation uuid;action uuid;claimed uuid;digest text;prior crest_private.operations;next_sequence bigint;proof jsonb;receipt jsonb;command text;alias_envelope uuid;alias_revision uuid;canonical_envelope uuid;canonical_revision uuid;target uuid;
BEGIN
 body:=crest_private.owner_external_alias_body(body);operation:=(body->'reference'->>'operationId')::uuid;action:=(body->'reference'->>'actionId')::uuid;
 IF expected_epoch IS NULL OR(body->'reference'->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 command:='finance.owner.external_alias.'||(body->>'actionKind');digest:=encode(sha256(convert_to(jsonb_build_array(command,1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,command,1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO prior FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,operation);
  IF NOT FOUND OR prior.state<>'committed' OR(prior.command_type,prior.recovery_epoch,prior.payload_hash) IS DISTINCT FROM(command,expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',crest_private.owner_external_alias_action_receipt(requested_business,action));
 END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 alias_envelope:=(body->>'aliasEnvelopeId')::uuid;alias_revision:=(body->>'aliasRevisionId')::uuid;canonical_envelope:=(body->>'canonicalEnvelopeId')::uuid;canonical_revision:=(body->>'canonicalRevisionId')::uuid;target:=(body->>'targetLinkId')::uuid;
 proof:=CASE WHEN body->>'actionKind'='link' THEN crest_private.owner_external_alias_source_proof(requested_business,alias_envelope,alias_revision,canonical_envelope,canonical_revision) ELSE '{}'::jsonb END;
 SELECT coalesce(max(sequence),0)+1 INTO next_sequence FROM crest.owner_external_alias_actions WHERE business_id=requested_business;
 INSERT INTO crest.owner_external_alias_actions(id,business_id,sequence,action_kind,alias_envelope_id,alias_revision_id,canonical_envelope_id,canonical_revision_id,target_link_id,body,operation_id,recovery_epoch,created_by)
 VALUES(action,requested_business,next_sequence,body->>'actionKind',alias_envelope,alias_revision,canonical_envelope,canonical_revision,target,body,operation,expected_epoch,expected_actor);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'actionId',action,'actionKind',body->>'actionKind','sequence',next_sequence::text,'operationId',operation,'recoveryEpoch',expected_epoch,'aliasEnvelopeId',alias_envelope,'aliasRevisionId',alias_revision,'canonicalEnvelopeId',canonical_envelope,'canonicalRevisionId',canonical_revision,'targetLinkId',target,'body',body,'proof',proof);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'owner_external_alias_actions',action,1,CASE WHEN body->>'actionKind'='link' THEN 'record' ELSE 'release' END,body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(requested_business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_owner_external_alias(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_owner_external_alias(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_action uuid,original_kind text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_action IS NULL OR original_kind IS NULL OR original_kind NOT IN('link','release') OR original_operation IN(original_epoch,original_action) OR original_epoch=original_action THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,original_operation);
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=requested_business AND active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF(saved.command_type,saved.state,saved.recovery_epoch) IS DISTINCT FROM('finance.owner.external_alias.'||original_kind,'committed'::text,original_epoch) OR saved.result->>'actionId' IS DISTINCT FROM original_action::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 RETURN jsonb_build_object('state','committed','receipt',crest_private.owner_external_alias_action_receipt(requested_business,original_action));
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_external_alias(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
