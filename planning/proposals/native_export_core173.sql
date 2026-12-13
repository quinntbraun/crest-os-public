-- Core173 native export authority; no Storage schema or bucket is required.
-- Provider-owned object policies are a separate exact-version adapter.
RESET ROLE;
DO $native_core_boundary$
BEGIN
 IF to_regprocedure('auth.jwt()') IS NULL OR EXISTS(SELECT FROM pg_roles WHERE rolname='crest_native_export_owner') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='NATIVE_EXPORT_CORE_BOUNDARY_REQUIRED';END IF;
 CREATE ROLE crest_native_export_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
END $native_core_boundary$;
ALTER DEFAULT PRIVILEGES FOR ROLE crest_native_export_owner REVOKE ALL ON ROUTINES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE crest_native_export_owner REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE crest_native_export_owner REVOKE ALL ON TYPES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE crest_native_export_owner REVOKE ALL ON SEQUENCES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE crest_native_export_owner REVOKE ALL ON SCHEMAS FROM PUBLIC;

GRANT SELECT(factor_id) ON auth.sessions TO crest_auth_reader;
GRANT SELECT(id,user_id,status,factor_type) ON auth.mfa_factors TO crest_auth_reader;
CREATE POLICY crest_native_export_factor_reader ON auth.mfa_factors FOR SELECT TO crest_auth_reader USING(true);
CREATE FUNCTION crest_commands.native_export_provider_is_live(subject uuid,provider_session uuid)
RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
RETURN crest_commands.require_fresh_provider_read(EXISTS(SELECT FROM auth.sessions s JOIN auth.mfa_factors f ON f.id=s.factor_id AND f.user_id=s.user_id
 WHERE s.id=provider_session AND s.user_id=subject AND s.aal='aal2' AND f.factor_type='totp' AND f.status='verified'
 AND (s.not_after IS NULL OR isfinite(s.not_after) AND s.not_after>clock_timestamp())));
