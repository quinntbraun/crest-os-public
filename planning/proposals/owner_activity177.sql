-- Owner report. The command alone establishes the authorized tenant. The
-- internal projections run as its caller with FORCE RLS and no write grants.
SET LOCAL search_path = pg_catalog;
SET LOCAL ROLE crest_schema_owner;

GRANT SELECT (current_appointment_id, first_work_at) ON crest.jobs TO crest_finance_account_owner;
GRANT SELECT (created_at) ON crest.customers TO crest_finance_account_owner;
GRANT SELECT (name) ON crest.service_versions TO crest_finance_account_owner;
GRANT SELECT (sequence, entitlement_version_id, authorization_state) ON crest.allocation_plan_versions TO crest_finance_account_owner;
GRANT SELECT (stable_partition_id, gross_inclusive_cents, discount_inclusive_cents, amount_cents, scope_description)
  ON crest.scope_allocations TO crest_finance_account_owner;
GRANT SELECT ON crest.current_scope_allocation_parts TO crest_finance_account_owner;

GRANT SELECT (id, business_id, job_id, start_at, end_at, replaces_id, created_at, confirmation_state)
  ON crest.appointments TO crest_finance_account_owner;
GRANT SELECT (id, business_id, job_id, customer_id, encounter_id)
  ON crest.job_encounters TO crest_finance_account_owner;
GRANT SELECT (id, business_id, label, created_at, state, source_snapshot)
  ON crest.leads TO crest_finance_account_owner;
GRANT SELECT (id, business_id, lead_id, effective_at, from_state, to_state)
  ON crest.lead_events TO crest_finance_account_owner;
GRANT SELECT (id, business_id, lead_id) ON crest.quote_families TO crest_finance_account_owner;
GRANT SELECT (id, business_id, job_id, kind, started_at, ended_at, replaces_id)
  ON crest.work_intervals TO crest_finance_account_owner;
GRANT SELECT (id, business_id, logical_id, job_context_id, driven_vehicle_id, purpose, departed_at,
              arrived_at, state, replaces_id, origin_snapshot, destination_snapshot)
  ON crest.travel_legs TO crest_finance_account_owner;
GRANT SELECT (id, business_id, leg_version_id, leg_id, movement_kind, source, actual_miles, estimate_miles,
              estimate_source, odometer_start, odometer_end, confirmed_at, allocation_state, replaces_id)
  ON crest.mileage_evidence TO crest_finance_account_owner;
