-- Candidate168 unified close-source snapshot. No lock/posting authority.
-- All registered167 SQL stays immutable. Not registered or deployed.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>167 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270527185000' AND name='owner_workspace') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_SOURCE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_sources_v168(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $snapshot$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;components jsonb:='{}';opening jsonb;report jsonb;setup jsonb;body jsonb;posted_events jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 IF period.through_on>=(clock_timestamp() AT TIME ZONE period.time_zone)::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_NOT_ELAPSED';END IF;
 components:=components||jsonb_build_object('workflow',crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('reconciliations',crest_commands.read_fictional_period_close_reconciliation_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('balances',crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('physicalCounts',crest_commands.read_fictional_period_close_physical_counts_v167($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('balanceReviews',crest_commands.read_fictional_period_close_balance_reviews_v167($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('outstanding',crest_commands.read_fictional_period_close_outstanding_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('workDisclosures',crest_commands.read_fictional_period_close_work_disclosures($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('costs',crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('costReviews',crest_commands.read_fictional_close_cost_reviews($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('costDuplicates',crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('duplicateReviews',crest_commands.read_fictional_close_duplicate_reviews($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('documentDuplicates',crest_commands.read_fictional_period_close_document_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('documentReviews',crest_commands.read_fictional_close_document_duplicate_reviews($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('ownership',crest_commands.read_fictional_period_close_owner_ownership_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('custodyReviews',crest_commands.read_fictional_period_close_custody_reviews_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('ownerMatching',crest_commands.read_fictional_period_close_owner_matching($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('taxClassifications',crest_commands.read_fictional_period_close_tax_classifications($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 components:=components||jsonb_build_object('suspense',crest_commands.read_fictional_period_close_suspense_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 -- Fingerprint every posted event and its exact journals, including history
 -- before this month: offsetting new entries must not disappear into net totals.
 SELECT coalesce(jsonb_agg(jsonb_build_object('eventId',e.id,'effectiveOn',e.effective_on,'sourceSha256',encode(sha256(convert_to(jsonb_build_array(to_jsonb(e),
  coalesce((SELECT jsonb_agg(to_jsonb(j) ORDER BY j.id) FROM crest.journal_entries j WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb),
  coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb))::text,'UTF8')),'hex')) ORDER BY e.effective_on,e.id),'[]'::jsonb) INTO posted_events
 FROM(SELECT * FROM crest.financial_events WHERE business_id=business AND effective_on<=period.through_on ORDER BY effective_on,id LIMIT 10001)e;
 IF jsonb_array_length(posted_events)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_SOURCE_CAPACITY_REQUIRED';END IF;
 setup:=crest_commands.read_fictional_invoice_setup($1,$2,$3,$4,$5,$6,$7,$8,period.starts_on);
 opening:=crest_commands.read_fictional_opening_journal_status($1,$2,$3,$4,$5,$6,$7,$8);
 report:=crest_commands.read_fictional_trial_balance_v15($1,$2,$3,$4,$5,$6,$7,$8,period.through_on);
 body:=jsonb_build_object('profile','crest.period-close-source-snapshot.v1','baseSourceVersion',167,'businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'setup',setup,'opening',opening,'trialBalance',report-'observedAt','postedEvents',posted_events,'components',components,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>7340032 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_SOURCE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('snapshot',body,'observedAt',report->'observedAt','sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $snapshot$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
