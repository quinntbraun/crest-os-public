-- HELD next-schema collector for ACCOUNTING11. No close/write authorization.
-- Retained completed scope is unbilled at period end until an invoice issued by
-- that date consumes it. Later issuance remains visible and never erases it.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_workflow_inventory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE period crest.accounting_periods; current_generation bigint; drafts jsonb; work jsonb; draft_count bigint; work_count bigint; body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED'; END IF;
 -- Reuse registered authentication and shared finance fence. No owner bypass.
 PERFORM crest_commands.read_fictional_opening_journal_status($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(l.generation),0) INTO current_generation FROM crest.accounting_period_locks l
  WHERE l.business_id=business AND l.period_id=requested_period;
 IF current_generation<>expected_generation THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT'; END IF;
 -- Both inventories use one statement snapshot. Operational writers do not yet
 -- share every future close fence; the eventual lock command must recheck and
 -- fence those sources before it can authorize a lock.
 WITH latest_drafts AS MATERIALIZED (
  SELECT DISTINCT ON(d.draft_id) d.id,d.business_id,d.draft_id,d.revision,d.job_id,d.customer_id,d.due_on,d.selected_outcomes,d.state,d.created_at
  FROM crest.invoice_draft_revisions d WHERE d.business_id=business
  ORDER BY d.draft_id,d.revision DESC
 ),pending AS MATERIALIZED (
  SELECT d.*,j.completed_at FROM latest_drafts d JOIN crest.jobs j ON(j.business_id,j.id)=(d.business_id,d.job_id)
  WHERE d.state='draft' AND NOT EXISTS(SELECT FROM crest.invoices i WHERE(i.business_id,i.draft_id)=(d.business_id,d.draft_id))
   AND((d.created_at AT TIME ZONE period.time_zone)::date<=period.through_on
    OR(j.completed_at AT TIME ZONE period.time_zone)::date<=period.through_on)
  ORDER BY d.draft_id LIMIT 10001
 ),unbilled AS MATERIALIZED (
  SELECT o.id,o.business_id,o.job_id,o.completed_cents,o.scope_description,j.customer_id,j.completed_at,
   (SELECT i.id FROM crest.invoice_items item JOIN crest.invoices i ON(i.business_id,i.id)=(item.business_id,item.invoice_id)
    WHERE(item.business_id,item.outcome_id)=(o.business_id,o.id) AND i.issued_on>period.through_on) AS later_invoice_id,
   (SELECT i.issued_on FROM crest.invoice_items item JOIN crest.invoices i ON(i.business_id,i.id)=(item.business_id,item.invoice_id)
    WHERE(item.business_id,item.outcome_id)=(o.business_id,o.id) AND i.issued_on>period.through_on) AS later_issued_on
  FROM crest.work_scope_outcomes o JOIN crest.jobs j ON(j.business_id,j.id)=(o.business_id,o.job_id)
  WHERE o.business_id=business AND o.outcome='completed' AND j.completed_at IS NOT NULL
   AND(j.completed_at AT TIME ZONE period.time_zone)::date<=period.through_on
   AND NOT EXISTS(SELECT FROM crest.invoice_items item JOIN crest.invoices i ON(i.business_id,i.id)=(item.business_id,item.invoice_id)
    WHERE(item.business_id,item.outcome_id)=(o.business_id,o.id) AND i.issued_on<=period.through_on)
  ORDER BY o.id LIMIT 10001
 ) SELECT
  (SELECT count(*) FROM pending),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('draftRevisionId',d.id,'draftId',d.draft_id,'revision',d.revision::text,
   'jobId',d.job_id,'customerId',d.customer_id,'createdAt',to_char(d.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
   'dueOn',d.due_on,'selectedOutcomeIds',to_jsonb(d.selected_outcomes)) ORDER BY d.draft_id),'[]'::jsonb) FROM pending d),
  (SELECT count(*) FROM unbilled),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('outcomeId',w.id,'jobId',w.job_id,'customerId',w.customer_id,
   'completedAt',to_char(w.completed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
   'completedOn',(w.completed_at AT TIME ZONE period.time_zone)::date,'completedCents',w.completed_cents::text,
   'description',w.scope_description,'laterInvoiceId',w.later_invoice_id,'laterIssuedOn',w.later_issued_on,
   'pendingDraftIds',coalesce((SELECT jsonb_agg(d.draft_id ORDER BY d.draft_id) FROM pending d WHERE w.id=ANY(d.selected_outcomes)),'[]'::jsonb)
  ) ORDER BY w.id),'[]'::jsonb) FROM unbilled w)
 INTO draft_count,drafts,work_count,work;
 IF draft_count>10000 OR work_count>10000 OR octet_length(drafts::text)+octet_length(work::text)>16777216 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-workflow-inventory.v1','businessId',business,'periodId',period.id,
  'periodGeneration',current_generation::text,'periodState',CASE WHEN current_generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,
  'pendingDrafts',drafts,'unbilledWork',work,'workflowInventoryComplete',true,'completeExceptionInventory',false,
  'postingAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_workflow_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_workflow_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
