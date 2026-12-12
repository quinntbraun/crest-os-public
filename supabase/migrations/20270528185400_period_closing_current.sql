-- Held forward171 integration on exact registered170. Not registered or deployed.
-- Source23-part assembly SHA256 62400838c0ec3539dd94b53ae9945cd3a087f662cbde7bc7406f3eb3c48a84b8.
-- Only eight installation-cohort guards are adapted; protocol168 names remain.
RESET ROLE;
DO $current_closing_base$
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version COLLATE "C") FROM supabase_migrations.schema_migrations)
    IS DISTINCT FROM '[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"}]'::jsonb
 OR to_regclass('crest.accounting_period_closes') IS NOT NULL THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CURRENT_PERIOD_CLOSING170_BASE_REQUIRED';
 END IF;
END $current_closing_base$;

-- Held candidate168: period closing. Not registered or authorized for installation.
-- Exact accepted fragments follow; apply atomically after registered167.

-- BEGIN REVIEWED planning/proposals/period_close_sources168_v2.sql SHA256 4c5f71b2c1cbda188dcf651077cc10f3a15c23d8d7bdde4ca29031f4625017a6
-- Candidate168 unified close-source snapshot. No lock/posting authority.
-- All registered167 SQL stays immutable. Not registered or deployed.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>170 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270527185000' AND name='owner_workspace') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_SOURCE_BASE_REQUIRED';END IF;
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

-- END REVIEWED planning/proposals/period_close_sources168_v2.sql

-- BEGIN REVIEWED planning/proposals/period_close_evidence168.sql SHA256 fa3e5c7c102d73a38a1427e3a4106be8b50bd39390bf5691a92bd0d609c4f98f
-- Candidate168 immutable close evidence. Apply after period_close_sources168_v2.sql.
-- Storage/integrity only: no business close command or normal runtime grant.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>170 OR to_regprocedure('crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.accounting_period_closes(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,period_id uuid NOT NULL,lock_id uuid NOT NULL,
 expected_generation bigint NOT NULL CHECK(expected_generation>=0 AND expected_generation%2=0 AND expected_generation<9223372036854775807),
 locked_generation bigint GENERATED ALWAYS AS(expected_generation+1) STORED,
 kind text NOT NULL CHECK(kind IN('clean','qualified')),
 source_snapshot jsonb NOT NULL,source_snapshot_sha256 text NOT NULL CHECK(source_snapshot_sha256~'^[a-f0-9]{64}$'),
 plan_material jsonb NOT NULL,plan_sha256 text NOT NULL CHECK(plan_sha256~'^[a-f0-9]{64}$'),
 report_original jsonb NOT NULL,report_sha256 text NOT NULL CHECK(report_sha256~'^[a-f0-9]{64}$'),
 reconciliation_ids jsonb NOT NULL CHECK(jsonb_typeof(reconciliation_ids)='array' AND jsonb_array_length(reconciliation_ids)<=1000),
 exception_register jsonb NOT NULL CHECK(jsonb_typeof(exception_register)='array' AND jsonb_array_length(exception_register)<=10000),
 source_confirmation jsonb NOT NULL,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,period_id,locked_generation),UNIQUE(business_id,lock_id),
 FOREIGN KEY(business_id,period_id) REFERENCES crest.accounting_periods(business_id,id),
 FOREIGN KEY(business_id,lock_id) REFERENCES crest.accounting_period_locks(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,period_id,locked_generation) REFERENCES crest.accounting_period_locks(business_id,period_id,generation) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.accounting_period_closes ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.accounting_period_closes FORCE ROW LEVEL SECURITY;
