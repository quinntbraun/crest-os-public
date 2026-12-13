-- The same projection backs the owner's home screen and the live rows in
-- Review. A held vehicle is independent of the appointment date or job state.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(dropoff_case_id) ON crest_private.vehicle_custody_claims TO crest_booking_owner;
GRANT SELECT(business_id,vehicle_id,dropoff_case_id,pickup_collection_id)
 ON crest_private.vehicle_custody_claims TO crest_finance_account_owner;
GRANT SELECT(business_id,id,job_id,effective_at)
 ON crest_private.pickup_custody_collections TO crest_finance_account_owner;
GRANT SELECT(business_id,id,case_id,effective_at)
 ON crest.custody_events TO crest_finance_account_owner;
GRANT SELECT(current_event_id) ON crest.custody_cases TO crest_finance_account_owner;
CREATE POLICY live_custody180 ON crest_private.vehicle_custody_claims FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY live_collected180 ON crest_private.pickup_custody_collections FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY live_dropoff180 ON crest.custody_events FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE INDEX active_trip180 ON crest.travel_legs(business_id,departed_at,id) WHERE state='open';

CREATE FUNCTION crest_private.owner_live180(tenant uuid) RETURNS TABLE (
 priority integer,kind text,id uuid,job_id uuid,customer_id uuid,vehicle_id uuid,
 status text,started timestamptz,customer text
) LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $live$
 WITH claims AS (
   SELECT v.vehicle_id,coalesce(d.id,p.id) AS case_id,coalesce(d.job_id,p.job_id) AS job_id,
     coalesce(e.effective_at,p.effective_at) AS received,v.pickup_collection_id IS NOT NULL AS pickup
   FROM crest_private.vehicle_custody_claims v
   LEFT JOIN crest.custody_cases d ON (d.business_id,d.id,d.state)=(v.business_id,v.dropoff_case_id,'held')
   LEFT JOIN crest.custody_events e ON (e.business_id,e.case_id,e.id)=(d.business_id,d.id,d.current_event_id)
   LEFT JOIN crest_private.pickup_custody_collections p ON (p.business_id,p.id)=(v.business_id,v.pickup_collection_id)
   WHERE v.business_id=tenant
 ), tasks AS (
   SELECT CASE j.state WHEN 'cancelled' THEN 0 WHEN 'completed' THEN 1 ELSE 4 END AS priority,
     'custody' AS kind,k.case_id AS id,k.job_id,j.customer_id,k.vehicle_id,
     CASE j.state WHEN 'cancelled' THEN 'return_required'
       WHEN 'completed' THEN CASE WHEN k.pickup THEN 'awaiting_return' ELSE 'awaiting_collection' END
       ELSE 'held' END AS status,k.received AS started
   FROM claims k JOIN crest.jobs j ON (j.business_id,j.id)=(tenant,k.job_id)
   UNION ALL
   SELECT 2,'travel',t.id,t.job_context_id,j.customer_id,t.driven_vehicle_id,'travelling',t.departed_at
   FROM crest.travel_legs t LEFT JOIN crest.jobs j ON (j.business_id,j.id)=(tenant,t.job_context_id)
   WHERE t.business_id=tenant AND t.state='open' AND NOT EXISTS (
     SELECT FROM crest.travel_legs next WHERE next.business_id=tenant AND next.replaces_id=t.id)
   UNION ALL
   SELECT 3,'work',j.id,j.id,j.customer_id,NULL,j.state,j.first_work_at
   FROM crest.jobs j WHERE j.business_id=tenant AND j.state IN ('in_progress','paused')
 )
 SELECT t.*,c.display_name FROM tasks t
 LEFT JOIN crest.customers c ON (c.business_id,c.id)=(tenant,t.customer_id)
$live$;
REVOKE ALL ON FUNCTION crest_private.owner_live180(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_live180(uuid) TO crest_booking_owner,crest_finance_account_owner;

RESET ROLE; SET LOCAL ROLE crest_booking_owner;
CREATE FUNCTION crest_commands.read_owner_live180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid,
 prior_priority integer, prior_started timestamptz, prior_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog, pg_temp SET row_security=on SET TimeZone='UTC' AS $board$
DECLARE result jsonb;zone text;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF num_nonnulls(prior_id,prior_priority,prior_started) NOT IN (0,3) OR prior_priority NOT BETWEEN 0 AND 4
    OR NOT isfinite(prior_started) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LIVE_SCOPE_REQUIRED';
 END IF;
 SELECT b.timezone INTO STRICT zone FROM crest.businesses b WHERE b.id=business;
 WITH limited AS (
   SELECT l.*,v.vehicle_snapshot->>'label' AS vehicle
   FROM crest_private.owner_live180(business) l
   LEFT JOIN crest.job_vehicles v ON l.kind='custody' AND
    (v.business_id,v.job_id,v.vehicle_id)=(business,l.job_id,l.vehicle_id)
   WHERE prior_id IS NULL OR (l.priority,l.started,l.id)>(prior_priority,prior_started,prior_id)
   ORDER BY l.priority,l.started,l.id LIMIT 7
 ), shown AS (SELECT * FROM limited ORDER BY priority,started,id LIMIT 6)
 SELECT jsonb_build_object('businessId',business,'timeZone',zone,
    'more',(SELECT count(*)>6 FROM limited),'observedAt',statement_timestamp(),
    'items',coalesce(jsonb_agg(jsonb_build_object('id',s.id,'priority',s.priority,'started',s.started,
      'jobId',s.job_id,'customerId',s.customer_id,'customer',s.customer,'status',s.status,'vehicle',s.vehicle)
      ORDER BY s.priority,s.started,s.id),'[]'::jsonb)) INTO result FROM shown s;
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $board$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_live180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,integer,timestamptz,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_live180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,integer,timestamptz,uuid) TO crest_web;
RESET ROLE;
