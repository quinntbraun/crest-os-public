SET LOCAL ROLE crest_schema_owner;
CREATE INDEX allocation_plan_job_lookup ON crest.allocation_plan_parts(business_id,job_id,plan_id) WHERE job_id IS NOT NULL;
CREATE INDEX scope_allocation_agreement_lookup ON crest.scope_allocations(business_id,agreement_id,id);
CREATE INDEX entitlement_agreement_lookup ON crest.entitlement_versions(business_id,agreement_id);
CREATE INDEX appointment_agenda_end ON crest.appointments(business_id,end_at);
CREATE INDEX appointment_agenda_start ON crest.appointments(business_id,start_at,job_id);
CREATE INDEX appointment_proposal_queue ON crest.appointments(business_id,created_at,id) WHERE confirmation_state='proposed';
CREATE INDEX job_encounter_family_lookup ON crest.job_encounters(business_id,family_id,encounter_id);
CREATE INDEX reservation_operator_prior ON crest.schedule_reservations(business_id,operator_actor_id,upper(blocked_interval) DESC,appointment_id);
CREATE INDEX reservation_operator_next ON crest.schedule_reservations(business_id,operator_actor_id,lower(blocked_interval),appointment_id);

-- sequence is non-null and unique within each business and allocation. Pick the
-- same latest row as DISTINCT ON, before rejecting withdrawn plans. This lets
-- a job read start from that job's parts and probe the unique sequence index.
CREATE OR REPLACE VIEW crest.current_scope_allocation_parts WITH(security_barrier=true,security_invoker=true) AS
 WITH latest AS(
   SELECT candidate.business_id, candidate.source_allocation_id, candidate.id, candidate.sequence,
          candidate.entitlement_version_id, candidate.authorization_state
   FROM crest.allocation_plan_versions candidate
   WHERE NOT EXISTS (
     SELECT FROM crest.allocation_plan_versions newer
     WHERE newer.business_id=candidate.business_id
       AND newer.source_allocation_id=candidate.source_allocation_id
       AND newer.sequence>candidate.sequence
   )
 )
 SELECT s.business_id,s.id AS source_allocation_id,s.entitlement_id,coalesce(l.entitlement_version_id,s.entitlement_version_id) AS entitlement_version_id,coalesce(v.agreement_id,s.agreement_id) AS agreement_id,
 l.id AS plan_id,coalesce(l.sequence,0::bigint) AS plan_sequence,
 CASE WHEN l.id IS NULL THEN s.stable_partition_id ELSE p.stable_partition_id END AS stable_partition_id,
 p.job_id,CASE WHEN l.id IS NULL THEN 'unassigned'::text ELSE p.allocation_state END AS allocation_state,
 CASE WHEN l.id IS NULL THEN s.gross_inclusive_cents ELSE p.gross_inclusive_cents END AS gross_inclusive_cents,
 CASE WHEN l.id IS NULL THEN s.discount_inclusive_cents ELSE p.discount_inclusive_cents END AS discount_inclusive_cents,
 CASE WHEN l.id IS NULL THEN s.amount_cents ELSE p.amount_cents END AS amount_cents,
 CASE WHEN l.id IS NULL THEN s.scope_description ELSE p.scope_description END AS scope_description
 FROM crest.scope_allocations s LEFT JOIN latest l ON l.business_id=s.business_id AND l.source_allocation_id=s.id
 LEFT JOIN crest.allocation_plan_parts p ON p.business_id=l.business_id AND p.plan_id=l.id
 LEFT JOIN crest.entitlement_versions v ON v.business_id=s.business_id AND v.id=l.entitlement_version_id
 WHERE l.id IS NULL OR p.id IS NOT NULL AND l.authorization_state IS DISTINCT FROM 'withdrawn';
RESET ROLE;