GRANT SELECT ON crest.accounting_period_closes TO crest_finance_account_owner,crest_finance_integrity_owner;
GRANT INSERT(id,business_id,period_id,lock_id,expected_generation,kind,source_snapshot,source_snapshot_sha256,plan_material,plan_sha256,report_original,report_sha256,reconciliation_ids,exception_register,source_confirmation,reason,operation_id,recovery_epoch,created_by) ON crest.accounting_period_closes TO crest_finance_account_owner;
CREATE POLICY period_closing_read ON crest.accounting_period_closes FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY period_closing_integrity ON crest.accounting_period_closes FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY period_closing_append ON crest.accounting_period_closes FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE TRIGGER period_closing_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.accounting_period_closes FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest_private.operations,crest_private.audit_events TO crest_finance_integrity_owner;
CREATE POLICY period_closing_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.period.close');
CREATE POLICY period_closing_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='accounting_period_closes');
CREATE POLICY period_closing_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='accounting_period_closes' AND action='close' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_closing_receipt(business uuid,closing uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $receipt$
DECLARE saved crest.accounting_period_closes;period crest.accounting_periods;locked crest.accounting_period_locks;body jsonb;material jsonb;result jsonb;op record;request jsonb;required_checks text[]:=ARRAY['openings','receivables','customer_funds','money_movements','supplier_payables','debt_and_other_liabilities','tax_classification','assets_and_prepaids','cash_and_checks','transit','owner_custody','reconciliations','outstanding_items','source_inventory'];
BEGIN
 SELECT * INTO STRICT saved FROM crest.accounting_period_closes WHERE business_id=business AND id=closing;
 SELECT * INTO STRICT period FROM crest.accounting_periods WHERE business_id=business AND id=saved.period_id;
 SELECT * INTO STRICT locked FROM crest.accounting_period_locks WHERE business_id=business AND id=saved.lock_id;
 body:=saved.source_snapshot->'snapshot';material:=saved.plan_material;
 IF octet_length(to_jsonb(saved)::text)>12582912 OR body->>'profile' IS DISTINCT FROM 'crest.period-close-source-snapshot.v1' OR body->>'businessId' IS DISTINCT FROM business::text OR body->>'periodId' IS DISTINCT FROM period.id::text
 OR body->>'periodGeneration' IS DISTINCT FROM saved.expected_generation::text OR body->>'periodState' IS DISTINCT FROM 'open' OR body->>'startsOn' IS DISTINCT FROM period.starts_on::text OR body->>'throughOn' IS DISTINCT FROM period.through_on::text OR body->>'timeZone' IS DISTINCT FROM period.time_zone
 OR saved.source_snapshot->>'sourceSha256' IS DISTINCT FROM saved.source_snapshot_sha256 OR saved.source_snapshot_sha256 IS DISTINCT FROM encode(sha256(convert_to(body::text,'UTF8')),'hex')
 OR saved.report_original IS DISTINCT FROM body->'trialBalance' OR saved.report_sha256 IS DISTINCT FROM encode(sha256(convert_to(saved.report_original::text,'UTF8')),'hex')
 OR saved.plan_sha256 IS DISTINCT FROM encode(sha256(convert_to(material::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_SOURCE_EVIDENCE_REQUIRED';END IF;
 IF saved.report_original->>'schemaVersion' IS DISTINCT FROM '15' OR saved.report_original->>'businessId' IS DISTINCT FROM business::text OR saved.report_original->>'throughOn' IS DISTINCT FROM period.through_on::text
 OR saved.report_original#>'{coverage,openingBalancesIncluded}' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(saved.report_original->'controls') IS DISTINCT FROM 'object'
 OR NOT(saved.report_original->'controls'?&ARRAY['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie'])
 OR EXISTS(SELECT FROM jsonb_each(saved.report_original->'controls')c WHERE c.value IS DISTINCT FROM 'true'::jsonb)
 OR period.through_on>=(saved.created_at AT TIME ZONE period.time_zone)::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_REPORT_EVIDENCE_REQUIRED';END IF;
 IF material->>'profile' IS DISTINCT FROM 'crest.period-closing-plan.v1' OR material->>'businessId' IS DISTINCT FROM business::text OR material->>'periodId' IS DISTINCT FROM period.id::text OR material->>'expectedGeneration' IS DISTINCT FROM saved.expected_generation::text OR material->>'sourceSnapshotSha256' IS DISTINCT FROM saved.source_snapshot_sha256
 OR material->>'state' IS DISTINCT FROM 'ready' OR material->>'kind' IS DISTINCT FROM saved.kind OR material->'confirmation' IS DISTINCT FROM saved.source_confirmation OR saved.source_confirmation->>'reason' IS DISTINCT FROM saved.reason OR saved.source_confirmation->>'sourceSha256' IS DISTINCT FROM saved.source_snapshot_sha256 OR saved.source_confirmation->'sourceInventoryConfirmed' IS DISTINCT FROM 'true'::jsonb
 OR material->'lockAuthorized' IS DISTINCT FROM 'false'::jsonb OR material->'lockPerformed' IS DISTINCT FROM 'false'::jsonb OR material->'completeBooks' IS DISTINCT FROM 'false'::jsonb OR material#>>'{review,state}' IS DISTINCT FROM 'review_ready' OR material#>'{review,basis,exceptionsComplete}' IS DISTINCT FROM 'true'::jsonb
 OR material#>'{review,basis,exceptions}' IS DISTINCT FROM saved.exception_register OR jsonb_typeof(material#>'{review,blockers}') IS DISTINCT FROM 'array' OR material#>'{review,blockers}'<>'[]'::jsonb
 OR jsonb_typeof(material#>'{review,basis,checks}') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_PLAN_EVIDENCE_REQUIRED';END IF;
 IF (SELECT array_agg(c->>'requirement' ORDER BY c->>'requirement') FROM jsonb_array_elements(material#>'{review,basis,checks}')c) IS DISTINCT FROM(SELECT array_agg(x ORDER BY x) FROM unnest(required_checks)x)
 OR EXISTS(SELECT FROM jsonb_array_elements(material#>'{review,basis,checks}')c WHERE c->>'state' IS DISTINCT FROM 'verified' OR jsonb_typeof(c->'evidence') IS DISTINCT FROM 'object')
 OR (saved.kind='clean') IS DISTINCT FROM(jsonb_array_length(saved.exception_register)=0)
 OR EXISTS(SELECT FROM jsonb_array_elements(saved.exception_register)e WHERE e->>'kind' IS NULL OR e->>'kind' NOT IN('pending_draft','unbilled_work'))
 OR EXISTS(SELECT FROM jsonb_array_elements_text(saved.reconciliation_ids)x WHERE x!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')
 OR(SELECT count(*) FROM jsonb_array_elements_text(saved.reconciliation_ids))<>(SELECT count(DISTINCT x) FROM jsonb_array_elements_text(saved.reconciliation_ids)x)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_CONTROL_EVIDENCE_REQUIRED';END IF;
 IF material#>'{review,basis,period}' IS DISTINCT FROM jsonb_build_object('id',period.id,'businessId',business,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary,'state','open','generation',saved.expected_generation::text)
 OR material#>>'{review,basis,sourceSha256}' IS DISTINCT FROM saved.source_snapshot_sha256
 OR saved.reconciliation_ids IS DISTINCT FROM(SELECT coalesce(jsonb_agg(to_jsonb(id) ORDER BY id),'[]'::jsonb) FROM(SELECT DISTINCT s#>>'{verification,receipt,reconciliationId}' AS id FROM jsonb_array_elements(body#>'{components,reconciliations,statements}')s WHERE s#>>'{verification,state}'='current')r)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_LINKED_EVIDENCE_REQUIRED';END IF;
 IF jsonb_array_length(saved.exception_register)>0 AND(jsonb_typeof(material#>'{review,basis,disclosure}') IS DISTINCT FROM 'object' OR material#>'{review,basis,disclosure,exceptionIds}' IS DISTINCT FROM(SELECT jsonb_agg(e->'id' ORDER BY e->>'id') FROM jsonb_array_elements(saved.exception_register)e)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_DISCLOSURE_REQUIRED';END IF;
 IF(locked.period_id,locked.generation,locked.state,locked.created_by,locked.operation_id,locked.evidence_ref) IS DISTINCT FROM(saved.period_id,saved.locked_generation,'locked'::text,saved.created_by,saved.operation_id,'crest.period-close:'||saved.id::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_LOCK_EVIDENCE_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'profile','crest.period-closing.v1','businessId',business,'closingId',saved.id,'periodId',period.id,'scope',jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary),'previousGeneration',saved.expected_generation::text,'lockedGeneration',saved.locked_generation::text,'lockId',saved.lock_id,'kind',saved.kind,'sourceSnapshotSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'reportSha256',saved.report_sha256,'exceptionCount',jsonb_array_length(saved.exception_register)::text,'exceptionRegisterSha256',encode(sha256(convert_to(saved.exception_register::text,'UTF8')),'hex'),'reconciliationCount',jsonb_array_length(saved.reconciliation_ids)::text,'reconciliationIdsSha256',encode(sha256(convert_to(saved.reconciliation_ids::text,'UTF8')),'hex'),'sourceCoverageEvidence',saved.source_confirmation->'evidence','reason',saved.reason,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'actorId',saved.created_by,'recordedAt',to_char(saved.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'ownerDeclaredSourceCompleteness',true,'periodGenerationAdvanced',true,'originalEvidenceRetained',true,'postedHistoryChanged',false,'lockPerformed',true,'completeBooks',false);
 SELECT command_type,state,schema_version,result_schema_version,actor_id,created_by,recovery_epoch,origin,import_row_id,payload_hash,result,created_at,committed_at INTO STRICT op FROM crest_private.operations WHERE business_id=business AND operation_id=saved.operation_id;
 request:=jsonb_build_object('reference',jsonb_build_object('operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'closingId',saved.id),'periodId',saved.period_id,'expectedGeneration',saved.expected_generation::text,'sourceSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'confirmation',saved.source_confirmation);
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.recovery_epoch,op.origin) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,1,1,saved.created_by,saved.created_by,saved.recovery_epoch,'manual'::text) OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM result OR saved.created_at<op.created_at OR saved.created_at>op.committed_at
 OR op.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.period.close',1,business,saved.created_by,saved.recovery_epoch,request)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=saved.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.business_id=business AND a.operation_id=saved.operation_id AND a.entity_kind='accounting_period_closes' AND a.entity_id=saved.id AND a.action='close' AND a.entity_version=1 AND a.reason=saved.reason AND a.actor_id=saved.created_by AND a.created_by=saved.created_by AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',result))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_HISTORY_REQUIRED';END IF;
 RETURN result;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.period_closing_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_closing_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_period_closing() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.period_closing_receipt(NEW.business_id,NEW.id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_period_closing() FROM PUBLIC;
CREATE FUNCTION crest_private.verify_period_closing_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE closing uuid;
BEGIN
 SELECT c.id INTO closing FROM crest.accounting_period_closes c WHERE c.business_id=NEW.business_id AND c.lock_id=NEW.id;
 IF closing IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_EVIDENCE_REQUIRED';END IF;
 PERFORM crest_private.period_closing_receipt(NEW.business_id,closing);RETURN NULL;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_period_closing_lock() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_period_closing(),crest_private.verify_period_closing_lock() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER period_closing_verified AFTER INSERT ON crest.accounting_period_closes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_period_closing();
-- Existing historical locks are untouched. Trusted dump restore must load data
-- before post-data triggers, as in the existing independent recovery workflow.
CREATE CONSTRAINT TRIGGER period_closing_lock_verified AFTER INSERT ON crest.accounting_period_locks DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.state='locked') EXECUTE FUNCTION crest_private.verify_period_closing_lock();
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_evidence168.sql

-- BEGIN REVIEWED planning/proposals/period_close_policy168.sql SHA256 910218c07d90528baac0c6d92339f43cfc637daf5c85f3ab8e00598b62584106
-- Candidate168 database close policy. Fresh sources, never caller ready flags.
-- Install after the immutable source/evidence fragments. No normal runtime grant.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>170 OR to_regclass('crest.accounting_period_closes') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_POLICY_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_owner_match_resolved_v168(row_data jsonb,peers jsonb,ownership jsonb,starts_on date,through_on date,allow_alias boolean DEFAULT true) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $match$
DECLARE snapshot jsonb:=row_data->'snapshot';content jsonb:=row_data#>'{snapshot,receipt,content}';match jsonb:=row_data->'activeMatch';link jsonb:=row_data->'activeAlias';canonical jsonb:=row_data->'canonicalSnapshot';owned jsonb;peer jsonb;allocation_row jsonb;slice_row jsonb;scope_name text;positive boolean;covered numeric;cursor_at numeric;from_at numeric;end_at numeric;business_count integer;custody numeric:=0;funding numeric:=0;personal numeric:=0;left_total numeric;right_total numeric;
BEGIN
 IF content IS NULL OR content->>'providerStatus' IS DISTINCT FROM 'confirmed' OR snapshot->>'unknownAllocationCount' IS DISTINCT FROM '0' THEN RETURN false;END IF;
 SELECT count(*) INTO business_count FROM jsonb_array_elements(content->'allocations')x WHERE x->>'scope'='business';
 IF(content->>'externalOn')::date NOT BETWEEN starts_on AND through_on THEN
  SELECT x INTO owned FROM jsonb_array_elements(ownership->'rows')x WHERE x->>'envelopeId'=row_data->>'envelopeId';
  RETURN business_count=0 AND row_data->>'matchingState'='unmatched' AND link='null'::jsonb AND owned IS NOT NULL AND owned->>'channelId'=snapshot#>>'{channel,channelId}'
   AND owned#>>'{revisions,-1,id}'=snapshot#>>'{reference,revisionId}'
   AND NOT EXISTS(SELECT FROM jsonb_array_elements(owned->'revisions')v CROSS JOIN LATERAL jsonb_array_elements(v#>'{content,allocations}')a WHERE a->>'scope' IS DISTINCT FROM 'personal');
 END IF;
 IF link IS NOT NULL AND link<>'null'::jsonb THEN
  IF NOT allow_alias OR row_data->'aliasSourceLinked' IS DISTINCT FROM 'true'::jsonb OR match<>'null'::jsonb OR canonical IS NULL OR canonical='null'::jsonb
   OR link->>'aliasRevisionId' IS DISTINCT FROM snapshot#>>'{reference,revisionId}' OR link->>'canonicalRevisionId' IS DISTINCT FROM canonical#>>'{reference,revisionId}'
   OR snapshot->'reviewNeeded' IS DISTINCT FROM 'false'::jsonb OR canonical->'reviewNeeded' IS DISTINCT FROM 'false'::jsonb
   OR snapshot#>>'{channel,channelId}' IS DISTINCT FROM canonical#>>'{channel,channelId}'
   OR content->>'externalOn' IS DISTINCT FROM canonical#>>'{receipt,content,externalOn}' OR content->>'signedCents' IS DISTINCT FROM canonical#>>'{receipt,content,signedCents}'
   OR link#>>'{proof,externalOn}' IS DISTINCT FROM content->>'externalOn' OR link#>>'{proof,signedCents}' IS DISTINCT FROM content->>'signedCents' THEN RETURN false;END IF;
  FOREACH scope_name IN ARRAY ARRAY['business','personal'] LOOP
   SELECT coalesce(sum((a->>'signedCents')::numeric),0) INTO left_total FROM jsonb_array_elements(content->'allocations')a WHERE a->>'scope'=scope_name;
   SELECT coalesce(sum((a->>'signedCents')::numeric),0) INTO right_total FROM jsonb_array_elements(canonical#>'{receipt,content,allocations}')a WHERE a->>'scope'=scope_name;
   IF left_total<>right_total OR left_total IS DISTINCT FROM(link->'proof'->>CASE WHEN scope_name='business' THEN 'businessCents' ELSE 'excludedPersonalCents' END)::numeric THEN RETURN false;END IF;
   FOREACH positive IN ARRAY ARRAY[true,false] LOOP
    SELECT coalesce(sum(abs((a->>'signedCents')::numeric)),0) INTO left_total FROM jsonb_array_elements(content->'allocations')a WHERE a->>'scope'=scope_name AND((a->>'signedCents')::numeric>0)=positive;
    SELECT coalesce(sum(abs((a->>'signedCents')::numeric)),0) INTO right_total FROM jsonb_array_elements(canonical#>'{receipt,content,allocations}')a WHERE a->>'scope'=scope_name AND((a->>'signedCents')::numeric>0)=positive;
    IF left_total<>right_total THEN RETURN false;END IF;
   END LOOP;
  END LOOP;
  SELECT x INTO peer FROM jsonb_array_elements(peers)x WHERE x->>'envelopeId'=link->>'canonicalEnvelopeId';
  RETURN peer IS NOT NULL AND(peer->'activeAlias' IS NULL OR peer->'activeAlias'='null'::jsonb) AND crest_private.period_close_owner_match_resolved_v168(peer,peers,ownership,starts_on,through_on,false);
 END IF;
 IF row_data->>'matchingState' IN('source_changed','alias_changed','stale') THEN RETURN false;END IF;
 IF business_count=0 THEN RETURN true;END IF;
 IF row_data->>'matchingState' IS DISTINCT FROM 'active' OR match IS NULL OR match='null'::jsonb OR match->>'revisionId' IS DISTINCT FROM snapshot#>>'{reference,revisionId}' OR row_data->'correctionAffectedMatch' IS DISTINCT FROM 'false'::jsonb OR row_data->'aliasAffectedMatch' IS DISTINCT FROM 'false'::jsonb THEN RETURN false;END IF;
 FOR allocation_row IN SELECT x FROM jsonb_array_elements(content->'allocations')x LOOP
  IF allocation_row->>'scope'='personal' THEN personal:=personal+(allocation_row->>'signedCents')::numeric;CONTINUE;END IF;
  IF allocation_row->>'scope'<>'business' THEN RETURN false;END IF;
  cursor_at:=0;covered:=0;
  FOR slice_row IN SELECT x FROM jsonb_array_elements(match#>'{body,slices}')x WHERE x->>'allocationId'=allocation_row->>'id' ORDER BY(x->>'allocationOffsetCents')::numeric LOOP
   from_at:=(slice_row->>'allocationOffsetCents')::numeric;end_at:=from_at+(slice_row->>'cents')::numeric;
   IF from_at<cursor_at OR end_at>abs((allocation_row->>'signedCents')::numeric) OR(slice_row->>'cents')::numeric<=0 THEN RETURN false;END IF;
   cursor_at:=end_at;covered:=covered+(slice_row->>'cents')::numeric;
   IF slice_row->>'componentKind'='personal_funding' THEN funding:=funding+sign((allocation_row->>'signedCents')::numeric)*(slice_row->>'cents')::numeric;ELSE custody:=custody+sign((allocation_row->>'signedCents')::numeric)*(slice_row->>'cents')::numeric;END IF;
  END LOOP;
  IF covered<>abs((allocation_row->>'signedCents')::numeric) THEN RETURN false;END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(match#>'{body,slices}')s WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(content->'allocations')a WHERE a->>'id'=s->>'allocationId' AND a->>'scope'='business')) THEN RETURN false;END IF;
 RETURN (match#>>'{totals,businessCents}')::numeric=custody+funding AND(match#>>'{totals,custodyExternalCents}')::numeric=custody AND(match#>>'{totals,personalFundingExternalCents}')::numeric=funding AND(match#>>'{totals,excludedPersonalCents}')::numeric=personal;
END $match$;
REVOKE ALL ON FUNCTION crest_private.period_close_owner_match_resolved_v168(jsonb,jsonb,jsonb,date,date,boolean) FROM PUBLIC;
CREATE FUNCTION crest_private.period_close_source_policy_v168(wire jsonb,confirmation jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $policy$
DECLARE b jsonb:=wire->'snapshot';c jsonb:=b->'components';report jsonb:=b->'trialBalance';checks jsonb;blockers jsonb:='[]';exceptions jsonb:='[]';account_row jsonb;match_row jsonb;v jsonb;review jsonb;channel jsonb;statement jsonb;item jsonb;key text;required_from date;cursor_on date;closing_statement text;covered boolean;required boolean;active_channel boolean;group_name text;starts_on date;through_on date;row_number bigint;components text[]:=ARRAY['workflow','reconciliations','balances','physicalCounts','balanceReviews','outstanding','workDisclosures','costs','costReviews','costDuplicates','duplicateReviews','documentDuplicates','documentReviews','ownership','custodyReviews','ownerMatching','taxClassifications','suspense'];
BEGIN
 IF jsonb_typeof(b) IS DISTINCT FROM 'object' OR b->>'profile' IS DISTINCT FROM 'crest.period-close-source-snapshot.v1' OR b->>'baseSourceVersion' IS DISTINCT FROM '167' OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR NOT c?&components OR c-components<>'{}'::jsonb OR wire->>'sourceSha256' IS DISTINCT FROM encode(sha256(convert_to(b::text,'UTF8')),'hex') THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_snapshot_invalid'),'exceptions','[]'::jsonb);END IF;
 IF jsonb_typeof(c#>'{workflow,pendingDrafts}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{workflow,unbilledWork}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{reconciliations,accounts}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{reconciliations,statements}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{balances,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{physicalCounts,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{balanceReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{outstanding,statements}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{workDisclosures,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,expenseRevisions}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,billRevisions}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,postedExpenses}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,postedBills}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{duplicateReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{documentReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{ownership,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{custodyReviews,channels}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{custodyReviews,reviews}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{ownerMatching,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{taxClassifications,profiles}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{taxClassifications,costs,issues}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{suspense,rows}') IS DISTINCT FROM 'array' THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_inventory_missing'),'exceptions','[]'::jsonb);END IF;
 FOR key IN SELECT k FROM jsonb_object_keys(c)k LOOP
  v:=CASE WHEN key='outstanding' THEN c#>'{outstanding,reconciliations}' ELSE c->key END;
  IF v->>'businessId' IS DISTINCT FROM b->>'businessId' OR v->>'periodId' IS DISTINCT FROM b->>'periodId' OR v->>'periodGeneration' IS DISTINCT FROM b->>'periodGeneration' THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_scope_mismatch:'||key),'exceptions','[]'::jsonb);END IF;
 END LOOP;
 starts_on:=(b->>'startsOn')::date;through_on:=(b->>'throughOn')::date;
 checks:=jsonb_build_object('openings',b#>>'{opening,state}'='recorded' AND b#>>'{opening,receipt,cutoverOn}'<=b->>'startsOn' AND b#>>'{opening,receipt,timeZone}'=b->>'timeZone' AND(coalesce((b#>>'{setup,period,openingBoundary}')::boolean,false)=false OR b#>>'{opening,receipt,cutoverOn}'=b->>'startsOn') AND report#>'{coverage,openingBalancesIncluded}'='true'::jsonb AND report->>'coverageStart'<=b->>'startsOn',
 'receivables',report#>'{controls,receivablesTie}'='true'::jsonb,'customer_funds',report#>'{controls,customerFundsTie}'='true'::jsonb,'money_movements',report#>'{controls,moneyMovementsTie}'='true'::jsonb,'supplier_payables',report#>'{controls,supplierPayablesTie}'='true'::jsonb,
 'debt_and_other_liabilities',true,'tax_classification',true,'assets_and_prepaids',true,'cash_and_checks',true,'transit',true,'owner_custody',true,'reconciliations',true,'outstanding_items',true,
 'source_inventory',confirmation->'schemaVersion'='1'::jsonb AND confirmation->>'sourceSha256'=wire->>'sourceSha256' AND confirmation->'sourceInventoryConfirmed'='true'::jsonb);
 IF report->>'schemaVersion' IS DISTINCT FROM '15' OR report->>'businessId' IS DISTINCT FROM b->>'businessId' OR report->>'throughOn' IS DISTINCT FROM b->>'throughOn' OR NOT(report->'controls'?&ARRAY['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie']) OR EXISTS(SELECT FROM jsonb_each(report->'controls')x WHERE x.value IS DISTINCT FROM 'true'::jsonb) THEN blockers:=blockers||jsonb_build_array('ledger_or_source_controls');END IF;
 IF b->>'periodState' IS DISTINCT FROM 'open' THEN blockers:=blockers||jsonb_build_array('period_locked');END IF;
 FOR account_row IN SELECT x FROM jsonb_array_elements(c#>'{balances,rows}')x LOOP
  group_name:=CASE WHEN account_row->>'controlKind'='tax_payable' THEN 'tax_classification' WHEN account_row->>'controlKind' IN('cash','checks') THEN 'cash_and_checks' WHEN account_row->>'controlKind'='transfer_transit' THEN 'transit' WHEN account_row->>'controlKind'='owner_custody' THEN 'owner_custody' WHEN account_row->>'controlKind' IN('debt','due_owner') OR account_row->'controlKind'='null'::jsonb AND account_row->>'accountType'='liability' THEN 'debt_and_other_liabilities' ELSE 'assets_and_prepaids' END;
  IF account_row->>'requirement' IS DISTINCT FROM group_name OR account_row->>'sourceState' IS NULL OR account_row->>'sourceState' NOT IN('matched','kernel_verified') THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  IF group_name IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit') THEN
   SELECT x INTO review FROM jsonb_array_elements(c#>'{balanceReviews,rows}')x WHERE x->>'accountId'=account_row->>'accountId';
   IF review IS NULL OR(account_row->'evidenceRequired'='true'::jsonb OR review->'reviewOperationId'<>'null'::jsonb) AND NOT COALESCE(review->'sourceCurrent'='true'::jsonb AND review->>'decision'='verified' AND review->'verified'='true'::jsonb,false) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  ELSIF group_name='cash_and_checks' AND account_row->'evidenceRequired'='true'::jsonb THEN
   IF NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{physicalCounts,rows}')r WHERE r#>>'{receipt,accountId}'=account_row->>'accountId' AND r->'sourceCurrent'='true'::jsonb AND r#>>'{receipt,reviewState}'='review_ready' AND r#>>'{receipt,sourceSha256}'=c#>>'{balances,sourceSha256}' AND r#>>'{receipt,periodGeneration}'=b->>'periodGeneration' AND r#>>'{receipt,bookCents}'=account_row->>'bookCents' AND r#>>'{receipt,asOfOn}'=b->>'throughOn') THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  ELSIF group_name='owner_custody' THEN
   SELECT value INTO channel FROM jsonb_array_elements(c#>'{custodyReviews,channels}') WITH ORDINALITY WHERE value->>'accountId'=account_row->>'accountId' ORDER BY ordinality DESC LIMIT 1;
   IF channel IS NULL THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');CONTINUE;END IF;
   SELECT EXISTS(SELECT FROM(SELECT value,lead(value->>'effectiveFrom') OVER(ORDER BY ordinality) AS next_on FROM jsonb_array_elements(c#>'{custodyReviews,channels}') WITH ORDINALITY WHERE value->>'accountId'=account_row->>'accountId')x WHERE value->'active'='true'::jsonb AND(next_on IS NULL OR next_on>b->>'startsOn')) INTO active_channel;
   required:=account_row->'evidenceRequired'='true'::jsonb OR active_channel;
   IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o WHERE o->>'channelId'=channel->>'channelId' AND EXISTS(SELECT FROM jsonb_array_elements(o#>'{revisions,-1,content,allocations}')z WHERE z->>'scope'='unknown')) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
   IF required AND NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{custodyReviews,reviews}')r WHERE r->>'channelId'=channel->>'channelId' AND r->>'throughOn'=b->>'throughOn' AND r->'current'='true'::jsonb AND r->'coveringReviewVerified'='true'::jsonb AND r->'periodBoundaryReview'='true'::jsonb AND r->'boundaryTimeZoneMatches'='true'::jsonb AND r->'currentMatchingReviewed'='true'::jsonb AND r->'documentedAllocationCoverageVerified'='true'::jsonb AND r->'decisionCalculationVerified'='true'::jsonb AND r#>>'{evidenceMembership,state}'='verified' AND r->>'endBookCents'=account_row->>'bookCents' AND NOT EXISTS(SELECT FROM jsonb_each(r->'controls')q WHERE q.value IS DISTINCT FROM 'true'::jsonb)) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{custodyReviews,channels}')x WHERE x->>'channelId'=o->>'channelId')) OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{custodyReviews,channels}')x WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{balances,rows}')a WHERE a->>'controlKind'='owner_custody' AND a->>'accountId'=x->>'accountId')) THEN checks:=jsonb_set(checks,'{owner_custody}','false');END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{taxClassifications,profiles}')p WHERE p->>'treatment'='unresolved' OR p->'synthetic' IS DISTINCT FROM 'false'::jsonb OR p->>'scopeIssueCount'<>'0' OR p->>'exemptionIssueCount'<>'0') OR c#>'{taxClassifications,costs,issues}'<>'[]'::jsonb THEN checks:=jsonb_set(checks,'{tax_classification}','false');END IF;
 FOR match_row IN SELECT x FROM jsonb_array_elements(c#>'{ownerMatching,rows}')x LOOP
  IF NOT COALESCE(crest_private.period_close_owner_match_resolved_v168(match_row,c#>'{ownerMatching,rows}',c->'ownership',starts_on,through_on),false) THEN checks:=jsonb_set(checks,'{money_movements}','false');END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o CROSS JOIN LATERAL jsonb_array_elements(o#>'{revisions,-1,content,allocations}')a WHERE a->>'scope'='unknown') THEN blockers:=blockers||jsonb_build_array('ownership_unresolved');END IF;
 FOR account_row IN SELECT x FROM jsonb_array_elements(c#>'{reconciliations,accounts}')x LOOP
  cursor_on:=(account_row->>'requiredFrom')::date;covered:=false;closing_statement:=NULL;
  IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{reconciliations,statements}')x CROSS JOIN jsonb_array_elements(c#>'{reconciliations,statements}')y WHERE x->>'accountId'=account_row->>'accountId' AND y->>'accountId'=account_row->>'accountId' AND x#>>'{verification,state}'='current' AND y#>>'{verification,state}'='current' AND x->>'statementId'<y->>'statementId' AND x->>'startsOn'<=y->>'endsOn' AND y->>'startsOn'<=x->>'endsOn') THEN checks:=jsonb_set(checks,'{reconciliations}','false');checks:=jsonb_set(checks,'{outstanding_items}','false');CONTINUE;END IF;
  FOR statement IN SELECT x FROM jsonb_array_elements(c#>'{reconciliations,statements}')x WHERE x->>'accountId'=account_row->>'accountId' AND x#>>'{verification,state}'='current' ORDER BY x->>'startsOn',x->>'endsOn',x->>'statementId' LOOP
   IF(statement->>'endsOn')::date<cursor_on THEN CONTINUE;END IF;
   IF(statement->>'startsOn')::date>cursor_on THEN EXIT;END IF;
   IF(statement->>'endsOn')::date>=(account_row->>'requiredThrough')::date THEN covered:=true;IF statement->>'endsOn'=account_row->>'requiredThrough' THEN closing_statement:=statement->>'statementId';END IF;EXIT;END IF;
   cursor_on:=(statement->>'endsOn')::date+1;
  END LOOP;
  IF NOT covered OR closing_statement IS NULL THEN checks:=jsonb_set(checks,'{reconciliations}','false');END IF;
  IF NOT covered OR closing_statement IS NULL OR NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{outstanding,statements}')s WHERE s->>'statementId'=closing_statement AND s->'supported'='true'::jsonb) THEN checks:=jsonb_set(checks,'{outstanding_items}','false');END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{suspense,rows}')s WHERE jsonb_array_length(s->'lines')>0) THEN blockers:=blockers||jsonb_build_array('suspense_unresolved');END IF;
 IF c#>'{duplicateReviews,allCandidatesReviewed}' IS DISTINCT FROM 'true'::jsonb OR c#>'{documentReviews,allCandidatesReviewed}' IS DISTINCT FROM 'true'::jsonb THEN blockers:=blockers||jsonb_build_array('duplicate_candidates_unresolved');END IF;
 IF EXISTS(WITH expenses AS(SELECT DISTINCT ON(x->>'expenseId')x FROM jsonb_array_elements(c#>'{costs,expenseRevisions}')x ORDER BY x->>'expenseId',(x->>'revision')::bigint DESC),bills AS(SELECT DISTINCT ON(x->>'billId')x FROM jsonb_array_elements(c#>'{costs,billRevisions}')x ORDER BY x->>'billId',(x->>'revision')::bigint DESC),dates AS(
 SELECT x#>>'{payload,paidOn}' AS on_date FROM expenses WHERE x#>'{payload,voided}'='false'::jsonb
 UNION ALL SELECT x#>>'{payload,incurredOn}' FROM bills WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{costs,supplierCancellations}')z WHERE z->>'billId'=x->>'billId'))
 SELECT FROM dates WHERE on_date>b->>'throughOn' OR on_date<coalesce(c#>>'{costs,approvedCutover,cutoverOn}',CASE WHEN c#>'{costs,openingBoundary}'='true'::jsonb THEN b->>'startsOn' ELSE '0001-01-01' END)) THEN blockers:=blockers||jsonb_build_array('cost_boundary_unresolved');END IF;
 IF c#>'{workDisclosures,qualifiedDisclosuresComplete}' IS DISTINCT FROM 'true'::jsonb OR c#>'{costReviews,qualifiedDisclosuresComplete}' IS DISTINCT FROM 'true'::jsonb
 OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{workDisclosures,rows}')r WHERE r->'sourceCurrent' IS DISTINCT FROM 'true'::jsonb OR r->>'decision' IS DISTINCT FROM 'disclose_for_qualified_close' OR r->'disclosureApproved' IS DISTINCT FROM 'true'::jsonb)
 OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{costReviews,rows}')r WHERE r->'sourceCurrent' IS DISTINCT FROM 'true'::jsonb OR r->>'decision' IS DISTINCT FROM 'disclose_for_qualified_close' OR r->'disclosureApproved' IS DISTINCT FROM 'true'::jsonb)
 THEN blockers:=blockers||jsonb_build_array('required_disclosures_missing');END IF;
 FOR item IN SELECT x FROM jsonb_array_elements(c#>'{workflow,pendingDrafts}')x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'draftRevisionId','kind','pending_draft','sourceSha256',c#>'{workflow,sourceSha256}'));END LOOP;
 FOR item IN SELECT x FROM jsonb_array_elements(c#>'{workflow,unbilledWork}')x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'outcomeId','kind','unbilled_work','sourceSha256',c#>'{workflow,sourceSha256}'));END LOOP;
 FOR item IN SELECT x->'item' FROM jsonb_array_elements(crest_private.close_cost_pending_items(c->'costs'))x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'operationId','kind','pending_draft','sourceSha256',c#>'{costs,sourceSha256}'));END LOOP;
 IF jsonb_array_length(exceptions)<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(exceptions)x) THEN blockers:=blockers||jsonb_build_array('exception_identity_conflict');END IF;
 FOR key IN SELECT k FROM jsonb_object_keys(checks)k ORDER BY k LOOP IF checks->key IS DISTINCT FROM 'true'::jsonb THEN blockers:=blockers||jsonb_build_array('control:'||key);END IF;END LOOP;
 RETURN jsonb_build_object('profile','crest.period-close-source-policy.v1','ready',jsonb_array_length(blockers)=0,'checks',checks,'blockers',blockers,'exceptions',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'id'),'[]'::jsonb) FROM jsonb_array_elements(exceptions)x));
END $policy$;
REVOKE ALL ON FUNCTION crest_private.period_close_source_policy_v168(jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_owner_match_resolved_v168(jsonb,jsonb,jsonb,date,date,boolean),crest_private.period_close_source_policy_v168(jsonb,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_policy168.sql

-- BEGIN REVIEWED planning/proposals/period_close_command168.sql SHA256 8cd67e6cb57059c6e844f1b1304d974b5baaa510722fdf98781b0e79d437cfe3
-- Candidate168 atomic close command. No normal runtime grant.
-- Source-policy and positive close acceptance remain required before adoption.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>170 OR to_regprocedure('crest_private.period_close_source_policy_v168(jsonb,jsonb)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_COMMAND_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY period_closing_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.period.close' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_closing_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.period.close' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_closing_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.period.close' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.period.close' AND state='committed' AND result_schema_version=1 AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_closing_lock_append ON crest.accounting_period_locks FOR INSERT TO crest_finance_account_owner WITH CHECK(state='locked' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=accounting_period_locks.business_id AND o.operation_id=accounting_period_locks.operation_id AND o.actor_id=accounting_period_locks.created_by AND o.command_type='finance.period.close' AND o.state='pending'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_closing_receipt_body_v168(saved crest.accounting_period_closes,period crest.accounting_periods) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO, YMD' AS $body$
 SELECT jsonb_build_object('schemaVersion',1,'profile','crest.period-closing.v1','businessId',saved.business_id,'closingId',saved.id,'periodId',period.id,'scope',jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary),'previousGeneration',saved.expected_generation::text,'lockedGeneration',saved.locked_generation::text,'lockId',saved.lock_id,'kind',saved.kind,'sourceSnapshotSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'reportSha256',saved.report_sha256,'exceptionCount',jsonb_array_length(saved.exception_register)::text,'exceptionRegisterSha256',encode(sha256(convert_to(saved.exception_register::text,'UTF8')),'hex'),'reconciliationCount',jsonb_array_length(saved.reconciliation_ids)::text,'reconciliationIdsSha256',encode(sha256(convert_to(saved.reconciliation_ids::text,'UTF8')),'hex'),'sourceCoverageEvidence',saved.source_confirmation->'evidence','reason',saved.reason,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'actorId',saved.created_by,'recordedAt',to_char(saved.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'ownerDeclaredSourceCompleteness',true,'periodGenerationAdvanced',true,'originalEvidenceRetained',true,'postedHistoryChanged',false,'lockPerformed',true,'completeBooks',false)
$body$;
REVOKE ALL ON FUNCTION crest_private.period_closing_receipt_body_v168(crest.accounting_period_closes,crest.accounting_periods) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_closing_receipt_body_v168(crest.accounting_period_closes,crest.accounting_periods) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.close_fictional_accounting_period_v168(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,body jsonb,plan_material jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $close$
DECLARE ref jsonb;confirmation jsonb;evidence jsonb;operation uuid;closing uuid;expected bigint;digest text;old crest_private.operations;period crest.accounting_periods;generation bigint;wire jsonb;policy jsonb;plan_exceptions jsonb;reconciliations jsonb;new_lock uuid:=gen_random_uuid();claimed uuid;saved crest.accounting_period_closes;receipt jsonb;field text;kind_name text;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation'] OR body-ARRAY['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation']<>'{}'::jsonb OR octet_length(body::text)>16384 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 ref:=body->'reference';confirmation:=body->'confirmation';evidence:=confirmation->'evidence';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','closingId'] OR ref-ARRAY['operationId','recoveryEpoch','closingId']<>'{}'::jsonb OR EXISTS(SELECT FROM jsonb_each(ref)x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT x.value) FROM jsonb_each(ref)x)<>3
 OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR body->>'periodId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR jsonb_typeof(body->'expectedGeneration') IS DISTINCT FROM 'string' OR body->>'expectedGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'expectedGeneration')::numeric>=9223372036854775807 OR(body->>'expectedGeneration')::numeric%2<>0
 OR jsonb_typeof(confirmation) IS DISTINCT FROM 'object' OR NOT confirmation?&ARRAY['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason'] OR confirmation-ARRAY['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason']<>'{}'::jsonb
 OR confirmation->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR confirmation->'sourceInventoryConfirmed' IS DISTINCT FROM 'true'::jsonb OR confirmation->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 200 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(confirmation->'reason') IS DISTINCT FROM 'string' OR char_length(confirmation->>'reason') NOT BETWEEN 1 AND 1000 OR confirmation->>'reason'<>btrim(confirmation->>'reason') OR confirmation->>'reason'~'[[:cntrl:]]' OR epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['sourceSha256','planSha256'] LOOP IF jsonb_typeof(body->field) IS DISTINCT FROM 'string' OR body->>field!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;END LOOP;
 IF jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(plan_material) IS DISTINCT FROM 'object' OR octet_length(plan_material::text)>7340032 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 operation:=(ref->>'operationId')::uuid;closing:=(ref->>'closingId')::uuid;expected:=(body->>'expectedGeneration')::bigint;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.close',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO old FROM crest_private.operations WHERE business_id=business AND operation_id=operation;
 IF FOUND THEN IF(old.command_type,old.state,old.recovery_epoch,old.payload_hash) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.period_closing_receipt(business,closing));END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=(body->>'periodId')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id;
 IF generation<>expected OR generation%2<>0 THEN RETURN jsonb_build_object('state','conflict','reason','generation');END IF;
 wire:=crest_commands.read_fictional_period_close_sources_v168($1,$2,$3,$4,$5,$6,$7,$8,period.id,expected);
 IF wire->>'sourceSha256'<>body->>'sourceSha256' THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 policy:=crest_private.period_close_source_policy_v168(wire,confirmation);
 IF policy->'ready' IS DISTINCT FROM 'true'::jsonb THEN RETURN jsonb_build_object('state','blocked','blockers',policy->'blockers');END IF;
 IF plan_material->>'profile' IS DISTINCT FROM 'crest.period-closing-plan.v1' OR plan_material->>'businessId' IS DISTINCT FROM business::text OR plan_material->>'periodId' IS DISTINCT FROM period.id::text OR plan_material->>'expectedGeneration' IS DISTINCT FROM expected::text OR plan_material->>'sourceSnapshotSha256' IS DISTINCT FROM wire->>'sourceSha256' OR plan_material->'confirmation' IS DISTINCT FROM confirmation OR plan_material->>'state' IS DISTINCT FROM 'ready'
 OR encode(sha256(convert_to(plan_material::text,'UTF8')),'hex')<>body->>'planSha256' OR plan_material#>'{review,basis,report}' IS DISTINCT FROM wire#>'{snapshot,trialBalance}'
 THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',e->'id','kind',e->'kind','sourceSha256',e#>'{evidence,sha256}') ORDER BY e->>'id'),'[]'::jsonb) INTO plan_exceptions FROM jsonb_array_elements(plan_material#>'{review,basis,exceptions}')e;
 IF plan_exceptions IS DISTINCT FROM policy->'exceptions' THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 kind_name:=CASE WHEN jsonb_array_length(policy->'exceptions')=0 THEN 'clean' ELSE 'qualified' END;
 IF plan_material->>'kind' IS DISTINCT FROM kind_name THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(id) ORDER BY id),'[]'::jsonb) INTO reconciliations FROM(SELECT DISTINCT s#>>'{verification,receipt,reconciliationId}' AS id FROM jsonb_array_elements(wire#>'{snapshot,components,reconciliations,statements}')s WHERE s#>>'{verification,state}'='current')r;
 IF octet_length(wire::text)+octet_length(plan_material::text)+octet_length((wire#>'{snapshot,trialBalance}')::text)+octet_length((plan_material#>'{review,basis,exceptions}')::text)+octet_length(reconciliations::text)>12517376 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSING_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.period.close',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest.accounting_period_closes(id,business_id,period_id,lock_id,expected_generation,kind,source_snapshot,source_snapshot_sha256,plan_material,plan_sha256,report_original,report_sha256,reconciliation_ids,exception_register,source_confirmation,reason,operation_id,recovery_epoch,created_by)
 VALUES(closing,business,period.id,new_lock,expected,kind_name,wire,wire->>'sourceSha256',plan_material,body->>'planSha256',wire#>'{snapshot,trialBalance}',encode(sha256(convert_to((wire#>'{snapshot,trialBalance}')::text,'UTF8')),'hex'),reconciliations,plan_material#>'{review,basis,exceptions}',confirmation,confirmation->>'reason',operation,epoch,actor) RETURNING * INTO saved;
 INSERT INTO crest.accounting_period_locks(id,business_id,period_id,generation,state,evidence_ref,created_by,operation_id) VALUES(new_lock,business,period.id,expected+1,'locked','crest.period-close:'||closing::text,actor,operation);
 receipt:=crest_private.period_closing_receipt_body_v168(saved,period);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'accounting_period_closes',closing,1,'close',saved.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $close$;
REVOKE ALL ON FUNCTION crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END REVIEWED planning/proposals/period_close_command168.sql

-- BEGIN REVIEWED planning/proposals/period_close_lookup168.sql SHA256 9679e0d230e6596a756de03b41f07c9c77c758a13b81131378cee8ab23da2729
-- Candidate168 close save fence and original-result lookup; no runtime grants.
RESET ROLE;
DO $base$ BEGIN
 IF to_regprocedure('crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_COMMAND_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_period_closing_save_v168(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
 SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true)
$fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_period_closing_save_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_period_closing_v168(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,original_operation uuid,original_closing uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;result jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_closing IS NULL OR original_operation IN(original_epoch,original_closing) OR original_epoch=original_closing THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=business AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=business AND active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF(saved.command_type,saved.state,saved.recovery_epoch) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,original_epoch) OR saved.result->>'closingId' IS DISTINCT FROM original_closing::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 result:=crest_private.period_closing_receipt(business,original_closing);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('state','committed','receipt',result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_period_closing_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END REVIEWED planning/proposals/period_close_lookup168.sql

-- BEGIN REVIEWED planning/proposals/period_close_custody_math168.sql SHA256 ada9df1a2a80b315b941b24966b0790084f8a1076d63f039228383752224ad90
-- Candidate168 custody bridge arithmetic. This pure helper is not close authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_custody_object_v168(value jsonb,keys text[]) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $object$
 SELECT coalesce(jsonb_typeof(value)='object' AND value?&keys AND value-keys='{}'::jsonb,false)
$object$;
CREATE FUNCTION crest_private.period_close_custody_evidence_v168(value jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $evidence$
 SELECT crest_private.period_close_custody_object_v168(value,ARRAY['reference','sha256']) AND jsonb_typeof(value->'reference')='string' AND char_length(value->>'reference') BETWEEN 1 AND 1000 AND value->>'reference'=btrim(value->>'reference') AND value->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(value->'sha256')='string' AND value->>'sha256'~'^[a-f0-9]{64}$'
$evidence$;
CREATE FUNCTION crest_private.period_close_custody_math_v168(value jsonb,include_start boolean DEFAULT false,allow_empty_window boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $math$
DECLARE field text;row_data jsonb;part jsonb;ext jsonb;attest jsonb;start_stock jsonb;end_stock jsonb;from_on date;through_on date;book_on date;external_on date;expected_on date;amount numeric;magnitude numeric;direction numeric;offset_at numeric;size numeric;cursor_at numeric;start_at numeric;end_at numeric;book_change numeric:=0;external_change numeric:=0;noncash_change numeric:=0;outstanding_start numeric:=0;outstanding_end numeric:=0;actual_change numeric;bridge numeric;slice_count integer:=0;ids text[]:='{}';exception_ids text[]:='{}';ranges jsonb:='[]';timing jsonb:='[]';controls jsonb;
BEGIN
 IF include_start IS NULL OR allow_empty_window IS NULL OR NOT crest_private.period_close_custody_object_v168(value,ARRAY['schemaVersion','businessId','ownerId','channelId','accountId','fromExclusiveOn','throughOn','financeSequence','evidenceSequence','matchingSequence','sourceInventorySha256','opening','start','end','attestation','movements','exceptions']) OR value->'schemaVersion' IS DISTINCT FROM '1'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['businessId','ownerId','channelId','accountId'] LOOP
  IF jsonb_typeof(value->field) IS DISTINCT FROM 'string' OR value->>field!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 END LOOP;
 FOREACH field IN ARRAY ARRAY['fromExclusiveOn','throughOn'] LOOP
  IF jsonb_typeof(value->field) IS DISTINCT FROM 'string' OR value->>field!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(value->>field)::date::text<>value->>field THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 END LOOP;
 from_on:=(value->>'fromExclusiveOn')::date;through_on:=(value->>'throughOn')::date;
 IF from_on>through_on OR from_on=through_on AND NOT(include_start OR allow_empty_window) OR jsonb_typeof(value->'sourceInventorySha256') IS DISTINCT FROM 'string' OR value->>'sourceInventorySha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['financeSequence','evidenceSequence','matchingSequence'] LOOP
  IF jsonb_typeof(value->field) IS DISTINCT FROM 'string' OR value->>field!~'^(0|[1-9][0-9]{0,18})$' OR(value->>field)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 END LOOP;
 row_data:=value->'opening';
 IF NOT crest_private.period_close_custody_object_v168(row_data,ARRAY['kind','id','sourceSha256']) OR row_data->>'kind' NOT IN('approved_opening','prior_interval_review') OR row_data->>'id'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR row_data->>'sourceSha256'!~'^[a-f0-9]{64}$' OR EXISTS(SELECT FROM jsonb_each(row_data)x WHERE jsonb_typeof(x.value)<>'string') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 start_stock:=value->'start';end_stock:=value->'end';
 FOREACH field IN ARRAY ARRAY['start','end'] LOOP
  row_data:=value->field;
  IF NOT crest_private.period_close_custody_object_v168(row_data,ARRAY['bookCents','remainingLotCents','controlBalanceCents']) OR EXISTS(SELECT FROM jsonb_each(row_data)x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^(0|[1-9][0-9]{0,79})$') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 END LOOP;
 attest:=value->'attestation';
 IF NOT crest_private.period_close_custody_object_v168(attest,ARRAY['scope','reviewed','evidence','reason']) OR attest->>'scope' IS DISTINCT FROM 'crest_business_activity' OR jsonb_typeof(attest->'reviewed') IS DISTINCT FROM 'boolean' OR crest_private.period_close_custody_evidence_v168(attest->'evidence') IS DISTINCT FROM true OR jsonb_typeof(attest->'reason') IS DISTINCT FROM 'string' OR char_length(attest->>'reason') NOT BETWEEN 1 AND 1000 OR attest->>'reason'<>btrim(attest->>'reason') OR attest->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 IF jsonb_typeof(value->'movements') IS DISTINCT FROM 'array' OR jsonb_array_length(value->'movements')>10000 OR jsonb_typeof(value->'exceptions') IS DISTINCT FROM 'array' OR jsonb_array_length(value->'exceptions')>1000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
 FOR row_data IN SELECT x FROM jsonb_array_elements(value->'exceptions')x LOOP
  IF NOT crest_private.period_close_custody_object_v168(row_data,ARRAY['id','reason','evidence']) OR jsonb_typeof(row_data->'id') IS DISTINCT FROM 'string' OR row_data->>'id'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR row_data->>'id'=ANY(exception_ids) OR jsonb_typeof(row_data->'reason') IS DISTINCT FROM 'string' OR char_length(row_data->>'reason') NOT BETWEEN 1 AND 1000 OR row_data->>'reason'<>btrim(row_data->>'reason') OR row_data->>'reason'~'[[:cntrl:]]' OR crest_private.period_close_custody_evidence_v168(row_data->'evidence') IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
  exception_ids:=array_append(exception_ids,row_data->>'id');
 END LOOP;
 FOR row_data IN SELECT x FROM jsonb_array_elements(value->'movements')x LOOP
  IF NOT crest_private.period_close_custody_object_v168(row_data,ARRAY['id','kind','eventId','sourceSha256','effectiveOn','signedCents','flow','evidence','settlements']) OR jsonb_typeof(row_data->'kind') IS DISTINCT FROM 'string' OR row_data->>'kind' NOT IN('custody_movement','receipt_gross','receipt_fee','noncash') OR jsonb_typeof(row_data->'flow') IS DISTINCT FROM 'string' OR row_data->>'flow' NOT IN('external','noncash') OR(row_data->>'kind'='noncash') IS DISTINCT FROM(row_data->>'flow'='noncash') OR crest_private.period_close_custody_evidence_v168(row_data->'evidence') IS DISTINCT FROM true OR jsonb_typeof(row_data->'settlements') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
  FOREACH field IN ARRAY ARRAY['id','eventId'] LOOP
   IF jsonb_typeof(row_data->field) IS DISTINCT FROM 'string' OR row_data->>field!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
  END LOOP;
  IF row_data->>'id'=ANY(ids) OR jsonb_typeof(row_data->'sourceSha256') IS DISTINCT FROM 'string' OR row_data->>'sourceSha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(row_data->'effectiveOn') IS DISTINCT FROM 'string' OR row_data->>'effectiveOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(row_data->>'effectiveOn')::date::text<>row_data->>'effectiveOn' OR jsonb_typeof(row_data->'signedCents') IS DISTINCT FROM 'string' OR row_data->>'signedCents'!~'^-?[1-9][0-9]{0,18}$' OR abs((row_data->>'signedCents')::numeric)>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
  ids:=array_append(ids,row_data->>'id');book_on:=(row_data->>'effectiveOn')::date;amount:=(row_data->>'signedCents')::numeric;magnitude:=abs(amount);direction:=sign(amount);cursor_at:=0;
  IF row_data->>'kind'='receipt_gross' AND amount<0 OR row_data->>'kind'='receipt_fee' AND amount>0 OR row_data->>'flow'='noncash' AND(jsonb_array_length(row_data->'settlements')<>0 OR book_on>through_on) OR row_data->>'flow'='external' AND jsonb_array_length(row_data->'settlements')=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
  IF book_on<=through_on AND(CASE WHEN include_start THEN book_on>=from_on ELSE book_on>from_on END) THEN book_change:=book_change+amount;IF row_data->>'flow'='noncash' THEN noncash_change:=noncash_change+amount;END IF;END IF;
  FOR part IN SELECT x FROM jsonb_array_elements(row_data->'settlements')x ORDER BY(x->>'offsetCents')::numeric LOOP
   slice_count:=slice_count+1;
   IF slice_count>20000 OR NOT crest_private.period_close_custody_object_v168(part,ARRAY['offsetCents','cents','external','expectedClearOn','evidence']) OR jsonb_typeof(part->'offsetCents') IS DISTINCT FROM 'string' OR part->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$' OR jsonb_typeof(part->'cents') IS DISTINCT FROM 'string' OR part->>'cents'!~'^[1-9][0-9]{0,18}$' OR(part->>'cents')::numeric>9223372036854775807 OR crest_private.period_close_custody_evidence_v168(part->'evidence') IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
   offset_at:=(part->>'offsetCents')::numeric;size:=(part->>'cents')::numeric;
   IF offset_at<>cursor_at OR offset_at+size>magnitude THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_RANGE_REQUIRED';END IF;cursor_at:=offset_at+size;external_on:=NULL;ext:=part->'external';
   IF ext<>'null'::jsonb THEN
    IF NOT crest_private.period_close_custody_object_v168(ext,ARRAY['envelopeId','revisionId','allocationId','allocationOffsetCents','externalOn','providerStatus']) OR ext->>'providerStatus' IS DISTINCT FROM 'confirmed' OR jsonb_typeof(ext->'allocationOffsetCents') IS DISTINCT FROM 'string' OR ext->>'allocationOffsetCents'!~'^(0|[1-9][0-9]{0,18})$' OR(ext->>'allocationOffsetCents')::numeric+size>9223372036854775807 OR jsonb_typeof(ext->'externalOn') IS DISTINCT FROM 'string' OR ext->>'externalOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(ext->>'externalOn')::date::text<>ext->>'externalOn' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
    FOREACH field IN ARRAY ARRAY['envelopeId','revisionId','allocationId'] LOOP IF jsonb_typeof(ext->field) IS DISTINCT FROM 'string' OR ext->>field!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;END LOOP;
    external_on:=(ext->>'externalOn')::date;
    ranges:=ranges||jsonb_build_array(jsonb_build_object('envelope',ext->>'envelopeId','allocation',ext->>'allocationId','revision',ext->>'revisionId','on',external_on,'direction',direction,'from',(ext->>'allocationOffsetCents')::numeric,'through',(ext->>'allocationOffsetCents')::numeric+size));
   END IF;
   IF part->'expectedClearOn'<>'null'::jsonb AND(jsonb_typeof(part->'expectedClearOn') IS DISTINCT FROM 'string' OR part->>'expectedClearOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(part->>'expectedClearOn')::date::text<>part->>'expectedClearOn') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_INPUT_REQUIRED';END IF;
   expected_on:=(part->>'expectedClearOn')::date;
   start_at:=direction*size*((CASE WHEN CASE WHEN include_start THEN book_on<from_on ELSE book_on<=from_on END THEN 1 ELSE 0 END)-(CASE WHEN external_on IS NOT NULL AND CASE WHEN include_start THEN external_on<from_on ELSE external_on<=from_on END THEN 1 ELSE 0 END));
   end_at:=direction*size*((CASE WHEN book_on<=through_on THEN 1 ELSE 0 END)-(CASE WHEN external_on<=through_on THEN 1 ELSE 0 END));
   IF end_at=0 AND expected_on IS NOT NULL OR end_at<>0 AND(expected_on IS NULL OR expected_on<=through_on) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_TIMING_REQUIRED';END IF;
   IF external_on<=through_on AND(CASE WHEN include_start THEN external_on>=from_on ELSE external_on>from_on END) THEN external_change:=external_change+direction*size;END IF;
   outstanding_start:=outstanding_start+start_at;outstanding_end:=outstanding_end+end_at;
   IF start_at<>0 OR end_at<>0 THEN timing:=timing||jsonb_build_array(jsonb_build_object('movementId',row_data->>'id','offsetCents',part->>'offsetCents','cents',part->>'cents','atStartCents',start_at::text,'atEndCents',end_at::text,'expectedClearOn',expected_on));END IF;
  END LOOP;
  IF row_data->>'flow'='external' AND(cursor_at<>magnitude OR book_on>through_on AND NOT EXISTS(SELECT FROM jsonb_array_elements(row_data->'settlements')x WHERE(x#>>'{external,externalOn}')::date<=through_on)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_RANGE_REQUIRED';END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(value->'movements')x GROUP BY x->>'eventId' HAVING count(*) FILTER(WHERE x->>'kind' IN('receipt_gross','receipt_fee'))>0 AND(count(*) FILTER(WHERE x->>'kind'='receipt_gross')<>1 OR count(*) FILTER(WHERE x->>'kind'='receipt_fee')=0 OR count(*)<>count(*) FILTER(WHERE x->>'kind' IN('receipt_gross','receipt_fee')) OR count(DISTINCT x->>'effectiveOn')<>1 OR sum((x->>'signedCents')::numeric)<0)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_RECEIPT_REQUIRED';END IF;
 IF EXISTS(SELECT FROM(SELECT x,lag((x->>'through')::numeric) OVER(PARTITION BY x->>'envelope',x->>'allocation' ORDER BY(x->>'from')::numeric) AS previous,first_value(jsonb_build_array(x->'revision',x->'on',x->'direction')) OVER(PARTITION BY x->>'envelope',x->>'allocation' ORDER BY(x->>'from')::numeric) AS binding FROM jsonb_array_elements(ranges)x)q WHERE(q.x->>'from')::numeric<q.previous OR jsonb_build_array(q.x->'revision',q.x->'on',q.x->'direction')<>q.binding) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_MATH_ALLOCATION_REQUIRED';END IF;
 actual_change:=(end_stock->>'bookCents')::numeric-(start_stock->>'bookCents')::numeric;bridge:=external_change+noncash_change+outstanding_end-outstanding_start;
 controls:=jsonb_build_object('startLotsAndControlTie',start_stock->'bookCents'=start_stock->'remainingLotCents' AND start_stock->'bookCents'=start_stock->'controlBalanceCents','endLotsAndControlTie',end_stock->'bookCents'=end_stock->'remainingLotCents' AND end_stock->'bookCents'=end_stock->'controlBalanceCents','bookMovementChangeTies',actual_change=book_change,'custodyBridgeTies',actual_change=bridge,'ownerReviewedActivity',attest->'reviewed','noRecordedExceptions',jsonb_array_length(value->'exceptions')=0);
 RETURN jsonb_build_object('controls',controls,'totals',jsonb_build_object('bookChangeCents',actual_change::text,'suppliedMovementChangeCents',book_change::text,'externalCustodyCents',external_change::text,'noncashCents',noncash_change::text,'outstandingStartCents',outstanding_start::text,'outstandingEndCents',outstanding_end::text,'bridgeCents',bridge::text,'differenceCents',(actual_change-bridge)::text),'timing',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'movementId',(x->>'offsetCents')::numeric),'[]'::jsonb) FROM jsonb_array_elements(timing)x),'suppliedArithmeticVerified',NOT EXISTS(SELECT FROM jsonb_each(controls)x WHERE x.value IS DISTINCT FROM 'true'::jsonb),'sourceCompletenessVerified',false,'externalCoverageVerified',false,'closeAuthorized',false);
END $math$;
REVOKE ALL ON FUNCTION crest_private.period_close_custody_object_v168(jsonb,text[]),crest_private.period_close_custody_evidence_v168(jsonb),crest_private.period_close_custody_math_v168(jsonb,boolean,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_math_v168(jsonb,boolean,boolean) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_custody_math168.sql

-- BEGIN REVIEWED planning/proposals/period_close_custody_math_access168.sql SHA256 e262999d8898fe3b49959f23f593a77b400dfde9f2cc7013381d1227095c476c
-- Pure nested helper calls run as the accounting owner, not an administrator.
-- No normal runtime role receives EXECUTE.
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_object_v168(jsonb,text[]),crest_private.period_close_custody_evidence_v168(jsonb) TO crest_finance_account_owner;
RESET ROLE;

-- END REVIEWED planning/proposals/period_close_custody_math_access168.sql

-- BEGIN REVIEWED planning/proposals/period_close_custody_components168.sql SHA256 43595fee3c11f807ff80bfa63153a016e4a1db235c170b8c4e3fc3207c5d1b70
-- Candidate168 original custody source decomposition. No approval/close authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_custody_components_v168(source jsonb,canonical_envelopes jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $components$
DECLARE row_data jsonb;fee jsonb;cash jsonb;funding jsonb;original jsonb;opening jsonb:=source->'openingBasis';components jsonb:='[]';replaced text[]:='{}';used_ids text[]:='{}';fee_ids text[]:='{}';payment_ids text[]:='{}';event_ids text[]:='{}';funding_ids text[]:='{}';funding_events text[]:='{}';field text;net_matched boolean;gross_matched boolean;attributed numeric;cursor_at numeric;offset_at numeric;amount numeric;cash_count integer;opening_count integer:=0;
BEGIN
 IF source->>'schemaVersion' NOT IN('4','5') OR jsonb_typeof(source->'schemaVersion') IS DISTINCT FROM 'number' OR source->'registeredCustodySourcesVerified' IS DISTINCT FROM 'true'::jsonb OR source->'fundingBridgeVerified' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(source->'movements') IS DISTINCT FROM 'array' OR source->'retainedMovementCount' IS DISTINCT FROM to_jsonb(jsonb_array_length(source->'movements')) OR jsonb_typeof(source->'fundingBridge') IS DISTINCT FROM 'array' OR jsonb_typeof(source->'fundingSplits') IS DISTINCT FROM 'array' OR jsonb_array_length(source->'fundingBridge')<>jsonb_array_length(source->'fundingSplits') OR jsonb_typeof(source->'embeddedReceipts') IS DISTINCT FROM 'array' OR jsonb_typeof(canonical_envelopes) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_SOURCE_REQUIRED';END IF;
 IF NOT crest_private.period_close_custody_object_v168(opening,ARRAY['kind','id','approvalId','eventId','on','accountId','channelId','ownerId','sourceSha256','planSha256','reviewState']) OR opening->>'kind' IS DISTINCT FROM 'approved_opening' OR opening->>'reviewState' NOT IN('verified','verified_zero') OR(opening->'accountId',opening->'channelId',opening->'ownerId') IS DISTINCT FROM(source->'accountId',source->'channelId',source->'ownerId') OR(opening->>'on')::date>(source->>'fromExclusiveOn')::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_OPENING_REQUIRED';END IF;
 FOR row_data IN SELECT x FROM jsonb_array_elements(source->'movements')x LOOP
  IF NOT crest_private.period_close_custody_object_v168(row_data,ARRAY['id','eventId','channelVersionId','ownerId','accountId','effectiveOn','financeSequence','template','direction','cause','flow','cents','evidenceId','sourceSha256']) OR(row_data->'ownerId',row_data->'accountId') IS DISTINCT FROM(source->'ownerId',source->'accountId') OR jsonb_typeof(row_data->'id') IS DISTINCT FROM 'string' OR row_data->>'id'=ANY(used_ids) OR row_data->>'direction' NOT IN('increase','decrease') OR jsonb_typeof(row_data->'direction') IS DISTINCT FROM 'string' OR jsonb_typeof(row_data->'cents') IS DISTINCT FROM 'string' OR row_data->>'cents'!~'^[1-9][0-9]{0,18}$' OR(row_data->>'cents')::numeric>9223372036854775807 OR(row_data->>'financeSequence')::numeric>(source->>'financeSequence')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_MOVEMENT_REQUIRED';END IF;
  used_ids:=array_append(used_ids,row_data->>'id');
 END LOOP;
 FOR funding IN SELECT x FROM jsonb_array_elements(source->'fundingBridge')x LOOP
  IF NOT crest_private.period_close_custody_object_v168(funding,ARRAY['id','eventId','sourceId','sourceKind','effectiveOn','sourceTotalCents','custodyCents','personalCents','personalKind','sourceSha256']) OR funding->>'id'=ANY(funding_ids) OR funding->>'eventId'=ANY(funding_events) OR funding->>'sourceKind' NOT IN('expense','fee') OR funding->>'personalKind' NOT IN('contribution','reimbursement_due') OR(funding->>'custodyCents')::numeric<0 OR(funding->>'personalCents')::numeric<=0 OR(funding->>'sourceTotalCents')::numeric<>(funding->>'custodyCents')::numeric+(funding->>'personalCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_FUNDING_REQUIRED';END IF;
  funding_ids:=array_append(funding_ids,funding->>'id');funding_events:=array_append(funding_events,funding->>'eventId');
  SELECT x INTO original FROM jsonb_array_elements(source->'fundingSplits')x WHERE x->'id'=funding->'id';
  IF NOT crest_private.period_close_custody_object_v168(original,ARRAY['id','eventId','ownerId','custodyCents','personalCents','personalKind','expenseId','feeId']) OR(original->'eventId',original->'ownerId',original->'custodyCents',original->'personalCents',original->'personalKind') IS DISTINCT FROM(funding->'eventId',source->'ownerId',funding->'custodyCents',funding->'personalCents',funding->'personalKind') OR(CASE WHEN funding->>'sourceKind'='expense' THEN original->'expenseId' IS DISTINCT FROM funding->'sourceId' OR original->'feeId' IS DISTINCT FROM 'null'::jsonb ELSE original->'feeId' IS DISTINCT FROM funding->'sourceId' OR original->'expenseId' IS DISTINCT FROM 'null'::jsonb END) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_FUNDING_REQUIRED';END IF;
  SELECT count(*) INTO cash_count FROM jsonb_array_elements(source->'movements')x WHERE x->'eventId'=funding->'eventId';
  SELECT x INTO cash FROM jsonb_array_elements(source->'movements')x WHERE x->'eventId'=funding->'eventId' LIMIT 1;
  IF(CASE WHEN funding->>'custodyCents'='0' THEN cash_count<>0 ELSE cash_count<>1 OR(cash->>'direction',cash->>'flow',cash->>'effectiveOn',cash->>'cents',cash->>'cause') IS DISTINCT FROM('decrease','external',funding->>'effectiveOn',funding->>'custodyCents',CASE WHEN funding->>'sourceKind'='expense' THEN 'cost' ELSE 'fee' END) END) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_FUNDING_REQUIRED';END IF;
 END LOOP;
 FOR row_data IN SELECT x FROM jsonb_array_elements(source->'embeddedReceipts')x LOOP
  IF NOT crest_private.period_close_custody_object_v168(row_data,ARRAY['paymentId','eventId','effectiveOn','grossCents','feeCents','netCents','zeroNetEvidenceId','feeComponents']) OR row_data->>'paymentId'=ANY(payment_ids) OR row_data->>'eventId'=ANY(event_ids) OR jsonb_typeof(row_data->'feeComponents') IS DISTINCT FROM 'array' OR(row_data->>'grossCents')::numeric<=0 OR(row_data->>'feeCents')::numeric<=0 OR(row_data->>'netCents')::numeric<0 OR(row_data->>'grossCents')::numeric<>(row_data->>'netCents')::numeric+(row_data->>'feeCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_RECEIPT_REQUIRED';END IF;
  payment_ids:=array_append(payment_ids,row_data->>'paymentId');event_ids:=array_append(event_ids,row_data->>'eventId');
  SELECT count(*) INTO cash_count FROM jsonb_array_elements(source->'movements')x WHERE x->'eventId'=row_data->'eventId';
  SELECT x INTO cash FROM jsonb_array_elements(source->'movements')x WHERE x->'eventId'=row_data->'eventId' LIMIT 1;
  IF(CASE WHEN row_data->>'netCents'='0' THEN cash_count<>0 OR row_data->'zeroNetEvidenceId'='null'::jsonb ELSE cash_count<>1 OR(cash->>'cents',cash->>'direction',cash->>'cause',cash->>'flow',cash->>'template',cash->>'effectiveOn') IS DISTINCT FROM(row_data->>'netCents','increase','receipt','external','P03',row_data->>'effectiveOn') OR row_data->'zeroNetEvidenceId' IS DISTINCT FROM 'null'::jsonb END) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_RECEIPT_REQUIRED';END IF;
  attributed:=0;cursor_at:=0;
  FOR fee IN SELECT x FROM jsonb_array_elements(row_data->'feeComponents')x ORDER BY(row_data->>'feeCents')::numeric-(x->>'expectedRemainingCents')::numeric LOOP
   IF NOT crest_private.period_close_custody_object_v168(fee,ARRAY['id','cents','expectedRemainingCents','sourceSha256']) OR fee->>'id'=ANY(fee_ids) OR(fee->>'cents')::numeric<=0 OR(fee->>'expectedRemainingCents')::numeric<=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_RECEIPT_REQUIRED';END IF;
   fee_ids:=array_append(fee_ids,fee->>'id');offset_at:=(row_data->>'feeCents')::numeric-(fee->>'expectedRemainingCents')::numeric;
   IF offset_at<cursor_at OR offset_at+(fee->>'cents')::numeric>(row_data->>'feeCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_RECEIPT_REQUIRED';END IF;
   cursor_at:=offset_at+(fee->>'cents')::numeric;attributed:=attributed+(fee->>'cents')::numeric;
  END LOOP;
  IF attributed<>(row_data->>'feeCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_RECEIPT_REQUIRED';END IF;
  SELECT EXISTS(SELECT FROM jsonb_array_elements(canonical_envelopes)e CROSS JOIN LATERAL jsonb_array_elements(e->'claims')s WHERE s->>'componentKind'='custody_movement' AND s->'componentId'=cash->'id'),EXISTS(SELECT FROM jsonb_array_elements(canonical_envelopes)e CROSS JOIN LATERAL jsonb_array_elements(e->'claims')s WHERE s->>'componentKind'='receipt_gross' AND s->'componentId'=row_data->'paymentId' OR s->>'componentKind'='receipt_fee' AND EXISTS(SELECT FROM jsonb_array_elements(row_data->'feeComponents')f WHERE f->'id'=s->'componentId')) INTO net_matched,gross_matched;
  IF net_matched AND gross_matched THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_RECEIPT_REQUIRED';END IF;
  IF cash IS NOT NULL THEN replaced:=array_append(replaced,cash->>'id');END IF;
  IF net_matched THEN
   components:=components||jsonb_build_array(jsonb_build_object('id',cash->'id','kind','custody_movement','eventId',row_data->'eventId','effectiveOn',row_data->'effectiveOn','signedCents',row_data->'netCents','sourceSha256',cash->'sourceSha256','flow','external','evidence',jsonb_build_object('reference','Recorded custody source '||(cash->>'id'),'sha256',cash->'sourceSha256'),'settlements','[]'::jsonb));
  ELSE
   components:=components||jsonb_build_array(jsonb_build_object('id',row_data->'paymentId','kind','receipt_gross','eventId',row_data->'eventId','effectiveOn',row_data->'effectiveOn','signedCents',row_data->'grossCents','sourceSha256',source->'sourceInventorySha256','flow','external','evidence',jsonb_build_object('reference','Recorded custody source '||(row_data->>'paymentId'),'sha256',source->'sourceInventorySha256'),'settlements','[]'::jsonb));
   FOR fee IN SELECT x FROM jsonb_array_elements(row_data->'feeComponents')x ORDER BY(row_data->>'feeCents')::numeric-(x->>'expectedRemainingCents')::numeric LOOP
    components:=components||jsonb_build_array(jsonb_build_object('id',fee->'id','kind','receipt_fee','eventId',row_data->'eventId','effectiveOn',row_data->'effectiveOn','signedCents',(-(fee->>'cents')::numeric)::text,'sourceSha256',fee->'sourceSha256','flow','external','evidence',jsonb_build_object('reference','Recorded custody source '||(fee->>'id'),'sha256',fee->'sourceSha256'),'settlements','[]'::jsonb));
   END LOOP;
  END IF;
 END LOOP;
 FOR row_data IN SELECT x FROM jsonb_array_elements(source->'movements')x LOOP
  IF row_data->>'id'=ANY(replaced) THEN CONTINUE;END IF;
  IF row_data->>'flow'='opening' THEN
   IF(row_data->>'cause',row_data->>'eventId',row_data->>'effectiveOn') IS DISTINCT FROM('opening',opening->>'eventId',opening->>'on') OR(row_data->>'effectiveOn')::date>(source->>'fromExclusiveOn')::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_OPENING_REQUIRED';END IF;opening_count:=opening_count+1;CONTINUE;
  END IF;
  IF row_data->>'flow' NOT IN('external','noncash_designation') OR jsonb_typeof(row_data->'flow') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_MOVEMENT_REQUIRED';END IF;
  amount:=(CASE WHEN row_data->>'direction'='increase' THEN 1 ELSE -1 END)*(row_data->>'cents')::numeric;
  components:=components||jsonb_build_array(jsonb_build_object('id',row_data->'id','kind',CASE WHEN row_data->>'flow'='external' THEN 'custody_movement' ELSE 'noncash' END,'eventId',row_data->'eventId','effectiveOn',row_data->'effectiveOn','signedCents',amount::text,'sourceSha256',row_data->'sourceSha256','flow',CASE WHEN row_data->>'flow'='external' THEN 'external' ELSE 'noncash' END,'evidence',jsonb_build_object('reference','Recorded custody source '||(row_data->>'id'),'sha256',row_data->'sourceSha256'),'settlements','[]'::jsonb));
 END LOOP;
 IF(SELECT count(*) FROM jsonb_array_elements(components))<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(components)x) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_COMPONENT_IDENTITY_REQUIRED';END IF;
 RETURN jsonb_build_object('components',components,'openingMovementCount',opening_count,'sourceCompletenessVerified',false,'closeAuthorized',false);
END $components$;
REVOKE ALL ON FUNCTION crest_private.period_close_custody_components_v168(jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_components_v168(jsonb,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_custody_components168.sql

-- BEGIN REVIEWED planning/proposals/period_close_custody_aliases168.sql SHA256 17c41c73bf7206b7f51513e6c97658daa8e6fd49c779f81e1ce8cc5ea49f1b34
-- Candidate168 custody alias-history calculation. No inference from equal amounts.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_custody_aliases_v168(source jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $aliases$
DECLARE action jsonb;link jsonb;alias_row jsonb;canonical_row jsonb;left_content jsonb;right_content jsonb;envelope jsonb;review jsonb;item jsonb;links jsonb:='[]';observations jsonb:='[]';released text[]:='{}';action_ids text[]:='{}';alias_ids text[]:='{}';ignored text[]:='{}';invalidated text[]:='{}';unresolved text[]:='{}';field text;previous_sequence numeric:=0;current_link boolean;left_total numeric;right_total numeric;
BEGIN
 IF source->'schemaVersion' IS DISTINCT FROM '5'::jsonb OR source->'aliasSourceRead' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(source->'aliasSequence') IS DISTINCT FROM 'string' OR source->>'aliasSequence'!~'^(0|[1-9][0-9]{0,18})$' OR(source->>'aliasSequence')::numeric>9223372036854775807 OR jsonb_typeof(source->'aliasActions') IS DISTINCT FROM 'array' OR jsonb_array_length(source->'aliasActions')>10000 OR jsonb_typeof(source->'envelopes') IS DISTINCT FROM 'array' OR jsonb_array_length(source->'envelopes')>1000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(source->'envelopes')e GROUP BY jsonb_build_array(source->'channelId',e#>'{snapshot,channel,providerNamespace}',e#>'{snapshot,receipt,identity,namespace}',e#>'{snapshot,receipt,identity,id}') HAVING count(*)>1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_IDENTITY_REQUIRED';END IF;
 FOR action IN SELECT x FROM jsonb_array_elements(source->'aliasActions')x LOOP
  IF action->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR action->'businessId' IS DISTINCT FROM source->'businessId' OR jsonb_typeof(action->'sequence') IS DISTINCT FROM 'string' OR action->>'sequence'!~'^[1-9][0-9]{0,18}$' OR(action->>'sequence')::numeric<=previous_sequence OR(action->>'sequence')::numeric>(source->>'aliasSequence')::numeric OR action->>'actionId'=ANY(action_ids) OR action->>'actionKind' NOT IN('link','release') OR jsonb_typeof(action->'actionKind') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
  FOREACH field IN ARRAY ARRAY['actionId','operationId','recoveryEpoch','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId'] LOOP IF jsonb_typeof(action->field) IS DISTINCT FROM 'string' OR action->>field!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;END LOOP;
  IF(action#>'{body,reference,actionId}',action#>'{body,reference,operationId}',action#>'{body,reference,recoveryEpoch}') IS DISTINCT FROM(action->'actionId',action->'operationId',action->'recoveryEpoch') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
  FOREACH field IN ARRAY ARRAY['actionKind','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId','targetLinkId'] LOOP IF action#>ARRAY['body',field] IS DISTINCT FROM action->field THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;END LOOP;
  IF NOT EXISTS(SELECT FROM jsonb_array_elements(source->'envelopes')e WHERE e->'envelopeId'=action->'aliasEnvelopeId') OR NOT EXISTS(SELECT FROM jsonb_array_elements(source->'envelopes')e WHERE e->'envelopeId'=action->'canonicalEnvelopeId') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
  previous_sequence:=(action->>'sequence')::numeric;action_ids:=array_append(action_ids,action->>'actionId');
  IF action->>'actionKind'='link' THEN
   IF action->'targetLinkId' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;links:=links||jsonb_build_array(action);
  ELSE
   SELECT x INTO link FROM jsonb_array_elements(links)x WHERE x->'actionId'=action->'targetLinkId';
   IF link IS NULL OR link->>'actionId'=ANY(released) OR(link->'aliasEnvelopeId',link->'aliasRevisionId',link->'canonicalEnvelopeId',link->'canonicalRevisionId') IS DISTINCT FROM(action->'aliasEnvelopeId',action->'aliasRevisionId',action->'canonicalEnvelopeId',action->'canonicalRevisionId') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
   released:=array_append(released,link->>'actionId');
  END IF;
 END LOOP;
 FOR link IN SELECT x FROM jsonb_array_elements(links)x WHERE NOT(x->>'actionId'=ANY(released)) LOOP
  IF link->>'aliasEnvelopeId'=ANY(alias_ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_CHAIN_REQUIRED';END IF;alias_ids:=array_append(alias_ids,link->>'aliasEnvelopeId');
 END LOOP;
 FOR link IN SELECT x FROM jsonb_array_elements(links)x WHERE NOT(x->>'actionId'=ANY(released)) LOOP
  IF link->>'canonicalEnvelopeId'=ANY(alias_ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_CHAIN_REQUIRED';END IF;
  SELECT e INTO alias_row FROM jsonb_array_elements(source->'envelopes')e WHERE e->'envelopeId'=link->'aliasEnvelopeId';SELECT e INTO canonical_row FROM jsonb_array_elements(source->'envelopes')e WHERE e->'envelopeId'=link->'canonicalEnvelopeId';
  IF alias_row->'activeMatch' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
  current_link:=(alias_row#>'{snapshot,reference,revisionId}',canonical_row#>'{snapshot,reference,revisionId}') IS NOT DISTINCT FROM(link->'aliasRevisionId',link->'canonicalRevisionId');
  IF current_link THEN
   left_content:=alias_row#>'{snapshot,receipt,content}';right_content:=canonical_row#>'{snapshot,receipt,content}';
   IF left_content->>'providerStatus' IS DISTINCT FROM 'confirmed' OR right_content->>'providerStatus' IS DISTINCT FROM 'confirmed' OR(left_content->'externalOn',left_content->'signedCents') IS DISTINCT FROM(right_content->'externalOn',right_content->'signedCents') OR alias_row#>'{snapshot,unknownAllocationCount}' IS DISTINCT FROM '0'::jsonb OR canonical_row#>'{snapshot,unknownAllocationCount}' IS DISTINCT FROM '0'::jsonb OR(link#>'{proof,signedCents}',link#>'{proof,externalOn}') IS DISTINCT FROM(left_content->'signedCents',left_content->'externalOn') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_PROOF_REQUIRED';END IF;
   FOREACH field IN ARRAY ARRAY['business','personal'] LOOP
    SELECT coalesce(sum((x->>'signedCents')::numeric),0) INTO left_total FROM jsonb_array_elements(left_content->'allocations')x WHERE x->>'scope'=field;
    SELECT coalesce(sum((x->>'signedCents')::numeric),0) INTO right_total FROM jsonb_array_elements(right_content->'allocations')x WHERE x->>'scope'=field;
    IF left_total<>right_total OR(left_total::text) IS DISTINCT FROM(link#>>ARRAY['proof',CASE WHEN field='business' THEN 'businessCents' ELSE 'excludedPersonalCents' END]) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_PROOF_REQUIRED';END IF;
   END LOOP;
   ignored:=array_append(ignored,link->>'aliasEnvelopeId');
  ELSE unresolved:=array_append(unresolved,link->>'aliasEnvelopeId');END IF;
  observations:=observations||jsonb_build_array(jsonb_build_object('actionId',link->'actionId','aliasEnvelopeId',link->'aliasEnvelopeId','canonicalEnvelopeId',link->'canonicalEnvelopeId','current',current_link));
 END LOOP;
 FOR envelope IN SELECT x FROM jsonb_array_elements(source->'envelopes')x LOOP
  review:=envelope#>'{activeMatch,body,aliasReview}';IF review IS NULL THEN CONTINUE;END IF;
  IF(review->>'sequence')::numeric>(source->>'aliasSequence')::numeric OR jsonb_typeof(review->'linkIds') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_REVIEW_REQUIRED';END IF;
  FOR item IN SELECT x FROM jsonb_array_elements(review->'linkIds')x LOOP
   SELECT x INTO link FROM jsonb_array_elements(links)x WHERE x->'actionId'=item;
   IF link IS NULL OR(link->>'sequence')::numeric>(review->>'sequence')::numeric OR(link->'canonicalEnvelopeId',link->'canonicalRevisionId') IS DISTINCT FROM(envelope->'envelopeId',envelope#>'{activeMatch,revisionId}') OR EXISTS(SELECT FROM jsonb_array_elements(source->'aliasActions')a WHERE a->>'actionKind'='release' AND a->'targetLinkId'=item AND(a->>'sequence')::numeric<=(review->>'sequence')::numeric) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_REVIEW_REQUIRED';END IF;
   IF NOT EXISTS(SELECT FROM jsonb_array_elements(observations)o WHERE o->'actionId'=item AND o->'current'='true'::jsonb) THEN invalidated:=array_append(invalidated,envelope->>'envelopeId');END IF;
  END LOOP;
 END LOOP;
 RETURN jsonb_build_object('canonicalEnvelopes',(SELECT coalesce(jsonb_agg(e ORDER BY n),'[]'::jsonb) FROM jsonb_array_elements(source->'envelopes') WITH ORDINALITY t(e,n) WHERE NOT(e->>'envelopeId'=ANY(ignored))),'duplicateObservations',observations,'invalidatedEnvelopeIds',(SELECT coalesce(jsonb_agg(x ORDER BY x),'[]'::jsonb) FROM(SELECT DISTINCT unnest(invalidated) AS x)q),'unresolvedAliasEnvelopeIds',(SELECT coalesce(jsonb_agg(x ORDER BY x),'[]'::jsonb) FROM(SELECT DISTINCT unnest(unresolved) AS x)q),'linkedObservationCount',cardinality(ignored),'sourceCompletenessVerified',false,'closeAuthorized',false);
END $aliases$;
REVOKE ALL ON FUNCTION crest_private.period_close_custody_aliases_v168(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_aliases_v168(jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_custody_aliases168.sql

-- BEGIN REVIEWED planning/proposals/period_close_custody_graph168.sql SHA256 edf546a78a159e46d03dc56b94524cf696a9a7358afd3a07a41b6b64ebce40fe
-- Candidate168: independently reconstruct documented custody clearing and timing.
-- Input must be the authenticated retained source inventory; no close authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_custody_graph_v168(source jsonb,decisions jsonb,initial_boundary jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $graph$
DECLARE aliases jsonb;decomposition jsonb;components jsonb;envelope jsonb;snapshot jsonb;content jsonb;active_match jsonb;allocation jsonb;slice_row jsonb;claim jsonb;component jsonb;funding jsonb;part jsonb;decision jsonb;boundary jsonb;row_data jsonb;math_input jsonb;calculation jsonb;ordinary jsonb;clears jsonb:='[]';personal_ranges jsonb:='[]';graph jsonb:='[]';settlements jsonb;gaps jsonb:='[]';unresolved text[]:='{}';seen_timing text[]:='{}';field text;state_name text;revision_state text;current_match boolean;personal_only boolean;covered boolean;coverage boolean:=true;review_needed boolean;owned numeric;personal numeric;unknown_amount numeric;custody numeric;personal_funding numeric;amount numeric;magnitude numeric;size numeric;from_at numeric;to_at numeric;cursor_at numeric;matched numeric;affected numeric;claim_affected numeric;previous_at numeric;book_change numeric;gap_to numeric;through_on date;from_on date;external_on date;book_on date;timing_count integer:=0;ignored_future integer:=0;auxiliary integer:=0;
BEGIN
 IF source->>'purpose' IS DISTINCT FROM 'owner.custody.interval.inventory' OR source->'schemaVersion' IS DISTINCT FROM '5'::jsonb OR source->'sourceInventoryRead' IS DISTINCT FROM 'true'::jsonb OR source->'sourceCompletenessVerified' IS DISTINCT FROM 'false'::jsonb OR source->'externalCoverageVerified' IS DISTINCT FROM 'false'::jsonb OR source->'closeAuthorized' IS DISTINCT FROM 'false'::jsonb OR source->>'sourceInventorySha256' IS DISTINCT FROM encode(sha256(convert_to((source-'sourceInventorySha256')::text,'UTF8')),'hex') OR NOT crest_private.period_close_custody_object_v168(decisions,ARRAY['sourceInventorySha256','aliasSequence','attestation','timing','exceptions']) OR decisions->'sourceInventorySha256' IS DISTINCT FROM source->'sourceInventorySha256' OR decisions->'aliasSequence' IS DISTINCT FROM source->'aliasSequence' OR jsonb_typeof(decisions->'timing') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_SOURCE_REQUIRED';END IF;
 from_on:=(source->>'fromExclusiveOn')::date;through_on:=(source->>'throughOn')::date;
 IF from_on>through_on OR from_on=through_on AND initial_boundary IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_BOUNDARY_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['start','end'] LOOP
  boundary:=source#>ARRAY['boundaries',field];
  IF boundary->>'on' IS DISTINCT FROM(CASE WHEN field='start' THEN source->>'fromExclusiveOn' ELSE source->>'throughOn' END) OR boundary->'currentRangeHistoryVerified' IS DISTINCT FROM 'true'::jsonb OR boundary->'bookCents' IS DISTINCT FROM source->(field||'BookCents') OR boundary->'lotsAndControlTie' IS DISTINCT FROM to_jsonb((boundary->>'bookCents')::numeric>=0 AND boundary->'bookCents'=boundary->'remainingLotCents' AND boundary->'bookCents'=boundary->'controlBalanceCents') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_BOUNDARY_REQUIRED';END IF;
 END LOOP;
 aliases:=crest_private.period_close_custody_aliases_v168(source);decomposition:=crest_private.period_close_custody_components_v168(source,aliases->'canonicalEnvelopes');components:=decomposition->'components';
 SELECT coalesce(array_agg(x#>>'{}'),'{}') INTO unresolved FROM jsonb_array_elements(aliases->'unresolvedAliasEnvelopeIds')x;
 IF cardinality(unresolved)>0 THEN coverage:=false;END IF;
 FOR envelope IN SELECT x FROM jsonb_array_elements(aliases->'canonicalEnvelopes')x LOOP
  snapshot:=envelope->'snapshot';content:=snapshot#>'{receipt,content}';active_match:=nullif(envelope->'activeMatch','null'::jsonb);affected:=0;
  IF(snapshot#>'{reference,envelopeId}',snapshot#>'{receipt,envelopeId}',snapshot#>'{receipt,businessId}',snapshot#>'{receipt,channelId}') IS DISTINCT FROM(envelope->'envelopeId',envelope->'envelopeId',source->'businessId',source->'channelId') OR jsonb_typeof(content->'allocations') IS DISTINCT FROM 'array' OR jsonb_typeof(envelope->'claims') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_MATCH_REQUIRED';END IF;
  IF active_match IS NOT NULL AND((active_match->'businessId',active_match->'envelopeId',active_match#>'{body,envelopeId}',active_match#>'{body,revisionId}') IS DISTINCT FROM(source->'businessId',envelope->'envelopeId',envelope->'envelopeId',active_match->'revisionId') OR(active_match->>'sequence')::numeric>(source->>'matchingSequence')::numeric OR(active_match#>>'{body,expectedFinanceSequence}')::numeric>(source->>'financeSequence')::numeric OR jsonb_array_length(envelope->'claims')<>jsonb_array_length(active_match#>'{body,slices}')) OR active_match IS NULL AND jsonb_array_length(envelope->'claims')<>0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_MATCH_REQUIRED';END IF;
  FOR claim IN SELECT x||jsonb_build_object('_ordinal',n) FROM jsonb_array_elements(envelope->'claims') WITH ORDINALITY t(x,n) LOOP
   slice_row:=active_match#>ARRAY['body','slices',((claim->>'_ordinal')::integer-1)::text];
   IF(claim->'componentKind',claim->'componentId',claim->'componentOffsetCents',claim->'cents') IS DISTINCT FROM(slice_row->'componentKind',slice_row->'componentId',slice_row->'componentOffsetCents',slice_row->'cents') OR jsonb_typeof(claim->'affectedRanges') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_CORRECTION_REQUIRED';END IF;
   claim_affected:=0;previous_at:=(slice_row->>'componentOffsetCents')::numeric;
   FOR part IN SELECT x FROM jsonb_array_elements(claim->'affectedRanges')x LOOP
    from_at:=(part->>'offsetCents')::numeric;size:=(part->>'cents')::numeric;
    IF slice_row->>'componentKind'<>'custody_movement' OR size<=0 OR from_at<previous_at OR from_at+size>(slice_row->>'componentOffsetCents')::numeric+(slice_row->>'cents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_CORRECTION_REQUIRED';END IF;previous_at:=from_at+size;claim_affected:=claim_affected+size;
   END LOOP;
   IF claim->>'affectedCents' IS DISTINCT FROM claim_affected::text THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_CORRECTION_REQUIRED';END IF;affected:=affected+claim_affected;
  END LOOP;
  revision_state:=CASE WHEN active_match IS NULL THEN 'unmatched' WHEN active_match->'revisionId'=snapshot#>'{reference,revisionId}' THEN 'active' ELSE 'stale' END;
  state_name:=CASE WHEN active_match IS NULL THEN 'unmatched' WHEN affected>0 THEN 'source_changed' ELSE revision_state END;
  IF envelope->>'affectedCents' IS DISTINCT FROM affected::text OR envelope->'correctionAffectedMatch' IS DISTINCT FROM to_jsonb(affected>0) OR envelope->>'revisionMatchState' IS DISTINCT FROM revision_state OR envelope->>'matchingState' IS DISTINCT FROM state_name OR snapshot->'unknownAllocationCount' IS DISTINCT FROM(SELECT to_jsonb(count(*)::integer) FROM jsonb_array_elements(content->'allocations')a WHERE a->>'scope'='unknown') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_MATCH_REQUIRED';END IF;
  review_needed:=coalesce(state_name<>'active' OR content->>'providerStatus'<>'confirmed' OR snapshot->'unknownAllocationCount'<>'0'::jsonb OR aliases->'invalidatedEnvelopeIds'? (envelope->>'envelopeId'),true);
  current_match:=NOT review_needed AND active_match IS NOT NULL;
  personal_only:=active_match IS NULL AND content->>'providerStatus'='confirmed' AND jsonb_array_length(content->'allocations')>0 AND NOT EXISTS(SELECT FROM jsonb_array_elements(content->'allocations')a WHERE a->>'scope' IS DISTINCT FROM 'personal');
  covered:=current_match;owned:=0;personal:=0;unknown_amount:=0;custody:=0;personal_funding:=0;
  IF review_needed AND NOT personal_only THEN unresolved:=array_append(unresolved,envelope->>'envelopeId');END IF;
  FOR allocation IN SELECT x FROM jsonb_array_elements(content->'allocations')x LOOP
   amount:=(allocation->>'signedCents')::numeric;magnitude:=abs(amount);cursor_at:=0;matched:=0;
   IF allocation->>'scope'='business' THEN owned:=owned+amount;ELSIF allocation->>'scope'='personal' THEN personal:=personal+amount;ELSIF allocation->>'scope'='unknown' THEN unknown_amount:=unknown_amount+amount;covered:=false;ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_ALLOCATION_REQUIRED';END IF;
   IF current_match THEN
    FOR slice_row IN SELECT x FROM jsonb_array_elements(active_match#>'{body,slices}')x WHERE x->'allocationId'=allocation->'id' ORDER BY(x->>'allocationOffsetCents')::numeric LOOP
     from_at:=(slice_row->>'allocationOffsetCents')::numeric;size:=(slice_row->>'cents')::numeric;to_at:=from_at+size;
     IF allocation->>'scope'<>'business' OR size<=0 OR from_at<cursor_at OR to_at>magnitude THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_ALLOCATION_REQUIRED';END IF;
     IF from_at>cursor_at THEN covered:=false;END IF;cursor_at:=to_at;matched:=matched+size;
     IF slice_row->>'componentKind'='personal_funding' THEN
      SELECT x INTO funding FROM jsonb_array_elements(source->'fundingBridge')x WHERE x->'id'=slice_row->'componentId';
      IF funding IS NULL OR amount>=0 OR(slice_row->>'componentOffsetCents')::numeric<0 OR(slice_row->>'componentOffsetCents')::numeric+size>(funding->>'personalCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_FUNDING_REQUIRED';END IF;
      personal_ranges:=personal_ranges||jsonb_build_array(jsonb_build_object('id',funding->'id','from',(slice_row->>'componentOffsetCents')::numeric,'through',(slice_row->>'componentOffsetCents')::numeric+size));auxiliary:=auxiliary+1;personal_funding:=personal_funding+sign(amount)*size;
     ELSE
      SELECT x INTO component FROM jsonb_array_elements(components)x WHERE x->'kind'=slice_row->'componentKind' AND x->'id'=slice_row->'componentId';
      IF component IS NULL OR component->>'flow'<>'external' OR(component->>'signedCents')::numeric*amount<=0 OR(slice_row->>'componentOffsetCents')::numeric<0 OR(slice_row->>'componentOffsetCents')::numeric+size>abs((component->>'signedCents')::numeric) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_COMPONENT_REQUIRED';END IF;
      external_on:=(content->>'externalOn')::date;book_on:=(component->>'effectiveOn')::date;
      clears:=clears||jsonb_build_array(jsonb_build_object('kind',component->'kind','id',component->'id','part',jsonb_build_object('offsetCents',slice_row->'componentOffsetCents','cents',slice_row->'cents','external',jsonb_build_object('envelopeId',envelope->'envelopeId','revisionId',snapshot#>'{reference,revisionId}','allocationId',allocation->'id','allocationOffsetCents',slice_row->'allocationOffsetCents','externalOn',content->'externalOn','providerStatus','confirmed'),'expectedClearOn',CASE WHEN(book_on<=through_on)=(external_on<=through_on) THEN NULL ELSE greatest(book_on,external_on) END,'evidence',allocation->'evidence')));custody:=custody+sign(amount)*size;
     END IF;
    END LOOP;
   END IF;
   IF allocation->>'scope'='business' AND matched<>magnitude THEN covered:=false;END IF;
  END LOOP;
  IF current_match AND(EXISTS(SELECT FROM jsonb_array_elements(active_match#>'{body,slices}')s WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(content->'allocations')a WHERE a->'id'=s->'allocationId')) OR(active_match#>>'{totals,businessCents}',active_match#>>'{totals,custodyExternalCents}',active_match#>>'{totals,personalFundingExternalCents}',active_match#>>'{totals,excludedPersonalCents}') IS DISTINCT FROM(owned::text,custody::text,personal_funding::text,personal::text) OR unknown_amount<>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_TOTALS_REQUIRED';END IF;
  IF NOT(covered OR personal_only) THEN coverage:=false;unresolved:=array_append(unresolved,envelope->>'envelopeId');END IF;
 END LOOP;
 IF EXISTS(SELECT FROM(SELECT x,lag((x->>'through')::numeric) OVER(PARTITION BY x->>'id' ORDER BY(x->>'from')::numeric) AS previous FROM jsonb_array_elements(personal_ranges)x)q WHERE(q.x->>'from')::numeric<q.previous) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_FUNDING_REQUIRED';END IF;
 FOR component IN SELECT x FROM jsonb_array_elements(components)x LOOP
  book_on:=(component->>'effectiveOn')::date;magnitude:=abs((component->>'signedCents')::numeric);settlements:='[]';cursor_at:=0;
  IF component->>'flow'='noncash' THEN IF book_on<=through_on THEN graph:=graph||jsonb_build_array(component);ELSE ignored_future:=ignored_future+1;END IF;CONTINUE;END IF;
  IF book_on>through_on AND NOT EXISTS(SELECT FROM jsonb_array_elements(clears)x WHERE x->'kind'=component->'kind' AND x->'id'=component->'id' AND(x#>>'{part,external,externalOn}')::date<=through_on) THEN ignored_future:=ignored_future+1;CONTINUE;END IF;
  -- A sentinel at magnitude emits the last gap with the same rules as earlier gaps.
  FOR row_data IN SELECT x FROM(SELECT x->'part' AS x FROM jsonb_array_elements(clears)x WHERE x->'kind'=component->'kind' AND x->'id'=component->'id' UNION ALL SELECT jsonb_build_object('offsetCents',magnitude::text,'_sentinel',true))q ORDER BY(q.x->>'offsetCents')::numeric LOOP
   from_at:=(row_data->>'offsetCents')::numeric;
   IF from_at<cursor_at OR from_at>magnitude THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_COMPONENT_RANGE_REQUIRED';END IF;
   IF from_at>cursor_at THEN
    size:=from_at-cursor_at;part:=jsonb_build_object('offsetCents',cursor_at::text,'cents',size::text,'external',NULL,'expectedClearOn',NULL,'evidence',component->'evidence');
    IF book_on<=through_on THEN
     SELECT x INTO decision FROM jsonb_array_elements(decisions->'timing')x WHERE x->>'movementId'=component->>'id' AND x->>'offsetCents'=cursor_at::text AND x->>'cents'=size::text;
     IF decision IS NULL OR NOT crest_private.period_close_custody_object_v168(decision,ARRAY['movementId','offsetCents','cents','expectedClearOn','evidence']) OR crest_private.period_close_custody_evidence_v168(decision->'evidence') IS DISTINCT FROM true OR(decision->>'expectedClearOn')::date<=through_on OR decision->'expectedClearOn' IS NULL OR decision->'expectedClearOn'='null'::jsonb OR(component->>'id')||':'||cursor_at::text=ANY(seen_timing) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_TIMING_REQUIRED';END IF;
     seen_timing:=array_append(seen_timing,(component->>'id')||':'||cursor_at::text);timing_count:=timing_count+1;part:=part||jsonb_build_object('expectedClearOn',decision->'expectedClearOn','evidence',decision->'evidence');gaps:=gaps||jsonb_build_array(jsonb_build_object('movementId',component->'id','offsetCents',cursor_at::text,'cents',size::text));
    END IF;
    settlements:=settlements||jsonb_build_array(part);cursor_at:=from_at;
   END IF;
   IF row_data->'_sentinel'='true'::jsonb THEN CONTINUE;END IF;
   size:=(row_data->>'cents')::numeric;IF size<=0 OR from_at+size>magnitude THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_COMPONENT_RANGE_REQUIRED';END IF;
   settlements:=settlements||jsonb_build_array(row_data);cursor_at:=from_at+size;
  END LOOP;
  graph:=graph||jsonb_build_array(component||jsonb_build_object('settlements',settlements));
 END LOOP;
 IF timing_count<>jsonb_array_length(decisions->'timing') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_TIMING_REQUIRED';END IF;
 SELECT coalesce(sum((x->>'signedCents')::numeric),0) INTO book_change FROM jsonb_array_elements(graph)x WHERE(x->>'effectiveOn')::date>from_on AND(x->>'effectiveOn')::date<=through_on;
 IF book_change<>(source#>>'{boundaries,end,bookCents}')::numeric-(source#>>'{boundaries,start,bookCents}')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_BOOK_CHANGE_REQUIRED';END IF;
 math_input:=jsonb_build_object('schemaVersion',1,'businessId',source->'businessId','ownerId',source->'ownerId','channelId',source->'channelId','accountId',source->'accountId','fromExclusiveOn',source->'fromExclusiveOn','throughOn',source->'throughOn','financeSequence',source->'financeSequence','evidenceSequence',source->'evidenceSequence','matchingSequence',source->'matchingSequence','sourceInventorySha256',source->'sourceInventorySha256','opening',jsonb_build_object('kind','approved_opening','id',source#>'{openingBasis,id}','sourceSha256',source#>'{openingBasis,sourceSha256}'),'start',(source#>'{boundaries,start}')-ARRAY['on','lotCount','rangeCount','lotSourceSha256','journalSourceSha256','lotsAndControlTie','currentRangeHistoryVerified'],'end',(source#>'{boundaries,end}')-ARRAY['on','lotCount','rangeCount','lotSourceSha256','journalSourceSha256','lotsAndControlTie','currentRangeHistoryVerified'],'attestation',decisions->'attestation','movements',graph,'exceptions',decisions->'exceptions');
 ordinary:=crest_private.period_close_custody_math_v168(math_input,false,initial_boundary IS NOT NULL);calculation:=ordinary;
 IF initial_boundary IS NOT NULL THEN
  math_input:=jsonb_set(math_input,'{start}',initial_boundary-ARRAY['on','lotCount','rangeCount','lotSourceSha256','journalSourceSha256','lotsAndControlTie','currentRangeHistoryVerified']);calculation:=crest_private.period_close_custody_math_v168(math_input,true,false);
 END IF;
 SELECT coalesce(array_agg(DISTINCT x ORDER BY x),'{}') INTO unresolved FROM unnest(unresolved)x;
 RETURN calculation||jsonb_build_object('movements',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'id'),'[]'::jsonb) FROM jsonb_array_elements(graph)x),'unresolvedEnvelopeIds',to_jsonb(unresolved),'currentMatchingReviewed',cardinality(unresolved)=0,'documentedAllocationCoverageVerified',coverage,'decisionCalculationVerified',calculation->'suppliedArithmeticVerified'='true'::jsonb AND cardinality(unresolved)=0 AND coverage,'timingEvidenceRequired',gaps,'openingMovementCount',decomposition->'openingMovementCount','ignoredFutureComponentCount',ignored_future,'auxiliaryPersonalFundingClaims',auxiliary,'ordinarySourceWindowControls',ordinary->'controls','sourceCompletenessVerified',false,'externalCoverageVerified',false,'closeAuthorized',false);
END $graph$;
REVOKE ALL ON FUNCTION crest_private.period_close_custody_graph_v168(jsonb,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_graph_v168(jsonb,jsonb,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_custody_graph168.sql

-- BEGIN REVIEWED planning/proposals/period_close_custody_saved_review168.sql SHA256 2391c70f96a982f3415085b8d9d08be82caaa204377039b88e1c849e0e74398b
-- Candidate168 source-bound custody review calculation for a fresh close inventory.
-- The inventory reader separately authenticates original receipts/audits and the
-- evidence-order watermark against retained database history.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_custody_saved_review_v168(row_data jsonb,business uuid,period_start date,period_end date,period_zone text) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO, YMD' AS $review$
DECLARE receipt jsonb:=row_data->'receipt';body jsonb:=receipt->'body';source jsonb:=receipt->'sourceSnapshot';interval_source jsonb;decisions jsonb:=body->'decisions';status jsonb:=row_data->'status';cutover jsonb;marker jsonb:=row_data#>'{evidenceOrder,binding}';actual_heads jsonb;calculation jsonb;field text;starts_on date;through_on date;initial boolean:=row_data->>'family'='initial';current_review boolean;covers boolean;boundary_review boolean;zone_matches boolean:=true;ordered boolean:=false;
BEGIN
 IF NOT crest_private.period_close_custody_object_v168(row_data,ARRAY['family','receipt','status','evidenceOrder']) OR row_data->>'family' NOT IN('initial','interval') OR receipt->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR receipt->>'businessId' IS DISTINCT FROM business::text OR receipt->'sourceCompletenessVerified' IS DISTINCT FROM 'false'::jsonb OR receipt->'closeAuthorized' IS DISTINCT FROM 'false'::jsonb OR(receipt->'reviewId',receipt->'operationId',receipt->'recoveryEpoch') IS DISTINCT FROM(body#>'{reference,reviewId}',body#>'{reference,operationId}',body#>'{reference,recoveryEpoch}') OR source->>'businessId' IS DISTINCT FROM business::text OR decisions->'sourceInventorySha256' IS DISTINCT FROM source->'sourceInventorySha256' OR source->>'sourceInventorySha256' IS DISTINCT FROM encode(sha256(convert_to((source-'sourceInventorySha256')::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_SOURCE_REQUIRED';END IF;
 IF status->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR(status->'businessId',status->'reviewId') IS DISTINCT FROM(receipt->'businessId',receipt->'reviewId') OR status->'sourceCompletenessVerified' IS DISTINCT FROM 'false'::jsonb OR status->'closeAuthorized' IS DISTINCT FROM 'false'::jsonb OR status->'superseded' IS DISTINCT FROM 'false'::jsonb OR jsonb_typeof(status->'sourceCurrent') IS DISTINCT FROM 'boolean' OR jsonb_typeof(status->'current') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_STATUS_REQUIRED';END IF;
 current_review:=status->'sourceCurrent'='true'::jsonb;
 IF NOT initial THEN
  IF jsonb_typeof(status->'predecessorCurrent') IS DISTINCT FROM 'boolean' OR(status->>'checkedReviews')::numeric NOT BETWEEN 1 AND 256 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_STATUS_REQUIRED';END IF;current_review:=current_review AND status->'predecessorCurrent'='true'::jsonb;
 END IF;
 IF status->'current' IS DISTINCT FROM to_jsonb(current_review) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_STATUS_REQUIRED';END IF;
 IF initial THEN
  IF source->'schemaVersion' IS DISTINCT FROM '6'::jsonb OR source->>'purpose' IS DISTINCT FROM 'owner.custody.initial.interval.inventory' OR receipt->>'profile' IS DISTINCT FROM 'crest.owner-custody-initial-review.v1' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_SOURCE_REQUIRED';END IF;
  cutover:=source->'cutoverBoundary';interval_source:=source->'intervalSource';starts_on:=(cutover->>'cutoverOn')::date;
  IF cutover->>'profile' IS DISTINCT FROM 'crest.owner-custody-cutover-boundary.v1' OR cutover->>'kind' IS DISTINCT FROM 'cutover_before_ordinary_activity' OR cutover->'openingPostingVerified' IS DISTINCT FROM 'true'::jsonb OR cutover->'sourceCompletenessVerified' IS DISTINCT FROM 'false'::jsonb OR cutover->'externalCoverageVerified' IS DISTINCT FROM 'false'::jsonb OR cutover->'closeAuthorized' IS DISTINCT FROM 'false'::jsonb OR cutover->>'reviewState' NOT IN('verified','verified_zero') OR cutover->>'sourceSha256' IS DISTINCT FROM encode(sha256(convert_to((cutover-'sourceSha256')::text,'UTF8')),'hex') OR(cutover->>'cutoverAt')::timestamptz AT TIME ZONE(cutover->>'timeZone')<>starts_on::timestamp OR(cutover->'businessId',cutover->'channelId',cutover->'accountId',cutover->'ownerId') IS DISTINCT FROM(interval_source->'businessId',interval_source->'channelId',interval_source->'accountId',interval_source->'ownerId') OR(interval_source#>'{openingBasis,id}',interval_source#>'{openingBasis,approvalId}',interval_source#>'{openingBasis,eventId}',interval_source#>'{openingBasis,sourceSha256}',interval_source#>'{openingBasis,planSha256}') IS DISTINCT FROM(cutover->'cutoverId',cutover->'approvalId',cutover->'eventId',cutover->'openingSourceSha256',cutover->'openingPlanSha256') OR(interval_source->>'financeSequence')::numeric<(cutover->>'openingCommitSequence')::numeric OR interval_source->>'fromExclusiveOn' IS DISTINCT FROM starts_on::text THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_CUTOVER_REQUIRED';END IF;
  IF cutover#>'{boundary,lotsAndControlTie}' IS DISTINCT FROM 'true'::jsonb OR cutover#>'{boundary,currentRangeHistoryVerified}' IS DISTINCT FROM 'true'::jsonb OR cutover#>>'{boundary,on}' IS DISTINCT FROM starts_on::text OR(cutover#>'{boundary,bookCents}',cutover#>'{boundary,bookCents}') IS DISTINCT FROM(cutover#>'{boundary,remainingLotCents}',cutover#>'{boundary,controlBalanceCents}') OR EXISTS(SELECT FROM jsonb_array_elements(interval_source->'movements')m WHERE(m->>'flow'='opening' AND m->'financeSequence' IS DISTINCT FROM cutover->'openingCommitSequence') OR(m->>'flow'<>'opening' AND((m->>'financeSequence')::numeric<=(cutover->>'openingCommitSequence')::numeric OR(m->>'effectiveOn')::date<starts_on))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_CUTOVER_REQUIRED';END IF;
  calculation:=crest_private.period_close_custody_graph_v168(interval_source,decisions||jsonb_build_object('sourceInventorySha256',interval_source->'sourceInventorySha256'),cutover->'boundary');zone_matches:=cutover->>'timeZone'=period_zone;
 ELSE
  interval_source:=source;starts_on:=(source->>'fromExclusiveOn')::date;
  IF body#>'{interval,fromExclusiveOn}' IS DISTINCT FROM source->'fromExclusiveOn' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_SOURCE_REQUIRED';END IF;
  calculation:=crest_private.period_close_custody_graph_v168(source,decisions,NULL);
 END IF;
 IF(body#>'{interval,channelId}',body#>'{interval,throughOn}',source->'channelId',source->'throughOn') IS DISTINCT FROM(interval_source->'channelId',interval_source->'throughOn',interval_source->'channelId',interval_source->'throughOn') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_SOURCE_REQUIRED';END IF;
 through_on:=(interval_source->>'throughOn')::date;
 IF through_on<period_start OR through_on>period_end THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_SCOPE_REQUIRED';END IF;
 IF marker IS NULL OR marker='null'::jsonb THEN
  IF row_data#>'{evidenceOrder,heads}' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_MEMBERSHIP_REQUIRED';END IF;
 ELSE
  IF NOT crest_private.period_close_custody_object_v168(marker,ARRAY['profile','businessId','reviewKind','reviewId','operationId','recoveryEpoch','channelId','sourceInventorySha256','baselineId','ordinal','evidenceSha256','bindingSha256']) OR marker->>'profile' IS DISTINCT FROM 'crest.custody-review-evidence-order.v1' OR(marker->'businessId',marker->'reviewKind',marker->'reviewId',marker->'operationId',marker->'recoveryEpoch',marker->'channelId',marker->'sourceInventorySha256') IS DISTINCT FROM(receipt->'businessId',row_data->'family',receipt->'reviewId',receipt->'operationId',receipt->'recoveryEpoch',interval_source->'channelId',source->'sourceInventorySha256') OR marker->>'bindingSha256' IS DISTINCT FROM encode(sha256(convert_to((marker-'bindingSha256')::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_MEMBERSHIP_REQUIRED';END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('envelopeId',e->'envelopeId','revisionId',e#>'{snapshot,reference,revisionId}') ORDER BY n),'[]'::jsonb) INTO actual_heads FROM jsonb_array_elements(interval_source->'envelopes') WITH ORDINALITY t(e,n);
  IF row_data#>'{evidenceOrder,heads}' IS DISTINCT FROM actual_heads THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SAVED_REVIEW_MEMBERSHIP_REQUIRED';END IF;ordered:=true;
 END IF;
 covers:=through_on=period_end AND(CASE WHEN initial THEN starts_on<=period_start ELSE starts_on<period_start END);boundary_review:=zone_matches AND(CASE WHEN initial THEN starts_on=period_start ELSE starts_on+1=period_start END);
 RETURN jsonb_build_object('reviewId',receipt->'reviewId','channelId',interval_source->'channelId','accountId',interval_source->'accountId','ownerId',interval_source->'ownerId','startsOn',starts_on,'startDateIncluded',initial,'throughOn',through_on,'current',current_review,'coversPeriod',covers,'periodBoundaryReview',boundary_review,'boundaryTimeZoneMatches',zone_matches,'currentMatchingReviewed',calculation->'currentMatchingReviewed','documentedAllocationCoverageVerified',calculation->'documentedAllocationCoverageVerified','decisionCalculationVerified',calculation->'decisionCalculationVerified','coveringReviewVerified',ordered AND covers AND boundary_review AND current_review AND calculation->'decisionCalculationVerified'='true'::jsonb,'endBookCents',interval_source->'endBookCents','controls',calculation->'controls','evidenceMembershipState',CASE WHEN ordered THEN 'verified' ELSE 'legacy' END,'sourceCompletenessVerified',false,'closeAuthorized',false);
END $review$;
REVOKE ALL ON FUNCTION crest_private.period_close_custody_saved_review_v168(jsonb,uuid,date,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_saved_review_v168(jsonb,uuid,date,date,text) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_custody_saved_review168.sql

-- BEGIN REVIEWED planning/proposals/period_close_policy168_v2.sql SHA256 821dc7cfc29f171d98f39dcaed84410154dd7c9bc319b0bcee8f66a476ebfc4b
-- Candidate168 close source policy v2: calculate custody from original saved sources.
-- Replaces the held v1 routine in this later fragment; earlier accepted SQL bytes stay unchanged.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.period_close_source_policy_v168(wire jsonb,confirmation jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $policy$
DECLARE custody_reviews jsonb; b jsonb:=wire->'snapshot';c jsonb:=b->'components';report jsonb:=b->'trialBalance';checks jsonb;blockers jsonb:='[]';exceptions jsonb:='[]';account_row jsonb;match_row jsonb;v jsonb;review jsonb;channel jsonb;statement jsonb;item jsonb;key text;required_from date;cursor_on date;closing_statement text;covered boolean;required boolean;active_channel boolean;group_name text;starts_on date;through_on date;row_number bigint;components text[]:=ARRAY['workflow','reconciliations','balances','physicalCounts','balanceReviews','outstanding','workDisclosures','costs','costReviews','costDuplicates','duplicateReviews','documentDuplicates','documentReviews','ownership','custodyReviews','ownerMatching','taxClassifications','suspense'];
BEGIN
 IF jsonb_typeof(b) IS DISTINCT FROM 'object' OR b->>'profile' IS DISTINCT FROM 'crest.period-close-source-snapshot.v1' OR b->>'baseSourceVersion' IS DISTINCT FROM '167' OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR NOT c?&components OR c-components<>'{}'::jsonb OR wire->>'sourceSha256' IS DISTINCT FROM encode(sha256(convert_to(b::text,'UTF8')),'hex') THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_snapshot_invalid'),'exceptions','[]'::jsonb);END IF;
 IF jsonb_typeof(c#>'{workflow,pendingDrafts}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{workflow,unbilledWork}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{reconciliations,accounts}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{reconciliations,statements}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{balances,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{physicalCounts,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{balanceReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{outstanding,statements}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{workDisclosures,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,expenseRevisions}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,billRevisions}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,postedExpenses}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,postedBills}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{duplicateReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{documentReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{ownership,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{custodyReviews,channels}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{custodyReviews,reviews}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{ownerMatching,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{taxClassifications,profiles}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{taxClassifications,costs,issues}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{suspense,rows}') IS DISTINCT FROM 'array' THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_inventory_missing'),'exceptions','[]'::jsonb);END IF;
 FOR key IN SELECT k FROM jsonb_object_keys(c)k LOOP
  v:=CASE WHEN key='outstanding' THEN c#>'{outstanding,reconciliations}' ELSE c->key END;
  IF v->>'businessId' IS DISTINCT FROM b->>'businessId' OR v->>'periodId' IS DISTINCT FROM b->>'periodId' OR v->>'periodGeneration' IS DISTINCT FROM b->>'periodGeneration' THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_scope_mismatch:'||key),'exceptions','[]'::jsonb);END IF;
 END LOOP;
 starts_on:=(b->>'startsOn')::date;through_on:=(b->>'throughOn')::date;
 checks:=jsonb_build_object('openings',b#>>'{opening,state}'='recorded' AND b#>>'{opening,receipt,cutoverOn}'<=b->>'startsOn' AND b#>>'{opening,receipt,timeZone}'=b->>'timeZone' AND(coalesce((b#>>'{setup,period,openingBoundary}')::boolean,false)=false OR b#>>'{opening,receipt,cutoverOn}'=b->>'startsOn') AND report#>'{coverage,openingBalancesIncluded}'='true'::jsonb AND report->>'coverageStart'<=b->>'startsOn',
 'receivables',report#>'{controls,receivablesTie}'='true'::jsonb,'customer_funds',report#>'{controls,customerFundsTie}'='true'::jsonb,'money_movements',report#>'{controls,moneyMovementsTie}'='true'::jsonb,'supplier_payables',report#>'{controls,supplierPayablesTie}'='true'::jsonb,
 'debt_and_other_liabilities',true,'tax_classification',true,'assets_and_prepaids',true,'cash_and_checks',true,'transit',true,'owner_custody',true,'reconciliations',true,'outstanding_items',true,
 'source_inventory',confirmation->'schemaVersion'='1'::jsonb AND confirmation->>'sourceSha256'=wire->>'sourceSha256' AND confirmation->'sourceInventoryConfirmed'='true'::jsonb);
 IF report->>'schemaVersion' IS DISTINCT FROM '15' OR report->>'businessId' IS DISTINCT FROM b->>'businessId' OR report->>'throughOn' IS DISTINCT FROM b->>'throughOn' OR NOT(report->'controls'?&ARRAY['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie']) OR EXISTS(SELECT FROM jsonb_each(report->'controls')x WHERE x.value IS DISTINCT FROM 'true'::jsonb) THEN blockers:=blockers||jsonb_build_array('ledger_or_source_controls');END IF;
 IF b->>'periodState' IS DISTINCT FROM 'open' THEN blockers:=blockers||jsonb_build_array('period_locked');END IF;
 SELECT coalesce(jsonb_agg(crest_private.period_close_custody_saved_review_v168(r,(b->>'businessId')::uuid,starts_on,through_on,b->>'timeZone')),'[]'::jsonb) INTO custody_reviews FROM jsonb_array_elements(c#>'{custodyReviews,reviews}')r;
 FOR account_row IN SELECT x FROM jsonb_array_elements(c#>'{balances,rows}')x LOOP
  group_name:=CASE WHEN account_row->>'controlKind'='tax_payable' THEN 'tax_classification' WHEN account_row->>'controlKind' IN('cash','checks') THEN 'cash_and_checks' WHEN account_row->>'controlKind'='transfer_transit' THEN 'transit' WHEN account_row->>'controlKind'='owner_custody' THEN 'owner_custody' WHEN account_row->>'controlKind' IN('debt','due_owner') OR account_row->'controlKind'='null'::jsonb AND account_row->>'accountType'='liability' THEN 'debt_and_other_liabilities' ELSE 'assets_and_prepaids' END;
  IF account_row->>'requirement' IS DISTINCT FROM group_name OR account_row->>'sourceState' IS NULL OR account_row->>'sourceState' NOT IN('matched','kernel_verified') THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  IF group_name IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit') THEN
   SELECT x INTO review FROM jsonb_array_elements(c#>'{balanceReviews,rows}')x WHERE x->>'accountId'=account_row->>'accountId';
   IF review IS NULL OR(account_row->'evidenceRequired'='true'::jsonb OR review->'reviewOperationId'<>'null'::jsonb) AND NOT COALESCE(review->'sourceCurrent'='true'::jsonb AND review->>'decision'='verified' AND review->'verified'='true'::jsonb,false) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  ELSIF group_name='cash_and_checks' AND account_row->'evidenceRequired'='true'::jsonb THEN
   IF NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{physicalCounts,rows}')r WHERE r#>>'{receipt,accountId}'=account_row->>'accountId' AND r->'sourceCurrent'='true'::jsonb AND r#>>'{receipt,reviewState}'='review_ready' AND r#>>'{receipt,sourceSha256}'=c#>>'{balances,sourceSha256}' AND r#>>'{receipt,periodGeneration}'=b->>'periodGeneration' AND r#>>'{receipt,bookCents}'=account_row->>'bookCents' AND r#>>'{receipt,asOfOn}'=b->>'throughOn') THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  ELSIF group_name='owner_custody' THEN
   IF account_row->>'sourceState' IS DISTINCT FROM 'matched' OR c#>'{balances,periodElapsed}' IS DISTINCT FROM 'true'::jsonb OR c#>>'{balances,asOfOn}' IS DISTINCT FROM b->>'throughOn' THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
   SELECT value INTO channel FROM jsonb_array_elements(c#>'{custodyReviews,channels}') WITH ORDINALITY WHERE value->>'accountId'=account_row->>'accountId' ORDER BY ordinality DESC LIMIT 1;
   IF channel IS NULL THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');CONTINUE;END IF;
   SELECT EXISTS(SELECT FROM(SELECT value,lead(value->>'effectiveFrom') OVER(ORDER BY ordinality) AS next_on FROM jsonb_array_elements(c#>'{custodyReviews,channels}') WITH ORDINALITY WHERE value->>'accountId'=account_row->>'accountId')x WHERE value->'active'='true'::jsonb AND(next_on IS NULL OR next_on>b->>'startsOn')) INTO active_channel;
   required:=account_row->'evidenceRequired'='true'::jsonb OR active_channel;
   IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o WHERE o->>'channelId'=channel->>'channelId' AND EXISTS(SELECT FROM jsonb_array_elements(o#>'{revisions,-1,content,allocations}')z WHERE z->>'scope'='unknown')) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
   IF required AND NOT EXISTS(SELECT FROM jsonb_array_elements(custody_reviews)r WHERE r->>'channelId'=channel->>'channelId' AND r->>'throughOn'=b->>'throughOn' AND r->'current'='true'::jsonb AND r->'coveringReviewVerified'='true'::jsonb AND r->'periodBoundaryReview'='true'::jsonb AND r->'boundaryTimeZoneMatches'='true'::jsonb AND r->'currentMatchingReviewed'='true'::jsonb AND r->'documentedAllocationCoverageVerified'='true'::jsonb AND r->'decisionCalculationVerified'='true'::jsonb AND r->>'evidenceMembershipState'='verified' AND r->'accountId'=channel->'accountId' AND r->'ownerId'=channel->'ownerId' AND r->>'endBookCents'=account_row->>'bookCents' AND NOT EXISTS(SELECT FROM jsonb_each(r->'controls')q WHERE q.value IS DISTINCT FROM 'true'::jsonb)) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{custodyReviews,channels}')x WHERE x->>'channelId'=o->>'channelId')) OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{custodyReviews,channels}')x WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{balances,rows}')a WHERE a->>'controlKind'='owner_custody' AND a->>'accountId'=x->>'accountId')) THEN checks:=jsonb_set(checks,'{owner_custody}','false');END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{taxClassifications,profiles}')p WHERE p->>'treatment'='unresolved' OR p->'synthetic' IS DISTINCT FROM 'false'::jsonb OR p->>'scopeIssueCount'<>'0' OR p->>'exemptionIssueCount'<>'0') OR c#>'{taxClassifications,costs,issues}'<>'[]'::jsonb THEN checks:=jsonb_set(checks,'{tax_classification}','false');END IF;
 FOR match_row IN SELECT x FROM jsonb_array_elements(c#>'{ownerMatching,rows}')x LOOP
  IF NOT COALESCE(crest_private.period_close_owner_match_resolved_v168(match_row,c#>'{ownerMatching,rows}',c->'ownership',starts_on,through_on),false) THEN checks:=jsonb_set(checks,'{money_movements}','false');END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o CROSS JOIN LATERAL jsonb_array_elements(o#>'{revisions,-1,content,allocations}')a WHERE a->>'scope'='unknown') THEN blockers:=blockers||jsonb_build_array('ownership_unresolved');END IF;
 FOR account_row IN SELECT x FROM jsonb_array_elements(c#>'{reconciliations,accounts}')x LOOP
  cursor_on:=(account_row->>'requiredFrom')::date;covered:=false;closing_statement:=NULL;
  IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{reconciliations,statements}')x CROSS JOIN jsonb_array_elements(c#>'{reconciliations,statements}')y WHERE x->>'accountId'=account_row->>'accountId' AND y->>'accountId'=account_row->>'accountId' AND x#>>'{verification,state}'='current' AND y#>>'{verification,state}'='current' AND x->>'statementId'<y->>'statementId' AND x->>'startsOn'<=y->>'endsOn' AND y->>'startsOn'<=x->>'endsOn') THEN checks:=jsonb_set(checks,'{reconciliations}','false');checks:=jsonb_set(checks,'{outstanding_items}','false');CONTINUE;END IF;
  FOR statement IN SELECT x FROM jsonb_array_elements(c#>'{reconciliations,statements}')x WHERE x->>'accountId'=account_row->>'accountId' AND x#>>'{verification,state}'='current' ORDER BY x->>'startsOn',x->>'endsOn',x->>'statementId' LOOP
   IF(statement->>'endsOn')::date<cursor_on THEN CONTINUE;END IF;
   IF(statement->>'startsOn')::date>cursor_on THEN EXIT;END IF;
   IF(statement->>'endsOn')::date>=(account_row->>'requiredThrough')::date THEN covered:=true;IF statement->>'endsOn'=account_row->>'requiredThrough' THEN closing_statement:=statement->>'statementId';END IF;EXIT;END IF;
   cursor_on:=(statement->>'endsOn')::date+1;
  END LOOP;
  IF NOT covered OR closing_statement IS NULL THEN checks:=jsonb_set(checks,'{reconciliations}','false');END IF;
  IF NOT covered OR closing_statement IS NULL OR NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{outstanding,statements}')s WHERE s->>'statementId'=closing_statement AND s->'supported'='true'::jsonb) THEN checks:=jsonb_set(checks,'{outstanding_items}','false');END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{suspense,rows}')s WHERE jsonb_array_length(s->'lines')>0) THEN blockers:=blockers||jsonb_build_array('suspense_unresolved');END IF;
 IF c#>'{duplicateReviews,allCandidatesReviewed}' IS DISTINCT FROM 'true'::jsonb OR c#>'{documentReviews,allCandidatesReviewed}' IS DISTINCT FROM 'true'::jsonb THEN blockers:=blockers||jsonb_build_array('duplicate_candidates_unresolved');END IF;
 IF EXISTS(WITH expenses AS(SELECT DISTINCT ON(x->>'expenseId')x FROM jsonb_array_elements(c#>'{costs,expenseRevisions}')x ORDER BY x->>'expenseId',(x->>'revision')::bigint DESC),bills AS(SELECT DISTINCT ON(x->>'billId')x FROM jsonb_array_elements(c#>'{costs,billRevisions}')x ORDER BY x->>'billId',(x->>'revision')::bigint DESC),dates AS(
 SELECT x#>>'{payload,paidOn}' AS on_date FROM expenses WHERE x#>'{payload,voided}'='false'::jsonb
 UNION ALL SELECT x#>>'{payload,incurredOn}' FROM bills WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{costs,supplierCancellations}')z WHERE z->>'billId'=x->>'billId'))
 SELECT FROM dates WHERE on_date>b->>'throughOn' OR on_date<coalesce(c#>>'{costs,approvedCutover,cutoverOn}',CASE WHEN c#>'{costs,openingBoundary}'='true'::jsonb THEN b->>'startsOn' ELSE '0001-01-01' END)) THEN blockers:=blockers||jsonb_build_array('cost_boundary_unresolved');END IF;
 IF c#>'{workDisclosures,qualifiedDisclosuresComplete}' IS DISTINCT FROM 'true'::jsonb OR c#>'{costReviews,qualifiedDisclosuresComplete}' IS DISTINCT FROM 'true'::jsonb
 OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{workDisclosures,rows}')r WHERE r->'sourceCurrent' IS DISTINCT FROM 'true'::jsonb OR r->>'decision' IS DISTINCT FROM 'disclose_for_qualified_close' OR r->'disclosureApproved' IS DISTINCT FROM 'true'::jsonb)
 OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{costReviews,rows}')r WHERE r->'sourceCurrent' IS DISTINCT FROM 'true'::jsonb OR r->>'decision' IS DISTINCT FROM 'disclose_for_qualified_close' OR r->'disclosureApproved' IS DISTINCT FROM 'true'::jsonb)
 THEN blockers:=blockers||jsonb_build_array('required_disclosures_missing');END IF;
 FOR item IN SELECT x FROM jsonb_array_elements(c#>'{workflow,pendingDrafts}')x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'draftRevisionId','kind','pending_draft','sourceSha256',c#>'{workflow,sourceSha256}'));END LOOP;
 FOR item IN SELECT x FROM jsonb_array_elements(c#>'{workflow,unbilledWork}')x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'outcomeId','kind','unbilled_work','sourceSha256',c#>'{workflow,sourceSha256}'));END LOOP;
 FOR item IN SELECT x->'item' FROM jsonb_array_elements(crest_private.close_cost_pending_items(c->'costs'))x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'operationId','kind','pending_draft','sourceSha256',c#>'{costs,sourceSha256}'));END LOOP;
 IF jsonb_array_length(exceptions)<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(exceptions)x) THEN blockers:=blockers||jsonb_build_array('exception_identity_conflict');END IF;
 FOR key IN SELECT k FROM jsonb_object_keys(checks)k ORDER BY k LOOP IF checks->key IS DISTINCT FROM 'true'::jsonb THEN blockers:=blockers||jsonb_build_array('control:'||key);END IF;END LOOP;
 RETURN jsonb_build_object('profile','crest.period-close-source-policy.v2','ready',jsonb_array_length(blockers)=0,'checks',checks,'blockers',blockers,'exceptions',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'id'),'[]'::jsonb) FROM jsonb_array_elements(exceptions)x));
END $policy$;
REVOKE ALL ON FUNCTION crest_private.period_close_source_policy_v168(jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_source_policy_v168(jsonb,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_policy168_v2.sql

-- BEGIN REVIEWED planning/proposals/period_close_report_binding168.sql SHA256 1f47269eb97320538ae20177a7606cc0662a25a8255cc7472b2a8dc738d9b052
-- Candidate168 report wire/parsed binding. Preserve the exact original report;
-- independently derive only the application parser's refund pagination flag.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_plan_report_v168(original jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $report$
DECLARE due jsonb:=original->'refundDue';shown integer;total numeric;
BEGIN
 IF original->'schemaVersion' IS DISTINCT FROM '15'::jsonb OR jsonb_typeof(due) IS DISTINCT FROM 'object' OR NOT due?&ARRAY['count','totalCents','rows'] OR due-ARRAY['count','totalCents','rows']<>'{}'::jsonb OR jsonb_typeof(due->'count') IS DISTINCT FROM 'string' OR due->>'count'!~'^(0|[1-9][0-9]{0,29})$' OR jsonb_typeof(due->'totalCents') IS DISTINCT FROM 'string' OR due->>'totalCents'!~'^(0|[1-9][0-9]{0,29})$' OR jsonb_typeof(due->'rows') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_REPORT_REQUIRED';END IF;
 total:=(due->>'count')::numeric;shown:=jsonb_array_length(due->'rows');
 IF shown<>least(total,100) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_REPORT_REQUIRED';END IF;
 RETURN jsonb_set(original,'{refundDue,truncated}',to_jsonb(total>shown));
END $report$;
REVOKE ALL ON FUNCTION crest_private.period_close_plan_report_v168(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_plan_report_v168(jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_report_binding168.sql

-- BEGIN REVIEWED planning/proposals/period_close_report_evidence168.sql SHA256 26d479eda6959661ae22e9e59da0657c484c3cc1ef05c78e5fbe2f856c5cb207
-- Candidate168 exact normalized-plan/original-report binding in retained receipts.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.period_closing_receipt(business uuid,closing uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $receipt$
DECLARE saved crest.accounting_period_closes;period crest.accounting_periods;locked crest.accounting_period_locks;body jsonb;material jsonb;result jsonb;op record;request jsonb;required_checks text[]:=ARRAY['openings','receivables','customer_funds','money_movements','supplier_payables','debt_and_other_liabilities','tax_classification','assets_and_prepaids','cash_and_checks','transit','owner_custody','reconciliations','outstanding_items','source_inventory'];
BEGIN
 SELECT * INTO STRICT saved FROM crest.accounting_period_closes WHERE business_id=business AND id=closing;
 SELECT * INTO STRICT period FROM crest.accounting_periods WHERE business_id=business AND id=saved.period_id;
 SELECT * INTO STRICT locked FROM crest.accounting_period_locks WHERE business_id=business AND id=saved.lock_id;
 body:=saved.source_snapshot->'snapshot';material:=saved.plan_material;
 IF octet_length(to_jsonb(saved)::text)>12582912 OR body->>'profile' IS DISTINCT FROM 'crest.period-close-source-snapshot.v1' OR body->>'businessId' IS DISTINCT FROM business::text OR body->>'periodId' IS DISTINCT FROM period.id::text
 OR body->>'periodGeneration' IS DISTINCT FROM saved.expected_generation::text OR body->>'periodState' IS DISTINCT FROM 'open' OR body->>'startsOn' IS DISTINCT FROM period.starts_on::text OR body->>'throughOn' IS DISTINCT FROM period.through_on::text OR body->>'timeZone' IS DISTINCT FROM period.time_zone
 OR saved.source_snapshot->>'sourceSha256' IS DISTINCT FROM saved.source_snapshot_sha256 OR saved.source_snapshot_sha256 IS DISTINCT FROM encode(sha256(convert_to(body::text,'UTF8')),'hex')
 OR saved.report_original IS DISTINCT FROM body->'trialBalance' OR saved.report_sha256 IS DISTINCT FROM encode(sha256(convert_to(saved.report_original::text,'UTF8')),'hex')
 OR saved.plan_sha256 IS DISTINCT FROM encode(sha256(convert_to(material::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_SOURCE_EVIDENCE_REQUIRED';END IF;
 IF saved.report_original->>'schemaVersion' IS DISTINCT FROM '15' OR saved.report_original->>'businessId' IS DISTINCT FROM business::text OR saved.report_original->>'throughOn' IS DISTINCT FROM period.through_on::text
 OR saved.report_original#>'{coverage,openingBalancesIncluded}' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(saved.report_original->'controls') IS DISTINCT FROM 'object'
 OR NOT(saved.report_original->'controls'?&ARRAY['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie'])
 OR EXISTS(SELECT FROM jsonb_each(saved.report_original->'controls')c WHERE c.value IS DISTINCT FROM 'true'::jsonb)
 OR period.through_on>=(saved.created_at AT TIME ZONE period.time_zone)::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_REPORT_EVIDENCE_REQUIRED';END IF;
 IF material->>'profile' IS DISTINCT FROM 'crest.period-closing-plan.v1' OR material->>'businessId' IS DISTINCT FROM business::text OR material->>'periodId' IS DISTINCT FROM period.id::text OR material->>'expectedGeneration' IS DISTINCT FROM saved.expected_generation::text OR material->>'sourceSnapshotSha256' IS DISTINCT FROM saved.source_snapshot_sha256
 OR material#>'{review,basis,report}' IS DISTINCT FROM crest_private.period_close_plan_report_v168(saved.report_original)
 OR material->>'state' IS DISTINCT FROM 'ready' OR material->>'kind' IS DISTINCT FROM saved.kind OR material->'confirmation' IS DISTINCT FROM saved.source_confirmation OR saved.source_confirmation->>'reason' IS DISTINCT FROM saved.reason OR saved.source_confirmation->>'sourceSha256' IS DISTINCT FROM saved.source_snapshot_sha256 OR saved.source_confirmation->'sourceInventoryConfirmed' IS DISTINCT FROM 'true'::jsonb
 OR material->'lockAuthorized' IS DISTINCT FROM 'false'::jsonb OR material->'lockPerformed' IS DISTINCT FROM 'false'::jsonb OR material->'completeBooks' IS DISTINCT FROM 'false'::jsonb OR material#>>'{review,state}' IS DISTINCT FROM 'review_ready' OR material#>'{review,basis,exceptionsComplete}' IS DISTINCT FROM 'true'::jsonb
 OR material#>'{review,basis,exceptions}' IS DISTINCT FROM saved.exception_register OR jsonb_typeof(material#>'{review,blockers}') IS DISTINCT FROM 'array' OR material#>'{review,blockers}'<>'[]'::jsonb
 OR jsonb_typeof(material#>'{review,basis,checks}') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_PLAN_EVIDENCE_REQUIRED';END IF;
 IF (SELECT array_agg(c->>'requirement' ORDER BY c->>'requirement') FROM jsonb_array_elements(material#>'{review,basis,checks}')c) IS DISTINCT FROM(SELECT array_agg(x ORDER BY x) FROM unnest(required_checks)x)
 OR EXISTS(SELECT FROM jsonb_array_elements(material#>'{review,basis,checks}')c WHERE c->>'state' IS DISTINCT FROM 'verified' OR jsonb_typeof(c->'evidence') IS DISTINCT FROM 'object')
 OR (saved.kind='clean') IS DISTINCT FROM(jsonb_array_length(saved.exception_register)=0)
 OR EXISTS(SELECT FROM jsonb_array_elements(saved.exception_register)e WHERE e->>'kind' IS NULL OR e->>'kind' NOT IN('pending_draft','unbilled_work'))
 OR EXISTS(SELECT FROM jsonb_array_elements_text(saved.reconciliation_ids)x WHERE x!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')
 OR(SELECT count(*) FROM jsonb_array_elements_text(saved.reconciliation_ids))<>(SELECT count(DISTINCT x) FROM jsonb_array_elements_text(saved.reconciliation_ids)x)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_CONTROL_EVIDENCE_REQUIRED';END IF;
 IF material#>'{review,basis,period}' IS DISTINCT FROM jsonb_build_object('id',period.id,'businessId',business,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary,'state','open','generation',saved.expected_generation::text)
 OR material#>>'{review,basis,sourceSha256}' IS DISTINCT FROM saved.source_snapshot_sha256
 OR saved.reconciliation_ids IS DISTINCT FROM(SELECT coalesce(jsonb_agg(to_jsonb(id) ORDER BY id),'[]'::jsonb) FROM(SELECT DISTINCT s#>>'{verification,receipt,reconciliationId}' AS id FROM jsonb_array_elements(body#>'{components,reconciliations,statements}')s WHERE s#>>'{verification,state}'='current')r)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_LINKED_EVIDENCE_REQUIRED';END IF;
 IF jsonb_array_length(saved.exception_register)>0 AND(jsonb_typeof(material#>'{review,basis,disclosure}') IS DISTINCT FROM 'object' OR material#>'{review,basis,disclosure,exceptionIds}' IS DISTINCT FROM(SELECT jsonb_agg(e->'id' ORDER BY e->>'id') FROM jsonb_array_elements(saved.exception_register)e)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_DISCLOSURE_REQUIRED';END IF;
 IF(locked.period_id,locked.generation,locked.state,locked.created_by,locked.operation_id,locked.evidence_ref) IS DISTINCT FROM(saved.period_id,saved.locked_generation,'locked'::text,saved.created_by,saved.operation_id,'crest.period-close:'||saved.id::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_LOCK_EVIDENCE_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'profile','crest.period-closing.v1','businessId',business,'closingId',saved.id,'periodId',period.id,'scope',jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary),'previousGeneration',saved.expected_generation::text,'lockedGeneration',saved.locked_generation::text,'lockId',saved.lock_id,'kind',saved.kind,'sourceSnapshotSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'reportSha256',saved.report_sha256,'exceptionCount',jsonb_array_length(saved.exception_register)::text,'exceptionRegisterSha256',encode(sha256(convert_to(saved.exception_register::text,'UTF8')),'hex'),'reconciliationCount',jsonb_array_length(saved.reconciliation_ids)::text,'reconciliationIdsSha256',encode(sha256(convert_to(saved.reconciliation_ids::text,'UTF8')),'hex'),'sourceCoverageEvidence',saved.source_confirmation->'evidence','reason',saved.reason,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'actorId',saved.created_by,'recordedAt',to_char(saved.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'ownerDeclaredSourceCompleteness',true,'periodGenerationAdvanced',true,'originalEvidenceRetained',true,'postedHistoryChanged',false,'lockPerformed',true,'completeBooks',false);
 SELECT command_type,state,schema_version,result_schema_version,actor_id,created_by,recovery_epoch,origin,import_row_id,payload_hash,result,created_at,committed_at INTO STRICT op FROM crest_private.operations WHERE business_id=business AND operation_id=saved.operation_id;
 request:=jsonb_build_object('reference',jsonb_build_object('operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'closingId',saved.id),'periodId',saved.period_id,'expectedGeneration',saved.expected_generation::text,'sourceSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'confirmation',saved.source_confirmation);
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.recovery_epoch,op.origin) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,1,1,saved.created_by,saved.created_by,saved.recovery_epoch,'manual'::text) OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM result OR saved.created_at<op.created_at OR saved.created_at>op.committed_at
 OR op.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.period.close',1,business,saved.created_by,saved.recovery_epoch,request)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=saved.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.business_id=business AND a.operation_id=saved.operation_id AND a.entity_kind='accounting_period_closes' AND a.entity_id=saved.id AND a.action='close' AND a.entity_version=1 AND a.reason=saved.reason AND a.actor_id=saved.created_by AND a.created_by=saved.created_by AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',result))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_HISTORY_REQUIRED';END IF;
 RETURN result;
END $receipt$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_report_evidence168.sql

-- BEGIN REVIEWED planning/proposals/period_close_report_evidence168_v2.sql SHA256 41b6fb217f2f6d1d669239d24f3ccd91a79fd74c9be8b58aa3859f2516a78352
-- Candidate168 retained receipt v2: qualify operation result independently from the receipt variable.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.period_closing_receipt(business uuid,closing uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $receipt$
DECLARE saved crest.accounting_period_closes;period crest.accounting_periods;locked crest.accounting_period_locks;body jsonb;material jsonb;result jsonb;op record;request jsonb;required_checks text[]:=ARRAY['openings','receivables','customer_funds','money_movements','supplier_payables','debt_and_other_liabilities','tax_classification','assets_and_prepaids','cash_and_checks','transit','owner_custody','reconciliations','outstanding_items','source_inventory'];
BEGIN
 SELECT * INTO STRICT saved FROM crest.accounting_period_closes WHERE business_id=business AND id=closing;
 SELECT * INTO STRICT period FROM crest.accounting_periods WHERE business_id=business AND id=saved.period_id;
 SELECT * INTO STRICT locked FROM crest.accounting_period_locks WHERE business_id=business AND id=saved.lock_id;
 body:=saved.source_snapshot->'snapshot';material:=saved.plan_material;
 IF octet_length(to_jsonb(saved)::text)>12582912 OR body->>'profile' IS DISTINCT FROM 'crest.period-close-source-snapshot.v1' OR body->>'businessId' IS DISTINCT FROM business::text OR body->>'periodId' IS DISTINCT FROM period.id::text
 OR body->>'periodGeneration' IS DISTINCT FROM saved.expected_generation::text OR body->>'periodState' IS DISTINCT FROM 'open' OR body->>'startsOn' IS DISTINCT FROM period.starts_on::text OR body->>'throughOn' IS DISTINCT FROM period.through_on::text OR body->>'timeZone' IS DISTINCT FROM period.time_zone
 OR saved.source_snapshot->>'sourceSha256' IS DISTINCT FROM saved.source_snapshot_sha256 OR saved.source_snapshot_sha256 IS DISTINCT FROM encode(sha256(convert_to(body::text,'UTF8')),'hex')
 OR saved.report_original IS DISTINCT FROM body->'trialBalance' OR saved.report_sha256 IS DISTINCT FROM encode(sha256(convert_to(saved.report_original::text,'UTF8')),'hex')
 OR saved.plan_sha256 IS DISTINCT FROM encode(sha256(convert_to(material::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_SOURCE_EVIDENCE_REQUIRED';END IF;
 IF saved.report_original->>'schemaVersion' IS DISTINCT FROM '15' OR saved.report_original->>'businessId' IS DISTINCT FROM business::text OR saved.report_original->>'throughOn' IS DISTINCT FROM period.through_on::text
 OR saved.report_original#>'{coverage,openingBalancesIncluded}' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(saved.report_original->'controls') IS DISTINCT FROM 'object'
 OR NOT(saved.report_original->'controls'?&ARRAY['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie'])
 OR EXISTS(SELECT FROM jsonb_each(saved.report_original->'controls')c WHERE c.value IS DISTINCT FROM 'true'::jsonb)
 OR period.through_on>=(saved.created_at AT TIME ZONE period.time_zone)::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_REPORT_EVIDENCE_REQUIRED';END IF;
 IF material->>'profile' IS DISTINCT FROM 'crest.period-closing-plan.v1' OR material->>'businessId' IS DISTINCT FROM business::text OR material->>'periodId' IS DISTINCT FROM period.id::text OR material->>'expectedGeneration' IS DISTINCT FROM saved.expected_generation::text OR material->>'sourceSnapshotSha256' IS DISTINCT FROM saved.source_snapshot_sha256
 OR material#>'{review,basis,report}' IS DISTINCT FROM crest_private.period_close_plan_report_v168(saved.report_original)
 OR material->>'state' IS DISTINCT FROM 'ready' OR material->>'kind' IS DISTINCT FROM saved.kind OR material->'confirmation' IS DISTINCT FROM saved.source_confirmation OR saved.source_confirmation->>'reason' IS DISTINCT FROM saved.reason OR saved.source_confirmation->>'sourceSha256' IS DISTINCT FROM saved.source_snapshot_sha256 OR saved.source_confirmation->'sourceInventoryConfirmed' IS DISTINCT FROM 'true'::jsonb
 OR material->'lockAuthorized' IS DISTINCT FROM 'false'::jsonb OR material->'lockPerformed' IS DISTINCT FROM 'false'::jsonb OR material->'completeBooks' IS DISTINCT FROM 'false'::jsonb OR material#>>'{review,state}' IS DISTINCT FROM 'review_ready' OR material#>'{review,basis,exceptionsComplete}' IS DISTINCT FROM 'true'::jsonb
 OR material#>'{review,basis,exceptions}' IS DISTINCT FROM saved.exception_register OR jsonb_typeof(material#>'{review,blockers}') IS DISTINCT FROM 'array' OR material#>'{review,blockers}'<>'[]'::jsonb
 OR jsonb_typeof(material#>'{review,basis,checks}') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_PLAN_EVIDENCE_REQUIRED';END IF;
 IF (SELECT array_agg(c->>'requirement' ORDER BY c->>'requirement') FROM jsonb_array_elements(material#>'{review,basis,checks}')c) IS DISTINCT FROM(SELECT array_agg(x ORDER BY x) FROM unnest(required_checks)x)
 OR EXISTS(SELECT FROM jsonb_array_elements(material#>'{review,basis,checks}')c WHERE c->>'state' IS DISTINCT FROM 'verified' OR jsonb_typeof(c->'evidence') IS DISTINCT FROM 'object')
 OR (saved.kind='clean') IS DISTINCT FROM(jsonb_array_length(saved.exception_register)=0)
 OR EXISTS(SELECT FROM jsonb_array_elements(saved.exception_register)e WHERE e->>'kind' IS NULL OR e->>'kind' NOT IN('pending_draft','unbilled_work'))
 OR EXISTS(SELECT FROM jsonb_array_elements_text(saved.reconciliation_ids)x WHERE x!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')
 OR(SELECT count(*) FROM jsonb_array_elements_text(saved.reconciliation_ids))<>(SELECT count(DISTINCT x) FROM jsonb_array_elements_text(saved.reconciliation_ids)x)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_CONTROL_EVIDENCE_REQUIRED';END IF;
 IF material#>'{review,basis,period}' IS DISTINCT FROM jsonb_build_object('id',period.id,'businessId',business,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary,'state','open','generation',saved.expected_generation::text)
 OR material#>>'{review,basis,sourceSha256}' IS DISTINCT FROM saved.source_snapshot_sha256
 OR saved.reconciliation_ids IS DISTINCT FROM(SELECT coalesce(jsonb_agg(to_jsonb(id) ORDER BY id),'[]'::jsonb) FROM(SELECT DISTINCT s#>>'{verification,receipt,reconciliationId}' AS id FROM jsonb_array_elements(body#>'{components,reconciliations,statements}')s WHERE s#>>'{verification,state}'='current')r)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_LINKED_EVIDENCE_REQUIRED';END IF;
 IF jsonb_array_length(saved.exception_register)>0 AND(jsonb_typeof(material#>'{review,basis,disclosure}') IS DISTINCT FROM 'object' OR material#>'{review,basis,disclosure,exceptionIds}' IS DISTINCT FROM(SELECT jsonb_agg(e->'id' ORDER BY e->>'id') FROM jsonb_array_elements(saved.exception_register)e)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_DISCLOSURE_REQUIRED';END IF;
 IF(locked.period_id,locked.generation,locked.state,locked.created_by,locked.operation_id,locked.evidence_ref) IS DISTINCT FROM(saved.period_id,saved.locked_generation,'locked'::text,saved.created_by,saved.operation_id,'crest.period-close:'||saved.id::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_LOCK_EVIDENCE_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'profile','crest.period-closing.v1','businessId',business,'closingId',saved.id,'periodId',period.id,'scope',jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary),'previousGeneration',saved.expected_generation::text,'lockedGeneration',saved.locked_generation::text,'lockId',saved.lock_id,'kind',saved.kind,'sourceSnapshotSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'reportSha256',saved.report_sha256,'exceptionCount',jsonb_array_length(saved.exception_register)::text,'exceptionRegisterSha256',encode(sha256(convert_to(saved.exception_register::text,'UTF8')),'hex'),'reconciliationCount',jsonb_array_length(saved.reconciliation_ids)::text,'reconciliationIdsSha256',encode(sha256(convert_to(saved.reconciliation_ids::text,'UTF8')),'hex'),'sourceCoverageEvidence',saved.source_confirmation->'evidence','reason',saved.reason,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'actorId',saved.created_by,'recordedAt',to_char(saved.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'ownerDeclaredSourceCompleteness',true,'periodGenerationAdvanced',true,'originalEvidenceRetained',true,'postedHistoryChanged',false,'lockPerformed',true,'completeBooks',false);
 SELECT o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.created_by,o.recovery_epoch,o.origin,o.import_row_id,o.payload_hash,o.result,o.created_at,o.committed_at INTO STRICT op FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=saved.operation_id;
 request:=jsonb_build_object('reference',jsonb_build_object('operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'closingId',saved.id),'periodId',saved.period_id,'expectedGeneration',saved.expected_generation::text,'sourceSha256',saved.source_snapshot_sha256,'planSha256',saved.plan_sha256,'confirmation',saved.source_confirmation);
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.recovery_epoch,op.origin) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,1,1,saved.created_by,saved.created_by,saved.recovery_epoch,'manual'::text) OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM result OR saved.created_at<op.created_at OR saved.created_at>op.committed_at
 OR op.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.period.close',1,business,saved.created_by,saved.recovery_epoch,request)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=saved.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.business_id=business AND a.operation_id=saved.operation_id AND a.entity_kind='accounting_period_closes' AND a.entity_id=saved.id AND a.action='close' AND a.entity_version=1 AND a.reason=saved.reason AND a.actor_id=saved.created_by AND a.created_by=saved.created_by AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',result))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_HISTORY_REQUIRED';END IF;
 RETURN result;
END $receipt$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END REVIEWED planning/proposals/period_close_report_evidence168_v2.sql

-- BEGIN REVIEWED planning/proposals/period_close_command168_v2.sql SHA256 13f033b480869534955d4ec65904d8e5e93be2f80fe5691139d89bcb8d7a4c91
-- Candidate168 close command v2: verify the independently normalized report.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.close_fictional_accounting_period_v168(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,body jsonb,plan_material jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $close$
DECLARE ref jsonb;confirmation jsonb;evidence jsonb;operation uuid;closing uuid;expected bigint;digest text;old crest_private.operations;period crest.accounting_periods;generation bigint;wire jsonb;policy jsonb;plan_exceptions jsonb;reconciliations jsonb;new_lock uuid:=gen_random_uuid();claimed uuid;saved crest.accounting_period_closes;receipt jsonb;field text;kind_name text;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation'] OR body-ARRAY['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation']<>'{}'::jsonb OR octet_length(body::text)>16384 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 ref:=body->'reference';confirmation:=body->'confirmation';evidence:=confirmation->'evidence';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','closingId'] OR ref-ARRAY['operationId','recoveryEpoch','closingId']<>'{}'::jsonb OR EXISTS(SELECT FROM jsonb_each(ref)x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT x.value) FROM jsonb_each(ref)x)<>3
 OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR body->>'periodId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR jsonb_typeof(body->'expectedGeneration') IS DISTINCT FROM 'string' OR body->>'expectedGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'expectedGeneration')::numeric>=9223372036854775807 OR(body->>'expectedGeneration')::numeric%2<>0
 OR jsonb_typeof(confirmation) IS DISTINCT FROM 'object' OR NOT confirmation?&ARRAY['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason'] OR confirmation-ARRAY['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason']<>'{}'::jsonb
 OR confirmation->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR confirmation->'sourceInventoryConfirmed' IS DISTINCT FROM 'true'::jsonb OR confirmation->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 200 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(confirmation->'reason') IS DISTINCT FROM 'string' OR char_length(confirmation->>'reason') NOT BETWEEN 1 AND 1000 OR confirmation->>'reason'<>btrim(confirmation->>'reason') OR confirmation->>'reason'~'[[:cntrl:]]' OR epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['sourceSha256','planSha256'] LOOP IF jsonb_typeof(body->field) IS DISTINCT FROM 'string' OR body->>field!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;END LOOP;
 IF jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(plan_material) IS DISTINCT FROM 'object' OR octet_length(plan_material::text)>7340032 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 operation:=(ref->>'operationId')::uuid;closing:=(ref->>'closingId')::uuid;expected:=(body->>'expectedGeneration')::bigint;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.close',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO old FROM crest_private.operations WHERE business_id=business AND operation_id=operation;
 IF FOUND THEN IF(old.command_type,old.state,old.recovery_epoch,old.payload_hash) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.period_closing_receipt(business,closing));END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=(body->>'periodId')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id;
 IF generation<>expected OR generation%2<>0 THEN RETURN jsonb_build_object('state','conflict','reason','generation');END IF;
 wire:=crest_commands.read_fictional_period_close_sources_v168($1,$2,$3,$4,$5,$6,$7,$8,period.id,expected);
 IF wire->>'sourceSha256'<>body->>'sourceSha256' THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 policy:=crest_private.period_close_source_policy_v168(wire,confirmation);
 IF policy->'ready' IS DISTINCT FROM 'true'::jsonb THEN RETURN jsonb_build_object('state','blocked','blockers',policy->'blockers');END IF;
 IF plan_material->>'profile' IS DISTINCT FROM 'crest.period-closing-plan.v1' OR plan_material->>'businessId' IS DISTINCT FROM business::text OR plan_material->>'periodId' IS DISTINCT FROM period.id::text OR plan_material->>'expectedGeneration' IS DISTINCT FROM expected::text OR plan_material->>'sourceSnapshotSha256' IS DISTINCT FROM wire->>'sourceSha256' OR plan_material->'confirmation' IS DISTINCT FROM confirmation OR plan_material->>'state' IS DISTINCT FROM 'ready'
 OR encode(sha256(convert_to(plan_material::text,'UTF8')),'hex')<>body->>'planSha256' OR plan_material#>'{review,basis,report}' IS DISTINCT FROM crest_private.period_close_plan_report_v168(wire#>'{snapshot,trialBalance}')
 THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',e->'id','kind',e->'kind','sourceSha256',e#>'{evidence,sha256}') ORDER BY e->>'id'),'[]'::jsonb) INTO plan_exceptions FROM jsonb_array_elements(plan_material#>'{review,basis,exceptions}')e;
 IF plan_exceptions IS DISTINCT FROM policy->'exceptions' THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 kind_name:=CASE WHEN jsonb_array_length(policy->'exceptions')=0 THEN 'clean' ELSE 'qualified' END;
 IF plan_material->>'kind' IS DISTINCT FROM kind_name THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(id) ORDER BY id),'[]'::jsonb) INTO reconciliations FROM(SELECT DISTINCT s#>>'{verification,receipt,reconciliationId}' AS id FROM jsonb_array_elements(wire#>'{snapshot,components,reconciliations,statements}')s WHERE s#>>'{verification,state}'='current')r;
 IF octet_length(wire::text)+octet_length(plan_material::text)+octet_length((wire#>'{snapshot,trialBalance}')::text)+octet_length((plan_material#>'{review,basis,exceptions}')::text)+octet_length(reconciliations::text)>12517376 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSING_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.period.close',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest.accounting_period_closes(id,business_id,period_id,lock_id,expected_generation,kind,source_snapshot,source_snapshot_sha256,plan_material,plan_sha256,report_original,report_sha256,reconciliation_ids,exception_register,source_confirmation,reason,operation_id,recovery_epoch,created_by)
 VALUES(closing,business,period.id,new_lock,expected,kind_name,wire,wire->>'sourceSha256',plan_material,body->>'planSha256',wire#>'{snapshot,trialBalance}',encode(sha256(convert_to((wire#>'{snapshot,trialBalance}')::text,'UTF8')),'hex'),reconciliations,plan_material#>'{review,basis,exceptions}',confirmation,confirmation->>'reason',operation,epoch,actor) RETURNING * INTO saved;
 INSERT INTO crest.accounting_period_locks(id,business_id,period_id,generation,state,evidence_ref,created_by,operation_id) VALUES(new_lock,business,period.id,expected+1,'locked','crest.period-close:'||closing::text,actor,operation);
 receipt:=crest_private.period_closing_receipt_body_v168(saved,period);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'accounting_period_closes',closing,1,'close',saved.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $close$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END REVIEWED planning/proposals/period_close_command168_v2.sql

-- BEGIN REVIEWED planning/proposals/period_close_command168_v3.sql SHA256 2b05d98351562d66c1f13a94bcdc084895fa87ffed63ddf704ffbf26d918024c
-- Candidate168 close command v3: restore authenticated write scope after source readers.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.close_fictional_accounting_period_v168(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,body jsonb,plan_material jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $close$
DECLARE ref jsonb;confirmation jsonb;evidence jsonb;operation uuid;closing uuid;expected bigint;digest text;old crest_private.operations;period crest.accounting_periods;generation bigint;wire jsonb;policy jsonb;plan_exceptions jsonb;reconciliations jsonb;new_lock uuid:=gen_random_uuid();claimed uuid;saved crest.accounting_period_closes;receipt jsonb;field text;kind_name text;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation'] OR body-ARRAY['reference','periodId','expectedGeneration','sourceSha256','planSha256','confirmation']<>'{}'::jsonb OR octet_length(body::text)>16384 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 ref:=body->'reference';confirmation:=body->'confirmation';evidence:=confirmation->'evidence';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','closingId'] OR ref-ARRAY['operationId','recoveryEpoch','closingId']<>'{}'::jsonb OR EXISTS(SELECT FROM jsonb_each(ref)x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT x.value) FROM jsonb_each(ref)x)<>3
 OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR body->>'periodId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR jsonb_typeof(body->'expectedGeneration') IS DISTINCT FROM 'string' OR body->>'expectedGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'expectedGeneration')::numeric>=9223372036854775807 OR(body->>'expectedGeneration')::numeric%2<>0
 OR jsonb_typeof(confirmation) IS DISTINCT FROM 'object' OR NOT confirmation?&ARRAY['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason'] OR confirmation-ARRAY['schemaVersion','sourceSha256','sourceInventoryConfirmed','evidence','reason']<>'{}'::jsonb
 OR confirmation->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR confirmation->'sourceInventoryConfirmed' IS DISTINCT FROM 'true'::jsonb OR confirmation->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 200 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(confirmation->'reason') IS DISTINCT FROM 'string' OR char_length(confirmation->>'reason') NOT BETWEEN 1 AND 1000 OR confirmation->>'reason'<>btrim(confirmation->>'reason') OR confirmation->>'reason'~'[[:cntrl:]]' OR epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['sourceSha256','planSha256'] LOOP IF jsonb_typeof(body->field) IS DISTINCT FROM 'string' OR body->>field!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;END LOOP;
 IF jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(plan_material) IS DISTINCT FROM 'object' OR octet_length(plan_material::text)>7340032 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 operation:=(ref->>'operationId')::uuid;closing:=(ref->>'closingId')::uuid;expected:=(body->>'expectedGeneration')::bigint;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.close',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO old FROM crest_private.operations WHERE business_id=business AND operation_id=operation;
 IF FOUND THEN IF(old.command_type,old.state,old.recovery_epoch,old.payload_hash) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.period_closing_receipt(business,closing));END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=(body->>'periodId')::uuid;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id;
 IF generation<>expected OR generation%2<>0 THEN RETURN jsonb_build_object('state','conflict','reason','generation');END IF;
 wire:=crest_commands.read_fictional_period_close_sources_v168($1,$2,$3,$4,$5,$6,$7,$8,period.id,expected);
 IF wire->>'sourceSha256'<>body->>'sourceSha256' THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 policy:=crest_private.period_close_source_policy_v168(wire,confirmation);
 IF policy->'ready' IS DISTINCT FROM 'true'::jsonb THEN RETURN jsonb_build_object('state','blocked','blockers',policy->'blockers');END IF;
 IF plan_material->>'profile' IS DISTINCT FROM 'crest.period-closing-plan.v1' OR plan_material->>'businessId' IS DISTINCT FROM business::text OR plan_material->>'periodId' IS DISTINCT FROM period.id::text OR plan_material->>'expectedGeneration' IS DISTINCT FROM expected::text OR plan_material->>'sourceSnapshotSha256' IS DISTINCT FROM wire->>'sourceSha256' OR plan_material->'confirmation' IS DISTINCT FROM confirmation OR plan_material->>'state' IS DISTINCT FROM 'ready'
 OR encode(sha256(convert_to(plan_material::text,'UTF8')),'hex')<>body->>'planSha256' OR plan_material#>'{review,basis,report}' IS DISTINCT FROM crest_private.period_close_plan_report_v168(wire#>'{snapshot,trialBalance}')
 THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',e->'id','kind',e->'kind','sourceSha256',e#>'{evidence,sha256}') ORDER BY e->>'id'),'[]'::jsonb) INTO plan_exceptions FROM jsonb_array_elements(plan_material#>'{review,basis,exceptions}')e;
 IF plan_exceptions IS DISTINCT FROM policy->'exceptions' THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 kind_name:=CASE WHEN jsonb_array_length(policy->'exceptions')=0 THEN 'clean' ELSE 'qualified' END;
 IF plan_material->>'kind' IS DISTINCT FROM kind_name THEN RETURN jsonb_build_object('state','conflict','reason','plan');END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(id) ORDER BY id),'[]'::jsonb) INTO reconciliations FROM(SELECT DISTINCT s#>>'{verification,receipt,reconciliationId}' AS id FROM jsonb_array_elements(wire#>'{snapshot,components,reconciliations,statements}')s WHERE s#>>'{verification,state}'='current')r;
 IF octet_length(wire::text)+octet_length(plan_material::text)+octet_length((wire#>'{snapshot,trialBalance}')::text)+octet_length((plan_material#>'{review,basis,exceptions}')::text)+octet_length(reconciliations::text)>12517376 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSING_CAPACITY_REQUIRED';END IF;
 -- Source readers may set a retained operation's RLS context while verifying originals.
 -- Recheck live authority and restore this command's exact write scope.
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.period.close',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest.accounting_period_closes(id,business_id,period_id,lock_id,expected_generation,kind,source_snapshot,source_snapshot_sha256,plan_material,plan_sha256,report_original,report_sha256,reconciliation_ids,exception_register,source_confirmation,reason,operation_id,recovery_epoch,created_by)
 VALUES(closing,business,period.id,new_lock,expected,kind_name,wire,wire->>'sourceSha256',plan_material,body->>'planSha256',wire#>'{snapshot,trialBalance}',encode(sha256(convert_to((wire#>'{snapshot,trialBalance}')::text,'UTF8')),'hex'),reconciliations,plan_material#>'{review,basis,exceptions}',confirmation,confirmation->>'reason',operation,epoch,actor) RETURNING * INTO saved;
 INSERT INTO crest.accounting_period_locks(id,business_id,period_id,generation,state,evidence_ref,created_by,operation_id) VALUES(new_lock,business,period.id,expected+1,'locked','crest.period-close:'||closing::text,actor,operation);
 receipt:=crest_private.period_closing_receipt_body_v168(saved,period);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'accounting_period_closes',closing,1,'close',saved.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $close$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END REVIEWED planning/proposals/period_close_command168_v3.sql

-- BEGIN REVIEWED planning/proposals/period_close_retirement168.sql SHA256 44d197fa17c910b122e31595c804a5b7ae379a992de5510207e0b9c41fa0e07d
-- Candidate168 explicit retirement of absent close intent. No new source table or runtime grant.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY period_close_retire_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.period.close.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_close_retire_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.period.close.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_close_retire_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.period.close.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.period.close.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY period_close_retire_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.period.close.retire');
CREATE POLICY period_close_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='accounting_period_closes' AND action='retire' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_closing_retirement_receipt_v168(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE o record;r jsonb;retire_reason text;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;
 r:=o.result;retire_reason:=r->>'reason';
 IF(o.command_type,o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('finance.period.close.retire'::text,'committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL
 OR r IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'profile','crest.period-closing-retirement.v1','businessId',business,'operationId',operation,'closingId',r->>'closingId','originalEpoch',r->>'originalEpoch','reviewEpoch',o.recovery_epoch,'reason',retire_reason,'auditEventId',r->>'auditEventId')
 OR r->>'closingId' IS NULL OR r->>'originalEpoch' IS NULL OR r->>'auditEventId' IS NULL
 OR retire_reason IS NULL OR char_length(retire_reason) NOT BETWEEN 1 AND 1000 OR retire_reason<>btrim(retire_reason) OR retire_reason~'[[:cntrl:]]'
 OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.period.close.retire',1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'closingId')::uuid,retire_reason)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.accounting_period_closes a WHERE a.business_id=business AND(a.id=(r->>'closingId')::uuid OR a.operation_id=operation))
 OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.operation_id=operation)
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)=((r->>'auditEventId')::uuid,business,operation,o.actor_id,o.actor_id,'accounting_period_closes',(r->>'closingId')::uuid,1,'retire',retire_reason,'manual') AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_RETIREMENT_REQUIRED';END IF;
 RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.period_closing_retirement_receipt_v168(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_closing_retirement_receipt_v168(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_closing_id_retired_v168(business uuid,closing uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
 SELECT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.period.close.retire' AND o.state='committed' AND o.result->>'closingId'=closing::text)
$retired$;
REVOKE ALL ON FUNCTION crest_private.period_closing_id_retired_v168(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_closing_id_retired_v168(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_period_closing_retirement_v168() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.period_closing_retirement_receipt_v168(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
CREATE FUNCTION crest_private.refuse_retired_period_closing_v168() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
BEGIN
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.command_type='finance.period.close.retire' AND o.state='committed' AND o.result->>'closingId'=NEW.id::text) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_RETIRED';END IF;RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.verify_period_closing_retirement_v168(),crest_private.refuse_retired_period_closing_v168() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_period_closing_retirement_v168(),crest_private.refuse_retired_period_closing_v168() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER period_close_retirement_verified AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.period.close.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_period_closing_retirement_v168();
CREATE TRIGGER period_closing_retired_id BEFORE INSERT ON crest.accounting_period_closes FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_retired_period_closing_v168();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_period_closing_current_v168(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,original_operation uuid,original_closing uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;receipt jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_closing IS NULL OR original_operation IN(original_epoch,original_closing) OR original_epoch=original_closing THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=original_operation;
 IF FOUND AND saved.command_type='finance.period.close.retire' AND saved.state='committed' THEN
  receipt:=crest_private.period_closing_retirement_receipt_v168(business,original_operation);
  IF(receipt->>'closingId',receipt->>'originalEpoch') IS DISTINCT FROM(original_closing::text,original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
  PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state','retired','receipt',receipt);
 END IF;
 RETURN crest_commands.lookup_fictional_period_closing_v168($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_period_closing_current_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_period_closing_v168(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,original_operation uuid,original_closing uuid,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;digest text;claimed uuid;audit uuid:=gen_random_uuid();
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 -- Acquire UPDATE authority before any shared original lookup; standalone recovery is read-only.
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 original:=crest_commands.lookup_fictional_period_closing_current_v168($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);
 IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=original_operation) OR EXISTS(SELECT FROM crest.accounting_period_closes a WHERE a.business_id=business AND(a.id=original_closing OR a.operation_id=original_operation)) OR crest_private.period_closing_id_retired_v168(business,original_closing) THEN RETURN jsonb_build_object('state','review_required');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-closing-retirement.v1','businessId',business,'operationId',original_operation,'closingId',original_closing,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.close.retire',1,business,actor,review_epoch,original_epoch,original_operation,original_closing,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,original_operation,actor,'finance.period.close.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_period_closing_current_v168($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,original_operation,actor,actor,'accounting_period_closes',original_closing,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=original_operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_period_closing_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;

RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END REVIEWED planning/proposals/period_close_retirement168.sql

-- BEGIN REVIEWED planning/proposals/period_close_save_fence168_v2.sql SHA256 f93dbba20b9decfafde74f3a5e71881b8d88c3bb989cb96a72dabe40c54e4575
-- Candidate168 save fence v2: retain the business finance fence before original
-- recovery and generation inspection; concurrent sessions get a usable conflict.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.lock_fictional_period_closing_save_v168(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE authority jsonb;
BEGIN
 authority:=crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 authority:=crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN authority;
END $fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_period_closing_save_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END REVIEWED planning/proposals/period_close_save_fence168_v2.sql

-- BEGIN REVIEWED planning/proposals/period_close_source_bootstrap168.sql SHA256 35483a2b1359c1fd977f283d718882fd4bed47069d7ec7ba4d1037c83d0dd7d5
-- Candidate168: new finance setups must have their prospective empty evidence
-- order anchor even when the business never needs a custody review.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>170 OR to_regclass('crest.accounting_period_closes') IS NULL OR to_regprocedure('crest_private.custody_evidence_order_head(uuid)') IS NULL
 OR EXISTS(SELECT FROM crest_private.finance_controls c LEFT JOIN crest.owner_external_evidence_order_heads h USING(business_id) WHERE h.business_id IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_ORDER_BOOTSTRAP_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.initialize_finance_evidence_order_v168() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $initialize$
DECLARE prior_business text:=current_setting('crest.business_id',true);
BEGIN
 IF TG_OP<>'INSERT' OR TG_TABLE_SCHEMA<>'crest_private' OR TG_TABLE_NAME<>'finance_controls' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCE_EVIDENCE_ORDER_TRIGGER_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',NEW.business_id::text,true);
 PERFORM crest_private.custody_evidence_order_head(NEW.business_id);
 PERFORM set_config('crest.business_id',coalesce(prior_business,''),true);
 RETURN NEW;
END $initialize$;
REVOKE ALL ON FUNCTION crest_private.initialize_finance_evidence_order_v168() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.initialize_finance_evidence_order_v168() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER finance_controls_evidence_order_v168 AFTER INSERT ON crest_private.finance_controls FOR EACH ROW EXECUTE FUNCTION crest_private.initialize_finance_evidence_order_v168();
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;

-- END REVIEWED planning/proposals/period_close_source_bootstrap168.sql

-- BEGIN REVIEWED planning/proposals/period_close_sources_export168.sql SHA256 f741c2f95bc9bb0ad573390f9a6020149f6a91609bfab828827353c9b5571e6d
-- Candidate168 complete221-source reader. Held only; no normal RPC grant.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>170 OR to_regclass('crest.accounting_period_closes') IS NULL OR to_regprocedure('crest_private.business_source_dictionary_v25()') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_SOURCE_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.accounting_period_closes TO crest_business_source_owner;
CREATE POLICY period_closing_source_read ON crest.accounting_period_closes FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
CREATE FUNCTION crest_private.business_source_dictionary_period_closing168() RETURNS TABLE(source_name text,fields text[],business_column text) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v25()
 UNION ALL SELECT 'crest.accounting_period_closes',ARRAY['id','business_id','period_id','lock_id','expected_generation','locked_generation','kind','source_snapshot','source_snapshot_sha256','plan_material','plan_sha256','report_original','report_sha256','reconciliation_ids','exception_register','source_confirmation','reason','operation_id','recovery_epoch','created_by','created_at'],'business_id';
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_period_closing168() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_period_closing168() TO crest_business_source_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_period_closing168(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL OR (requested_source='crest.accounting_period_closes' AND page_size<>1)
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_period_closing168() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/period-closing168-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.accounting_period_closes','crest.owner_external_evidence_order_heads','crest.owner_external_evidence_order_entries','crest.accounting_period_reopenings','crest.owner_custody_initial_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
 SELECT array_agg(a.attname::text ORDER BY k.position) INTO pk FROM pg_index i
  CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
  JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number WHERE i.indrelid=source_oid AND i.indisprimary;
 IF pk IS NULL OR cardinality(pk)>16 OR after_key IS NOT NULL AND cardinality(after_key)<>cardinality(pk)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
  THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
  ELSE format('t.%I::text',field) END),',' ORDER BY position),
  jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
  FROM unnest(d.fields) WITH ORDINALITY f(field,position) JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field;
 SELECT 'ARRAY['||string_agg(format('t.%I::text',field),',' ORDER BY position)||']::text[]' INTO key_sql FROM unnest(pk) WITH ORDINALITY f(field,position);
 EXECUTE format('SELECT coalesce(jsonb_agg(value ORDER BY key COLLATE "C"),''[]''::jsonb),coalesce(jsonb_agg(to_jsonb(key) ORDER BY key COLLATE "C"),''[]''::jsonb) FROM (SELECT %s AS key,jsonb_build_object(%s) AS value FROM %s t WHERE t.%I=$1 AND ($2::text[] IS NULL OR (%s COLLATE "C")>($2::text[] COLLATE "C")) ORDER BY %s COLLATE "C" LIMIT $3) bounded',key_sql,projection,source_oid::regclass,d.business_column,key_sql,key_sql)
  INTO data,keys USING requested_business,after_key,page_size+1;
 IF jsonb_array_length(data)>page_size THEN data:=data-page_size;next_cursor:=keys->(page_size-1); END IF;
 IF octet_length(data::text)>(CASE WHEN requested_source='crest.accounting_period_closes' THEN 33554432 ELSE 4194304 END) THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_period_closing168(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_period_closing168(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

-- END REVIEWED planning/proposals/period_close_sources_export168.sql

-- BEGIN REVIEWED planning/proposals/period_close_backup168.sql SHA256 99d5924acaa5667c5e328dc5b98799fc85127389eaaeec9c5579074980ed3052
-- Candidate168 readonly whole-database recovery coverage. No runtime command,
-- normal source-profile admission or mutation privilege is granted.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>170
 OR NOT EXISTS(SELECT FROM pg_class c WHERE c.oid=to_regclass('crest.accounting_period_closes') AND c.relkind='r' AND c.relowner='crest_schema_owner'::regrole AND c.relrowsecurity AND c.relforcerowsecurity)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BACKUP_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.accounting_period_closes TO crest_backup_reader;
RESET ROLE;

-- END REVIEWED planning/proposals/period_close_backup168.sql

-- BEGIN REVIEWED planning/proposals/period_close_mutation_barrier168.sql SHA256 b80fadc76c38f98924fbc4694947542845edf493c63650145e2092c812644a25
-- Held168 closing barrier: use the existing authorization lock order, with an
-- exclusive recovery-authority row lock before the common finance lock. Other
-- authenticated business mutations retain their existing shared row lock.
-- No new table mutation privilege or normal runtime command grant is added.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations) NOT IN(170,171)
 OR to_regprocedure('crest_commands.lock_period_closing_mutation_authority_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean)') IS NOT NULL
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BARRIER_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_session_owner;
SET LOCAL ROLE crest_session_owner;
DO $authority$
DECLARE definition text;before_text text:='PERFORM r.id FROM crest_private.business_recovery_authorities r WHERE r.business_id=requested_business FOR SHARE;';
BEGIN
 definition:=pg_get_functiondef('crest_commands.lock_mutation_authority(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean)'::regprocedure);
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'65c9d9b3b95c652900bba8a812d32eb63c36b6b9484b95bfb512542729309916'
 OR (length(definition)-length(replace(definition,before_text,'')))<>length(before_text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BARRIER_AUTHORITY_REQUIRED';END IF;
 definition:=replace(definition,'CREATE OR REPLACE FUNCTION crest_commands.lock_mutation_authority(','CREATE OR REPLACE FUNCTION crest_commands.lock_period_closing_mutation_authority_v168(');
 definition:=replace(definition,before_text,'PERFORM r.id FROM crest_private.business_recovery_authorities r WHERE r.business_id=requested_business FOR UPDATE;');
 EXECUTE definition;
END $authority$;
REVOKE ALL ON FUNCTION crest_commands.lock_period_closing_mutation_authority_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.lock_period_closing_mutation_authority_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_session_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $commands$
DECLARE signature text;definition text;expected text;position integer;needle text:='crest_commands.lock_mutation_authority(';
BEGIN
 FOR signature,expected IN VALUES
 ('crest_commands.lock_fictional_period_closing_save_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)','adeaa1d7d61c9edc42dc644060fa001ff435f7695f2830ad51a7fdfc3775373d'),
 ('crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb)','12472d92e35786b71ca89beff024b28966737564f088d890b8daa53306b3808f')
 LOOP
  definition:=pg_get_functiondef(signature::regprocedure);
  IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BARRIER_COMMAND_REQUIRED';END IF;
  position:=strpos(definition,needle);IF position=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BARRIER_COMMAND_REQUIRED';END IF;
  definition:=overlay(definition PLACING 'crest_commands.lock_period_closing_mutation_authority_v168(' FROM position FOR length(needle));
  EXECUTE definition;
 END LOOP;
END $commands$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END REVIEWED planning/proposals/period_close_mutation_barrier168.sql
