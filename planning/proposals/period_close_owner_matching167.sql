-- Held167: current retained owner observations, not proof of missing activity.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_OWNER_MATCHING_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_owner_matching(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;selected record;workspace jsonb;link crest.owner_external_alias_actions;canonical jsonb;rows jsonb:='[]'::jsonb;body jsonb;root_count bigint;content_bytes numeric;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 SELECT count(DISTINCT r.envelope_id),coalesce(sum(octet_length(r.content::text)),0) INTO root_count,content_bytes FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND EXISTS(SELECT FROM crest.owner_external_evidence_revisions prior WHERE prior.business_id=business AND prior.envelope_id=r.envelope_id AND (prior.content->>'externalOn')::date BETWEEN period.starts_on AND period.through_on);
 IF root_count>1000 OR content_bytes>768000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNER_MATCHING_CAPACITY_REQUIRED';END IF;
 FOR selected IN SELECT r.envelope_id,min((r.content->>'externalOn')::date) AS first_relevant_on FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND (r.content->>'externalOn')::date BETWEEN period.starts_on AND period.through_on GROUP BY r.envelope_id ORDER BY r.envelope_id LOOP
  -- Reuse the registered correction/alias-aware status calculation. Discard
  -- candidate components; this inventory retains originals and current status.
  workspace:=crest_private.owner_external_match_workspace_data(business,selected.envelope_id,period.starts_on,period.through_on);
  IF workspace->>'schemaVersion'<>'3' OR workspace->>'state'<>'workspace' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_OWNER_MATCHING_SOURCE_REQUIRED';END IF;
  IF(SELECT count(*) FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=selected.envelope_id AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE released.business_id=business AND released.target_link_id=a.id))>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_OWNER_MATCHING_ALIAS_REQUIRED';END IF;
  SELECT a.* INTO link FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=selected.envelope_id AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE released.business_id=business AND released.target_link_id=a.id);
  canonical:=NULL;
  IF FOUND THEN SELECT crest_private.owner_external_evidence_snapshot(business,r.id) INTO canonical FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=link.canonical_envelope_id ORDER BY r.sequence DESC LIMIT 1;END IF;
  rows:=rows||jsonb_build_array(jsonb_build_object('envelopeId',selected.envelope_id,'firstRelevantOn',selected.first_relevant_on,'snapshot',workspace->'snapshot','activeMatch',workspace->'activeMatch','matchingState',workspace->'matchingState','correctionAffectedMatch',workspace->'correctionAffectedMatch','aliasAffectedMatch',workspace->'aliasAffectedMatch','aliasSourceLinked',workspace->'aliasSourceLinked','activeAlias',CASE WHEN link.id IS NOT NULL THEN crest_private.owner_external_alias_action_receipt(business,link.id) ELSE NULL END,'canonicalSnapshot',canonical));
  IF octet_length(rows::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNER_MATCHING_CAPACITY_REQUIRED';END IF;
 END LOOP;
 body:=jsonb_build_object('profile','crest.period-close-owner-matching.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'rows',rows,'retainedMatchingInventoryRead',true,'externalCoverageVerified',false,'sourceCompletenessVerified',false,'completeExceptionInventory',false,'postingAuthorized',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>7340032 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNER_MATCHING_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_owner_matching(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
