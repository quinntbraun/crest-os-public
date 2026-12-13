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
