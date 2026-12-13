-- Owner records use the existing authenticated operation journal. Runtime
-- callers get typed commands only. The private functions run as their caller
-- inside those commands, without the ability to grant or change scope.
CREATE POLICY owner_action_read180 ON crest_private.operations FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND command_type IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire'));
CREATE POLICY owner_action_begin180 ON crest_private.operations FOR INSERT TO crest_booking_owner
 WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire')
  AND state='pending' AND schema_version=1 AND actor_id=created_by AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_action_finish180 ON crest_private.operations FOR UPDATE TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire') AND state='pending')
 WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire')
  AND state='committed' AND result_schema_version=1 AND result->>'profile'='crest.field-record.v1'
  AND result->'financialEffect'='false'::jsonb AND octet_length(result::text)<=65536);
CREATE POLICY owner_action_audit180 ON crest_private.audit_events FOR INSERT TO crest_booking_owner
 WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND actor_id=created_by AND entity_kind='field_records' AND entity_id=operation_id AND entity_version=1
  AND action IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire')
  AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_action_audit_read180 ON crest_private.audit_events FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
   AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
   AND entity_kind='field_records' AND entity_id=operation_id);

GRANT CREATE ON SCHEMA crest_commands,crest_private TO crest_booking_owner;
RESET ROLE;
SET LOCAL ROLE crest_booking_owner;
CREATE FUNCTION crest_private.record_keys180(value jsonb, fields text[])
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp
AS 'SELECT coalesce(jsonb_typeof(value)=''object'' AND value?&fields AND value-fields=''{}''::jsonb,false)';
CREATE FUNCTION crest_private.record_text180(value jsonb, maximum integer, optional boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp
AS $text$
 SELECT coalesce((optional AND value='null'::jsonb) OR
  (jsonb_typeof(value)='string' AND length(value#>>'{}') BETWEEN 1 AND maximum
   AND (value#>>'{}')=btrim(value#>>'{}') AND (value#>>'{}')!~'[[:cntrl:]]'),false)
$text$;
CREATE FUNCTION crest_private.record_id180(value jsonb, optional boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp
AS $id$
 SELECT coalesce((optional AND value='null'::jsonb)
  OR (jsonb_typeof(value)='string' AND (value#>>'{}')~'^[0-9a-f]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'),false)
$id$;
REVOKE ALL ON FUNCTION crest_private.record_keys180(jsonb,text[]),
  crest_private.record_text180(jsonb,integer,boolean),crest_private.record_id180(jsonb,boolean) FROM PUBLIC;

CREATE FUNCTION crest_private.field_owner180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $auth$
DECLARE authority jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 authority:=crest_commands.authorize_catalog_read($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',authority->>'businessId',true),set_config('crest.actor_id',authority->>'actorId',true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.active,m.role)=(business,actor,true,'owner'))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_OWNER_REQUIRED'; END IF;
END $auth$;
REVOKE ALL ON FUNCTION crest_private.field_owner180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid) FROM PUBLIC;

CREATE FUNCTION crest_private.change_field_record180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid, topic text, body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $commit$
DECLARE command_name text:='field.'||topic; capability text:=CASE WHEN topic='preferences' THEN 'identity.manage' ELSE 'crm.manage' END;
 recent boolean:=topic IN ('preferences','retire');
 saved crest_private.operations; digest text; claimed uuid; audit_id uuid; result_body jsonb; receipt jsonb;
BEGIN
 IF operation IS NULL OR topic IS NULL OR topic NOT IN ('photo','photo_worker','preferences','outreach','travel','retire')
  OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>49152
  OR topic='retire' AND body<>'{}'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FIELD_RECORD_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,recent);
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.operation_id',operation::text,true);
 -- Serialize edits and no-effect retirement across the owner's devices.
 PERFORM pg_advisory_xact_lock(hashtextextended('crest.field.record/1:'||business::text,180));
 digest:=encode(sha256(convert_to(jsonb_build_array(command_name,1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO saved FROM crest_private.operations o WHERE (o.business_id,o.operation_id)=(business,operation);
 IF FOUND THEN
  IF (saved.actor_id,saved.recovery_epoch,saved.state,saved.result->>'profile')
    IS DISTINCT FROM (actor,epoch,'committed'::text,'crest.field-record.v1'::text)
    OR (topic<>'retire' AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    OR topic='retire' AND saved.command_type NOT IN ('field.photo','field.preferences','field.outreach','field.travel','field.retire')
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,recent);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 BEGIN
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
    ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  CASE topic
   WHEN 'photo','photo_worker' THEN
    result_body:=crest_private.apply_service_photo180(business,actor,epoch,operation,body,topic='photo_worker');
   WHEN 'travel' THEN result_body:=crest_private.apply_quote_travel180(business,actor,operation,body);
   WHEN 'outreach' THEN result_body:=crest_private.apply_outreach180(business,actor,operation,body);
   WHEN 'preferences' THEN result_body:=crest_private.apply_preferences180(business,actor,operation,body);
   WHEN 'retire' THEN result_body:=jsonb_build_object('action','retire');
  END CASE;
  IF result_body IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FIELD_RECEIPT_REQUIRED'; END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
    entity_version,action,reason,delta,origin)
    VALUES(business,operation,actor,actor,'field_records',operation,1,command_name,body->>'reason',
      jsonb_build_object('schemaVersion',1,'before',NULL,'after',result_body),'manual') RETURNING id INTO audit_id;
  receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.field-record.v1','businessId',business,
    'actorId',actor,'operationId',operation,'auditEventId',audit_id,'recoveryEpoch',epoch,'topic',topic,
    'recordedAt',clock_timestamp(),'result',result_body,'financialEffect',false);
  UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt
    WHERE (o.business_id,o.operation_id)=(business,operation) AND o.state='pending';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FIELD_RECEIPT_REQUIRED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,recent);
  IF topic<>'photo_worker' AND body->>'action' IS DISTINCT FROM 'access' THEN
   PERFORM crest_commands.finish_catalog_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
  END IF;
  RETURN jsonb_build_object('state','committed','receipt',receipt);
 EXCEPTION WHEN SQLSTATE 'P1801' THEN
  RETURN jsonb_build_object('state','conflict','reason',SQLERRM);
 END;
END $commit$;
REVOKE ALL ON FUNCTION crest_private.change_field_record180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.save_owner_record180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid, topic text, body jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
BEGIN
 IF topic IS NULL OR topic NOT IN ('photo','preferences','outreach','travel','retire')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_RECORD_DENIED'; END IF;
 RETURN crest_private.change_field_record180($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.save_owner_record180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_owner_record180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,jsonb) TO crest_web;
