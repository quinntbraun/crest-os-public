-- Held163 alias-aware matching workspace. Existing correction reader is retained.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
ALTER FUNCTION crest_private.owner_external_match_workspace_data(uuid,uuid,date,date) RENAME TO owner_external_match_workspace_pre_alias163;
CREATE FUNCTION crest_private.owner_external_match_workspace_data(business uuid,envelope uuid,from_on date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $workspace$
DECLARE result jsonb;selected record;link_ids uuid[]:='{}';alias_sequence bigint;state jsonb;source jsonb;modes jsonb;states jsonb:='[]';linked_away boolean;affected boolean:=false;part jsonb;bound_ids uuid[];canonical_revision uuid;
BEGIN
 result:=crest_private.owner_external_match_workspace_pre_alias163(business,envelope,from_on,through_on);
 IF result->>'state'='absent' THEN RETURN result;END IF;
 canonical_revision:=(result->'snapshot'->'reference'->>'revisionId')::uuid;
 SELECT coalesce(max(sequence),0) INTO alias_sequence FROM crest.owner_external_alias_actions WHERE business_id=business;
 SELECT EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=envelope AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(business,a.id))) INTO linked_away;
 FOR selected IN SELECT a.id FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.canonical_envelope_id=envelope AND a.canonical_revision_id=canonical_revision AND a.action_kind='link'
  AND a.alias_revision_id=(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=a.alias_envelope_id ORDER BY r.sequence DESC LIMIT 1)
  AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(business,a.id)) ORDER BY a.id LIMIT 1001
 LOOP
  IF cardinality(link_ids)>=1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
  PERFORM crest_private.owner_external_alias_action_receipt(business,selected.id);link_ids:=array_append(link_ids,selected.id);
 END LOOP;
 FOR state IN SELECT value FROM jsonb_array_elements(result->'componentStates') LOOP
  modes:=jsonb_build_object('receiptIdentityCompatible',state->'receiptIdentityCompatible','feeIdentityCompatible',state->'feeIdentityCompatible');
  IF linked_away THEN modes:=jsonb_build_object('receiptIdentityCompatible',false,'feeIdentityCompatible',false);
  ELSIF cardinality(link_ids)>0 THEN
   source:=crest_private.owner_external_match_component(business,state->>'kind',(state->>'id')::uuid);
   modes:=crest_private.owner_external_alias_identity_modes(business,envelope,canonical_revision,source,alias_sequence,link_ids,true);
  END IF;
  states:=states||jsonb_build_array(state||jsonb_build_object('receiptIdentityCompatible',modes->'receiptIdentityCompatible','feeIdentityCompatible',modes->'feeIdentityCompatible','directReceiptIdentityCompatible',state->'receiptIdentityCompatible','directFeeIdentityCompatible',state->'feeIdentityCompatible'));
 END LOOP;
 IF result->'activeMatch'->'body'?'aliasReview' THEN
  bound_ids:=ARRAY(SELECT jsonb_array_elements_text(result->'activeMatch'->'body'->'aliasReview'->'linkIds')::uuid);
  FOR part IN SELECT value FROM jsonb_array_elements(result->'activeMatch'->'body'->'slices') LOOP
   source:=crest_private.owner_external_match_component(business,part->>'componentKind',(part->>'componentId')::uuid);
   BEGIN
    modes:=crest_private.owner_external_alias_identity_modes(business,envelope,(result->'activeMatch'->>'revisionId')::uuid,source,alias_sequence,bound_ids,true);
   EXCEPTION WHEN SQLSTATE '40001' THEN
    IF SQLERRM<>'OWNER_EXTERNAL_ALIAS_IDENTITY_SOURCE_CHANGED' THEN RAISE;END IF;affected:=true;
   WHEN SQLSTATE '23514' THEN
    IF SQLERRM NOT IN('OWNER_EXTERNAL_ALIAS_IDENTITY_LINK_REQUIRED','OWNER_EXTERNAL_ALIAS_IDENTITY_ROOT_REQUIRED') THEN RAISE;END IF;affected:=true;
   END;
  END LOOP;
 END IF;
 result:=result||jsonb_build_object('schemaVersion',3,'componentStates',states,'aliasSourceLinked',linked_away,'aliasAffectedMatch',affected,
  'aliasReview',CASE WHEN cardinality(link_ids)>0 THEN jsonb_build_object('sequence',alias_sequence::text,'linkIds',to_jsonb(link_ids)) ELSE NULL END,
  'matchingState',CASE WHEN result->>'matchingState'='source_changed' THEN 'source_changed' WHEN affected THEN 'alias_changed' ELSE result->>'matchingState' END);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_LIMIT';END IF;
 RETURN result;
END $workspace$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_workspace_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_workspace_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
