RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $owner_predecessor$
DECLARE expected_count integer; fingerprint text;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
        FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"}]$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPERATIONAL_CONTINUITY_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO expected_count,fingerprint FROM (WITH routines AS (
 SELECT n.nspname AS schema,p.proname AS name,pg_get_function_identity_arguments(p.oid) AS arguments,
 owner.rolname AS owner,p.prokind AS kind,
 CASE WHEN p.prokind IN('f','p') THEN encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex') ELSE NULL END AS definition_sha256,
 (SELECT coalesce(jsonb_agg(jsonb_build_array(x.grantee=0,grantee.rolname,grantor.rolname,x.privilege_type,x.is_grantable)
 ORDER BY x.grantee=0,grantee.rolname COLLATE "C",grantor.rolname COLLATE "C",x.privilege_type COLLATE "C",x.is_grantable),'[]'::jsonb)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x LEFT JOIN pg_roles grantee ON grantee.oid=x.grantee LEFT JOIN pg_roles grantor ON grantor.oid=x.grantor) AS grants
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles owner ON owner.oid=p.proowner
 WHERE n.nspname IN('crest','crest_private','crest_commands')
 ORDER BY n.nspname COLLATE "C",p.proname COLLATE "C",pg_get_function_identity_arguments(p.oid) COLLATE "C" LIMIT 4097
) SELECT count(*)::integer AS routine_count,
 encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(routines) ORDER BY schema COLLATE "C",name COLLATE "C",arguments COLLATE "C"),'[]'::jsonb)::text,'UTF8')),'hex') AS sha256 FROM routines) observed;
  IF expected_count<>2175 OR fingerprint<>'435de2b025cc76f670b8f86433cb0e2429193fff26f161f0b7d161fce388d7b0'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPERATIONAL_CONTINUITY_ROUTINES_REQUIRED'; END IF;
END $owner_predecessor$;

SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
RESET ROLE;
SET LOCAL ROLE crest_auth_reader;
CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_outflow_runtime_history()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog, pg_temp SET row_security=on AS $roster$
  SELECT coalesce(jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version),'[]'::jsonb)
  FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 179) migrations
$roster$;
CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_report_history176()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog, pg_temp SET row_security=on AS $history_guard$
DECLARE history jsonb := crest_commands.read_unclassified_outflow_runtime_history();
BEGIN
  IF history IS DISTINCT FROM $registered$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"}]$registered$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_REPORT_VERSION_REQUIRED'; END IF;
  RETURN history;
END $history_guard$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $zones$
BEGIN
 IF (SELECT count(DISTINCT name) FROM pg_catalog.pg_timezone_names WHERE name IN ('UTC', 'America/Indianapolis', 'America/Indiana/Indianapolis', 'America/New_York')) <> 4
 THEN RAISE EXCEPTION USING ERRCODE='55000', MESSAGE='TIME_ZONE_CATALOG_REVIEW_REQUIRED'; END IF;
