-- Device references are local to a viewer session. Neither session IDs,
-- token hashes, provider identifiers nor encrypted material are returned.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands,crest_private TO crest_session_owner;
GRANT SELECT(version) ON crest_private.actors TO crest_session_owner;
GRANT UPDATE(current_security_epoch,version,updated_by,operation_id) ON crest_private.actors TO crest_session_owner;
CREATE POLICY device_epoch_advance180 ON crest_private.actors FOR UPDATE TO crest_session_owner
 USING (kind='owner' AND id=nullif(current_setting('crest.device_actor',true),'')::uuid)
 WITH CHECK (kind='owner' AND id=nullif(current_setting('crest.device_actor',true),'')::uuid
   AND updated_by=id AND operation_id=nullif(current_setting('crest.device_operation',true),'')::uuid
   AND current_security_epoch=nullif(current_setting('crest.device_next_epoch',true),'')::uuid);
GRANT INSERT(id,business_id,created_at,created_by,operation_id,entity_kind,entity_id,
     entity_version,action,database_principal,payload,event_hash) ON crest_private.identity_events TO crest_session_owner;
CREATE POLICY device_epoch_history180 ON crest_private.identity_events FOR INSERT TO crest_session_owner WITH CHECK (
   business_id IS NULL AND created_by=entity_id AND entity_kind='actors' AND action='UPDATE'
   AND created_by=nullif(current_setting('crest.device_actor',true),'')::uuid
   AND operation_id=nullif(current_setting('crest.device_operation',true),'')::uuid
   AND payload#>>'{after,current_security_epoch}'=current_setting('crest.device_next_epoch',true)
   AND database_principal=session_user);
CREATE INDEX sessions_by_owner180 ON crest_private.app_sessions(actor_id,created_at DESC,id)
 WHERE revoked_at IS NULL;
RESET ROLE;
SET LOCAL ROLE crest_session_owner;
-- Return a bounded countdown only. Profile reads never enumerate other
-- devices or expose a session identifier. Writes still check the actual MFA.
CREATE FUNCTION crest_private.profile_remaining180(viewer uuid,actor uuid)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $remaining$
 SELECT greatest(0,least(900000,floor(extract(epoch FROM
   (coalesce(s.reauth_at,s.authenticated_at)+interval '15 minutes'-clock_timestamp()))*1000)))::integer
 FROM crest_private.app_sessions s WHERE s.id=viewer AND s.actor_id=actor AND s.revoked_at IS NULL
  AND actor=nullif(current_setting('crest.actor_id',true),'')::uuid
