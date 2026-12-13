-- Held167: period-specific retained custody reviews. No close or posting authority.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_CUSTODY_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_custody_reviews(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;channels jsonb;reviews jsonb;body jsonb;candidate record;receipt jsonb;status jsonb;version_count bigint;review_count bigint;source_bytes numeric;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 SELECT count(*) INTO version_count FROM crest.money_channel_versions v WHERE v.business_id=business AND v.ownership_scope='mixed_personal' AND v.effective_from<=period.through_on;
 SELECT count(*),coalesce(sum(octet_length(r.source_snapshot::text)),0) INTO review_count,source_bytes FROM (
  SELECT i.source_snapshot FROM crest.owner_custody_initial_reviews i WHERE i.business_id=business AND i.through_on BETWEEN period.starts_on AND period.through_on AND NOT EXISTS(SELECT FROM crest.owner_custody_initial_reviews later WHERE later.business_id=business AND later.prior_review_id=i.id)
  UNION ALL
  SELECT i.source_snapshot FROM crest.owner_custody_interval_reviews i WHERE i.business_id=business AND i.through_on BETWEEN period.starts_on AND period.through_on AND NOT EXISTS(SELECT FROM crest.owner_custody_interval_reviews later WHERE later.business_id=business AND later.prior_review_id=i.id)
 ) r;
 IF version_count>512 OR review_count>128 OR source_bytes>768000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CUSTODY_CAPACITY_REQUIRED';END IF;
 -- Retain archived channel histories. Inactive channels can still hold business money.
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',v.id,'channelId',v.channel_id,'version',v.version::text,'effectiveFrom',v.effective_from,'accountId',v.account_id,'ownerId',v.owner_actor_id,'kind',v.kind,'active',v.active) ORDER BY v.channel_id,v.version),'[]'::jsonb) INTO channels FROM crest.money_channel_versions v WHERE v.business_id=business AND v.ownership_scope='mixed_personal' AND v.effective_from<=period.through_on;
 reviews:='[]'::jsonb;
 FOR candidate IN
  SELECT 'initial'::text AS family,i.id,i.channel_id,i.through_on FROM crest.owner_custody_initial_reviews i WHERE i.business_id=business AND i.through_on BETWEEN period.starts_on AND period.through_on AND NOT EXISTS(SELECT FROM crest.owner_custody_initial_reviews later WHERE later.business_id=business AND later.prior_review_id=i.id)
  UNION ALL
  SELECT 'interval'::text,i.id,i.channel_id,i.through_on FROM crest.owner_custody_interval_reviews i WHERE i.business_id=business AND i.through_on BETWEEN period.starts_on AND period.through_on AND NOT EXISTS(SELECT FROM crest.owner_custody_interval_reviews later WHERE later.business_id=business AND later.prior_review_id=i.id)
  ORDER BY family,id
 LOOP
  IF candidate.family='initial' THEN receipt:=crest_private.custody_initial_review_receipt(business,candidate.id);status:=crest_private.custody_initial_review_current(business,candidate.id);
  ELSE receipt:=crest_private.custody_interval_review_receipt(business,candidate.id);status:=crest_private.custody_interval_review_current(business,candidate.id);END IF;
  reviews:=reviews||jsonb_build_array(jsonb_build_object('family',candidate.family,'receipt',receipt,'status',status));
 END LOOP;
 body:=jsonb_build_object('profile','crest.period-close-custody-reviews.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'channels',channels,'reviews',reviews,'retainedReviewInventoryRead',true,'sourceCompletenessVerified',false,'externalCoverageVerified',false,'completeExceptionInventory',false,'postingAuthorized',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CUSTODY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_custody_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
