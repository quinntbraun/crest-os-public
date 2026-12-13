-- Held167: retained unknown ownership evidence is nonposting and nonwaivable.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_OWNERSHIP_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_owner_ownership_inventory(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;rows jsonb;body jsonb;root_count bigint;revision_count bigint;content_bytes numeric;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 -- Include all histories for a root ever relevant by the boundary, including
 -- moved-out dates, resolved personal exclusions and archived channels.
 SELECT count(DISTINCT r.envelope_id),count(*),coalesce(sum(octet_length(r.content::text)),0) INTO root_count,revision_count,content_bytes
 FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND EXISTS(SELECT FROM crest.owner_external_evidence_revisions prior WHERE prior.business_id=business AND prior.envelope_id=r.envelope_id AND (prior.content->>'externalOn')::date<=period.through_on);
 IF root_count>1000 OR revision_count>2000 OR content_bytes>768000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNERSHIP_CAPACITY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('envelopeId',e.id,'channelId',e.channel_id,'identity',jsonb_build_object('namespace',e.id_namespace,'id',e.external_id),'revisions',(SELECT jsonb_agg(jsonb_build_object('id',r.id,'sequence',r.sequence::text,'previousRevisionId',r.previous_revision_id,'channelVersionId',r.channel_version_id,'content',r.content) ORDER BY r.sequence) FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=e.id)) ORDER BY e.id),'[]'::jsonb) INTO rows
 FROM crest.owner_external_envelopes e WHERE e.business_id=business AND EXISTS(SELECT FROM crest.owner_external_evidence_revisions prior WHERE prior.business_id=business AND prior.envelope_id=e.id AND (prior.content->>'externalOn')::date<=period.through_on);
 body:=jsonb_build_object('profile','crest.period-close-owner-ownership-inventory.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'rows',rows,'knownOwnershipEvidenceRead',true,'missingEvidenceCoverageVerified',false,'externalMatchingVerified',false,'completeExceptionInventory',false,'postingAuthorized',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNERSHIP_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_owner_ownership_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