END $zones$;
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.valid_quote_draft_payload_v1(jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$EXISTS(SELECT 1 FROM pg_timezone_names WHERE lower(name)=lower(c->>'timezone'))$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(CASE WHEN (c->>'timezone') IN ('UTC', 'America/Indianapolis', 'America/Indiana/Indianapolis', 'America/New_York') THEN true ELSE EXISTS(SELECT 1 FROM pg_timezone_names WHERE lower(name)=lower(c->>'timezone')) END)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.valid_quote_cancellation_payload(jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$EXISTS(SELECT 1 FROM pg_timezone_names WHERE lower(name)=lower(c->>'timezone'))$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(CASE WHEN (c->>'timezone') IN ('UTC', 'America/Indianapolis', 'America/Indiana/Indianapolis', 'America/New_York') THEN true ELSE EXISTS(SELECT 1 FROM pg_timezone_names WHERE lower(name)=lower(c->>'timezone')) END)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.valid_appointment_hold_payload(jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=body->>'timezone')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(CASE WHEN (body->>'timezone') IN ('UTC', 'America/Indianapolis', 'America/Indiana/Indianapolis', 'America/New_York') THEN true ELSE EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=body->>'timezone') END)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.validate_appointment_hold_append()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=NEW.timezone)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(CASE WHEN (NEW.timezone) IN ('UTC', 'America/Indianapolis', 'America/Indiana/Indianapolis', 'America/New_York') THEN true ELSE EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=NEW.timezone) END)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.validate_accounting_period_start()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$EXISTS(SELECT FROM pg_timezone_names WHERE name=NEW.time_zone)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(CASE WHEN (NEW.time_zone) IN ('UTC', 'America/Indianapolis', 'America/Indiana/Indianapolis', 'America/New_York') THEN true ELSE EXISTS(SELECT FROM pg_timezone_names WHERE name=NEW.time_zone) END)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.verify_issued_invoice_source()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$EXISTS(SELECT FROM pg_timezone_names WHERE name=issued.time_zone)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(CASE WHEN (issued.time_zone) IN ('UTC', 'America/Indianapolis', 'America/Indiana/Indianapolis', 'America/New_York') THEN true ELSE EXISTS(SELECT FROM pg_timezone_names WHERE name=issued.time_zone) END)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.unclassified_money_source_context(uuid,uuid,uuid,text,uuid,date,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$ -- Read the shared evidence table across every economic family, never only
 -- suspense items. Refuse overflow rather than return a partial duplicate list.
 IF (SELECT count(*) FROM(SELECT 1 FROM crest.external_money_evidence x WHERE x.business_id=business LIMIT 10001)bounded)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_MONEY_IDENTITY_CAPACITY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',x.business_id,'providerNamespace',x.provider_namespace,'accountId',x.external_account_id,'envelopeId',x.id,'identity',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id)) ORDER BY x.id),'[]'::jsonb) INTO identities FROM crest.external_money_evidence x WHERE x.business_id=business;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ -- Revalidate the candidate envelope and economic identity through both unique indexes.
 identities:='[]'::jsonb;$edit177$);
  anchor := $edit177$'externalEvidence',identities$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'identityCheck','unique_economic_key.v1','externalEvidence',identities$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.verify_unclassified_inflow(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$identities:=crest_private.unclassified_prior_economic_identities(business,g.commit_sequence);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$identities:=CASE WHEN captured->>'identityCheck'='unique_economic_key.v1' THEN '[]'::jsonb
    ELSE crest_private.unclassified_prior_economic_identities(business,g.commit_sequence) END;$edit177$);
  anchor := $edit177$fresh:=(fresh-'sourceSha256')||jsonb_build_object('externalEvidence',identities$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$fresh:=(fresh-'sourceSha256'-'identityCheck')
    ||CASE WHEN captured->>'identityCheck'='unique_economic_key.v1' THEN jsonb_build_object('identityCheck','unique_economic_key.v1') ELSE '{}'::jsonb END
    ||jsonb_build_object('externalEvidence',identities$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.verify_unclassified_outflow(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$identities:=crest_private.unclassified_prior_economic_identities(business,g.commit_sequence);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$identities:=CASE WHEN captured->>'identityCheck'='unique_economic_key.v1' THEN '[]'::jsonb
    ELSE crest_private.unclassified_prior_economic_identities(business,g.commit_sequence) END;$edit177$);
  anchor := $edit177$fresh:=(fresh-'sourceSha256')||jsonb_build_object('externalEvidence',identities$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$fresh:=(fresh-'sourceSha256'-'identityCheck')
    ||CASE WHEN captured->>'identityCheck'='unique_economic_key.v1' THEN jsonb_build_object('identityCheck','unique_economic_key.v1') ELSE '{}'::jsonb END
    ||jsonb_build_object('externalEvidence',identities$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.verify_unclassified_outflow_history(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$identities:=crest_private.unclassified_prior_economic_identities(business,g.commit_sequence);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$identities:=CASE WHEN captured->>'identityCheck'='unique_economic_key.v1' THEN '[]'::jsonb
    ELSE crest_private.unclassified_prior_economic_identities(business,g.commit_sequence) END;$edit177$);
  anchor := $edit177$fresh:=(fresh-'sourceSha256')||jsonb_build_object('externalEvidence',identities$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$fresh:=(fresh-'sourceSha256'-'identityCheck')
    ||CASE WHEN captured->>'identityCheck'='unique_economic_key.v1' THEN jsonb_build_object('identityCheck','unique_economic_key.v1') ELSE '{}'::jsonb END
    ||jsonb_build_object('externalEvidence',identities$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.unclassified_inflow_return_context(uuid,uuid,uuid,uuid,uuid,date,text,bigint,uuid,text,bigint,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$SELECT crest_private.unclassified_outflow_historical_context(business,r.event_id) INTO STRICT banking$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT crest_private.unclassified_outflow_historical_context(business,r.event_id)
     ||CASE WHEN r.review_context#>>'{banking,identityCheck}'='unique_economic_key.v1'
          THEN jsonb_build_object('identityCheck','unique_economic_key.v1') ELSE '{}'::jsonb END INTO STRICT banking$edit177$);
  anchor := $edit177$crest_private.unclassified_prior_economic_identities(business,before_sequence)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN banking->>'identityCheck'='unique_economic_key.v1' THEN '[]'::jsonb
    ELSE crest_private.unclassified_prior_economic_identities(business,before_sequence) END$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.unclassified_identity_available(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,
 valid_until timestamptz,business uuid,epoch uuid,kind text,channel uuid,on_date date,
 fingerprint text,envelope uuid,identity_namespace text,external_reference text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $candidate$
DECLARE reviewed jsonb;
BEGIN
 reviewed:=crest_commands.read_fictional_unclassified_money_context($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
 IF reviewed->>'identityCheck' IS DISTINCT FROM 'unique_economic_key.v1' OR fingerprint IS NULL OR reviewed->>'sourceSha256' IS DISTINCT FROM fingerprint
   OR envelope IS NULL OR identity_namespace IS NULL OR identity_namespace!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
   OR external_reference IS NULL OR length(external_reference) NOT BETWEEN 1 AND 200
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_EVIDENCE_REVIEW_REQUIRED';END IF;
 RETURN NOT EXISTS(SELECT FROM crest.external_money_evidence x
          WHERE x.business_id=business AND x.id=envelope)
    AND NOT EXISTS(SELECT FROM crest.external_money_evidence x
          WHERE x.business_id=business AND x.provider_namespace=reviewed#>>'{channel,channel,providerNamespace}'
            AND x.external_account_id=(reviewed#>>'{channel,channel,accountId}')::uuid
            AND x.id_namespace=identity_namespace AND x.external_id=external_reference);
END $candidate$;
REVOKE ALL ON FUNCTION crest_commands.unclassified_identity_available(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,date,text,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.unclassified_identity_available(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,date,text,uuid,text,text) TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;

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

-- Keep the all-or-nothing v1 history command for historical clients. New
-- readers page *current purchases*, retaining the complete correction chain
-- of every returned purchase. Filtering individual revisions loses voids and
-- double counts purchases whose paid date changed.
SET LOCAL ROLE crest_schema_owner;
CREATE INDEX expense_paid_directory ON crest.expense_revisions
  (business_id, (payload->>'paidOn') DESC, expense_id DESC, revision DESC);

GRANT SELECT (business_id,expense_id,expense_revision) ON crest.posted_expenses TO crest_expense_owner;
CREATE POLICY expense_register_posting ON crest.posted_expenses FOR SELECT TO crest_expense_owner
  USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
GRANT CREATE ON SCHEMA crest_commands TO crest_expense_owner;
RESET ROLE;
SET LOCAL ROLE crest_expense_owner;

CREATE FUNCTION crest_commands.read_expense_register(
  credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text,
  expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamptz, requested_business uuid,
  search_text text, after_day text, after_expense uuid, target_expense uuid, from_day text, through_day text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $register$
DECLARE context jsonb; result jsonb; handoff boolean:=from_day IS NOT NULL;
        page_size integer:=CASE WHEN handoff THEN 400 ELSE 25 END;
BEGIN
  PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
  context:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  IF search_text IS NULL OR length(search_text)>200 OR search_text ~ '[[:cntrl:]]'
    OR (after_expense IS NULL)<>(after_day IS NULL)
    OR after_day IS NOT NULL AND (after_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR to_char(after_day::date,'YYYY-MM-DD')<>after_day)
    OR handoff<>(through_day IS NOT NULL)
    OR handoff AND (from_day>through_day OR search_text<>'' OR from_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        OR through_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR to_char(from_day::date,'YYYY-MM-DD')<>from_day
        OR to_char(through_day::date,'YYYY-MM-DD')<>through_day)
    OR target_expense IS NOT NULL AND (search_text<>'' OR after_expense IS NOT NULL OR handoff)
  THEN RAISE EXCEPTION 'EXPENSE_REGISTER_INPUT_REQUIRED'; END IF;
  PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true);

  -- Limit the work and the wire size independently. Never truncate a chain.
  -- The ordered boundary is exclusive; edits cannot land inside this statement.
  WITH candidates AS MATERIALIZED (
    SELECT r.expense_id,r.revision,r.payload->>'paidOn' AS day
    FROM crest.expense_revisions r
    WHERE r.business_id=requested_business
      AND (target_expense IS NULL OR r.expense_id=target_expense)
      AND (r.payload->>'paidOn') BETWEEN coalesce(from_day,'0001-01-01') AND coalesce(through_day,'9999-12-31')
      AND ROW(r.payload->>'paidOn',r.expense_id)<ROW(coalesce(after_day,'9999-12-32'),coalesce(after_expense,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid))
      AND NOT EXISTS (SELECT FROM crest.expense_revisions n
          WHERE (n.business_id,n.expense_id)=(r.business_id,r.expense_id) AND n.revision>r.revision)
      AND (search_text='' OR NOT EXISTS(
          SELECT FROM regexp_split_to_table(lower(search_text),'[[:space:]]+') term
          WHERE strpos(lower(concat_ws(' ',r.payload->>'description',r.payload->>'vendor',r.payload->>'category')),term)=0))
    ORDER BY r.payload->>'paidOn' DESC,r.expense_id DESC LIMIT page_size+1
  ), ranked AS MATERIALIZED (
    SELECT c.*,sum(c.revision) OVER (ORDER BY c.day DESC,c.expense_id DESC) AS cumulative
    FROM candidates c ORDER BY c.day DESC,c.expense_id DESC LIMIT page_size
  ), selected AS MATERIALIZED (
    SELECT r.* FROM ranked r WHERE cumulative<=1000
  ), page AS MATERIALIZED (
    SELECT s.day,s.expense_id,h.revision,crest_private.expense_projection(h) AS image
    FROM selected s JOIN crest.expense_revisions h ON (h.business_id,h.expense_id)=(requested_business,s.expense_id)
  ), sizes AS (
    SELECT (SELECT count(*) FROM candidates) AS matched,(SELECT count(*) FROM selected) AS included
  )
  SELECT jsonb_build_object(
    'schemaVersion',1,'businessId',requested_business,
    'rows',coalesce((SELECT jsonb_agg(image ORDER BY day DESC,expense_id DESC,revision) FROM page),'[]'::jsonb),
    'posted',coalesce((SELECT jsonb_agg(s.expense_id ORDER BY s.expense_id) FROM selected s JOIN crest.posted_expenses p
       ON (p.business_id,p.expense_id,p.expense_revision)=(requested_business,s.expense_id,s.revision)),'[]'::jsonb),
    'hasMore',matched>included,
    'revisionCount',CASE WHEN handoff AND (after_expense IS NULL OR matched=included)
        THEN (SELECT count(*)::text FROM crest.expense_revisions WHERE business_id=requested_business) END
  ) INTO result FROM sizes;
  IF result IS NULL OR (result->>'hasMore')::boolean AND jsonb_array_length(result->'rows')=0
     OR octet_length(result::text)>7340032 THEN RAISE EXCEPTION 'EXPENSE_REGISTER_CAPACITY_REVIEW_REQUIRED'; END IF;
  RETURN result;
END $register$;
REVOKE ALL ON FUNCTION crest_commands.read_expense_register(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,text,uuid,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_expense_register(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,text,uuid,uuid,text,text) TO crest_web;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_expense_owner;
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $backup_audit_roles$
DECLARE role_name text;
BEGIN
 IF current_setting('server_version_num')::integer NOT BETWEEN 170000 AND 179999 THEN
  RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='BACKUP_AUDIT_DATABASE_REVIEW_REQUIRED';
 END IF;
 FOREACH role_name IN ARRAY ARRAY['crest_backup_audit_writer','crest_backup_audit_reader'] LOOP
  IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname=role_name) THEN
   EXECUTE format('CREATE ROLE %I NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS',role_name);
  END IF;
  IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname=role_name
    AND NOT(rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
    AND rolconfig IS NULL AND rolconnlimit=-1)
   OR EXISTS(SELECT FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.roleid OR r.oid=m.member WHERE r.rolname=role_name)
   OR EXISTS(SELECT FROM pg_shdepend d WHERE d.refclassid='pg_authid'::regclass
    AND d.refobjid=(SELECT oid FROM pg_roles WHERE rolname=role_name)) THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BACKUP_AUDIT_ROLE_REVIEW_REQUIRED';
  END IF;
 END LOOP;
END $backup_audit_roles$;

SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.backup_runs (
 business_id uuid NOT NULL REFERENCES crest.businesses(id) ON DELETE RESTRICT,
 id uuid NOT NULL,
 point_id uuid NOT NULL,
 previous_result_id uuid,
 scope text NOT NULL CHECK(scope IN('scheduling','complete')),
 state text NOT NULL CHECK(state IN('success','failed','uncertain')),
 started_at timestamptz NOT NULL,
 finished_at timestamptz NOT NULL,
 snapshot_at timestamptz,
 snapshot_id text CHECK(snapshot_id IS NULL OR snapshot_id~'^[0-9A-Fa-f]+-[0-9A-Fa-f]+-[0-9]+$' AND length(snapshot_id)<=128),
 database_major integer NOT NULL CHECK(database_major=17),
 source_schema_version integer NOT NULL CHECK(source_schema_version BETWEEN 1 AND 9999),
 migration_registry_sha256 text NOT NULL CHECK(migration_registry_sha256~'^[a-f0-9]{64}$'),
 app_release_id text NOT NULL CHECK(app_release_id~'^[a-f0-9]{40}$'),
 application_image_digest text CHECK(application_image_digest IS NULL OR application_image_digest~'^sha256:[a-f0-9]{64}$'),
 worker_image_digest text CHECK(worker_image_digest IS NULL OR worker_image_digest~'^sha256:[a-f0-9]{64}$'),
 object_count bigint CHECK(object_count>=0),
 verified_artifact_count integer CHECK(verified_artifact_count>0),
 manifest_key text CHECK(manifest_key IS NULL OR manifest_key='recovery/'||point_id::text||'/complete.json'),
 manifest_version_id text CHECK(manifest_version_id IS NULL OR length(manifest_version_id) BETWEEN 1 AND 1024 AND manifest_version_id!~'[[:space:][:cntrl:]]' AND manifest_version_id<>'null'),
 manifest_byte_size integer CHECK(manifest_byte_size BETWEEN 1 AND 65536),
 manifest_sha256 text CHECK(manifest_sha256 IS NULL OR manifest_sha256~'^[a-f0-9]{64}$'),
 key_id text CHECK(key_id IS NULL OR key_id~'^[a-f0-9]{64}$'),
 retain_until timestamptz,
 verification_report_sha256 text CHECK(verification_report_sha256 IS NULL OR verification_report_sha256~'^[a-f0-9]{64}$'),
 error_code text CHECK(error_code IN('CAPTURE_FAILED','VAULT_FAILED','VERIFICATION_FAILED','CANCELLED','DEADLINE','OUTCOME_UNKNOWN')),
 recorded_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 recorded_by_role name NOT NULL DEFAULT SESSION_USER,
 measured_lag_ms bigint GENERATED ALWAYS AS (CASE WHEN isfinite(finished_at) AND isfinite(snapshot_at)
  THEN floor(extract(epoch FROM(finished_at-snapshot_at))*1000)::bigint ELSE NULL END) STORED,
 PRIMARY KEY(business_id,id),
 UNIQUE(id),
 UNIQUE(business_id,point_id,id),
 UNIQUE(previous_result_id),
 FOREIGN KEY(business_id,point_id,previous_result_id) REFERENCES crest.backup_runs(business_id,point_id,id) ON DELETE RESTRICT,
 CHECK(previous_result_id IS NULL OR previous_result_id<>id),
 CHECK(isfinite(started_at) AND isfinite(finished_at)),
 CHECK(snapshot_at IS NULL OR isfinite(snapshot_at)),
 CHECK(retain_until IS NULL OR isfinite(retain_until)),
 CHECK(finished_at>=started_at AND finished_at<=recorded_at),
 CHECK(snapshot_at IS NULL OR snapshot_at<=finished_at),
 CHECK((manifest_key IS NULL AND manifest_version_id IS NULL AND manifest_byte_size IS NULL AND manifest_sha256 IS NULL)
   OR(manifest_key IS NOT NULL AND manifest_version_id IS NOT NULL AND manifest_byte_size IS NOT NULL AND manifest_sha256 IS NOT NULL)),
 CHECK(state<>'success' OR(snapshot_at IS NOT NULL AND snapshot_id IS NOT NULL AND application_image_digest IS NOT NULL
   AND worker_image_digest IS NOT NULL AND object_count IS NOT NULL AND verified_artifact_count IS NOT NULL
   AND manifest_key IS NOT NULL AND key_id IS NOT NULL AND verification_report_sha256 IS NOT NULL
   AND retain_until IS NOT NULL AND retain_until>=snapshot_at+interval '168 hours' AND retain_until>finished_at)),
 CHECK((state='success' AND error_code IS NULL) OR(state='failed' AND error_code IS NOT NULL AND error_code<>'OUTCOME_UNKNOWN')
   OR(state='uncertain' AND error_code IS NOT NULL AND error_code='OUTCOME_UNKNOWN'))
);
COMMENT ON TABLE crest.backup_runs IS 'Immutable terminal observations only. Signed independently verified vault manifests, not this mirror, establish complete recovery points.';
ALTER TABLE crest.backup_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.backup_runs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE crest.backup_runs FROM PUBLIC;
CREATE POLICY backup_runs_writer ON crest.backup_runs FOR INSERT TO crest_backup_audit_writer WITH CHECK(true);
CREATE POLICY backup_runs_reader ON crest.backup_runs FOR SELECT TO crest_backup_audit_reader USING(true);
CREATE POLICY backup_runs_owner_read ON crest.backup_runs FOR SELECT TO crest_schema_owner USING(true);
CREATE UNIQUE INDEX backup_runs_one_capture ON crest.backup_runs(point_id) WHERE previous_result_id IS NULL;
CREATE INDEX backup_runs_latest_complete ON crest.backup_runs(business_id,snapshot_at DESC,id) WHERE state='success';
CREATE INDEX backup_runs_finished ON crest.backup_runs(business_id,finished_at DESC,id);

CREATE FUNCTION crest_private.refuse_backup_audit_mutation() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $immutable$
BEGIN RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='BACKUP_AUDIT_IMMUTABLE';END $immutable$;
REVOKE ALL ON FUNCTION crest_private.refuse_backup_audit_mutation() FROM PUBLIC;
CREATE TRIGGER backup_runs_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.backup_runs
 FOR EACH STATEMENT EXECUTE FUNCTION crest_private.refuse_backup_audit_mutation();

-- Resolve uncertain outcomes by adding evidence, never rewriting their history.
-- A unique predecessor prevents two competing reconciliation branches.
CREATE FUNCTION crest_private.check_backup_audit_predecessor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $predecessor$
DECLARE prior crest.backup_runs;prior_json jsonb;next_json jsonb;field text;
BEGIN
 IF NEW.previous_result_id IS NULL THEN RETURN NEW;END IF;
 SELECT * INTO prior FROM crest.backup_runs WHERE business_id=NEW.business_id AND point_id=NEW.point_id AND id=NEW.previous_result_id;
 IF NOT FOUND OR prior.state<>'uncertain' OR NEW.started_at<prior.finished_at
  OR ROW(NEW.scope,NEW.database_major,NEW.source_schema_version,NEW.migration_registry_sha256,NEW.app_release_id)
     IS DISTINCT FROM ROW(prior.scope,prior.database_major,prior.source_schema_version,prior.migration_registry_sha256,prior.app_release_id) THEN
  RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='BACKUP_AUDIT_PREDECESSOR_REVIEW_REQUIRED';
 END IF;
 prior_json:=to_jsonb(prior);next_json:=to_jsonb(NEW);
 FOREACH field IN ARRAY ARRAY['snapshot_at','snapshot_id','application_image_digest','worker_image_digest','object_count',
  'verified_artifact_count','manifest_key','manifest_version_id','manifest_byte_size','manifest_sha256','key_id','verification_report_sha256'] LOOP
  IF prior_json->field<>'null'::jsonb AND prior_json->field IS DISTINCT FROM next_json->field THEN
   RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='BACKUP_AUDIT_PREDECESSOR_REVIEW_REQUIRED';
  END IF;
 END LOOP;
 IF prior.retain_until IS NOT NULL AND(NEW.retain_until IS NULL OR NEW.retain_until<prior.retain_until) THEN
  RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='BACKUP_AUDIT_PREDECESSOR_REVIEW_REQUIRED';
 END IF;
 RETURN NEW;
END $predecessor$;
REVOKE ALL ON FUNCTION crest_private.check_backup_audit_predecessor() FROM PUBLIC;
CREATE TRIGGER backup_runs_predecessor BEFORE INSERT ON crest.backup_runs
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_backup_audit_predecessor();

GRANT USAGE ON SCHEMA crest TO crest_backup_audit_writer,crest_backup_audit_reader;
GRANT SELECT ON TABLE crest.backup_runs TO crest_backup_audit_reader;
-- System attribution and recorded time cannot be supplied by the writer.
GRANT INSERT(business_id,id,point_id,previous_result_id,scope,state,started_at,finished_at,snapshot_at,snapshot_id,database_major,source_schema_version,
 migration_registry_sha256,app_release_id,application_image_digest,worker_image_digest,object_count,verified_artifact_count,
 manifest_key,manifest_version_id,manifest_byte_size,manifest_sha256,key_id,retain_until,verification_report_sha256,error_code)
 ON TABLE crest.backup_runs TO crest_backup_audit_writer;
RESET ROLE;

-- Only counts from the independently verified vault catalog are mirrored
-- here. A check of the mirror cannot establish artifact availability.
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.backup_runs
 ADD COLUMN retained_daily integer CHECK(retained_daily BETWEEN 0 AND 35),
 ADD COLUMN retained_monthly integer CHECK(retained_monthly BETWEEN 0 AND 15),
 ADD COLUMN retained_intraday integer CHECK(retained_intraday>=0),
 ADD COLUMN drill_verified_at timestamptz,
 ADD COLUMN drill_report_sha256 text,
 ADD CONSTRAINT backup_verified_catalog CHECK(
   CASE WHEN state='success' THEN
     retained_daily IS NOT NULL AND retained_monthly IS NOT NULL AND retained_intraday IS NOT NULL
     AND drill_verified_at IS NOT NULL AND isfinite(drill_verified_at) AND drill_verified_at<=finished_at
     AND drill_report_sha256 IS NOT NULL AND drill_report_sha256~'^[a-f0-9]{64}$'
   ELSE retained_daily IS NULL AND retained_monthly IS NULL AND retained_intraday IS NULL
     AND drill_verified_at IS NULL AND drill_report_sha256 IS NULL END);
GRANT INSERT(retained_daily,retained_monthly,retained_intraday,drill_verified_at,drill_report_sha256)
 ON crest.backup_runs TO crest_backup_audit_writer;
GRANT SELECT ON crest.backup_runs TO crest_backup_reader;
CREATE INDEX backup_runs_status ON crest.backup_runs (business_id,scope,finished_at DESC,id);
CREATE POLICY backup_runs_restore ON crest.backup_runs FOR SELECT TO crest_backup_reader USING(true);

-- Do not expose vault pointers, key identifiers, private error text, drill
-- reports, hashes, login names or other businesses to the browser.
GRANT SELECT(business_id,id,previous_result_id,scope,state,snapshot_at,finished_at,object_count,
  retained_daily,retained_monthly,retained_intraday,drill_verified_at)
  ON crest.backup_runs TO crest_session_owner;
CREATE POLICY backup_runs_session_read ON crest.backup_runs FOR SELECT TO crest_session_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
GRANT CREATE ON SCHEMA crest_commands TO crest_session_owner;
RESET ROLE;
SET LOCAL ROLE crest_session_owner;
CREATE FUNCTION crest_commands.read_recovery_status(
  credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
  expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_scope text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $status$
DECLARE context jsonb; stamp timestamptz; response jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF requested_scope IS NULL OR requested_scope NOT IN ('scheduling','complete') THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BACKUP_SCOPE_REQUIRED'; END IF;
 context:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true);
 stamp:=clock_timestamp();
 WITH attempts AS NOT MATERIALIZED (
   SELECT b.id,b.scope,b.state,b.snapshot_at,b.finished_at,b.object_count,b.retained_daily,b.retained_monthly,
          b.retained_intraday,b.drill_verified_at
     FROM crest.backup_runs b WHERE b.business_id=requested_business AND b.scope=requested_scope
       AND NOT EXISTS(SELECT FROM crest.backup_runs next WHERE next.business_id=b.business_id AND next.previous_result_id=b.id)
 ), latest AS (SELECT * FROM attempts ORDER BY finished_at DESC,id LIMIT 1),
 success AS (SELECT * FROM attempts WHERE state='success' ORDER BY snapshot_at DESC,id LIMIT 1)
 SELECT jsonb_build_object(
   'schemaVersion',1,'businessId',requested_business,'scope',requested_scope,
   'checkedAt',to_char(stamp AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
   'lastAttempt',(SELECT jsonb_build_object('state',state,'finishedAt',to_char(finished_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) FROM latest),
   'failedWeek',(SELECT count(*) FROM attempts WHERE state='failed' AND finished_at>=stamp-interval '168 hours'),
   'unresolved',(SELECT count(*) FROM attempts WHERE state='uncertain'),
   'lastComplete',(SELECT jsonb_build_object(
        'snapshotAt',to_char(snapshot_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'finishedAt',to_char(finished_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'objects',object_count::text,'daily',retained_daily,'monthly',retained_monthly,'intraday',retained_intraday,
        'drillAt',to_char(drill_verified_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) FROM success)
 ) INTO response;
 RETURN response;
END $status$;
REVOKE ALL ON FUNCTION crest_commands.read_recovery_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_recovery_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text) TO crest_web;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_session_owner;
RESET ROLE;

RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs DROP CONSTRAINT export_jobs_profile_schema_check;
ALTER TABLE crest_private.export_jobs ADD CONSTRAINT export_jobs_profile_schema_check CHECK((profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR(profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178)));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_source_schema_version_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_request_text_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(octet_length(request_text) BETWEEN 1 AND (CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178) THEN 33554432 ELSE 1048576 END));
CREATE OR REPLACE FUNCTION crest_private.source_export_snapshot_plan(original text,j crest_private.export_jobs) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp AS $$
DECLARE maximum_bytes integer:=CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178) THEN 33554432 ELSE 1048576 END;r jsonb;p jsonb;f jsonb;names text[]:=ARRAY[]::text[];ids text[]:=ARRAY[]::text[];previous_name text;name text;n bigint:=0;position integer:=0;stamp timestamptz;plan_text text;
BEGIN
 IF original IS NULL OR octet_length(original) NOT BETWEEN 1 AND maximum_bytes OR NOT(original IS JSON OBJECT WITH UNIQUE KEYS) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 r:=original::jsonb;p:=r->'plan';plan_text:=(original::json->'plan')::text;
 IF NOT crest_private.export_json_object(r,ARRAY['plan','planSha256'])
 OR jsonb_typeof(r->'planSha256') IS DISTINCT FROM 'string' OR r->>'planSha256' IS DISTINCT FROM encode(sha256(convert_to(plan_text,'UTF8')),'hex')
 OR NOT crest_private.export_json_object(p,ARRAY['formatVersion','claim','generationId','observedAt','appReleaseId','sourceSchemaVersion','manifestSha256','parts','totalBytes','referenceClosureComplete','completePortableExport','completeBackup']||CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178) THEN ARRAY['originals'] ELSE ARRAY[]::text[] END)
 OR p->'formatVersion' IS DISTINCT FROM '1'::jsonb OR NOT crest_private.source_export_claim_matches(p->'claim',j) OR NOT crest_private.export_json_uuid(p->'generationId')
 OR p->'appReleaseId' IS DISTINCT FROM to_jsonb(j.app_release_id) OR p->'sourceSchemaVersion' IS DISTINCT FROM to_jsonb(j.source_schema_version)
 OR p->'referenceClosureComplete' IS DISTINCT FROM 'false'::jsonb OR p->'completePortableExport' IS DISTINCT FROM 'false'::jsonb OR p->'completeBackup' IS DISTINCT FROM 'false'::jsonb
 OR jsonb_typeof(p->'manifestSha256') IS DISTINCT FROM 'string' OR coalesce(p->>'manifestSha256','')!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(p->'observedAt') IS DISTINCT FROM 'string' OR coalesce(p->>'observedAt','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,6})?\+00:00$'
 OR jsonb_typeof(p->'parts') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'totalBytes') IS DISTINCT FROM 'number' OR coalesce(p->>'totalBytes','')!~'^[1-9][0-9]{0,9}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF jsonb_array_length(p->'parts') NOT BETWEEN 2 AND 1024 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 stamp:=(p->>'observedAt')::timestamptz;
 IF NOT isfinite(stamp) OR stamp>clock_timestamp() OR NOT EXISTS(SELECT 1 FROM crest_private.export_job_attempts a WHERE a.business_id=j.business_id AND a.export_job_id=j.id AND a.id=j.lease_id AND a.leased_at<=stamp) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(p->'parts') LOOP
  position:=position+1;
  IF NOT crest_private.export_json_object(f,ARRAY['partId','fileName','contentType','bytes','sha256']) OR NOT crest_private.export_json_uuid(f->'partId')
  OR jsonb_typeof(f->'fileName') IS DISTINCT FROM 'string' OR (CASE WHEN j.source_schema_version=178 THEN
     f->>'fileName' IS DISTINCT FROM (CASE WHEN position=jsonb_array_length(p->'parts')
       THEN 'source_manifest.json' ELSE 'crest_'||lpad(position::text,4,'0')||'.zip' END)
   ELSE coalesce(f->>'fileName','')!~'^[a-z][a-z0-9_]{0,79}\.(csv|json|txt)$' END)
  OR jsonb_typeof(f->'bytes') IS DISTINCT FROM 'number' OR coalesce(f->>'bytes','')!~'^[1-9][0-9]{0,6}$' OR (f->>'bytes')::bigint>8388608
  OR jsonb_typeof(f->'sha256') IS DISTINCT FROM 'string' OR coalesce(f->>'sha256','')!~'^[a-f0-9]{64}$'
  OR f->'contentType' IS DISTINCT FROM to_jsonb(CASE WHEN right(f->>'fileName',4)='.zip' THEN 'application/zip' WHEN right(f->>'fileName',4)='.csv' THEN 'text/csv; charset=utf-8' WHEN right(f->>'fileName',5)='.json' THEN 'application/json' ELSE 'text/plain; charset=utf-8' END)
  OR f->>'fileName'=ANY(names) OR f->>'partId'=ANY(ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  name:=f->>'fileName';
  IF position=jsonb_array_length(p->'parts') THEN
   IF name<>'source_manifest.json' OR f->'sha256' IS DISTINCT FROM p->'manifestSha256' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  ELSIF name='source_manifest.json' OR previous_name IS NOT NULL AND name COLLATE "C"<=previous_name COLLATE "C" THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
  END IF;
  previous_name:=name;names:=array_append(names,name);ids:=array_append(ids,f->>'partId');n:=n+(f->>'bytes')::bigint;
 END LOOP;
 IF n<>(p->>'totalBytes')::bigint OR n>(CASE WHEN j.source_schema_version=178 THEN 8589934592 ELSE 67108864 END) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178) AND crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_ORIGINAL_INDEX_REQUIRED';END IF;
 RETURN p;
 EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
END $$;
CREATE OR REPLACE FUNCTION crest_private.source_export_receipt(business uuid,actor uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE o crest_private.operations;r jsonb;a record;expected_command jsonb;
BEGIN
 SELECT * INTO o FROM crest_private.operations WHERE business_id=business AND actor_id=actor AND operation_id=operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 r:=o.result;
 IF o.command_type NOT IN('export.request','export.claim','export.expire','export.stop','export.ready') OR o.schema_version<>1 OR o.state<>'committed' OR o.result_schema_version<>1 OR r IS NULL OR jsonb_typeof(r)<>'object' OR NOT(r?&ARRAY['schemaVersion','command','job','auditEventId']) OR r-ARRAY['schemaVersion','command','job','auditEventId']<>'{}'::jsonb OR r->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(r->'job') IS DISTINCT FROM 'object' OR r->'job'->>'business_id' IS DISTINCT FROM business::text OR r->'job'->>'operation_id' IS DISTINCT FROM operation::text THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 SELECT id,delta INTO a FROM crest_private.audit_events WHERE business_id=business AND operation_id=operation AND actor_id=actor AND id::text=r->>'auditEventId' AND entity_kind='export_jobs' AND entity_id::text=r->'job'->>'id' AND entity_version::text=r->'job'->>'version' AND action=split_part(o.command_type,'.',2) AND delta->'after'=r->'job';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 IF o.command_type='export.ready' THEN
  SELECT crest_private.source_export_ready_command(business,o.recovery_epoch,operation,(r->'job'->>'id')::uuid,c.expected_version::text,c.lease_id,c.generation_id,c.request_sha256) INTO expected_command FROM crest_private.export_job_completions c WHERE c.business_id=business AND c.export_job_id=(r->'job'->>'id')::uuid AND c.operation_id=operation AND c.actor_id=actor AND c.expected_version::text=a.delta->'before'->>'version' AND c.lease_id::text=a.delta->'before'->>'lease_id' AND a.delta->'before'->>'state'='Running' AND r->'job'->>'state'='Ready';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 ELSE
 expected_command:=crest_private.source_export_command(o.command_type,business,o.recovery_epoch,operation,(r->'job'->>'id')::uuid,a.delta->'before'->>'version',CASE WHEN o.command_type='export.claim' THEN (a.delta->'after'->>'lease_id')::uuid WHEN o.command_type='export.expire' THEN (a.delta->'before'->>'lease_id')::uuid ELSE NULL END,CASE WHEN o.command_type='export.request' THEN r->'job'->>'app_release_id' ELSE NULL END);
 END IF;
 IF o.command_type='export.request' AND r->'job'->>'profile'='crest.current-business-source-bundle.v1' AND r->'job'->'source_schema_version' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb,'145'::jsonb,'146'::jsonb,'147'::jsonb,'148'::jsonb,'149'::jsonb,'170'::jsonb,'173'::jsonb,'175'::jsonb,'176'::jsonb,'177'::jsonb,'178'::jsonb) THEN
  expected_command:=jsonb_set(jsonb_set(expected_command,'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}',r->'job'->'source_schema_version');
 END IF;
 IF r->'command' IS DISTINCT FROM expected_command THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','operationId',operation,'recoveryEpoch',o.recovery_epoch,'receipt',r);
END $$;
CREATE OR REPLACE FUNCTION crest_private.source_export_request_reference_valid(v jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF v IS NULL OR jsonb_typeof(v)<>'object' OR jsonb_typeof(v->'reference') IS DISTINCT FROM 'object' THEN RETURN false;END IF;
 RETURN coalesce(v?&ARRAY['schemaVersion','businessId','commandType','reference'] AND v-ARRAY['schemaVersion','businessId','commandType','reference']='{}'::jsonb
 AND v->'schemaVersion'='1'::jsonb AND crest_private.original_operation_uuid(v->'businessId') AND v->>'commandType'='export.request'
 AND jsonb_typeof(v->'reference')='object'
 AND v->'reference'?&ARRAY['operationId','recoveryEpoch','exportJobId','appReleaseId','profile','sourceSchemaVersion']
 AND (v->'reference')-ARRAY['operationId','recoveryEpoch','exportJobId','appReleaseId','profile','sourceSchemaVersion']='{}'::jsonb
 AND crest_private.original_operation_uuid(v->'reference'->'operationId') AND crest_private.original_operation_uuid(v->'reference'->'recoveryEpoch') AND crest_private.original_operation_uuid(v->'reference'->'exportJobId')
 AND jsonb_typeof(v->'reference'->'appReleaseId')='string' AND v->'reference'->>'appReleaseId'~'^[a-f0-9]{40}$'
 AND ((v->'reference'->>'profile'='crest.business-source-journal-bundle.v1' AND v->'reference'->'sourceSchemaVersion'='43'::jsonb) OR (v->'reference'->>'profile'='crest.current-business-source-bundle.v1' AND v->'reference'->'sourceSchemaVersion' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb,'145'::jsonb,'146'::jsonb,'147'::jsonb,'148'::jsonb,'149'::jsonb,'170'::jsonb,'173'::jsonb,'175'::jsonb,'176'::jsonb,'177'::jsonb,'178'::jsonb))),false);
END $$;
CREATE FUNCTION crest_commands.request_current_source_export_v21_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;digest text;claimed uuid;existing crest_private.operations;j crest_private.export_jobs;after_state jsonb;event uuid;receipt jsonb;result jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF requested_operation IS NULL OR requested_job IS NULL OR requested_release IS NULL OR requested_release!~'^[a-f0-9]{40}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_JOB_INPUT_REQUIRED';END IF;
 -- Actor/business/session-update precedes recovery and the original operation
 -- key. No lock spans provider, collection or object-store I/O.
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 context:=crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true),set_config('crest.operation_id',requested_operation::text,true);
 -- Retain the canonical request fields; bind the explicit170 source version into the payload hash.
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',178)::text,'UTF8')),'hex');
 BEGIN
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'export.request',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
   SELECT * INTO existing FROM crest_private.operations WHERE business_id=requested_business AND operation_id=requested_operation;
   PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
   IF existing.id IS NULL OR existing.actor_id IS DISTINCT FROM expected_actor OR existing.command_type IS DISTINCT FROM 'export.request' OR existing.recovery_epoch IS DISTINCT FROM expected_epoch OR existing.payload_hash IS DISTINCT FROM digest THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
   result:=crest_private.source_export_receipt(requested_business,expected_actor,requested_operation);
   PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
   RETURN jsonb_build_object('state','recorded','result',result);
  END IF;
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,178,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','178'::jsonb),'job',after_state,'auditEventId',event);
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
  result:=crest_private.source_export_receipt(requested_business,expected_actor,requested_operation);
  PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
  -- Keep the original verified scope through deferred audit checks at COMMIT.
  RETURN jsonb_build_object('state','created','result',result);
 EXCEPTION WHEN unique_violation THEN
  PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
  RETURN jsonb_build_object('state','conflict','reason','active_or_identity');
 END;
END $$;
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v21_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v21_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
ALTER FUNCTION crest_commands.request_current_source_export_v21_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) OWNER TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_source_export_original(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_job uuid,requested_generation uuid,requested_kind text,requested_attachment uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;original jsonb;original_index jsonb;matches jsonb;
BEGIN
 IF requested_attachment IS NULL OR requested_kind IS NULL OR requested_kind NOT IN('expense_receipt','supplier_document','condition_photo') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_ORIGINAL_FILE_REQUIRED';END IF;
 context:=crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF context->'header'->>'profile' IS DISTINCT FROM 'crest.current-business-source-bundle.v1'
 OR (context->'header'->>'sourceSchemaVersion')::integer NOT IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT request_text::jsonb->'plan'->'originals' INTO original_index FROM crest_private.export_job_snapshots WHERE business_id=requested_business AND export_job_id=requested_job AND generation_id=requested_generation;
 IF NOT FOUND OR original_index->>'profile' IS DISTINCT FROM 'crest.source-export-original-index.v1' OR jsonb_typeof(original_index->'files') IS DISTINCT FROM 'array'
 OR coalesce(original_index->>'inventorySha256','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT coalesce(jsonb_agg(value),'[]'::jsonb) INTO matches FROM jsonb_array_elements(original_index->'files') WHERE value->>'kind'=requested_kind AND value->>'attachmentId'=requested_attachment::text;
 IF jsonb_array_length(matches)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_OUTSIDE_SNAPSHOT';END IF;
 IF (context->'header'->>'sourceSchemaVersion')::integer IN(142,143,144,145,146,147,148,149,170,173,175,176,177,178) THEN
  original:=crest_private.current_source_export_original_v2(requested_business,requested_kind,requested_attachment);
 ELSE
  original:=crest_private.current_source_export_original(requested_business,requested_kind,requested_attachment);
 END IF;
 IF original->'file' IS DISTINCT FROM matches->0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 IF crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) IS DISTINCT FROM context
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 RETURN jsonb_build_object('profile','crest.source-export-original-permit.v1','header',context->'header','authority',context->'authority','indexSha256',original_index->'inventorySha256','file',original->'file','object',original->'object');
END $$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;




RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_native_export_owner;
RESET ROLE;
SET LOCAL ROLE crest_native_export_owner;
CREATE OR REPLACE FUNCTION crest_private.native_export_storage_permit(bucket text,object_path text,mode text,object_metadata jsonb)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $permit$
DECLARE claims jsonb;stamp timestamptz:=clock_timestamp();subject uuid;provider_session uuid;current_actor uuid;business uuid;
 intent record;used_bytes numeric;expected_bytes bigint;length_field text;
BEGIN
 IF bucket IS DISTINCT FROM 'crest-os-private-exports' OR mode IS NULL OR mode NOT IN('write','read','cleanup') OR object_path IS NULL
 OR current_setting('transaction_isolation')<>'read committed'
 OR object_path !~ '^exports/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]jwe$' THEN RETURN false;END IF;
 -- Recheck all live authority after waiting; an old lease/session observation
 -- must not survive a concurrent upload's project-wide quota reservation.
 IF mode='write' THEN PERFORM pg_advisory_xact_lock(1129468756,173);stamp:=clock_timestamp();END IF;
 claims:=crest_private.native_export_provider_claims();
 IF claims->>'role' IS DISTINCT FROM 'authenticated' OR claims->>'aal' IS DISTINCT FROM 'aal2' OR claims->>'aud' IS DISTINCT FROM 'authenticated'
 OR claims->>'exp' IS NULL OR (claims->>'exp') !~ '^[0-9]{1,12}$' OR to_timestamp((claims->>'exp')::double precision)<=stamp THEN RETURN false;END IF;
 subject:=(claims->>'sub')::uuid;provider_session:=(claims->>'session_id')::uuid;business:=split_part(object_path,'/',2)::uuid;
 IF NOT crest_commands.native_export_provider_is_live(subject,provider_session) THEN RETURN false;END IF;
 SELECT a.id INTO current_actor FROM crest_private.actors a JOIN crest_private.app_sessions s ON s.actor_id=a.id
 JOIN crest.memberships m ON m.actor_id=a.id AND m.business_id=business AND m.active AND m.role='owner'
 WHERE a.kind='owner' AND a.disabled_at IS NULL AND a.auth_user_id=subject::text AND a.auth_provider_issuer=claims->>'iss'
 AND s.provider_session_id=provider_session AND s.issued_security_epoch=a.current_security_epoch AND s.revoked_at IS NULL
 AND s.created_at<=stamp AND s.last_active_at<=stamp AND s.expires_at>stamp
 AND s.created_at>stamp-CASE WHEN s.trusted THEN interval '30 days' ELSE interval '12 hours' END
 AND s.expires_at<=s.created_at+CASE WHEN s.trusted THEN interval '30 days' ELSE interval '12 hours' END
 AND (NOT s.trusted OR s.last_active_at>stamp-interval '7 days')
 AND coalesce(s.reauth_at,s.authenticated_at)<=stamp AND coalesce(s.reauth_at,s.authenticated_at)>stamp-interval '15 minutes'
 AND EXISTS(SELECT FROM crest_private.role_capabilities c WHERE c.role=m.role AND c.capability='export.bulk');
 IF current_actor IS NULL THEN RETURN false;END IF;
 SELECT i.actor_id,i.lease_id,i.created_at,i.ciphertext_bytes,j.state,j.actor_id AS job_actor,j.lease_id AS current_lease,j.lease_until,c.expires_at AS completion_expiry INTO intent
 FROM crest_private.export_part_intents i JOIN crest_private.export_jobs j ON j.business_id=i.business_id AND j.id=i.export_job_id AND j.recovery_epoch=i.recovery_epoch
 JOIN crest_private.business_recovery_authorities r ON r.business_id=i.business_id AND r.active_epoch=i.recovery_epoch AND r.writes_enabled
 LEFT JOIN crest_private.export_job_completions c ON c.business_id=i.business_id AND c.generation_id=i.generation_id AND c.export_job_id=i.export_job_id
 AND c.lease_id=i.lease_id AND c.actor_id=i.actor_id AND c.recovery_epoch=i.recovery_epoch AND c.plan_sha256=i.plan_sha256
 WHERE i.business_id=business AND i.object_key=object_path AND j.profile='crest.current-business-source-bundle.v1' AND j.source_schema_version IN(173,175,176,177,178);
 IF NOT FOUND THEN RETURN false;END IF;
 IF mode='cleanup' THEN RETURN coalesce(intent.completion_expiry,intent.created_at+interval '7 days')<=stamp
 AND NOT(intent.state='Running' AND intent.current_lease=intent.lease_id AND intent.lease_until>stamp);END IF;
 IF mode='read' THEN RETURN intent.state='Ready' AND intent.completion_expiry>stamp
 OR intent.state='Running' AND intent.actor_id=current_actor AND intent.job_actor=current_actor AND intent.current_lease=intent.lease_id AND intent.lease_until>stamp;END IF;
 IF intent.state<>'Running' OR intent.actor_id<>current_actor OR intent.job_actor<>current_actor OR intent.current_lease IS DISTINCT FROM intent.lease_id OR intent.lease_until<=stamp THEN RETURN false;END IF;
 -- The provider's rolled-back upload authorization probe declares
 -- contentLength; completed metadata can also contain size. Check every
 -- supplied length and require at least one, rather than allowing NULL bytes.
 IF NOT coalesce(object_metadata ?| ARRAY['size','contentLength'],false) OR object_metadata->>'mimetype' IS DISTINCT FROM 'application/jose+json' THEN RETURN false;END IF;
 FOREACH length_field IN ARRAY ARRAY['size','contentLength'] LOOP
  IF object_metadata ? length_field AND (object_metadata->>length_field IS NULL OR object_metadata->>length_field !~ '^[1-9][0-9]{0,8}$' OR (object_metadata->>length_field)::bigint<>intent.ciphertext_bytes) THEN RETURN false;END IF;
 END LOOP;
 expected_bytes:=intent.ciphertext_bytes;
 -- The volatile read gets a fresh committed view after the project-wide lock.
 -- All API INSERTs into this bucket take this lock until their metadata commits.
 SELECT coalesce(sum(CASE WHEN coalesce(metadata->>'size',metadata->>'contentLength') ~ '^[0-9]{1,12}$' THEN greatest(coalesce((metadata->>'size')::numeric,0),coalesce((metadata->>'contentLength')::numeric,0)) ELSE 750000001 END),0) INTO used_bytes FROM storage.objects;
 RETURN used_bytes+expected_bytes<=750000000;
EXCEPTION WHEN OTHERS THEN RETURN false;
END $permit$;


RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_native_export_owner;
RESET ROLE;
RESET ROLE;
GRANT USAGE ON SCHEMA supabase_migrations TO crest_command_owner;
GRANT SELECT(version,name) ON supabase_migrations.schema_migrations TO crest_command_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.record_financial_report_download_access(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,expected_epoch uuid,metadata jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $report$
DECLARE history jsonb;known jsonb:='[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"]]]'::jsonb;
 operation uuid:=gen_random_uuid();event uuid;recorded timestamptz;scope jsonb;receipt jsonb;source_version integer;observed timestamptz;
BEGIN
 SELECT jsonb_agg(jsonb_build_array(version,name) ORDER BY version),count(*)::integer INTO history,source_version FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 179) bounded_history;
 IF NOT EXISTS(SELECT FROM jsonb_array_elements(known) k WHERE k.value=history) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='REPORT_DOWNLOAD_SOURCE_REQUIRED';END IF;
 IF expected_epoch IS NULL OR metadata IS NULL OR jsonb_typeof(metadata)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(metadata))<>9 OR NOT metadata ?& ARRAY['businessId','kind','period','observedAt','timeZone','filename','sha256','byteSize','units']
 OR metadata->>'businessId' IS DISTINCT FROM business::text
 OR jsonb_typeof(metadata->'kind')<>'string' OR metadata->>'kind' NOT IN('income','revenue','expenses','balance_sheet','ledger_balances','journal_page','mileage_history','customer_funds','receivable_aging','operating_summary','general_ledger','analysis_workbook','reference_history')
 OR metadata->>'units' NOT IN('USD','Miles') OR ((metadata->>'kind'='mileage_history') IS DISTINCT FROM (metadata->>'units'='Miles'))
 OR jsonb_typeof(metadata->'period')<>'string' OR char_length(metadata->>'period') NOT BETWEEN 1 AND 200 OR metadata->>'period'~'[[:cntrl:]]'
 OR jsonb_typeof(metadata->'timeZone')<>'string' OR metadata->>'timeZone'!~'^[A-Za-z_0-9+/-]{1,80}$'
 OR jsonb_typeof(metadata->'filename')<>'string' OR char_length(metadata->>'filename')>185 OR metadata->>'filename'!~'^crest-[a-z0-9-]+[.](pdf|csv|xlsx)$'
 OR ((metadata->>'kind'='analysis_workbook') IS DISTINCT FROM (metadata->>'filename' LIKE '%.xlsx'))
 OR jsonb_typeof(metadata->'sha256')<>'string' OR metadata->>'sha256'!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(metadata->'byteSize')<>'number' OR metadata->>'byteSize'!~'^[1-9][0-9]{0,7}$'
 OR (metadata->>'byteSize')::integer>16777216
 OR jsonb_typeof(metadata->'observedAt')<>'string' OR metadata->>'observedAt'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{6}Z$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='REPORT_DOWNLOAD_INPUT_REQUIRED';END IF;
 observed:=(metadata->>'observedAt')::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='REPORT_DOWNLOAD_INPUT_REQUIRED';END IF;
 -- These existing locks require the current owner, export.bulk, recent MFA,
 -- provider verification and an enabled current recovery epoch.
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 scope:=metadata||jsonb_build_object('profile','crest.financial-report-download.v2','sourceSchemaVersion',source_version,'actorId',actor,'recoveryEpoch',expected_epoch);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.export_access',1,expected_epoch,encode(sha256(convert_to(scope::text,'UTF8')),'hex'),actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(business,operation,actor,actor,'finance_export_accesses',operation,1,'authorized_handoff',jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=operation AND actor_id=actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $report$;
REVOKE ALL ON FUNCTION crest_commands.record_financial_report_download_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_financial_report_download_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_job_snapshots
 ADD COLUMN volume_parts jsonb,
 ALTER COLUMN total_bytes TYPE bigint,
 DROP CONSTRAINT export_job_snapshots_total_bytes_check,
 ADD CONSTRAINT export_job_snapshots_total_bytes_check CHECK(
   total_bytes BETWEEN 2 AND CASE WHEN source_schema_version=178 THEN 8589934592 ELSE 67108864 END),
 ADD CONSTRAINT export_job_snapshots_volume_index CHECK(
   CASE WHEN source_schema_version=178
     THEN volume_parts IS NOT NULL AND jsonb_typeof(volume_parts)='array' AND jsonb_array_length(volume_parts)=file_count
     ELSE volume_parts IS NULL END);
ALTER TABLE crest_private.export_job_completions
 ALTER COLUMN total_bytes TYPE bigint,
 DROP CONSTRAINT export_job_completions_total_bytes_check,
 ADD CONSTRAINT export_job_completions_total_bytes_check CHECK(total_bytes BETWEEN 2 AND 8589934592);
RESET ROLE;
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.guard_source_export_snapshot()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$(p->>'totalBytes')::integer$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(p->>'totalBytes')::bigint$edit177$);
  anchor := $edit177$NEW.created_at:=clock_timestamp();RETURN NEW;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$NEW.volume_parts:=CASE WHEN j.source_schema_version=178 THEN p->'parts' END;NEW.created_at:=clock_timestamp();RETURN NEW;$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_commands.record_source_export_snapshot(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$BETWEEN 1 AND 1048576$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$BETWEEN 1 AND 10485760$edit177$);
  anchor := $edit177$(p->>'totalBytes')::integer$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(p->>'totalBytes')::bigint$edit177$);
  anchor := $edit177$p:=crest_private.source_export_snapshot_plan(original,j);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF j.source_schema_version<>178 AND octet_length(original)>1048576 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 p:=crest_private.source_export_snapshot_plan(original,j);$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.source_export_part_source(text,crest_private.export_jobs)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$jsonb_array_elements(s.request_text::jsonb->'plan'->'parts')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$jsonb_array_elements(CASE WHEN j.source_schema_version=178 THEN s.volume_parts ELSE s.request_text::jsonb->'plan'->'parts' END)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.business_source_dictionary_unclassified()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$CASE source_name$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE source_name
 WHEN 'crest_private.export_job_snapshots' THEN fields||ARRAY['volume_parts']$edit177$);
  anchor := $edit177$UNION ALL SELECT * FROM(VALUES$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$UNION ALL SELECT * FROM(VALUES
 ('crest.backup_runs',ARRAY['business_id','id','point_id','previous_result_id','scope','state','started_at','finished_at','snapshot_at','snapshot_id','database_major','source_schema_version','migration_registry_sha256','app_release_id','application_image_digest','worker_image_digest','object_count','verified_artifact_count','manifest_key','manifest_version_id','manifest_byte_size','manifest_sha256','key_id','retain_until','verification_report_sha256','error_code','recorded_at','recorded_by_role','measured_lag_ms','retained_daily','retained_monthly','retained_intraday','drill_verified_at','drill_report_sha256'],'business_id'),$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_commands.business_source_page_unclassified(uuid,text,text,pg_catalog._text,integer)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'crest.business.rows/owner-v28'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/operations-v29'$edit177$);
  anchor := $edit177$d.source_name=ANY(ARRAY[$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$d.source_name=ANY(ARRAY['crest.backup_runs','crest_private.export_job_snapshots',$edit177$);
  anchor := $edit177$requested_source IN ('crest.accounting_period_closes'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$requested_source IN ('crest_private.export_job_snapshots','crest_private.export_job_completions','crest.accounting_period_closes'$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $operational_export$
DECLARE d record; relation regclass;
BEGIN
 IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>233
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPERATIONAL_EXPORT_SCOPE_REQUIRED'; END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified()
    WHERE source_name IN ('crest.backup_runs','crest_private.export_job_snapshots')
 LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole
    AND relrowsecurity AND relforcerowsecurity)
   OR d.fields IS DISTINCT FROM (SELECT array_agg(attname::text ORDER BY attnum) FROM pg_attribute
     WHERE attrelid=relation AND attnum>0 AND NOT attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPERATIONAL_EXPORT_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
 END LOOP;
END $operational_export$;
GRANT SELECT(business_id,id,point_id,previous_result_id,scope,state,started_at,finished_at,snapshot_at,snapshot_id,database_major,source_schema_version,migration_registry_sha256,app_release_id,application_image_digest,worker_image_digest,object_count,verified_artifact_count,manifest_key,manifest_version_id,manifest_byte_size,manifest_sha256,key_id,retain_until,verification_report_sha256,error_code,recorded_at,recorded_by_role,measured_lag_ms,retained_daily,retained_monthly,retained_intraday,drill_verified_at,drill_report_sha256) ON crest.backup_runs TO crest_business_source_owner;
GRANT SELECT(volume_parts) ON crest_private.export_job_snapshots TO crest_business_source_owner;
CREATE POLICY owner_export_scope ON crest.backup_runs FOR SELECT TO crest_business_source_owner
 USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
RESET ROLE;

-- A non-holdable, fixed-name portal keeps one repeatable-read snapshot while
-- streaming an entire relation. The export worker has no direct table grants.
-- Dynamic identifiers and projections are taken only from the same reviewed
-- source dictionary as business_source_page_unclassified.
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
RESET ROLE;
SET LOCAL ROLE crest_business_source_owner;
CREATE FUNCTION crest_commands.open_business_source_rows(
  requested_business uuid,requested_source text,expected_snapshot text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
AS $stream$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text;
        snapshot_value text; token text; types jsonb; total bigint; stream refcursor:='crest_business_rows';
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF requested_business IS NULL OR requested_source IS NULL OR length(requested_source)>128
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO STRICT d FROM crest_private.business_source_dictionary_unclassified() WHERE source_name=requested_source;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 PERFORM set_config('TimeZone','UTC',true),set_config('DateStyle','ISO, YMD',true),
         set_config('bytea_output','hex',true),set_config('extra_float_digits','3',true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/operations-v29',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF NOT EXISTS (SELECT FROM pg_class
   WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_SOURCE_SCHEMA_REQUIRED'; END IF;

 -- UUID comparison is bytewise and has exactly the order of canonical UUID
 -- strings. The other key types retain the original text/C ordering.
 SELECT array_agg(a.attname::text ORDER BY k.position),
        string_agg(CASE WHEN a.atttypid='uuid'::regtype THEN format('t.%I',a.attname)
                     ELSE format('t.%I::text COLLATE "C"',a.attname) END,',' ORDER BY k.position)
 INTO pk,key_sql FROM pg_index i
 CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
 JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number
 WHERE i.indrelid=source_oid AND i.indisprimary AND i.indisvalid AND k.position<=i.indnkeyatts;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
   THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
   ELSE format('t.%I::text',field) END),',' ORDER BY position),
   jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
 FROM unnest(d.fields) WITH ORDINALITY f(field,position)
 JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field AND a.attnum>0 AND NOT a.attisdropped;
 IF pk IS NULL OR cardinality(pk)>16 OR NOT pk<@d.fields OR NOT (d.business_column=ANY(d.fields))
   OR types IS NULL OR NOT types?&d.fields
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_SOURCE_COLUMNS_REQUIRED'; END IF;
 EXECUTE format('SELECT count(*) FROM %s t WHERE t.%I=$1',source_oid::regclass,d.business_column)
   INTO total USING requested_business;
 OPEN stream NO SCROLL FOR EXECUTE format(
   'SELECT jsonb_build_object(%s) AS record FROM %s t WHERE t.%I=$1 ORDER BY %s',
    projection,source_oid::regclass,d.business_column,key_sql) USING requested_business;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
   'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
   'columns',d.fields,'types',types,'primaryKey',pk,'recordCount',total::text);
END $stream$;
REVOKE ALL ON FUNCTION crest_commands.open_business_source_rows(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.open_business_source_rows(uuid,text,text) TO crest_export;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
RESET ROLE;

-- Independent control totals in the same read-only transaction as the source
-- cursors. No account names or references outside the selected business.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
RESET ROLE;
SET LOCAL ROLE crest_business_source_owner;
CREATE FUNCTION crest_commands.business_volume_controls(requested_business uuid, expected_snapshot text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
AS $totals$
DECLARE
  token text;
  trial jsonb;
  entity jsonb;
  relationships jsonb;
  entries bigint;
  amounts bigint;
  debits numeric;
  credits numeric;
BEGIN
 IF requested_business IS NULL OR current_setting('transaction_isolation')<>'repeatable read'
   OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 PERFORM set_config('TimeZone','UTC',true),set_config('DateStyle','ISO, YMD',true);
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/operations-v29',requested_business,
   pg_backend_pid(),transaction_timestamp(),pg_current_snapshot()::text)::text,'UTF8')),'hex');
 IF token IS DISTINCT FROM expected_snapshot
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;

 SELECT jsonb_build_object('name',legal_name,'currency',currency,'timezone',timezone)
 INTO STRICT entity FROM crest.businesses WHERE id=requested_business;

 IF EXISTS(SELECT FROM crest.financial_events f
   LEFT JOIN crest.journal_entries e ON e.business_id=f.business_id AND e.event_id=f.id
   WHERE f.business_id=requested_business AND (f.zero_effect_reason IS NULL) IS DISTINCT FROM (e.id IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXPORT_EVENT_POSTING_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM crest.journal_entries e
   LEFT JOIN crest.journal_lines l ON l.business_id=e.business_id AND l.entry_id=e.id
   WHERE e.business_id=requested_business GROUP BY e.id
   HAVING count(l.id)<2 OR sum(l.debit_cents)<>sum(l.credit_cents) OR sum(l.debit_cents)<=0
     OR bool_or(l.debit_cents<0 OR l.credit_cents<0 OR (l.debit_cents=0)=(l.credit_cents=0)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXPORT_BALANCED_ENTRIES_REQUIRED'; END IF;
 SELECT count(*) INTO entries FROM crest.journal_entries WHERE business_id=requested_business;
 WITH movement AS (
    SELECT account_id,count(*) AS lines,sum(debit_cents) AS debit,sum(credit_cents) AS credit
      FROM crest.journal_lines WHERE business_id=requested_business GROUP BY account_id
 ), chart AS (
    SELECT a.id,a.code,a.account_type,a.report_role,a.normal_side,v.name,
      coalesce(m.lines,0) AS lines,coalesce(m.debit,0) AS debit,coalesce(m.credit,0) AS credit
    FROM crest.accounts a
    LEFT JOIN LATERAL (SELECT name FROM crest.account_versions
      WHERE business_id=a.business_id AND account_id=a.id ORDER BY version DESC LIMIT 1) v ON true
    LEFT JOIN movement m ON m.account_id=a.id
    WHERE a.business_id=requested_business
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',id,'code',code,'name',name,'type',account_type,
   'role',report_role,'normalSide',normal_side,'lines',lines::text,'debitCents',debit::text,
   'creditCents',credit::text) ORDER BY code COLLATE "C",id),'[]'::jsonb),
   coalesce(sum(lines),0),coalesce(sum(debit),0),coalesce(sum(credit),0)
 INTO trial,amounts,debits,credits FROM chart;
 IF debits<>credits THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXPORT_BALANCED_ACCOUNTS_REQUIRED'; END IF;

 -- Include declared foreign keys only when both sides and all their columns
 -- are in this release's scoped projection. Actor/provider joins are described
 -- separately. The offline importer can check references without a live server.
 WITH scope AS MATERIALIZED (
  SELECT source_name,fields,to_regclass(source_name)::oid AS relation
    FROM crest_private.business_source_dictionary_unclassified()
 ), pairs AS (
  SELECT a.source_name AS origin,z.source_name AS target,k.oid AS constraint_id,
    array_agg(x.attname::text ORDER BY i) AS local_fields,
    array_agg(y.attname::text ORDER BY i) AS remote_fields
  FROM pg_constraint k JOIN scope a ON a.relation=k.conrelid JOIN scope z ON z.relation=k.confrelid
  CROSS JOIN LATERAL generate_subscripts(k.conkey,1) i
  JOIN pg_attribute x ON x.attrelid=a.relation AND x.attnum=k.conkey[i]
  JOIN pg_attribute y ON y.attrelid=z.relation AND y.attnum=k.confkey[i]
  WHERE k.contype='f' AND k.convalidated
  GROUP BY a.source_name,z.source_name,k.oid
  HAVING bool_and(x.attname::text=ANY(a.fields) AND y.attname::text=ANY(z.fields))
 )
 SELECT coalesce(jsonb_agg(jsonb_build_array(origin,local_fields,target,remote_fields)
   ORDER BY origin COLLATE "C",local_fields COLLATE "C",target COLLATE "C",remote_fields COLLATE "C"),'[]'::jsonb)
 INTO relationships FROM pairs;
 RETURN jsonb_build_object('schemaVersion',1,'snapshotToken',token,'business',entity,'entries',entries::text,
  'lines',amounts::text,'debitCents',debits::text,'creditCents',credits::text,'accounts',trial,'foreignKeys',relationships);
END $totals$;
REVOKE ALL ON FUNCTION crest_commands.business_volume_controls(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_volume_controls(uuid,text) TO crest_export;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
RESET ROLE;