$remaining$;
REVOKE ALL ON FUNCTION crest_private.profile_remaining180(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.profile_remaining180(uuid,uuid) TO crest_booking_owner;
CREATE FUNCTION crest_private.device_key180(viewer uuid, actor uuid, target uuid)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $key$
 SELECT encode(sha256(convert_to('crest.device.1/'||viewer::text||'/'||actor::text||'/'||target::text,'UTF8')),'hex')
$key$;
CREATE FUNCTION crest_private.device_group180(viewer uuid, actor uuid)
RETURNS text LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp AS $group$
 SELECT encode(sha256(convert_to('crest.devices.1/'||viewer::text||'/'||actor::text||'/'||
   string_agg(s.id::text,',' ORDER BY s.id),'UTF8')),'hex')
 FROM crest_private.app_sessions s WHERE s.actor_id=actor AND s.revoked_at IS NULL
$group$;
REVOKE ALL ON FUNCTION crest_private.device_key180(uuid,uuid,uuid),crest_private.device_group180(uuid,uuid) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_owner_devices180(credential bytea, viewer uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, after_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $list$
DECLARE stamp timestamptz; verification timestamptz; result jsonb; first_row integer:=0;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF NOT EXISTS(SELECT FROM crest.memberships m JOIN crest_private.role_capabilities c ON c.role=m.role
    WHERE (m.business_id,m.actor_id,m.active,m.role,c.capability)=(business,actor,true,'owner','identity.manage'))
    OR (after_key IS NOT NULL AND after_key!~'^[0-9a-f]{64}$')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='DEVICE_OWNER_REQUIRED'; END IF;
 stamp:=clock_timestamp();
 SELECT coalesce(s.reauth_at,s.authenticated_at) INTO STRICT verification FROM crest_private.app_sessions s WHERE s.id=viewer;
 WITH eligible AS MATERIALIZED (
  SELECT s.id,s.trusted,s.created_at,s.last_active_at,s.authenticated_at,
    least(s.expires_at,s.created_at+CASE WHEN s.trusted THEN interval '720 hours' ELSE interval '12 hours' END,
      CASE WHEN s.trusted THEN s.last_active_at+interval '168 hours' END) AS cutoff,
    crest_private.device_key180(viewer,actor,s.id) AS handle
  FROM crest_private.app_sessions s JOIN crest_private.actors a ON a.id=s.actor_id
  WHERE s.actor_id=actor AND s.revoked_at IS NULL AND s.issued_security_epoch=a.current_security_epoch
 ), numbered AS (
   SELECT *,row_number() OVER(ORDER BY (id=viewer) DESC,created_at DESC,id) AS n
   FROM eligible WHERE cutoff>stamp
 ), page AS (
   SELECT * FROM numbered WHERE n>CASE WHEN after_key IS NULL THEN 0 ELSE
     (SELECT n FROM numbered WHERE handle=after_key) END ORDER BY n LIMIT 13
 )
 SELECT jsonb_build_object('schemaVersion',1,'businessId',business,'observedAt',stamp,
    'recentUntil',verification+interval '15 minutes','groupKey',crest_private.device_group180(viewer,actor),
    'currentCount',(SELECT count(*) FROM numbered),'more',count(*)>12,
    'items',coalesce(jsonb_agg(jsonb_build_object(
      'reference',handle,'current',id=viewer,'trusted',trusted,'signedIn',authenticated_at,
      'lastActive',last_active_at,'expires',cutoff) ORDER BY n) FILTER(WHERE n<=(SELECT min(n)+11 FROM page)),'[]'::jsonb))
 INTO result FROM page;
 IF result->'items'='[]'::jsonb THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='DEVICE_LIST_CHANGED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $list$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_devices180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_devices180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text) TO crest_web;

-- Revoke by handle only after checking current MFA, business authority and
-- actor ownership. A revoke-all preview binds the exact set of registrations.
-- A new login invalidates an old confirmation. The actor lock prevents a race
-- between invalidating every local session and rotating the security epoch.
CREATE FUNCTION crest_commands.reduce_owner_devices180(credential bytea, viewer uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid,
 selection text, reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $reduce$
DECLARE
 target record; next_epoch uuid; affected integer:=0; stopped integer:=0;
BEGIN
 IF operation IS NULL OR selection IS NULL OR selection NOT IN ('device','all') OR reference IS NULL
    OR reference!~'^[0-9a-f]{64}$' OR credential IS NULL OR viewer IS NULL OR actor IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DEVICE_SELECTION_REQUIRED'; END IF;
 PERFORM set_config('crest.device_actor','',true),set_config('crest.device_operation','',true),set_config('crest.device_next_epoch','',true);
 PERFORM a.id FROM crest_private.actors a WHERE a.id=actor AND a.kind='owner'
   AND EXISTS(SELECT FROM crest_private.app_sessions s WHERE (s.id,s.actor_id,s.token_hash)=(viewer,actor,credential) AND s.revoked_at IS NULL)
   FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='DEVICE_OWNER_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'identity.manage',true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.active,m.role)=(business,actor,true,'owner'))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='DEVICE_OWNER_REQUIRED'; END IF;
 IF selection='all' AND reference IS DISTINCT FROM crest_private.device_group180(viewer,actor)
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='DEVICE_LIST_CHANGED'; END IF;
 FOR target IN
  SELECT s.id,s.token_hash,s.issued_security_epoch,p.attempt_id FROM crest_private.app_sessions s
  LEFT JOIN crest_private.provider_login_attempts p ON p.reserved_app_session_id=s.id AND p.actor_id=s.actor_id
  WHERE s.actor_id=actor AND s.revoked_at IS NULL AND (selection='all'
    OR (s.id<>viewer AND crest_private.device_key180(viewer,actor,s.id)=reference))
  ORDER BY s.id FOR UPDATE OF s
 LOOP
  PERFORM crest_commands.revoke_app_session(target.token_hash,operation);
  affected:=affected+1;
  IF target.attempt_id IS NOT NULL THEN
   -- The immutable stop and cleanup reference contain no credentials.
   -- A maintenance-only executor handles verified provider targets separately.
   PERFORM crest_commands.finish_provider_login(target.attempt_id,actor,target.issued_security_epoch,issuer,subject,'stopped_review');
   stopped:=stopped+1;
  END IF;
 END LOOP;
 IF affected=0 OR (selection='device' AND affected<>1)
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='DEVICE_LIST_CHANGED'; END IF;
 IF selection='all' THEN
  next_epoch:=gen_random_uuid();
  PERFORM set_config('crest.device_actor',actor::text,true),set_config('crest.device_operation',operation::text,true),
    set_config('crest.device_next_epoch',next_epoch::text,true);
  UPDATE crest_private.actors a SET current_security_epoch=next_epoch,version=a.version+1,updated_by=actor,operation_id=operation
    WHERE a.id=actor AND a.kind='owner' AND a.disabled_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='DEVICE_OWNER_REQUIRED'; END IF;
  PERFORM set_config('crest.device_actor','',true),set_config('crest.device_operation','',true),set_config('crest.device_next_epoch','',true);
 ELSE
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'identity.manage',true);
 END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'selection',selection,
  'reference',reference,'revoked',affected,'stopped',stopped);
END $reduce$;
REVOKE ALL ON FUNCTION crest_commands.reduce_owner_devices180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.reduce_owner_devices180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,text) TO crest_web;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands,crest_private FROM crest_session_owner;
RESET ROLE;

