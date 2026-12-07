-- Held167 session metadata protocol. No identity, financial or token-policy change.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SESSION_METADATA_BASE_REQUIRED'; END IF;
 IF NOT EXISTS(SELECT FROM pg_catalog.pg_proc WHERE oid='crest_commands.admit_session_request(bytea,text)'::regprocedure AND md5(prosrc)='1deb7ba7485343cb88f00885a00f9ad8' AND proowner='crest_session_owner'::regrole AND prosecdef AND provolatile='v' AND proconfig=ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SESSION_METADATA_ORIGINAL_REQUIRED'; END IF;
 IF NOT EXISTS(SELECT FROM pg_catalog.pg_proc WHERE oid='crest_commands.bind_browser_session(bytea,bytea,bytea)'::regprocedure AND md5(prosrc)='0e7ea02d6ded6f751fb01dd11aebd721' AND proowner='crest_session_owner'::regrole AND prosecdef AND provolatile='v' AND proconfig=ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SESSION_METADATA_ORIGINAL_REQUIRED'; END IF;
 IF pg_catalog.has_schema_privilege('crest_session_owner','crest_commands','CREATE') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SESSION_METADATA_OWNER_REQUIRED'; END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_session_owner;
SET LOCAL ROLE crest_session_owner;
CREATE OR REPLACE FUNCTION crest_commands.admit_session_request(credential bytea,request_bucket text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $admit$
DECLARE parent_id uuid; stamp timestamptz;
BEGIN
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='CREST_SESSION_ADMISSION_FRESH_READ_REQUIRED'; END IF;
  IF credential IS NULL OR octet_length(credential)<>32 OR request_bucket IS NULL OR request_bucket NOT IN ('ordinary','logout') THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_SESSION_ADMISSION_INPUT_REQUIRED';
  END IF;
  -- Only this session root is locked, with no subsequent actor/business lock.
  -- Existing expired/revoked sessions may reserve logout work; this is not eligibility.
  SELECT s.id INTO parent_id FROM crest_private.app_sessions s WHERE s.token_hash=credential FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('crest.session.metadata.v1:'||parent_id::text,0));
  stamp:=clock_timestamp();
  -- Logical TTL is one minute. At most 240 rows/session are produced by this API;
  -- bounded pruning also tolerates privileged fixture/maintenance backlogs.
  DELETE FROM crest_private.session_request_admissions WHERE id IN
    (SELECT id FROM crest_private.session_request_admissions WHERE session_id=parent_id AND admitted_at<=stamp-interval '1 minute'
      ORDER BY admitted_at,id LIMIT 240);
  -- Future timestamps remain counted after a backward clock step: fail conservative.
  IF (SELECT count(*) FROM crest_private.session_request_admissions WHERE session_id=parent_id AND bucket=request_bucket
      AND admitted_at>stamp-interval '1 minute')>=120 THEN RETURN false; END IF;
  INSERT INTO crest_private.session_request_admissions(session_id,bucket,admitted_at) VALUES(parent_id,request_bucket,stamp);
  RETURN true;
END
$admit$;
CREATE OR REPLACE FUNCTION crest_commands.bind_browser_session(credential bytea,csrf_digest bytea,previous_credential bytea)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $bind$
DECLARE current_row jsonb; stamp bigint; new_proof uuid; parent_id uuid;
BEGIN
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='CREST_BROWSER_FRESH_READ_REQUIRED'; END IF;
  IF credential IS NULL OR octet_length(credential)<>32 OR csrf_digest IS NULL OR octet_length(csrf_digest)<>32
    OR (previous_credential IS NOT NULL AND (octet_length(previous_credential)<>32 OR previous_credential=credential)) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_BROWSER_INPUT_REQUIRED';
  END IF;
  -- Lock all actor roots, then all session roots in UUID order for replacement.
  PERFORM a.id FROM crest_private.actors a WHERE EXISTS
    (SELECT 1 FROM crest_private.app_sessions s WHERE s.actor_id=a.id AND s.token_hash IN (credential,previous_credential)) ORDER BY a.id FOR SHARE OF a;
  IF previous_credential IS NULL THEN
    SELECT s.id INTO parent_id FROM crest_private.app_sessions s WHERE s.token_hash=credential FOR SHARE OF s;
    IF parent_id IS NOT NULL THEN PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('crest.session.metadata.v1:'||parent_id::text,0)); END IF;
  ELSE
    PERFORM s.id FROM crest_private.app_sessions s WHERE s.token_hash IN (credential,previous_credential) ORDER BY s.id FOR UPDATE OF s;
  END IF;
  current_row:=crest_commands.app_session_snapshot(credential);stamp:=floor(extract(epoch FROM clock_timestamp())*1000)::bigint;
  IF current_row IS NULL OR stamp>=(current_row->'session'->>'expiresAt')::bigint
    OR ((current_row->'session'->>'trusted')::boolean AND stamp-(current_row->'session'->>'lastActiveAt')::bigint>=604800000)
    OR NOT crest_commands.provider_session_is_live((current_row->'binding'->>'subject')::uuid,(current_row->'binding'->>'providerSessionId')::uuid) THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_BROWSER_SESSION_DENIED';
  END IF;
  INSERT INTO crest_private.session_csrf_tokens(session_id,token_hash) VALUES((current_row->>'id')::uuid,csrf_digest) RETURNING id INTO new_proof;
  -- Always retain the just-issued proof even if timestamps tie or clock steps.
  DELETE FROM crest_private.session_csrf_tokens WHERE session_id=(current_row->>'id')::uuid AND id<>new_proof AND id NOT IN
    (SELECT id FROM crest_private.session_csrf_tokens WHERE session_id=(current_row->>'id')::uuid AND id<>new_proof ORDER BY created_at DESC,id DESC LIMIT 7);
  IF previous_credential IS NOT NULL THEN PERFORM crest_commands.revoke_app_session(previous_credential,gen_random_uuid()); END IF;
  RETURN jsonb_build_object('id',current_row->>'id');
END
$bind$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_session_owner;
