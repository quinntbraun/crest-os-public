-- Held163. Explicit original-bound identity resolution; not normal match admission.
-- Historical verification uses a retained alias watermark, never today's links.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>162
 OR to_regclass('crest.owner_external_alias_actions') IS NULL
 OR to_regprocedure('crest_private.owner_external_match_identity_modes(uuid,uuid,uuid,jsonb)') IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_BASE_REQUIRED';END IF;
END $baseline$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_identity_modes(
 business uuid,envelope uuid,revision uuid,component jsonb,alias_sequence bigint,link_ids uuid[],require_current boolean
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $identity$
DECLARE modes jsonb;root crest.owner_external_envelopes;r crest.owner_external_evidence_revisions;v crest.money_channel_versions;
 a crest.owner_external_alias_actions;source crest.owner_external_envelopes;e crest.external_money_evidence;link uuid;latest bigint;receipt_ok boolean;fee_ok boolean;originals jsonb:='[]';
BEGIN
 IF nullif(current_setting('crest.business_id',true),'')::uuid IS DISTINCT FROM business THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(sequence),0) INTO latest FROM crest.owner_external_alias_actions WHERE business_id=business;
 IF alias_sequence IS NULL OR alias_sequence<0 OR alias_sequence>latest OR require_current IS NULL OR link_ids IS NULL OR cardinality(link_ids)>1000
 OR EXISTS(SELECT FROM unnest(link_ids) id WHERE id IS NULL) OR (SELECT count(DISTINCT id) FROM unnest(link_ids) id)<>cardinality(link_ids)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_INPUT_REQUIRED';END IF;
 IF require_current AND alias_sequence<>latest THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_SOURCE_CHANGED';END IF;
 SELECT * INTO STRICT root FROM crest.owner_external_envelopes WHERE(business_id,id)=(business,envelope);
 SELECT * INTO STRICT r FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id,id)=(business,envelope,revision);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,r.channel_version_id);
 IF require_current AND revision IS DISTINCT FROM(SELECT id FROM crest.owner_external_evidence_revisions WHERE business_id=business AND envelope_id=envelope ORDER BY sequence DESC LIMIT 1)
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_SOURCE_CHANGED';END IF;
 -- An observation linked away cannot be a canonical match root at this watermark.
 IF EXISTS(SELECT FROM crest.owner_external_alias_actions x WHERE x.business_id=business AND x.alias_envelope_id=envelope AND x.action_kind='link' AND x.sequence<=alias_sequence
 AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(x.business_id,x.id) AND released.sequence<=alias_sequence))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_ROOT_REQUIRED';END IF;
 modes:=crest_private.owner_external_match_identity_modes(business,envelope,revision,component);
 receipt_ok:=(modes->>'receiptIdentityCompatible')::boolean;fee_ok:=(modes->>'feeIdentityCompatible')::boolean;
 IF component->>'evidenceId' IS NOT NULL THEN SELECT * INTO STRICT e FROM crest.external_money_evidence WHERE(business_id,id)=(business,(component->>'evidenceId')::uuid);END IF;
 FOREACH link IN ARRAY link_ids LOOP
  SELECT * INTO a FROM crest.owner_external_alias_actions WHERE(business_id,id)=(business,link);
  IF NOT FOUND OR a.action_kind<>'link' OR a.sequence>alias_sequence OR(a.canonical_envelope_id,a.canonical_revision_id) IS DISTINCT FROM(envelope,revision)
  OR EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(business,a.id) AND released.sequence<=alias_sequence)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_LINK_REQUIRED';END IF;
  IF require_current AND a.alias_revision_id IS DISTINCT FROM(SELECT id FROM crest.owner_external_evidence_revisions WHERE business_id=business AND envelope_id=a.alias_envelope_id ORDER BY sequence DESC LIMIT 1)
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_SOURCE_CHANGED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_alias_actions x WHERE x.business_id=business AND x.canonical_envelope_id=a.alias_envelope_id AND x.action_kind='link' AND x.sequence<=alias_sequence
   AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(business,x.id) AND released.sequence<=alias_sequence))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_ROOT_REQUIRED';END IF;
  -- Revalidate immutable source, operation and audit, not a fuzzy identity match.
  originals:=originals||jsonb_build_array(crest_private.owner_external_alias_action_receipt(business,a.id));
  SELECT * INTO STRICT source FROM crest.owner_external_envelopes WHERE(business_id,id)=(business,a.alias_envelope_id);
  IF component->>'evidenceId' IS NOT NULL THEN
   receipt_ok:=receipt_ok OR (e.provider_namespace,e.external_account_id,e.id_namespace,e.external_id,e.confirmed_on)
    IS NOT DISTINCT FROM(v.provider_namespace,v.account_id,source.id_namespace,source.external_id,(r.content->>'externalOn')::date);
  END IF;
  IF component->'feeIdentity' IS NOT NULL THEN
   fee_ok:=fee_ok OR (component->'feeIdentity'->>'namespace',component->'feeIdentity'->>'id') IS NOT DISTINCT FROM(source.id_namespace,source.external_id);
  END IF;
 END LOOP;
 RETURN jsonb_build_object('aliasSequence',alias_sequence::text,'receiptIdentityCompatible',receipt_ok,'feeIdentityCompatible',fee_ok,'originalLinks',originals);
END $identity$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_identity_modes(uuid,uuid,uuid,jsonb,bigint,uuid[],boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_identity_modes(uuid,uuid,uuid,jsonb,bigint,uuid[],boolean) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