GRANT SELECT (business_id, evidence_id, job_id, fraction) ON crest.leg_job_allocations TO crest_finance_account_owner;
GRANT SELECT (business_id, id, job_id, state, mode) ON crest.custody_cases TO crest_finance_account_owner;
GRANT SELECT (business_id, id, job_id, reserved_at) ON crest.custody_photo_attempts TO crest_finance_account_owner;
GRANT SELECT (business_id, photo_id) ON crest.custody_photo_originals TO crest_finance_account_owner;
DO $report_access$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'appointments', 'job_encounters', 'leads', 'lead_events', 'quote_families',
    'work_intervals', 'travel_legs', 'mileage_evidence', 'leg_job_allocations',
    'custody_cases', 'custody_photo_attempts', 'custody_photo_originals'
  ] LOOP
    IF NOT EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
                   WHERE n.nspname='crest' AND c.relname=relation AND c.relrowsecurity AND c.relforcerowsecurity) THEN
      RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='OWNER_REPORT_RLS_REQUIRED';
    END IF;
    EXECUTE format(
      'CREATE POLICY owner_report177 ON crest.%I FOR SELECT TO crest_finance_account_owner
       USING (business_id = nullif(current_setting(''crest.business_id'', true), '''')::uuid)', relation);
  END LOOP;
END $report_access$;

-- Completed jobs and scheduled jobs are deliberately different cohorts.
-- Current job heads prevent reschedules and linked visits inflating counts.
CREATE FUNCTION crest_private.owner_work177(
  tenant uuid, zone text, starts timestamptz, ends timestamptz, observed timestamptz
) RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH jobs AS MATERIALIZED (
    SELECT j.id,j.customer_id,j.state,j.completion_outcome,j.completed_at,j.current_appointment_id,
           coalesce(nullif(btrim(j.work_location_snapshot#>>'{snapshot,city}'),''),'Unallocated') AS city,
           c.display_name
    FROM crest.jobs j JOIN crest.customers c ON (c.business_id,c.id)=(j.business_id,j.customer_id)
    WHERE j.business_id=tenant
  ), scheduled AS (
    SELECT j.*,a.start_at,a.end_at,a.confirmation_state
    FROM jobs j JOIN crest.appointments a ON (a.business_id,a.id,a.job_id)=(tenant,j.current_appointment_id,j.id)
  ), active AS MATERIALIZED (
    SELECT w.id,w.job_id,w.started_at,w.ended_at,
           round(extract(epoch FROM w.ended_at-w.started_at)*1000000) AS elapsed
    FROM crest.work_intervals w
    WHERE w.business_id=tenant AND w.kind='active' AND NOT EXISTS (
      SELECT FROM crest.work_intervals n WHERE n.business_id=w.business_id AND n.replaces_id=w.id
    )
  ), hours AS (
    SELECT w.job_id, sum(w.elapsed) AS duration, bool_and(w.ended_at IS NOT NULL AND w.elapsed>0) AS closed
    FROM active w GROUP BY w.job_id
  ), billed AS (
    SELECT i.job_id, sum(item.net_cents::numeric-coalesce(refund.reversed,0)) AS net
    FROM crest.invoices i JOIN crest.invoice_items item ON (item.business_id,item.invoice_id)=(i.business_id,i.id)
    LEFT JOIN (
      SELECT invoice_item_id,sum(net_cents) AS reversed FROM crest.invoice_credits
      WHERE business_id=tenant GROUP BY invoice_item_id
    ) refund ON refund.invoice_item_id=item.id
    WHERE i.business_id=tenant GROUP BY i.job_id
  ), unbilled AS (
    SELECT DISTINCT w.job_id FROM crest.work_scope_outcomes w
    WHERE w.business_id=tenant AND w.outcome='completed' AND NOT EXISTS (
      SELECT FROM crest.invoice_items i WHERE (i.business_id,i.outcome_id)=(w.business_id,w.id))
  ), completed AS (
    SELECT j.*,CASE WHEN u.job_id IS NULL THEN b.net END AS net,h.duration,h.closed,
      costs.receipt->>'operationId' AS review_id,costs.receipt->>'recordedAt' AS cost_time,
      costs.receipt#>>'{data,complete}'='true' AS reviewed,
      (costs.receipt#>>'{data,assignedCents}')::numeric AS assigned,
      (costs.receipt#>>'{data,travelCents}')::numeric AS travel
    FROM jobs j LEFT JOIN billed b ON b.job_id=j.id LEFT JOIN hours h ON h.job_id=j.id
    LEFT JOIN unbilled u ON u.job_id=j.id
    LEFT JOIN crest_private.owner_heads177(tenant,'owner.cost.review') costs ON costs.target=j.id
    WHERE j.state='completed' AND j.completed_at>=starts AND j.completed_at<ends
  ), duplicates AS MATERIALIZED (
    SELECT target,receipt#>>'{data,original}' AS original FROM crest_private.owner_heads177(tenant,'owner.lead.review')
    WHERE receipt#>>'{data,original}' IS NOT NULL
  ), encounters AS (
    SELECT j.customer_id,coalesce(e.encounter_id,j.id) AS encounter,min(j.completed_at) AS first_at
    FROM jobs j LEFT JOIN crest.job_encounters e ON (e.business_id,e.job_id,e.customer_id)=(tenant,j.id,j.customer_id)
    WHERE j.state='completed' AND j.completed_at<ends
    GROUP BY j.customer_id,coalesce(e.encounter_id,j.id)
  ), customers AS (
    SELECT customer_id,min(first_at) AS first_at,min(first_at) FILTER(WHERE first_at>=starts) AS observed_at,
           count(*) AS encounters
    FROM encounters GROUP BY customer_id HAVING bool_or(first_at>=starts)
  )
  SELECT 'job',j.id,(j.completed_at AT TIME ZONE zone)::date,j.display_name,
         jsonb_strip_nulls(jsonb_build_object(
           'customer',j.customer_id,'area',j.city,'outcome',j.completion_outcome,
           'costReview',j.review_id,'costReviewedAt',j.cost_time,'assignedCents',j.assigned::text,
           'travelCents',j.travel::text,'serviceCents',j.net::text,'activeMicros',j.duration::text,
           'costStatus',CASE WHEN j.reviewed THEN 'reviewed' ELSE 'incomplete' END,
           'contributionCents',CASE WHEN j.reviewed THEN (j.net-j.assigned-coalesce(j.travel,0))::text END)),
         jsonb_strip_nulls(jsonb_build_object(
           'completedJobs',1,'partialJobs',CASE WHEN j.completion_outcome='partial' THEN 1 END,
           'pendingBilling',CASE WHEN j.net IS NULL THEN 1 END,
           'billedJobs',CASE WHEN j.net IS NOT NULL THEN 1 END,'ticketCents',j.net,
           'assignedCostCents',j.assigned,'travelEstimateCents',j.travel,
           'missingCosts',CASE WHEN j.reviewed IS NOT TRUE THEN 1 END,
           'reviewedJobs',CASE WHEN j.reviewed THEN 1 END,
           'contributionJobs',CASE WHEN j.reviewed AND j.net IS NOT NULL THEN 1 END,
           'reviewedContributionCents',CASE WHEN j.reviewed THEN j.net-j.assigned-coalesce(j.travel,0) END,
           'missingTiming',CASE WHEN j.closed IS NOT TRUE THEN 1 END,
           'cohortMicros',CASE WHEN j.closed THEN j.duration END))
  FROM completed j
  UNION ALL
  SELECT 'appointment',s.current_appointment_id,(s.end_at AT TIME ZONE zone)::date,s.display_name,
         jsonb_build_object('customer',s.customer_id,'area',s.city,'outcome',s.state,'job',s.id),
         jsonb_strip_nulls(jsonb_build_object(
           'scheduledJobs',1,'finishedScheduled',CASE WHEN s.state='completed' THEN 1 END,
           'partialScheduled',CASE WHEN s.completion_outcome='partial' THEN 1 END,
           'cancelledJobs',CASE WHEN s.state='cancelled' THEN 1 END,
           'unresolvedJobs',CASE WHEN s.state NOT IN ('completed','cancelled') THEN 1 END))
  FROM scheduled s WHERE s.end_at>=starts AND s.end_at<ends
    AND (s.confirmation_state='confirmed' OR s.state='cancelled')
  UNION ALL
  SELECT 'allocation',p.stable_partition_id,(s.start_at AT TIME ZONE zone)::date,s.display_name,
         jsonb_build_object('customer',s.customer_id,'area',s.city,'job',s.id,'agreement',p.agreement_id),
         jsonb_build_object('contractedCents',p.amount_cents)
  FROM scheduled s JOIN crest.current_scope_allocation_parts p ON (p.business_id,p.job_id)=(tenant,s.id)
  WHERE s.start_at>=starts AND s.start_at<ends AND s.start_at>observed AND s.confirmation_state='confirmed'
    AND s.state IN ('scheduled','en_route') AND p.allocation_state='assigned'
  UNION ALL
  SELECT 'reschedule',a.id,(a.created_at AT TIME ZONE zone)::date,j.display_name,
         jsonb_build_object('customer',j.customer_id,'job',j.id,'previous',a.replaces_id),
         jsonb_build_object('reschedules',1)
  FROM crest.appointments a JOIN jobs j ON j.id=a.job_id
  JOIN crest.appointments prior ON (prior.business_id,prior.id,prior.job_id)=(a.business_id,a.replaces_id,a.job_id)
  WHERE a.business_id=tenant AND a.confirmation_state='confirmed' AND a.created_at>=starts AND a.created_at<ends
    AND (a.start_at,a.end_at) IS DISTINCT FROM (prior.start_at,prior.end_at)
  UNION ALL
  SELECT 'work',w.id,(w.started_at AT TIME ZONE zone)::date,j.display_name,
         jsonb_build_object('customer',j.customer_id,'job',w.job_id,'started',w.started_at,'ended',w.ended_at),
         CASE WHEN w.elapsed>0 THEN jsonb_build_object('activeMicros',w.elapsed)
              ELSE jsonb_build_object('openIntervals',1) END
  FROM active w JOIN jobs j ON j.id=w.job_id WHERE w.started_at>=starts AND w.started_at<ends
  UNION ALL
  SELECT 'encounter',c.id,(e.observed_at AT TIME ZONE zone)::date,c.display_name,
         jsonb_build_object('customer',c.id,'firstEncounter',e.first_at,'encounters',e.encounters::text),
         jsonb_strip_nulls(jsonb_build_object(
           'servedCustomers',1,'newCustomers',CASE WHEN e.first_at>=starts THEN 1 END,
           'repeatCustomers',CASE WHEN e.encounters>1 THEN 1 END))
  FROM customers e JOIN crest.customers c ON (c.business_id,c.id)=(tenant,e.customer_id)
  UNION ALL
  SELECT 'customer',c.id,(c.created_at AT TIME ZONE zone)::date,c.display_name,
         jsonb_build_object('customer',c.id),jsonb_build_object('createdCustomers',1)
  FROM crest.customers c WHERE c.business_id=tenant AND c.created_at>=starts AND c.created_at<ends
  UNION ALL
  SELECT 'lead',l.id,(l.created_at AT TIME ZONE zone)::date,l.label,
         jsonb_strip_nulls(jsonb_build_object('source',coalesce(l.source_snapshot->>'label','Unallocated'),
           'outcome',l.state,'original',d.original)),
         CASE WHEN d.target IS NOT NULL THEN jsonb_build_object('duplicateLeads',1)
         ELSE jsonb_strip_nulls(jsonb_build_object(
           'leads',1,'wonLeads',CASE WHEN l.state='won' THEN 1 END,
           'openLeads',CASE WHEN l.state NOT IN ('won','lost') THEN 1 END)) END
  FROM crest.leads l LEFT JOIN duplicates d ON d.target=l.id AND l.state<>'won'
  WHERE l.business_id=tenant AND l.created_at>=starts AND l.created_at<ends
  UNION ALL
  SELECT 'win',l.id,(min(e.effective_at) AT TIME ZONE zone)::date,l.label,
         jsonb_build_object('source',coalesce(l.source_snapshot->>'label','Unallocated')),
         jsonb_build_object('periodWins',1)
  FROM crest.lead_events e JOIN crest.leads l ON (l.business_id,l.id)=(e.business_id,e.lead_id)
  WHERE e.business_id=tenant AND e.to_state='won' AND e.from_state IS DISTINCT FROM 'won'
    AND e.effective_at>=starts AND e.effective_at<ends
  GROUP BY l.id,l.label,l.source_snapshot
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_work177(uuid,text,timestamptz,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_work177(uuid,text,timestamptz,timestamptz,timestamptz) TO crest_finance_account_owner;

-- Count a physical leg once. A subsequent leg correction invalidates the
-- previous reading until reviewed, irrespective of the amount recorded.
CREATE FUNCTION crest_private.owner_trips177(tenant uuid, zone text)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH trips AS (
    SELECT l.id, l.logical_id, l.job_context_id, l.purpose, l.driven_vehicle_id,
           l.departed_at,l.arrived_at,l.state,
           coalesce(l.origin_snapshot->>'locationText',l.origin_snapshot#>>'{snapshot,city}') AS origin,
           coalesce(l.destination_snapshot->>'locationText',l.destination_snapshot#>>'{snapshot,city}') AS destination,
           m.id AS evidence_id,m.source,m.movement_kind,m.actual_miles,m.estimate_miles,m.estimate_source,
           m.odometer_start,m.odometer_end,m.confirmed_at,m.allocation_state,
           CASE WHEN l.state='open' THEN 'open'
                WHEN m.id IS NULL THEN 'missing'
                WHEN l.id IS DISTINCT FROM m.leg_version_id THEN 'needs_review'
                WHEN m.actual_miles IS NOT NULL THEN 'confirmed_actual'
                ELSE 'estimated' END AS distance_status
    FROM crest.travel_legs l
    LEFT JOIN crest.mileage_evidence m ON (m.business_id,m.leg_id)=(l.business_id,l.logical_id)
      AND NOT EXISTS(SELECT FROM crest.mileage_evidence n WHERE n.business_id=m.business_id AND n.replaces_id=m.id)
    WHERE l.business_id=tenant AND l.state<>'cancelled'
      AND NOT EXISTS (SELECT FROM crest.travel_legs next WHERE next.business_id=l.business_id AND next.replaces_id=l.id)
  ), allocations AS (
    SELECT evidence_id,jsonb_agg(jsonb_build_object('job',job_id,'fraction',fraction::text) ORDER BY job_id) AS jobs
    FROM crest.leg_job_allocations WHERE business_id=tenant GROUP BY evidence_id
  )
  SELECT 'trip',t.id,(t.departed_at AT TIME ZONE zone)::date,replace(t.purpose,'_',' '),
    jsonb_strip_nulls(jsonb_build_object(
      'leg',t.logical_id,'purpose',t.purpose,'vehicle',t.driven_vehicle_id,'job',t.job_context_id,
      'movement',coalesce(t.movement_kind,'unclassified'),'status',t.distance_status,
      'started',t.departed_at,'ended',t.arrived_at,'from',t.origin,'to',t.destination,
      'evidence',t.evidence_id,'method',t.source,'actual',t.actual_miles::text,'estimate',t.estimate_miles::text,
      'estimateSource',t.estimate_source,'odometerStart',t.odometer_start::text,'odometerEnd',t.odometer_end::text,
      'confirmed',t.confirmed_at,'assignment',t.allocation_state,'jobShares',a.jobs::text)),
    jsonb_strip_nulls(jsonb_build_object(
      'trips',1,
      'travelMicros',CASE WHEN t.state='closed' AND t.arrived_at>t.departed_at
                       THEN round(extract(epoch FROM t.arrived_at-t.departed_at)*1000000) END,
      'openLegs',CASE WHEN t.state='open' THEN 1 END,
      'missingMileage',CASE WHEN t.distance_status IN ('missing','needs_review') OR
                          (t.state='closed' AND t.movement_kind='unclassified') THEN 1 END,
      'actualDistance',CASE WHEN t.distance_status='confirmed_actual' THEN round(t.actual_miles*10000) END,
      'estimatedDistance',CASE WHEN t.distance_status='estimated' THEN round(t.estimate_miles*10000) END,
      'unclassifiedDistance',CASE WHEN t.movement_kind='unclassified' AND t.distance_status IN ('confirmed_actual','estimated')
                                  THEN round(coalesce(t.actual_miles,t.estimate_miles)*10000) END))
  FROM trips t LEFT JOIN allocations a ON a.evidence_id=t.evidence_id
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_trips177(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_trips177(uuid,text) TO crest_finance_account_owner;

-- Sales are counted once per posted journal line. Refunds, failures and
-- invoice adjustments are deliberately attributed to their original sources.
CREATE FUNCTION crest_private.owner_book177(tenant uuid, first_on date, last_on date)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH ledger AS MATERIALIZED (
    SELECT l.id AS line,e.id AS event,e.template,e.template_version,e.effective_on,e.posted_at,
           j.id AS entry_id,e.group_id,e.period_id,l.debit_cents,l.credit_cents,
           l.money_movement_id,l.allocation_event_id,l.tax_payable_movement_id,
           a.id AS account,a.code,a.account_type,l.purpose,l.receivable_id,l.fund_lot_id,
           l.credit_cents::numeric-l.debit_cents::numeric AS amount,
           l.invoice_item_id,l.invoice_credit_id,l.tip_realization_id,l.tip_return_id,
           e.payment_id,e.collection_failure_id,e.collection_failure_settlement_id,e.collection_failure_recredit_id,
           e.posted_expense_id,e.supplier_payable_id
    FROM crest.financial_events e JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
    JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
    JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
    WHERE e.business_id=tenant AND e.effective_on<=last_on
  ), names AS MATERIALIZED (
    SELECT DISTINCT ON (v.account_id) v.account_id,v.name
    FROM crest.account_versions v WHERE v.business_id=tenant ORDER BY v.account_id,v.version DESC
  ), income AS (
    SELECT l.*,coalesce(i.customer_id,p.customer_id,lot.customer_id,cs.customer_id,cr.customer_id) AS customer,
           item.id AS item,i.id AS invoice,i.invoice_number,i.job_id,sv.name AS service,
           coalesce(i.location_snapshot#>>'{snapshot,city}',i.location_snapshot->>'city') AS city,
           lead.source_snapshot->>'label' AS origin,
           l.effective_on>=first_on AS in_period,
           l.account_type IN ('revenue','contra_revenue') AND l.code IN ('4000','4900','4910') AS is_service,
           l.account_type='revenue' AND l.code='4100' AS is_tip
    FROM ledger l
    LEFT JOIN crest.invoice_credits ic ON (ic.business_id,ic.id)=(tenant,l.invoice_credit_id)
    LEFT JOIN crest.invoice_items item ON (item.business_id,item.id)=(tenant,coalesce(l.invoice_item_id,ic.invoice_item_id))
    LEFT JOIN crest.invoices i ON (i.business_id,i.id)=(tenant,item.invoice_id)
    LEFT JOIN crest.agreements contract ON (contract.business_id,contract.id)=(tenant,item.agreement_id)
    LEFT JOIN crest.quote_families family ON (family.business_id,family.id)=(tenant,contract.family_id)
    LEFT JOIN crest.leads lead ON (lead.business_id,lead.id)=(tenant,family.lead_id)
    LEFT JOIN crest.service_versions sv ON (sv.business_id,sv.id)=(tenant,item.service_version_id)
    LEFT JOIN crest.tip_returns tr ON (tr.business_id,tr.id)=(tenant,l.tip_return_id)
    LEFT JOIN crest.tip_realizations tip ON (tip.business_id,tip.id)=(tenant,coalesce(l.tip_realization_id,tr.tip_realization_id))
    LEFT JOIN crest.customer_fund_lots lot ON (lot.business_id,lot.id)=(tenant,tip.fund_lot_id)
    LEFT JOIN crest.collection_failures failure ON (failure.business_id,failure.id)=(tenant,l.collection_failure_id)
    LEFT JOIN crest.payments p ON (p.business_id,p.id)=(tenant,coalesce(l.payment_id,failure.payment_id))
    LEFT JOIN crest.collection_failure_settlements cs ON (cs.business_id,cs.id)=(tenant,l.collection_failure_settlement_id)
    LEFT JOIN crest.collection_failure_recredits cr ON (cr.business_id,cr.id)=(tenant,l.collection_failure_recredit_id)
    WHERE l.account_type IN ('revenue','contra_revenue','expense') AND l.template<>'P27'
      AND (l.effective_on>=first_on OR l.code IN ('4000','4900','4910','4100'))
  ), ar AS (
    SELECT receivable_id AS id,-sum(amount) AS cents,min(effective_on) AS first_on
    FROM ledger WHERE receivable_id IS NOT NULL AND account_type='asset'
    GROUP BY receivable_id HAVING sum(amount)<0
  ), funds AS (
    SELECT fund_lot_id AS id,sum(amount) AS cents,min(effective_on) AS first_on
    FROM ledger WHERE code='2000' AND fund_lot_id IS NOT NULL
    GROUP BY fund_lot_id HAVING sum(amount)>0
  ), suspense AS (
    SELECT item_id AS id,cents FROM crest_private.owner_positions177(tenant,last_on) WHERE cents>0
  )
  SELECT 'journal',l.line,l.effective_on,n.name,
    jsonb_strip_nulls(jsonb_build_object(
      'category',l.code,'account',l.account,'accountType',l.account_type,'classification',l.purpose,
      'groupId',l.group_id,'entry',l.entry_id,'event',l.event,'period',l.period_id,'posted',l.posted_at,
      'template',l.template,'templateVersion',l.template_version::text,
      'debit',l.debit_cents::text,'credit',l.credit_cents::text,'movementId',l.money_movement_id,
      'taxMovement',l.tax_payable_movement_id,'allocation',l.allocation_event_id,
      'item',l.invoice_item_id,'receivable',l.receivable_id,'fund',l.fund_lot_id,
      'creditId',l.invoice_credit_id,'tip',l.tip_realization_id,'payment',l.payment_id,
      'expense',l.posted_expense_id,'payable',l.supplier_payable_id)),
    jsonb_build_object('journalLines',1,'debitCents',l.debit_cents,'creditCents',l.credit_cents)
  FROM ledger l JOIN names n ON n.account_id=l.account
  WHERE l.effective_on>=first_on
  UNION ALL
  SELECT 'trial',l.account,last_on,n.name,
    jsonb_build_object('account',l.account,'category',l.code,'accountType',l.account_type,
      'periodDebit',coalesce(sum(l.debit_cents) FILTER (WHERE l.effective_on>=first_on),0)::text,
      'periodCredit',coalesce(sum(l.credit_cents) FILTER (WHERE l.effective_on>=first_on),0)::text,
      'debit',greatest(0,-sum(l.amount))::text,'credit',greatest(0,sum(l.amount))::text),
    jsonb_build_object('trialAccounts',1,'balanceDebitsCents',greatest(0,-sum(l.amount)),
      'balanceCreditsCents',greatest(0,sum(l.amount)))
  FROM ledger l JOIN names n ON n.account_id=l.account
  GROUP BY l.account,l.code,l.account_type,n.name
  UNION ALL
  SELECT 'invoice',i.id,i.issued_on,c.display_name,
    jsonb_strip_nulls(jsonb_build_object('customer',i.customer_id,'job',i.job_id,'invoiceNumber',i.invoice_number::text,
      'due',i.due_on,'net',sum(t.net_cents)::text,'tax',sum(t.tax_cents)::text,'discount',sum(t.discount_net_cents)::text)),
    jsonb_build_object('invoicedCents',i.total_cents)
  FROM crest.invoices i JOIN crest.invoice_items t ON (t.business_id,t.invoice_id)=(i.business_id,i.id)
  JOIN crest.customers c ON (c.business_id,c.id)=(i.business_id,i.customer_id)
  WHERE i.business_id=tenant AND i.issued_on BETWEEN first_on AND last_on
  GROUP BY i.id,c.display_name
  UNION ALL
  SELECT 'reconciliation',s.id,s.ends_on,'Statement ending '||to_char(s.ends_on,'YYYY-MM-DD'),
    jsonb_strip_nulls(jsonb_build_object('from',s.starts_on,'account',s.account_id,'fileSha256',s.file_sha256,
      'openingCents',s.opening_cents::text,'closingCents',s.closing_cents::text,'signedRowsCents',s.signed_rows_cents::text,
      'differenceCents',s.statement_difference_cents::text,'count',s.row_count::text,
      'status',CASE WHEN r.id IS NULL THEN 'pending' ELSE 'approved' END,
      'approval',r.id,'approvedAt',r.approved_at,'generation',r.generation::text)),
    jsonb_build_object('statementCount',1)
  FROM crest.statement_imports s
  LEFT JOIN LATERAL (SELECT a.id,a.generation,a.approved_at FROM crest.statement_reconciliations a
    WHERE (a.business_id,a.statement_id)=(s.business_id,s.id) ORDER BY a.generation DESC,a.approved_at DESC LIMIT 1) r ON true
  WHERE s.business_id=tenant AND s.ends_on BETWEEN first_on AND last_on
  UNION ALL
  SELECT 'line',l.line,l.effective_on,coalesce(c.display_name,l.purpose),
    jsonb_strip_nulls(jsonb_build_object(
      'customer',coalesce(l.customer::text,'Unallocated'),'customerName',c.display_name,
      'invoice',l.invoice,'invoiceNumber',l.invoice_number,'job',l.job_id,'item',l.item,
      'event',l.event,'template',l.template,'category',l.code,'account',l.account,
      'classification',l.purpose,'expense',l.posted_expense_id,'payable',l.supplier_payable_id,
      'service',coalesce(l.service,'Unallocated'),'area',coalesce(nullif(btrim(l.city),''),'Unallocated'),
      'source',coalesce(l.origin,'Unallocated'))),
    jsonb_strip_nulls(jsonb_build_object(
      'grossServiceCents',CASE WHEN l.in_period AND l.code='4000' THEN l.amount END,
      'netServiceCents',CASE WHEN l.in_period AND l.is_service THEN l.amount END,
      'discountCents',CASE WHEN l.in_period AND l.code='4900' THEN -l.amount END,
      'returnCents',CASE WHEN l.in_period AND l.code='4910' THEN -l.amount END,
      'tipCents',CASE WHEN l.in_period AND l.is_tip THEN l.amount END,
      'otherRevenueCents',CASE WHEN l.in_period AND NOT l.is_tip AND NOT l.is_service AND l.account_type<>'expense' THEN l.amount END,
      'revenueCents',CASE WHEN l.in_period AND l.account_type<>'expense' THEN l.amount END,
      'expenseCents',CASE WHEN l.in_period AND l.account_type='expense' THEN -l.amount END,
      'incomeCents',CASE WHEN l.in_period THEN l.amount END,
      'lifetimeCents',CASE WHEN l.is_service OR l.is_tip THEN l.amount END))
  FROM income l LEFT JOIN crest.customers c ON (c.business_id,c.id)=(tenant,l.customer)
  UNION ALL
  SELECT 'receivable',r.id,ar.first_on,c.display_name,
    jsonb_strip_nulls(jsonb_build_object(
      'customer',r.customer_id,'invoice',r.invoice_id,'due',r.due_on,'opening',r.opening_origin_id,
      'aging',CASE WHEN r.due_on IS NULL THEN 'Unknown due date' WHEN r.due_on>=last_on THEN 'Current'
                   WHEN last_on-r.due_on<=30 THEN '1–30 days' WHEN last_on-r.due_on<=60 THEN '31–60 days'
                   WHEN last_on-r.due_on<=90 THEN '61–90 days' ELSE '91+ days' END)),
    jsonb_strip_nulls(jsonb_build_object(
      'receivableCents',ar.cents,'overdueCents',CASE WHEN r.due_on<last_on THEN ar.cents END,
      'overdueItems',CASE WHEN r.due_on<last_on THEN 1 END,
      'unknownDueCents',CASE WHEN r.due_on IS NULL THEN ar.cents END))
  FROM ar JOIN crest.receivable_items r ON (r.business_id,r.id)=(tenant,ar.id)
  JOIN crest.customers c ON (c.business_id,c.id)=(tenant,r.customer_id)
  UNION ALL
  SELECT 'fund',f.id,bal.first_on,c.display_name,
         jsonb_build_object('customer',f.customer_id,'originId',f.origin_id),
         jsonb_build_object('heldCents',bal.cents,'heldLots',1)
  FROM funds bal JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(tenant,bal.id)
  JOIN crest.customers c ON (c.business_id,c.id)=(tenant,f.customer_id)
  UNION ALL
  SELECT 'suspense',u.id,u.actual_on,u.kind,jsonb_build_object('due',u.resolution_due_on,'event',u.event_id),
         jsonb_build_object(CASE WHEN u.kind='outflow' THEN 'unknownOutCents' ELSE 'unknownInCents' END,s.cents,
                            'unclassifiedItems',1)
  FROM suspense s JOIN crest.unclassified_money_items u ON (u.business_id,u.id)=(tenant,s.id)
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_book177(uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_book177(uuid,date,date) TO crest_finance_account_owner;

-- Keep gross customer money distinct from income, chargebacks, returns
-- and transfers. Recredit and retry events remain visible on their own day.
CREATE FUNCTION crest_private.owner_cash177(tenant uuid, first_on date, last_on date)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH components AS (
    SELECT a.event_id,sum(a.cents) AS applied FROM crest.allocation_events a
    WHERE a.business_id=tenant GROUP BY a.event_id
  ), transactions AS (
    SELECT 'payment' AS kind,p.id,p.customer_id,p.actual_on,p.gross_cents AS signed,
      jsonb_build_object('receivedCents',p.gross_cents,'appliedCents',coalesce(a.applied,0),
        'receivedTipsCents',coalesce(tip.original_cents,0),'excessCents',coalesce(extra.original_cents,0)) AS parts
    FROM crest.payments p JOIN crest.financial_events e ON (e.business_id,e.payment_id)=(p.business_id,p.id)
    LEFT JOIN components a ON a.event_id=e.id
    LEFT JOIN crest.customer_fund_lots tip ON (tip.business_id,tip.receipt_tip_event_id)=(p.business_id,e.id)
    LEFT JOIN crest.customer_fund_lots extra ON (extra.business_id,extra.receipt_event_id)=(p.business_id,e.id)
    WHERE p.business_id=tenant AND e.template='P03'
    UNION ALL
    -- Bank date, net of attribution corrections known by the report cutoff.
    -- The later application or tip classification never collects cash again.
    SELECT 'identified_receipt',d.id,d.target_id,i.actual_on,x.held,
      jsonb_build_object('receivedCents',x.held,'excessCents',x.held)
    FROM crest.clearing_decisions d JOIN crest.unclassified_money_items i
      ON (i.business_id,i.id)=(d.business_id,d.item_id)
    CROSS JOIN LATERAL (
      SELECT d.cents-coalesce(sum(r.cents),0) AS held FROM crest.clearing_decisions r
      WHERE (r.business_id,r.reverses_id)=(tenant,d.id) AND r.effective_on<=last_on
    ) x
    WHERE d.business_id=tenant AND d.cause='customer_payment' AND d.action='classify'
      AND d.effective_on<=last_on AND x.held>0
    UNION ALL
    SELECT 'service_return',r.id,f.customer_id,r.actual_on,-r.cents,
      jsonb_build_object('refundedCents',r.cents,'refundServiceCents',r.cents)
    FROM crest.service_credit_refunds r JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(r.business_id,r.fund_lot_id)
    WHERE r.business_id=tenant
    UNION ALL
    SELECT 'fund_return',r.id,f.customer_id,r.actual_on,-r.cents,
      jsonb_build_object('refundedCents',r.cents,'refundFundsCents',r.cents)
    FROM crest.excess_receipt_returns r JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(r.business_id,r.fund_lot_id)
    WHERE r.business_id=tenant
    UNION ALL
    SELECT 'tip_return',r.id,f.customer_id,r.actual_on,-r.cents,
      jsonb_build_object('refundedCents',r.cents,'refundTipCents',r.cents)
    FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
    JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(t.business_id,t.fund_lot_id)
    WHERE r.business_id=tenant
    UNION ALL
    SELECT 'failure',r.id,p.customer_id,r.effective_on,-r.cents,jsonb_build_object('failedCents',r.cents)
    FROM crest.collection_failures r JOIN crest.payments p ON (p.business_id,p.id)=(r.business_id,r.payment_id)
    WHERE r.business_id=tenant
    UNION ALL
    SELECT 'recredit',r.id,r.customer_id,r.actual_on,r.last_cent-r.first_cent+1,
      jsonb_build_object('recoveredCents',r.last_cent-r.first_cent+1)
    FROM crest.collection_failure_recredits r WHERE r.business_id=tenant
    UNION ALL
    SELECT 'settlement',r.id,r.customer_id,r.actual_on,r.cents,jsonb_build_object('recoveredCents',r.cents)
    FROM crest.collection_failure_settlements r WHERE r.business_id=tenant
    UNION ALL
    SELECT 'refund_'||r.kind,r.id,f.customer_id,r.actual_on,CASE WHEN r.kind='retry' THEN -r.cents ELSE r.cents END,
      jsonb_build_object(CASE WHEN r.kind='retry' THEN 'retryCents' ELSE 'refundRecreditCents' END,r.cents)
    FROM crest.refund_transfer_adjustments r JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(r.business_id,r.fund_lot_id)
    WHERE r.business_id=tenant
  )
  SELECT t.kind,t.id,t.actual_on,c.display_name,jsonb_build_object('customer',t.customer_id,'classification',t.kind),
    t.parts||jsonb_build_object('netCashCents',t.signed)
  FROM transactions t JOIN crest.customers c ON (c.business_id,c.id)=(tenant,t.customer_id)
  WHERE t.actual_on BETWEEN first_on AND last_on
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_cash177(uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_cash177(uuid,date,date) TO crest_finance_account_owner;

-- Live action queues have no period filter. A reserved upload without a
-- verified original needs attention, but is not proof of a failed transfer.
CREATE FUNCTION crest_private.owner_attention177(tenant uuid, zone text)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  SELECT 'custody',c.id,NULL::date,replace(c.mode,'_',' '),jsonb_build_object('job',c.job_id),jsonb_build_object('inCustody',1)
  FROM crest.custody_cases c WHERE c.business_id=tenant AND c.state='held'
  UNION ALL
  SELECT 'statement',s.id,s.ends_on,'Statement',jsonb_build_object('account',s.account_id,'from',s.starts_on),
         jsonb_build_object('pendingStatements',1)
  FROM crest.statement_imports s WHERE s.business_id=tenant AND NOT EXISTS (
    SELECT FROM crest.statement_reconciliations r WHERE (r.business_id,r.statement_id)=(s.business_id,s.id))
  UNION ALL
  SELECT 'batch',s.operation_id,(s.committed_at AT TIME ZONE zone)::date,s.result#>>'{data,source}',
         jsonb_build_object('classification','Reference history only'),jsonb_build_object('pendingHistory',1)
  FROM crest_private.operations s WHERE s.business_id=tenant AND s.state='committed' AND s.command_type='owner.history.stage'
    AND NOT EXISTS(SELECT FROM crest_private.owner_heads177(tenant,'owner.history.decide') h WHERE h.target=s.operation_id)
  UNION ALL
  SELECT 'expense',r.expense_id,(r.recorded_at AT TIME ZONE zone)::date,'Expense review',
         jsonb_build_object('revision',r.revision::text),jsonb_build_object('unpostedExpenses',1)
  FROM crest.expense_revisions r WHERE r.business_id=tenant
    AND NOT EXISTS(SELECT FROM crest.expense_revisions n WHERE (n.business_id,n.expense_id)=(r.business_id,r.expense_id) AND n.revision>r.revision)
    AND NOT EXISTS(SELECT FROM crest.posted_expenses p WHERE (p.business_id,p.expense_id)=(r.business_id,r.expense_id))
    AND r.payload->>'voided' IS DISTINCT FROM 'true'
  UNION ALL
  SELECT 'outcome',w.id,(j.completed_at AT TIME ZONE zone)::date,c.display_name,
         jsonb_build_object('job',j.id,'customer',j.customer_id,'partition',w.partition_id),
         jsonb_build_object('unbilledParts',1,'unbilledCents',w.completed_cents)
  FROM crest.work_scope_outcomes w JOIN crest.jobs j ON (j.business_id,j.id)=(w.business_id,w.job_id)
  JOIN crest.customers c ON (c.business_id,c.id)=(j.business_id,j.customer_id)
  WHERE w.business_id=tenant AND w.outcome='completed'
    AND NOT EXISTS(SELECT FROM crest.invoice_items i WHERE (i.business_id,i.outcome_id)=(w.business_id,w.id))
  UNION ALL
  SELECT 'photo',p.id,(p.reserved_at AT TIME ZONE zone)::date,'Custody photo',
         jsonb_build_object('job',p.job_id),jsonb_build_object('unverifiedUploads',1)
  FROM crest.custody_photo_attempts p WHERE p.business_id=tenant AND NOT EXISTS (
    SELECT FROM crest.custody_photo_originals o WHERE (o.business_id,o.photo_id)=(p.business_id,p.id))
  UNION ALL
  SELECT 'receipt',r.receipt_id,(r.recorded_at AT TIME ZONE zone)::date,'Receipt',
         jsonb_build_object('expense',r.expense_id),jsonb_build_object('unverifiedUploads',1)
  FROM crest.expense_receipt_revisions r WHERE r.business_id=tenant AND r.candidate IS NULL
    AND NOT EXISTS(SELECT FROM crest.expense_receipt_revisions n WHERE (n.business_id,n.receipt_id)=(r.business_id,r.receipt_id) AND n.revision>r.revision)
  UNION ALL
  SELECT 'bill_original',s.id,(s.reserved_at AT TIME ZONE zone)::date,'Supplier bill',
         jsonb_build_object('bill',s.bill_id),jsonb_build_object('unverifiedUploads',1)
  FROM crest.supplier_bill_original_intents s WHERE s.business_id=tenant AND NOT EXISTS (
    SELECT FROM crest.supplier_bill_originals o WHERE (o.business_id,o.id)=(s.business_id,s.id))
  UNION ALL
  SELECT 'opening_original',s.id,(s.recorded_at AT TIME ZONE zone)::date,'Opening evidence',
         '{}'::jsonb,jsonb_build_object('unverifiedUploads',1)
  FROM crest.opening_document_intents s WHERE s.business_id=tenant AND NOT EXISTS (
    SELECT FROM crest.opening_document_originals o WHERE (o.business_id,o.id)=(s.business_id,s.id))
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_attention177(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_attention177(uuid,text) TO crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_session_owner;
GRANT EXECUTE ON FUNCTION crest_commands.authorize_source_export_read(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid)
  TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_owner_activity177(
  credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text,
  expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamptz, requested_business uuid,
  from_on date, through_on date, metric text, dimension text, group_key text, row_offset integer, expected_snapshot text,
  bulk boolean DEFAULT false
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog, pg_temp
SET row_security=on SET timezone='UTC' AS $report$
DECLARE
  authority jsonb;
  zone text;
  today date;
  as_of date;
  starts timestamptz;
  ends timestamptz;
  report jsonb;
  observed timestamptz := statement_timestamp();
  page_size integer := CASE WHEN bulk THEN 500 ELSE 50 END;
BEGIN
  IF bulk THEN
    authority := crest_commands.authorize_source_export_read($1,$2,$3,$4,$5,$6,$7,$8);
  ELSE
    authority := crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  END IF;
  zone := authority->>'timezone';
  today := (observed AT TIME ZONE zone)::date;
  IF from_on IS NULL AND through_on IS NULL AND metric IS NULL THEN
    from_on := today;
    through_on := today;
  END IF;
  IF from_on IS NULL OR through_on IS NULL OR from_on<DATE '1900-01-01' OR through_on>DATE '9999-12-31'
     OR through_on<from_on OR row_offset IS NULL OR row_offset<0 OR row_offset%page_size<>0
     OR bulk IS NULL OR (bulk AND (dimension IS NOT NULL OR metric IS NULL))
     OR (metric='workbookRows' AND NOT bulk)
     OR (metric IS NULL AND (dimension IS NOT NULL OR row_offset<>0 OR expected_snapshot IS NOT NULL))
     OR (metric IS NOT NULL AND (metric !~ '^[a-z][a-zA-Z]{1,50}$' OR expected_snapshot IS NULL OR expected_snapshot !~ '^[a-f0-9]{64}$'))
     OR (dimension IS NULL AND group_key IS NOT NULL) OR octet_length(group_key)>4096
     OR dimension NOT IN ('customer','service','area','source','category','movement','vehicle','purpose','status','aging','outcome','classification')
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPORT_REQUEST_REQUIRED'; END IF;
  PERFORM set_config('crest.business_id',requested_business::text,true);
  as_of := least(through_on,today);
  starts := from_on::timestamp AT TIME ZONE zone;
  ends := (through_on+1)::timestamp AT TIME ZONE zone;

  -- A single MVCC statement produces both the accounting proof and every
  -- total/detail. Changing the sources between pages requires a fresh report.
  WITH controls AS MATERIALIZED (
    SELECT crest_private.unclassified_report_context176(requested_business,as_of,zone) AS proof
  ), trips AS MATERIALIZED (
    SELECT * FROM crest_private.owner_trips177(requested_business,zone)
  ), facts AS MATERIALIZED (
    SELECT * FROM crest_private.owner_work177(requested_business,zone,starts,ends,observed)
    UNION ALL SELECT * FROM crest_private.owner_book177(requested_business,from_on,as_of)
    UNION ALL SELECT * FROM crest_private.owner_cash177(requested_business,from_on,as_of)
    UNION ALL SELECT * FROM crest_private.owner_attention177(requested_business,zone)
    UNION ALL SELECT * FROM trips WHERE on_date BETWEEN from_on AND through_on
    UNION ALL SELECT 'trip_review',source_id,on_date,title,dimensions,
        jsonb_strip_nulls(jsonb_build_object('needsMileage',measures->'missingMileage','travelling',measures->'openLegs'))
        FROM trips WHERE measures ?| ARRAY['missingMileage','openLegs']
  ), totals AS (
    SELECT coalesce(jsonb_object_agg(key,total::text),'{}'::jsonb) AS amounts FROM (
      SELECT m.key,sum(m.value::numeric) AS total FROM facts f CROSS JOIN LATERAL jsonb_each_text(f.measures) m
      GROUP BY m.key
    ) s
  ), signature AS (
    SELECT encode(sha256(convert_to(
      jsonb_build_array(requested_business,zone,from_on,through_on,as_of)::text||
      coalesce(string_agg(encode(sha256(convert_to(to_jsonb(f)::text,'UTF8')),'hex'),'' ORDER BY source,source_id),''),
      'UTF8')),'hex') AS digest FROM facts f
  ), selected AS (
    SELECT f.source,f.source_id,f.on_date,f.title,f.dimensions,coalesce(f.dimensions->>dimension,'Unallocated') AS bucket,
           f.measures->>metric AS amount,metric AS part
    FROM facts f WHERE metric IS NOT NULL AND metric<>'workbookRows' AND f.measures ? metric
    UNION ALL
    SELECT f.source,f.source_id,f.on_date,f.title,f.dimensions||jsonb_build_object('sheet',m.key),NULL,m.value,m.key
    FROM facts f CROSS JOIN LATERAL jsonb_each_text(f.measures) m
    WHERE metric='workbookRows' AND m.key IN ('journalLines','trips','netServiceCents','netCashCents','receivableCents',
      'heldCents','expenseCents','trialAccounts','invoicedCents','receivedCents','statementCount','completedJobs')
  ), breakdown AS (
    SELECT bucket,CASE WHEN dimension='customer' THEN
           max(coalesce(dimensions->>'customerName',title)) ELSE bucket END AS label,
           sum(amount::numeric) AS amount,count(*) AS records
    FROM selected WHERE dimension IS NOT NULL AND group_key IS NULL GROUP BY bucket
  ), detail AS (
    SELECT * FROM selected WHERE dimension IS NULL OR bucket=group_key
  ), pages AS (
    SELECT count(*) AS size,'groups' AS mode,
      (SELECT jsonb_agg(jsonb_build_object('key',bucket,'label',label,'amount',amount::text,'count',records::text)
                        ORDER BY amount DESC,bucket)
       FROM (SELECT * FROM breakdown ORDER BY amount DESC,bucket OFFSET row_offset LIMIT 50) batch) AS rows
    FROM breakdown WHERE dimension IS NOT NULL AND group_key IS NULL
    UNION ALL
    SELECT count(*),'sources',
      (SELECT jsonb_agg(jsonb_build_object('kind',source,'id',source_id,'day',on_date,'label',title,'amount',amount,'details',dimensions)
                        ORDER BY on_date DESC NULLS LAST,source,source_id,part)
       FROM (SELECT * FROM detail ORDER BY on_date DESC NULLS LAST,source,source_id,part OFFSET row_offset LIMIT page_size) batch)
    FROM detail
  )
  SELECT jsonb_build_object(
    'version',1,'businessId',requested_business,'currency','USD','timeZone',zone,
    'fromOn',from_on,'throughOn',through_on,'asOf',as_of,'observedAt',proof->'observedAt',
    'coverageStart',proof->'coverageStart','openingIncluded',proof#>'{coverage,openingBalancesIncluded}',
    'postedEvents',proof->'postedEventCount','snapshot',digest,'totals',amounts,
    'metric',metric,'dimension',dimension,'group',group_key,'offset',row_offset,
    'totalRows',size::text,'rows',coalesce(rows,'[]'::jsonb))
  INTO STRICT report FROM controls CROSS JOIN totals CROSS JOIN signature CROSS JOIN pages
  WHERE mode=CASE WHEN dimension IS NOT NULL AND group_key IS NULL THEN 'groups' ELSE 'sources' END
    AND proof->>'businessId'=requested_business::text AND proof->>'currency'='USD'
    AND NOT EXISTS(SELECT FROM jsonb_each_text(proof->'controls') WHERE value<>'true')
    AND coalesce(amounts->>'unknownOutCents','0')=proof#>>'{suspense,unresolvedOutflowCents}'
    AND coalesce(amounts->>'unknownInCents','0')=proof#>>'{suspense,unresolvedInflowCents}';
  IF bulk THEN
    PERFORM crest_commands.authorize_source_export_read($1,$2,$3,$4,$5,$6,$7,$8);
  ELSE
    PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  END IF;
  IF expected_snapshot IS NOT NULL AND expected_snapshot IS DISTINCT FROM report->>'snapshot' THEN
    RETURN jsonb_build_object('changed',true);
  END IF;
  RETURN report;
END $report$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_activity177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date,text,text,text,integer,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_activity177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date,text,text,text,integer,text,boolean) TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
