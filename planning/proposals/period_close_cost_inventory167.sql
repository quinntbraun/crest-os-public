-- Held167 known cost sources and financial-period source fence on exact166.
-- No close authority, normal grants, or changes to accepted migration bytes.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_COST_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.fence_period_close_cost_revision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE prior_on date;next_on date;
BEGIN
 PERFORM set_config('crest.business_id',NEW.business_id::text,true);
 -- The same fence is acquired before the closing collector reads these sources.
 -- A source writer waiting behind a close rechecks the newly locked generation.
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF TG_TABLE_SCHEMA='crest' AND TG_TABLE_NAME='expense_revisions' THEN
  next_on:=(NEW.payload->>'paidOn')::date;
  SELECT (r.payload->>'paidOn')::date INTO prior_on FROM crest.expense_revisions r WHERE r.business_id=NEW.business_id AND r.expense_id=NEW.expense_id ORDER BY r.revision DESC LIMIT 1;
 ELSIF TG_TABLE_SCHEMA='crest' AND TG_TABLE_NAME='supplier_bill_draft_revisions' THEN
  next_on:=(NEW.payload->>'incurredOn')::date;
  SELECT (r.payload->>'incurredOn')::date INTO prior_on FROM crest.supplier_bill_draft_revisions r WHERE r.business_id=NEW.business_id AND r.bill_id=NEW.bill_id ORDER BY r.revision DESC LIMIT 1;
 ELSE RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_COST_SCOPE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.accounting_periods p JOIN LATERAL(SELECT l.state FROM crest.accounting_period_locks l WHERE l.business_id=p.business_id AND l.period_id=p.id ORDER BY l.generation DESC LIMIT 1) latest ON true
  WHERE p.business_id=NEW.business_id AND latest.state='locked' AND(next_on BETWEEN p.starts_on AND p.through_on OR prior_on BETWEEN p.starts_on AND p.through_on))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_PERIOD_LOCKED';END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.fence_period_close_cost_revision() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fence_period_close_cost_revision() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER close_cost_revision_fence BEFORE INSERT ON crest.expense_revisions FOR EACH ROW EXECUTE FUNCTION crest_private.fence_period_close_cost_revision();
CREATE TRIGGER close_cost_revision_fence BEFORE INSERT ON crest.supplier_bill_draft_revisions FOR EACH ROW EXECUTE FUNCTION crest_private.fence_period_close_cost_revision();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_inventory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $costs$
DECLARE period crest.accounting_periods;generation bigint;expenses jsonb;bills jsonb;posted_expenses jsonb;posted_bills jsonb;body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 WITH expense_roots AS MATERIALIZED (
  SELECT DISTINCT r.expense_id FROM crest.expense_revisions r WHERE r.business_id=business AND ((r.payload->>'paidOn')::date<=period.through_on OR EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=business AND p.expense_id=r.expense_id AND p.incurred_on<=period.through_on))
 ),bill_roots AS MATERIALIZED (
  SELECT DISTINCT r.bill_id FROM crest.supplier_bill_draft_revisions r WHERE r.business_id=business AND ((r.payload->>'incurredOn')::date<=period.through_on OR EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=r.bill_id AND(p.review->>'incurredOn')::date<=period.through_on))
 ),expense_rows AS MATERIALIZED(SELECT r.* FROM crest.expense_revisions r JOIN expense_roots roots USING(expense_id) WHERE r.business_id=business ORDER BY r.expense_id,r.revision LIMIT 10001),
 bill_rows AS MATERIALIZED(SELECT r.* FROM crest.supplier_bill_draft_revisions r JOIN bill_roots roots USING(bill_id) WHERE r.business_id=business ORDER BY r.bill_id,r.revision LIMIT 10001),
 expense_posts AS MATERIALIZED(SELECT p.* FROM crest.posted_expenses p JOIN expense_roots roots USING(expense_id) WHERE p.business_id=business ORDER BY p.id LIMIT 10001),
 bill_posts AS MATERIALIZED(SELECT p.* FROM crest.supplier_payables p JOIN bill_roots roots USING(bill_id) WHERE p.business_id=business ORDER BY p.id LIMIT 10001)
 SELECT
  (SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',r.business_id,'expenseId',r.expense_id,'revision',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'payload',r.payload) ORDER BY r.expense_id,r.revision),'[]'::jsonb) FROM expense_rows r),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',r.business_id,'billId',r.bill_id,'revision',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'payload',r.payload) ORDER BY r.bill_id,r.revision),'[]'::jsonb) FROM bill_rows r),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'expenseId',p.expense_id,'revision',p.expense_revision::text,'incurredOn',p.incurred_on,'paidOn',p.paid_on,'grossCents',p.gross_cents::text,'sourceSha256',encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex')) ORDER BY p.id),'[]'::jsonb) FROM expense_posts p),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'billId',p.bill_id,'revision',p.bill_revision::text,'incurredOn',p.review->>'incurredOn','grossCents',p.gross_cents::text,'sourceSha256',encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex')) ORDER BY p.id),'[]'::jsonb) FROM bill_posts p)
 INTO expenses,bills,posted_expenses,posted_bills;
 IF greatest(jsonb_array_length(expenses),jsonb_array_length(bills),jsonb_array_length(posted_expenses),jsonb_array_length(posted_bills))>10000 OR octet_length(expenses::text)+octet_length(bills::text)+octet_length(posted_expenses::text)+octet_length(posted_bills::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COST_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-cost-inventory.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary,
  'expenseRevisions',expenses,'billRevisions',bills,'postedExpenses',posted_expenses,'postedBills',posted_bills,'knownCostSourcesRead',true,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $costs$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