-- This list can only queue stopped, registered, locally revoked sessions
-- with a recorded login target. It cannot create an outcome or delete a
-- provider session. Reuse existing requests after an uncertain connection.
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_inventory_owner;
RESET ROLE;
SET LOCAL ROLE crest_inventory_owner;
CREATE FUNCTION crest_commands.pending_owner_revocations180(expected_actor uuid,expected_issuer text,batch_limit integer)
RETURNS uuid[] LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $queue$
DECLARE candidate record; ids uuid[]:='{}'; next_id uuid;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' OR expected_actor IS NULL
    OR expected_issuer IS NULL OR length(expected_issuer) NOT BETWEEN 1 AND 500
    OR batch_limit IS NULL OR batch_limit NOT BETWEEN 1 AND 10
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DEVICE_MAINTENANCE_SCOPE'; END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('crest.device.queue/1:'||expected_actor::text,0))
 THEN RAISE EXCEPTION USING ERRCODE='55P03',MESSAGE='DEVICE_MAINTENANCE_BUSY'; END IF;
 FOR candidate IN
   SELECT f.id,q.request_id
   FROM crest_private.provider_login_finishes f
   JOIN crest_private.provider_login_finishes original USING(attempt_id,actor_id,provider_issuer,provider_subject,
     issued_security_epoch,provider_session_id,registration_event_id)
   JOIN crest_private.provider_login_targets t USING(attempt_id,actor_id,provider_issuer,provider_subject,
     issued_security_epoch,provider_session_id)
   LEFT JOIN crest_private.provider_cleanup_requests q ON q.source_finish_id=f.id
   WHERE f.phase='stopped_review' AND original.phase='registration_closed' AND f.local_revoked_at IS NOT NULL
     AND f.actor_id=expected_actor AND f.provider_issuer=expected_issuer
     AND NOT EXISTS(SELECT FROM crest_private.provider_cleanup_outcomes o WHERE o.request_id=q.request_id)
   ORDER BY f.created_at,f.id LIMIT batch_limit
 LOOP
   next_id:=coalesce(candidate.request_id,gen_random_uuid());
   PERFORM crest_commands.request_provider_cleanup(next_id,candidate.id,expected_actor,expected_issuer);
   ids:=array_append(ids,next_id);
 END LOOP;
 RETURN ids;
END $queue$;
REVOKE ALL ON FUNCTION crest_commands.pending_owner_revocations180(uuid,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.pending_owner_revocations180(uuid,text,integer) TO crest_inventory;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_inventory_owner;
RESET ROLE;
