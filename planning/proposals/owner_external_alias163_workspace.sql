-- Held transaction-specific alias workspace; no accounting date-window input.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_workspace_data(business uuid,envelope uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $workspace$
DECLARE source jsonb;other jsonb;proof jsonb;selected record;active crest.owner_external_alias_actions;candidates jsonb:='[]';history jsonb:='[]';canonical jsonb:=NULL;counted integer:=0;source_match boolean;incoming boolean;alias_sequence bigint;result jsonb;
BEGIN
 IF NOT EXISTS(SELECT FROM crest.owner_external_envelopes e WHERE(e.business_id,e.id)=(business,envelope)) THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT crest_private.owner_external_evidence_snapshot(business,r.id) INTO STRICT source FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=envelope ORDER BY r.sequence DESC LIMIT 1;
 SELECT coalesce(max(sequence),0) INTO alias_sequence FROM crest.owner_external_alias_actions WHERE business_id=business;
 SELECT * INTO active FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=envelope AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id));
 IF active.id IS NOT NULL THEN SELECT crest_private.owner_external_evidence_snapshot(business,r.id) INTO STRICT canonical FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=active.canonical_envelope_id ORDER BY r.sequence DESC LIMIT 1;END IF;
 SELECT EXISTS(SELECT FROM crest.owner_external_match_actions m WHERE m.business_id=business AND m.envelope_id=envelope AND m.action_kind='match' AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(m.business_id,m.id))) INTO source_match;
 SELECT EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.canonical_envelope_id=envelope AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id))) INTO incoming;
 IF source->'reviewNeeded'='false'::jsonb AND active.id IS NULL AND NOT source_match AND NOT incoming THEN
  FOR selected IN SELECT e.id,r.id AS revision_id FROM crest.owner_external_envelopes e JOIN LATERAL(SELECT v.id,v.content FROM crest.owner_external_evidence_revisions v WHERE v.business_id=e.business_id AND v.envelope_id=e.id ORDER BY v.sequence DESC LIMIT 1)r ON true
   WHERE e.business_id=business AND e.channel_id=(source->'channel'->>'channelId')::uuid AND e.id<>envelope AND r.content->>'externalOn'=source->'receipt'->'content'->>'externalOn' AND r.content->>'signedCents'=source->'receipt'->'content'->>'signedCents' AND r.content->>'providerStatus'='confirmed'
   AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=e.id AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id))) ORDER BY e.id LIMIT 1001
  LOOP
   counted:=counted+1;IF counted>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
   BEGIN proof:=crest_private.owner_external_alias_source_proof(business,envelope,(source->'reference'->>'revisionId')::uuid,selected.id,selected.revision_id);
   EXCEPTION WHEN check_violation THEN IF SQLERRM<>'OWNER_EXTERNAL_ALIAS_SOURCE_REQUIRED' THEN RAISE;END IF;CONTINUE;END;
   other:=crest_private.owner_external_evidence_snapshot(business,selected.revision_id);candidates:=candidates||jsonb_build_array(jsonb_build_object('snapshot',other,'proof',proof));
  END LOOP;
 END IF;
 FOR selected IN SELECT a.id FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=envelope ORDER BY a.sequence LIMIT 10001 LOOP
  IF jsonb_array_length(history)>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
  history:=history||jsonb_build_array(crest_private.owner_external_alias_action_receipt(business,selected.id));
 END LOOP;
 result:=jsonb_build_object('schemaVersion',1,'state','workspace','businessId',business,'source',source,'sourceActiveMatch',source_match,'sourceHasIncomingAliases',incoming,'candidates',candidates,'history',history,'activeLink',CASE WHEN active.id IS NULL THEN NULL ELSE crest_private.owner_external_alias_action_receipt(business,active.id) END,'activeCanonicalSnapshot',canonical,'aliasSequence',alias_sequence::text);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
 RETURN result;
END $workspace$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_workspace_data(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_workspace_data(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_external_alias_workspace(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_envelope uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_envelope IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_external_alias_workspace_data(requested_business,requested_envelope);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_external_alias_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
