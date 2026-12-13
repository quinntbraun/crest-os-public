-- Manual transitions still cannot manufacture a win. Return the matched
-- immutable source event for a confirmed send or an acceptance, in the same
-- statement snapshot as the actor, lead and adjacent versions.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_lead_owner;
RESET ROLE;
SET LOCAL ROLE crest_lead_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_lead_history(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, requested_lead uuid, after_version bigint, page_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE context jsonb; result jsonb;
BEGIN
  PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
  IF requested_lead IS NULL OR after_version IS NULL OR after_version<0 OR page_limit IS NULL OR page_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_LEAD_INPUT_REQUIRED'; END IF;
  context:=crest_commands.authorize_lead_read(credential_hash,expected_session,expected_actor,expected_issuer,expected_subject,expected_provider_session,provider_valid_until,requested_business);
  PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true);
  WITH target AS MATERIALIZED(SELECT * FROM crest.leads WHERE business_id=requested_business AND id=requested_lead),
    events AS MATERIALIZED(SELECT * FROM crest_private.audit_events WHERE business_id=requested_business AND entity_kind='leads' AND entity_id=requested_lead AND entity_version>after_version ORDER BY entity_version LIMIT page_limit+1),
    page AS(SELECT * FROM events ORDER BY entity_version LIMIT page_limit)
  SELECT CASE WHEN EXISTS(SELECT 1 FROM target) THEN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'lead',(SELECT crest_private.lead_projection(t::crest.leads) FROM target t),
    'history',coalesce((SELECT jsonb_agg(jsonb_build_object('version',p.entity_version::text,'eventId',p.id,'actorId',p.actor_id,'operationId',p.operation_id,'at',to_char(p.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'action',p.action,'before',p.delta->'before','after',p.delta->'after')
       || CASE WHEN e.id IS NULL THEN '{}'::jsonb
               ELSE jsonb_build_object('commercial',crest_private.lead_event_projection(e)) END
       ORDER BY p.entity_version)
      FROM page p LEFT JOIN crest.lead_events e
      ON (e.business_id,e.lead_id,e.lead_version,e.operation_id,e.created_by)=
         (requested_business,requested_lead,p.entity_version,p.operation_id,p.actor_id)
      AND (e.quote_send_id IS NOT NULL OR e.acceptance_id IS NOT NULL)),'[]'::jsonb),
    'hasMore',(SELECT count(*)>page_limit FROM events)) ELSE jsonb_build_object('state','absent') END INTO result;
  IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CREST_LEAD_PAGE_LIMIT'; END IF;RETURN result;
END
$function$
 ;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_lead_owner;
RESET ROLE;
