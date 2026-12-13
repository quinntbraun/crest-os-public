-- The business time zone is the clock for bookings, accounting and reports.
-- Only initialize it on an unused setup. The business lock serializes with
-- ordinary mutation authority. A later cutover needs a reviewed migration.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(status) ON crest.businesses TO crest_integrity_owner;
GRANT SELECT(command_type) ON crest_private.operations TO crest_integrity_owner;
GRANT SELECT(legal_name,version,status) ON crest.businesses TO crest_booking_owner;
GRANT SELECT(timezone,status),UPDATE(timezone) ON crest.businesses TO crest_command_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_integrity_owner,crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_integrity_owner;
CREATE FUNCTION crest_private.initial_zone_open180(business uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $empty$
 SELECT business=nullif(current_setting('crest.business_id',true),'')::uuid
   AND EXISTS(SELECT FROM crest.businesses b WHERE b.id=business AND b.status='setup')
   AND NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business
     AND o.command_type NOT IN ('business.rename','field.preferences','field.retire'))
$empty$;
REVOKE ALL ON FUNCTION crest_private.initial_zone_open180(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.initial_zone_open180(uuid) TO crest_command_owner,crest_booking_owner;
RESET ROLE;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_private.initialize_zone180(business uuid,actor uuid,operation uuid,expected_version bigint,zone text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $zone$
BEGIN
 PERFORM b.id FROM crest.businesses b WHERE b.id=business AND b.status='setup' AND b.version=expected_version FOR UPDATE NOWAIT;
 IF NOT FOUND OR actor IS DISTINCT FROM nullif(current_setting('crest.actor_id',true),'')::uuid
   OR operation IS DISTINCT FROM nullif(current_setting('crest.operation_id',true),'')::uuid
   OR NOT crest_private.initial_zone_open180(business) OR
   NOT EXISTS(SELECT FROM crest_private.operations o WHERE (o.business_id,o.actor_id,o.operation_id,o.state,o.command_type)
     =(business,actor,operation,'pending','field.preferences'))
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
 IF (zone<>'UTC' AND zone!~'^[A-Za-z_]+/[A-Za-z_+0-9/-]+$') OR NOT EXISTS(SELECT FROM pg_timezone_names WHERE name=zone)
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 UPDATE crest.businesses b SET timezone=zone,version=b.version+1,updated_by=actor,operation_id=operation WHERE b.id=business;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_ZONE_DENIED'; END IF;
EXCEPTION WHEN lock_not_available THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';
END $zone$;
REVOKE ALL ON FUNCTION crest_private.initialize_zone180(uuid,uuid,uuid,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.initialize_zone180(uuid,uuid,uuid,bigint,text) TO crest_booking_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_integrity_owner,crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_booking_owner;

CREATE FUNCTION crest_private.profile_template180(value jsonb,token text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $template$
 SELECT crest_private.record_text180(value,1200,true) AND (value='null'::jsonb OR (
   length(value#>>'{}')-length(replace(value#>>'{}',token,''))=length(token)
    AND replace(value#>>'{}',token,'')!~'[{}]'))
$template$;
CREATE FUNCTION crest_private.valid_preferences180(p jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
DECLARE item jsonb; labels text[]:='{}'; link text; amount text;
BEGIN
 IF NOT crest_private.record_keys180(p,ARRAY['displayName','phone','email','address','website','reviewUrl',
    'reviewTemplate','arrivalTemplate','bookingTemplate','methods','discounts'])
  OR NOT crest_private.record_text180(p->'displayName',160,true)
  OR NOT crest_private.record_text180(p->'phone',60,true) OR p->>'phone' !~ '^[+0-9() ./#x-]+$'
  OR p->>'phone' !~ '[0-9]'
  OR NOT crest_private.record_text180(p->'email',254,true) OR p->>'email'!~'^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  OR NOT crest_private.record_text180(p->'address',500,true)
  OR NOT crest_private.profile_template180(p->'reviewTemplate','{review_url}')
  OR NOT crest_private.profile_template180(p->'arrivalTemplate','{eta}')
  OR NOT crest_private.profile_template180(p->'bookingTemplate','{appointment}')
  OR jsonb_typeof(p->'methods') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'discounts') IS DISTINCT FROM 'array'
  OR octet_length(p::text)>32768 THEN RETURN false; END IF;
 FOREACH link IN ARRAY ARRAY['website','reviewUrl'] LOOP
  IF NOT crest_private.record_text180(p->link,2048,true)
     OR p->>link!~'^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?([/?#][^[:space:]\\]*)?$'
  THEN RETURN false; END IF;
 END LOOP;
 IF jsonb_array_length(p->'methods')>20 OR jsonb_array_length(p->'discounts')>50 THEN RETURN false; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p->'methods') LOOP
   IF NOT crest_private.record_text180(item,80,false) OR lower(item#>>'{}')=ANY(labels) THEN RETURN false; END IF;
   labels:=array_append(labels,lower(item#>>'{}'));
 END LOOP;
 labels:='{}';
 FOR item IN SELECT value FROM jsonb_array_elements(p->'discounts') LOOP
  IF NOT crest_private.record_keys180(item,ARRAY['label','kind','amount','active'])
    OR NOT crest_private.record_text180(item->'label',80,false) OR lower(item->>'label')=ANY(labels)
    OR NOT crest_private.record_text180(item->'amount',24,false)
    OR jsonb_typeof(item->'active') IS DISTINCT FROM 'boolean' THEN RETURN false; END IF;
  labels:=array_append(labels,lower(item->>'label')); amount:=item->>'amount';
  IF item->>'kind'='fixed' THEN
    IF amount!~'^(0|[1-9][0-9]{0,16})([.][0-9]{1,2})?$' THEN RETURN false; END IF;
    IF amount::numeric<=0 OR amount::numeric*100>9223372036854775807 THEN RETURN false; END IF;
  ELSIF item->>'kind'='percent' THEN
    IF amount!~'^(0|[1-9][0-9]{0,2})([.][0-9]{1,6})?$' THEN RETURN false; END IF;
    IF amount::numeric<=0 OR amount::numeric>100 THEN RETURN false; END IF;
  ELSE RETURN false; END IF;
 END LOOP;
 RETURN true;
END $valid$;
REVOKE ALL ON FUNCTION crest_private.profile_template180(jsonb,text),crest_private.valid_preferences180(jsonb) FROM PUBLIC;

CREATE FUNCTION crest_private.apply_preferences180(business uuid,actor uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $preferences$
DECLARE prior crest.owner_preferences; saved crest.owner_preferences; root record;
BEGIN
 IF NOT crest_private.record_keys180(body,ARRAY['action','revision','businessVersion','timezone','preferences','reason'])
   OR body->>'action' IS DISTINCT FROM 'update'
   OR jsonb_typeof(body->'revision') IS DISTINCT FROM 'number' OR body->>'revision'!~'^(0|[1-9][0-9]{0,8})$'
   OR NOT crest_private.record_text180(body->'businessVersion',19,false) OR body->>'businessVersion'!~'^[1-9][0-9]*$'
   OR NOT crest_private.record_text180(body->'reason',500,false)
   OR NOT crest_private.record_text180(body->'timezone',128,false)
   OR NOT crest_private.valid_preferences180(body->'preferences')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PREFERENCES_INVALID'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('crest.profile/1:'||business::text,180));
 SELECT * INTO prior FROM crest.owner_preferences p WHERE p.business_id=business ORDER BY p.revision DESC LIMIT 1;
 SELECT b.legal_name,b.version,b.timezone INTO STRICT root FROM crest.businesses b WHERE b.id=business;
 IF root.version::text<>body->>'businessVersion' OR coalesce(prior.revision,0)<>(body->>'revision')::integer
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
 IF root.timezone<>body->>'timezone' THEN
   PERFORM crest_private.initialize_zone180(business,actor,operation,root.version,body->>'timezone');
   SELECT b.legal_name,b.version,b.timezone INTO STRICT root FROM crest.businesses b WHERE b.id=business;
 ELSIF prior.preferences=body->'preferences' AND prior.business_version=root.version
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 INSERT INTO crest.owner_preferences(business_id,revision,previous_revision,business_version,legal_name,timezone,
   preferences,reason,operation_id,created_by) VALUES (business,coalesce(prior.revision,0)+1,prior.revision,
     root.version,root.legal_name,root.timezone,body->'preferences',body->>'reason',operation,actor)
   RETURNING * INTO saved;
 RETURN jsonb_build_object('action','update','id',saved.operation_id,'revision',saved.revision,
   'snapshot',to_jsonb(saved)||jsonb_build_object('business_version',saved.business_version::text));
END $preferences$;
REVOKE ALL ON FUNCTION crest_private.apply_preferences180(uuid,uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_owner_preferences180(credential bytea,session_id uuid,actor uuid,issuer text,
 subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_revision integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $read$
DECLARE saved crest.owner_preferences; result jsonb;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT * INTO saved FROM crest.owner_preferences p WHERE p.business_id=business
   AND (requested_revision IS NULL OR p.revision=requested_revision) ORDER BY p.revision DESC LIMIT 1;
 IF NOT FOUND AND requested_revision IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
 SELECT jsonb_build_object('schemaVersion',1,'businessId',business,'legalName',b.legal_name,
   'businessVersion',b.version::text,'timezone',b.timezone,
   'recentMs',crest_private.profile_remaining180(session_id,actor),
   'zoneEditable',requested_revision IS NULL AND crest_private.initial_zone_open180(business),
   'version',CASE WHEN saved.revision IS NULL THEN NULL ELSE jsonb_build_object(
     'revision',saved.revision,'effectiveAt',saved.effective_at,'operationId',saved.operation_id,
     'businessVersion',saved.business_version::text,'legalName',saved.legal_name,'timezone',saved.timezone,
     'reason',saved.reason,'preferences',saved.preferences) END)
 INTO STRICT result FROM crest.businesses b WHERE b.id=business;
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_preferences180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_preferences180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,integer) TO crest_web;