-- Bind the existing provider claims function at creation too. Neither reader
-- needs runtime Auth namespace access; no credential-table grant is introduced.
CREATE FUNCTION crest_private.native_export_provider_claims() RETURNS jsonb LANGUAGE sql STABLE RETURN auth.jwt();
REVOKE ALL ON FUNCTION crest_private.native_export_provider_claims() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.native_export_provider_claims() TO crest_native_export_owner;
RESET ROLE;
GRANT USAGE,CREATE ON SCHEMA crest_commands TO crest_auth_reader;
ALTER FUNCTION crest_commands.native_export_provider_is_live(uuid,uuid) OWNER TO crest_auth_reader;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
REVOKE ALL ON FUNCTION crest_commands.native_export_provider_is_live(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.native_export_provider_is_live(uuid,uuid) TO crest_native_export_owner;

GRANT USAGE ON SCHEMA crest,crest_private,crest_commands TO crest_native_export_owner;
-- The managed administrator cannot regrant provider-owned auth.jwt(). Its
-- existing public execution privilege is sufficient for this bound SQL body.
-- Refuse a provider that has removed that privilege; never broaden Auth access.
DO $native_claims_execution$ BEGIN
 IF NOT has_function_privilege('crest_native_export_owner','auth.jwt()','EXECUTE') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='NATIVE_EXPORT_PROVIDER_CLAIMS_REQUIRED';END IF;
END $native_claims_execution$;
GRANT SELECT(id,kind,auth_provider_issuer,auth_user_id,current_security_epoch,disabled_at) ON crest_private.actors TO crest_native_export_owner;
GRANT SELECT(id,actor_id,provider_session_id,issued_security_epoch,created_at,authenticated_at,last_active_at,expires_at,revoked_at,trusted,reauth_at) ON crest_private.app_sessions TO crest_native_export_owner;
GRANT SELECT(business_id,actor_id,role,active) ON crest.memberships TO crest_native_export_owner;
GRANT SELECT(role,capability) ON crest_private.role_capabilities TO crest_native_export_owner;
GRANT SELECT(business_id,active_epoch,writes_enabled) ON crest_private.business_recovery_authorities TO crest_native_export_owner;
GRANT SELECT(id,business_id,actor_id,profile,source_schema_version,recovery_epoch,state,lease_id,lease_until) ON crest_private.export_jobs TO crest_native_export_owner;
GRANT SELECT(business_id,generation_id,part_id,export_job_id,lease_id,actor_id,recovery_epoch,object_key,ciphertext_bytes,plan_sha256,created_at) ON crest_private.export_part_intents TO crest_native_export_owner;
GRANT SELECT(business_id,generation_id,export_job_id,lease_id,actor_id,recovery_epoch,plan_sha256,completed_at,expires_at) ON crest_private.export_job_completions TO crest_native_export_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY crest_native_export_actor_read ON crest_private.actors FOR SELECT TO crest_native_export_owner USING(true);
CREATE POLICY crest_native_export_session_read ON crest_private.app_sessions FOR SELECT TO crest_native_export_owner USING(true);
CREATE POLICY crest_native_export_member_read ON crest.memberships FOR SELECT TO crest_native_export_owner USING(true);
CREATE POLICY crest_native_export_capability_read ON crest_private.role_capabilities FOR SELECT TO crest_native_export_owner USING(true);
CREATE POLICY crest_native_export_recovery_read ON crest_private.business_recovery_authorities FOR SELECT TO crest_native_export_owner USING(true);
CREATE POLICY crest_native_export_job_read ON crest_private.export_jobs FOR SELECT TO crest_native_export_owner USING(true);
CREATE POLICY crest_native_export_intent_read ON crest_private.export_part_intents FOR SELECT TO crest_native_export_owner USING(true);
CREATE POLICY crest_native_export_completion_read ON crest_private.export_job_completions FOR SELECT TO crest_native_export_owner USING(true);

CREATE FUNCTION crest_private.native_export_storage_permit(bucket text,object_path text,mode text,object_metadata jsonb)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $permit$
DECLARE claims jsonb;stamp timestamptz:=clock_timestamp();subject uuid;provider_session uuid;current_actor uuid;business uuid;
 intent record;used_bytes numeric;expected_bytes bigint;length_field text;
BEGIN
 IF bucket IS DISTINCT FROM 'crest-os-private-exports' OR mode IS NULL OR mode NOT IN('write','read','cleanup') OR object_path IS NULL
 OR current_setting('transaction_isolation')<>'read committed'
 OR object_path !~ '^exports/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]jwe$' THEN RETURN false;END IF;
 -- Recheck all live authority after waiting; an old lease/session observation
 -- must not survive a concurrent upload's project-wide quota reservation.
 IF mode='write' THEN PERFORM pg_advisory_xact_lock(1129468756,173);stamp:=clock_timestamp();END IF;
 claims:=crest_private.native_export_provider_claims();
 IF claims->>'role' IS DISTINCT FROM 'authenticated' OR claims->>'aal' IS DISTINCT FROM 'aal2' OR claims->>'aud' IS DISTINCT FROM 'authenticated'
 OR claims->>'exp' IS NULL OR (claims->>'exp') !~ '^[0-9]{1,12}$' OR to_timestamp((claims->>'exp')::double precision)<=stamp THEN RETURN false;END IF;
 subject:=(claims->>'sub')::uuid;provider_session:=(claims->>'session_id')::uuid;business:=split_part(object_path,'/',2)::uuid;
 IF NOT crest_commands.native_export_provider_is_live(subject,provider_session) THEN RETURN false;END IF;
 SELECT a.id INTO current_actor FROM crest_private.actors a JOIN crest_private.app_sessions s ON s.actor_id=a.id
 JOIN crest.memberships m ON m.actor_id=a.id AND m.business_id=business AND m.active AND m.role='owner'
 WHERE a.kind='owner' AND a.disabled_at IS NULL AND a.auth_user_id=subject::text AND a.auth_provider_issuer=claims->>'iss'
 AND s.provider_session_id=provider_session AND s.issued_security_epoch=a.current_security_epoch AND s.revoked_at IS NULL
 AND s.created_at<=stamp AND s.last_active_at<=stamp AND s.expires_at>stamp
 AND s.created_at>stamp-CASE WHEN s.trusted THEN interval '30 days' ELSE interval '12 hours' END
 AND s.expires_at<=s.created_at+CASE WHEN s.trusted THEN interval '30 days' ELSE interval '12 hours' END
 AND (NOT s.trusted OR s.last_active_at>stamp-interval '7 days')
 AND coalesce(s.reauth_at,s.authenticated_at)<=stamp AND coalesce(s.reauth_at,s.authenticated_at)>stamp-interval '15 minutes'
 AND EXISTS(SELECT FROM crest_private.role_capabilities c WHERE c.role=m.role AND c.capability='export.bulk');
 IF current_actor IS NULL THEN RETURN false;END IF;
 SELECT i.actor_id,i.lease_id,i.created_at,i.ciphertext_bytes,j.state,j.actor_id AS job_actor,j.lease_id AS current_lease,j.lease_until,c.expires_at AS completion_expiry INTO intent
 FROM crest_private.export_part_intents i JOIN crest_private.export_jobs j ON j.business_id=i.business_id AND j.id=i.export_job_id AND j.recovery_epoch=i.recovery_epoch
 JOIN crest_private.business_recovery_authorities r ON r.business_id=i.business_id AND r.active_epoch=i.recovery_epoch AND r.writes_enabled
 LEFT JOIN crest_private.export_job_completions c ON c.business_id=i.business_id AND c.generation_id=i.generation_id AND c.export_job_id=i.export_job_id
 AND c.lease_id=i.lease_id AND c.actor_id=i.actor_id AND c.recovery_epoch=i.recovery_epoch AND c.plan_sha256=i.plan_sha256
 WHERE i.business_id=business AND i.object_key=object_path AND j.profile='crest.current-business-source-bundle.v1' AND j.source_schema_version=173;
 IF NOT FOUND THEN RETURN false;END IF;
 IF mode='cleanup' THEN RETURN coalesce(intent.completion_expiry,intent.created_at+interval '7 days')<=stamp
 AND NOT(intent.state='Running' AND intent.current_lease=intent.lease_id AND intent.lease_until>stamp);END IF;
 IF mode='read' THEN RETURN intent.state='Ready' AND intent.completion_expiry>stamp
 OR intent.state='Running' AND intent.actor_id=current_actor AND intent.job_actor=current_actor AND intent.current_lease=intent.lease_id AND intent.lease_until>stamp;END IF;
 IF intent.state<>'Running' OR intent.actor_id<>current_actor OR intent.job_actor<>current_actor OR intent.current_lease IS DISTINCT FROM intent.lease_id OR intent.lease_until<=stamp THEN RETURN false;END IF;
 -- The provider's rolled-back upload authorization probe declares
 -- contentLength; completed metadata can also contain size. Check every
 -- supplied length and require at least one, rather than allowing NULL bytes.
 IF NOT coalesce(object_metadata ?| ARRAY['size','contentLength'],false) OR object_metadata->>'mimetype' IS DISTINCT FROM 'application/jose+json' THEN RETURN false;END IF;
 FOREACH length_field IN ARRAY ARRAY['size','contentLength'] LOOP
  IF object_metadata ? length_field AND (object_metadata->>length_field IS NULL OR object_metadata->>length_field !~ '^[1-9][0-9]{0,8}$' OR (object_metadata->>length_field)::bigint<>intent.ciphertext_bytes) THEN RETURN false;END IF;
 END LOOP;
 expected_bytes:=intent.ciphertext_bytes;
 -- The volatile read gets a fresh committed view after the project-wide lock.
 -- All API INSERTs into this bucket take this lock until their metadata commits.
 SELECT coalesce(sum(CASE WHEN coalesce(metadata->>'size',metadata->>'contentLength') ~ '^[0-9]{1,12}$' THEN greatest(coalesce((metadata->>'size')::numeric,0),coalesce((metadata->>'contentLength')::numeric,0)) ELSE 750000001 END),0) INTO used_bytes FROM storage.objects;
 RETURN used_bytes+expected_bytes<=750000000;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $permit$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_native_export_owner;
ALTER FUNCTION crest_private.native_export_storage_permit(text,text,text,jsonb) OWNER TO crest_native_export_owner;
ALTER FUNCTION crest_private.native_export_provider_claims() OWNER TO crest_native_export_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_native_export_owner;
REVOKE ALL ON FUNCTION crest_private.native_export_storage_permit(text,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.native_export_storage_permit(text,text,text,jsonb) TO authenticated;
RESET ROLE;
