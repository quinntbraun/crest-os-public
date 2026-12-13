-- Analytical reads can run across many periods. Check the same session,
-- provider, membership, expiry and capability predicates before the query.
-- Acquire canonical locks in the normal order at handoff, then compare the
-- caller, business settings and recovery epoch before releasing any result.
-- No mutation or closing path is permitted to use this provisional read.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_session_owner;
RESET ROLE;
SET LOCAL ROLE crest_session_owner;
CREATE FUNCTION crest_private.analytical_scope179(
 credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text,
 expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamptz,
 requested_business uuid, bulk boolean, handoff boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = on
AS $scope$
DECLARE authority jsonb; stamp timestamptz; epoch_fingerprint text;
BEGIN
 IF bulk IS NULL OR handoff IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_TENANT_INPUT_REQUIRED';
 END IF;
 IF handoff THEN
  IF bulk THEN authority:=crest_commands.authorize_source_export_read($1,$2,$3,$4,$5,$6,$7,$8);
  ELSE authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8); END IF;
 ELSE
  IF current_setting('transaction_isolation')<>'read committed' THEN
   RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='CREST_TENANT_FRESH_READ_REQUIRED';
  END IF;
  IF credential_hash IS NULL OR octet_length(credential_hash)<>32 OR expected_session IS NULL OR expected_actor IS NULL
    OR expected_issuer IS NULL OR length(expected_issuer) NOT BETWEEN 1 AND 500 OR expected_subject IS NULL
    OR expected_provider_session IS NULL OR provider_valid_until IS NULL OR NOT isfinite(provider_valid_until) OR requested_business IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_TENANT_INPUT_REQUIRED';
  END IF;
  stamp:=clock_timestamp();
  SELECT jsonb_build_object('actorId',a.id,'businessId',b.id,'currency',b.currency,'timezone',b.timezone) INTO authority
  FROM crest_private.app_sessions s JOIN crest_private.actors a ON a.id=s.actor_id
  JOIN crest.memberships m ON m.actor_id=a.id JOIN crest.businesses b ON b.id=m.business_id
  WHERE s.id=expected_session AND s.token_hash=credential_hash AND a.id=expected_actor
    AND s.provider_session_id=expected_provider_session AND a.auth_provider_issuer=expected_issuer AND a.auth_user_id=expected_subject::text
    AND a.kind='owner' AND a.disabled_at IS NULL AND a.current_security_epoch=s.issued_security_epoch
    AND s.revoked_at IS NULL AND s.provider_token_ciphertext IS NOT NULL AND s.key_id IS NOT NULL
    AND s.created_at<=stamp AND s.last_active_at<=stamp AND s.expires_at>stamp
    AND s.created_at>stamp-CASE WHEN s.trusted THEN interval '720 hours' ELSE interval '12 hours' END
    AND (NOT s.trusted OR s.last_active_at>stamp-interval '168 hours') AND provider_valid_until>stamp
    AND b.id=requested_business AND b.status IN ('setup','active') AND m.active
    AND EXISTS (SELECT 1 FROM crest_private.role_capabilities c WHERE c.role=m.role AND c.capability='identity.read')
    AND (NOT bulk OR (
       m.role='owner' AND s.authenticated_at<=stamp AND (s.reauth_at IS NULL OR s.reauth_at<=stamp)
       AND coalesce(s.reauth_at,s.authenticated_at)>stamp-interval '15 minutes'
       AND EXISTS (SELECT 1 FROM crest_private.role_capabilities c WHERE c.role=m.role AND c.capability='export.bulk')
    ));
  IF authority IS NULL OR NOT crest_commands.provider_session_is_live(expected_subject,expected_provider_session) THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_TENANT_READ_DENIED';
  END IF;
 END IF;
 SELECT encode(sha256(uuid_send(r.active_epoch)),'hex') INTO epoch_fingerprint
  FROM crest_private.business_recovery_authorities r WHERE r.business_id=requested_business;
 IF epoch_fingerprint IS NULL OR authority IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_TENANT_READ_DENIED';
 END IF;
 RETURN authority || jsonb_build_object('boundEpoch',epoch_fingerprint);
END $scope$;
REVOKE ALL ON FUNCTION crest_private.analytical_scope179(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,boolean,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.analytical_scope179(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,boolean,boolean) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_session_owner;
RESET ROLE;
