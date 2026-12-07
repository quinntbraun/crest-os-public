-- HELD owner capital-return correction review; read-only, no default runtime grants.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_return_review(business uuid,settlement uuid,actual_date date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE s crest.owner_settlements;e crest.financial_events;custody jsonb;capital jsonb;custody_count integer;capital_count integer;custody_total numeric;capital_total numeric;result jsonb;channel_label text;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR settlement IS NULL OR actual_date IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RETURN_REVIEW_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 SELECT * INTO s FROM crest.owner_settlements x WHERE x.business_id=business AND x.id=settlement AND x.kind='capital_return' AND x.actual_on<=actual_date;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RETURN_REVIEW_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT e FROM crest.financial_events x WHERE x.business_id=business AND x.owner_settlement_id=settlement;
 SELECT v.label INTO STRICT channel_label FROM crest.money_channel_versions v WHERE(v.business_id,v.id)=(business,s.channel_version_id);
 -- A restored original range is never eligible twice, even when reviewing an older date.
 WITH origins AS(
  SELECT r.* FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.event_id,r.kind)=(business,e.id,'consume')
 ),available AS(
  SELECT o.id,remaining FROM origins o CROSS JOIN LATERAL unnest(int8multirange(int8range(o.offset_cents,o.offset_cents+o.cents,'[)'))-
   coalesce((SELECT range_agg(int8range(r.offset_cents,r.offset_cents+r.cents,'[)')) FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.restoration_of_id,r.kind)=(business,o.id,'restore')),'{}'::int8multirange)) remaining
 )
 SELECT count(*),coalesce(sum(upper(remaining)::numeric-lower(remaining)),0),coalesce(jsonb_agg(jsonb_build_object('originalMovementId',id,'offsetCents',lower(remaining)::text,'cents',(upper(remaining)-lower(remaining))::text) ORDER BY id,lower(remaining)),'[]'::jsonb) INTO custody_count,custody_total,custody FROM available;
 WITH origins AS(
  SELECT r.* FROM crest.owner_contribution_movements r WHERE(r.business_id,r.event_id,r.kind)=(business,e.id,'capital_return')
 ),available AS(
  SELECT o.id,remaining FROM origins o CROSS JOIN LATERAL unnest(int8multirange(int8range(o.offset_cents,o.offset_cents+o.cents,'[)'))-
   coalesce((SELECT range_agg(int8range(r.offset_cents,r.offset_cents+r.cents,'[)')) FROM crest.owner_contribution_movements r WHERE(r.business_id,r.restoration_of_id,r.kind)=(business,o.id,'capital_return_restore')),'{}'::int8multirange)) remaining
 )
 SELECT count(*),coalesce(sum(upper(remaining)::numeric-lower(remaining)),0),coalesce(jsonb_agg(jsonb_build_object('originalMovementId',id,'offsetCents',lower(remaining)::text,'cents',(upper(remaining)-lower(remaining))::text) ORDER BY id,lower(remaining)),'[]'::jsonb) INTO capital_count,capital_total,capital FROM available;
 IF custody_count>256 OR capital_count>256 OR custody_total<>capital_total OR custody_total>s.cents THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_RETURN_REVIEW_CAPACITY_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'settlementId',settlement,'eventId',e.id,'ownerId',s.owner_actor_id,'actualOn',actual_date,'originalOn',s.actual_on,'originalCents',s.cents::text,'availableCents',custody_total::text,'flow',s.flow,'channelLabel',channel_label,'externalEvidenceId',s.external_evidence_id,'evidence',s.evidence,'reason',s.reason,'custodySlices',custody,'contributionSlices',capital,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_RETURN_REVIEW_CAPACITY_REQUIRED';END IF;RETURN result;
END $review$;
REVOKE ALL ON FUNCTION crest_private.owner_return_review(uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_return_review(uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_return_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,settlement uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_RETURN_REVIEW_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_return_review(business,settlement,actual_date)||jsonb_build_object('businessOn',business_date,'timeZone',auth->>'timezone');
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_return_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

