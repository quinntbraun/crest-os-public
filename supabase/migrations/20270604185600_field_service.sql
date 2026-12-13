RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"}]$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_SERVICE_PREDECESSOR_REQUIRED'; END IF;
  SELECT routine_count,sha256 INTO STRICT observed FROM (WITH routines AS (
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
 encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(routines) ORDER BY schema COLLATE "C",name COLLATE "C",arguments COLLATE "C"),'[]'::jsonb)::text,'UTF8')),'hex') AS sha256 FROM routines) registered;
  IF observed.routine_count<>2186 OR observed.sha256<>'022530664e6ac4707c55c44288c5ffba4ffc0993fa99ff818f52e64a81acf779'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_SERVICE_ROUTINES_REQUIRED'; END IF;
END $required$;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_commands.read_unclassified_outflow_runtime_history()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$ORDER BY version LIMIT 180$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ORDER BY version LIMIT 181$edit177$);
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
  target constant regprocedure := 'crest_commands.read_unclassified_report_history176()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"}]$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"}]$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- Both transfer legs and ordinary movements are evidence for event verification.
-- The two filtered unique indexes enforce different rules. Neither can answer
-- a lookup across both kinds of movement. Keep those constraints unchanged.
SET LOCAL ROLE crest_schema_owner;
CREATE INDEX money_movement_event_lookup ON crest.money_movements(business_id,event_id);
RESET ROLE;

RESET ROLE; SET LOCAL ROLE crest_schema_owner;
-- One immutable reservation per capture. The client fixes the original SHA
-- before signing. Browser-selected filenames and storage URLs are never stored.
CREATE TABLE crest.service_photo_attempts (
  business_id uuid NOT NULL,
  id uuid PRIMARY KEY,
  dispatch_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  declared_type text NOT NULL CHECK(declared_type IN ('image/jpeg','image/png','image/heic')),
  byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 26214400),
  expected_sha256 text NOT NULL CHECK(expected_sha256 ~ '^[a-f0-9]{64}$'),
  captured_at timestamptz CHECK(isfinite(captured_at)),
  reserved_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(reserved_at)),
  recovery_epoch uuid NOT NULL,
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  UNIQUE(business_id,id),
  UNIQUE(business_id,id,declared_type,byte_size,expected_sha256),
  FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX service_photo_recent ON crest.service_photo_attempts(business_id,reserved_at DESC,id DESC);

-- Use the same exact metadata validation as the custody worker. The parent
-- and integrity check are distinct. Service evidence can never fulfill a handoff.
CREATE TABLE crest.service_photo_originals (
  LIKE crest.custody_photo_originals INCLUDING CONSTRAINTS,
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  PRIMARY KEY(business_id,photo_id),
  FOREIGN KEY(business_id,photo_id,detected_type,byte_size,sha256)
    REFERENCES crest.service_photo_attempts(business_id,id,declared_type,byte_size,expected_sha256),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);

-- Revisions keep attribution as it was recorded, even across ownership
-- changes, later linking to work, corrections, archive and restoration.
CREATE TABLE crest.service_photo_revisions (
  business_id uuid NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id uuid NOT NULL,
  revision integer NOT NULL CHECK(revision>0),
  previous_revision integer,
  state text NOT NULL CHECK(state IN ('pending','available','failed','quarantined','archived')),
  action text NOT NULL CHECK(action IN ('reserve','publish','fail','quarantine','edit','archive','restore')),
  category text NOT NULL CHECK(category IN ('condition','before','damage','during','after','problem')),
  caption text CHECK(length(caption)>=1 AND length(caption)<=500 AND caption=btrim(caption) AND caption !~ '[[:cntrl:]]'),
  lead_id uuid,
  family_id uuid,
  job_id uuid,
  job_vehicle_id uuid,
  vehicle_id uuid,
  job_wide boolean NOT NULL,
  reason text CHECK(length(reason)>=1 AND length(reason)<=600 AND reason=btrim(reason) AND reason !~ '[[:cntrl:]]'),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  UNIQUE(business_id,id),
  UNIQUE(business_id,photo_id,revision),
  UNIQUE(business_id,operation_id),
  CHECK(previous_revision IS NOT DISTINCT FROM nullif(revision-1,0)),
  CHECK((revision=1)=(action='reserve') AND (state='pending')=(action='reserve')),
  CHECK((state='available')=(action IN ('publish','edit','restore'))),
  CHECK((state='failed')=(action='fail') AND (state='quarantined')=(action='quarantine')),
  CHECK((state='archived')=(action='archive')),
  CHECK((action IN ('reserve','publish'))=(reason IS NULL)),
  CHECK(num_nonnulls(lead_id,family_id,job_id)>0),
  CHECK((job_vehicle_id IS NULL)=(vehicle_id IS NULL)),
  CHECK((job_id IS NULL AND NOT job_wide AND job_vehicle_id IS NULL)
     OR (job_id IS NOT NULL AND job_wide=(job_vehicle_id IS NULL))),
  FOREIGN KEY(business_id,photo_id) REFERENCES crest.service_photo_attempts(business_id,id),
  FOREIGN KEY(business_id,photo_id,previous_revision) REFERENCES crest.service_photo_revisions(business_id,photo_id,revision),
  FOREIGN KEY(business_id,lead_id) REFERENCES crest.leads(business_id,id),
  FOREIGN KEY(business_id,family_id) REFERENCES crest.quote_families(business_id,id),
  FOREIGN KEY(business_id,job_id) REFERENCES crest.jobs(business_id,id),
  FOREIGN KEY(business_id,job_vehicle_id,job_id,vehicle_id) REFERENCES crest.job_vehicles(business_id,id,job_id,vehicle_id),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX service_photo_job ON crest.service_photo_revisions(business_id,job_id,photo_id) WHERE job_id IS NOT NULL;
CREATE INDEX service_photo_lead ON crest.service_photo_revisions(business_id,lead_id,photo_id) WHERE lead_id IS NOT NULL;
CREATE INDEX service_photo_quote ON crest.service_photo_revisions(business_id,family_id,photo_id) WHERE family_id IS NOT NULL;
CREATE INDEX service_photo_vehicle ON crest.service_photo_revisions(business_id,vehicle_id,photo_id) WHERE vehicle_id IS NOT NULL;
CREATE INDEX service_photo_attention ON crest.service_photo_revisions(business_id,photo_id)
  WHERE state IN ('pending','failed','quarantined');

-- Narrow lookup only. The booking owner already reads the related job/quote.
GRANT SELECT(business_id,id,customer_id,label) ON crest.leads TO crest_booking_owner;
CREATE POLICY service_photo_lead ON crest.leads FOR SELECT TO crest_booking_owner
  USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);

-- Setup is a history, never an in-place rewrite of customer-facing copy.
-- Money instruments and tax/account decisions remain separate versioned sources.
CREATE TABLE crest.owner_preferences (
 business_id uuid NOT NULL REFERENCES crest.businesses(id),
 revision integer NOT NULL CHECK(revision>0),
 previous_revision integer,
 business_version bigint NOT NULL CHECK(business_version>0),
 legal_name text NOT NULL,
 timezone text NOT NULL,
 preferences jsonb NOT NULL CHECK(jsonb_typeof(preferences)='object' AND octet_length(preferences::text)<=32768),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 500),
 effective_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(effective_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 PRIMARY KEY(business_id,revision),
 UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,previous_revision) REFERENCES crest.owner_preferences(business_id,revision),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(previous_revision IS NOT DISTINCT FROM CASE WHEN revision>1 THEN revision-1 END)
);
GRANT SELECT(business_id,preferences,revision,effective_at) ON crest.owner_preferences TO crest_booking_integrity_owner;
CREATE POLICY preference_copy_integrity180 ON crest.owner_preferences FOR SELECT TO crest_booking_integrity_owner USING (true);

-- Scheduling and departure drafts are children of the original authenticated
-- transaction. A review resume keeps the same primary review request. No
-- branch dispatches an external message or claims delivery.
CREATE TABLE crest.outreach_drafts (
 business_id uuid NOT NULL,
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 job_id uuid NOT NULL,
 customer_id uuid NOT NULL,
 customer_version bigint NOT NULL CHECK(customer_version>0),
 sequence integer NOT NULL CHECK(sequence>0),
 purpose text NOT NULL CHECK(purpose IN ('appointment','arrival','pickup','return','review')),
 trigger_kind text NOT NULL CHECK(trigger_kind IN ('automatic','owner')),
 appointment_id uuid,
 job_event_id uuid,
 leg_id uuid,
 request_id uuid,
 profile_revision integer,
 template text NOT NULL CHECK(length(template) BETWEEN 1 AND 1200),
 recipient jsonb,
 message_body text CHECK(length(message_body) BETWEEN 1 AND 30000),
 suppression text CHECK(suppression IN ('opt_out','no_contact','archived','too_long')),
 eta_at timestamptz CHECK(isfinite(eta_at)),
 reason text CHECK(length(reason) BETWEEN 1 AND 1000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 UNIQUE(business_id,id,job_id),
 UNIQUE(business_id,job_id,sequence),
 UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,job_id,customer_id) REFERENCES crest.jobs(business_id,id,customer_id),
 FOREIGN KEY(business_id,appointment_id,job_id) REFERENCES crest.appointments(business_id,id,job_id),
 FOREIGN KEY(business_id,job_event_id) REFERENCES crest.job_events(business_id,id),
 FOREIGN KEY(business_id,leg_id) REFERENCES crest.travel_legs(business_id,id),
 FOREIGN KEY(business_id,request_id,job_id) REFERENCES crest.review_requests(business_id,id,job_id),
 FOREIGN KEY(business_id,profile_revision) REFERENCES crest.owner_preferences(business_id,revision),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK((purpose='review')=(request_id IS NOT NULL) AND (purpose='review')=(appointment_id IS NULL)),
 CHECK((purpose='appointment')=(job_event_id IS NOT NULL)),
 CHECK((purpose IN ('arrival','pickup','return'))=(leg_id IS NOT NULL) AND (eta_at IS NULL OR leg_id IS NOT NULL)),
 CHECK((trigger_kind='owner')=(reason IS NOT NULL) AND (purpose<>'review' OR trigger_kind='owner')),
 CHECK((suppression IS NULL)=(recipient IS NOT NULL) AND (suppression IS NULL)=(message_body IS NOT NULL)),
 CHECK(recipient IS NULL OR (jsonb_typeof(recipient)='object' AND recipient?&ARRAY['kind','value']
   AND recipient-ARRAY['kind','value']='{}'::jsonb AND recipient->>'kind' IN ('phone','email')
   AND jsonb_typeof(recipient->'value')='string' AND length(recipient->>'value') BETWEEN 1 AND 512))
);
CREATE UNIQUE INDEX outreach_one_automatic_event ON crest.outreach_drafts(business_id,job_event_id)
 WHERE trigger_kind='automatic' AND job_event_id IS NOT NULL;
CREATE UNIQUE INDEX outreach_one_automatic_trip ON crest.outreach_drafts(business_id,leg_id)
 WHERE trigger_kind='automatic' AND leg_id IS NOT NULL;
CREATE INDEX outreach_time ON crest.outreach_drafts(business_id,customer_id,recorded_at DESC,id DESC);
CREATE INDEX outreach_request ON crest.outreach_drafts(business_id,request_id,sequence DESC) WHERE request_id IS NOT NULL;

-- A native handoff is a request to open an app. The separate owner-confirmed
-- event is the only way a draft can acquire a sent status. Primary completion
-- messages keep using the original, independently guarded message_events.
CREATE TABLE crest.outreach_events (
 business_id uuid NOT NULL,
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 job_id uuid NOT NULL,
 draft_id uuid,
 primary_message_id uuid,
 sequence integer NOT NULL CHECK(sequence>0),
 action text NOT NULL CHECK(action IN ('launch','opened','owner_confirmed_sent','failed','skipped')),
 reason text CHECK(length(reason) BETWEEN 1 AND 1000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 UNIQUE(business_id,operation_id),
 UNIQUE NULLS NOT DISTINCT(business_id,draft_id,primary_message_id,sequence),
 FOREIGN KEY(business_id,draft_id,job_id) REFERENCES crest.outreach_drafts(business_id,id,job_id),
 FOREIGN KEY(business_id,primary_message_id,job_id) REFERENCES crest.messages(business_id,id,job_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(num_nonnulls(draft_id,primary_message_id)=1 AND (primary_message_id IS NULL OR action='launch')),
 CHECK(action NOT IN ('failed','skipped') OR reason IS NOT NULL)
);

CREATE TABLE crest.review_observations (
 business_id uuid NOT NULL,
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 job_id uuid NOT NULL,
 request_id uuid NOT NULL,
 revision integer NOT NULL CHECK(revision>0),
 received boolean NOT NULL,
 rating smallint CHECK(rating BETWEEN 1 AND 5),
 reason text NOT NULL CHECK(length(reason) BETWEEN 1 AND 1000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 UNIQUE(business_id,operation_id),
 UNIQUE(business_id,job_id,revision),
 FOREIGN KEY(business_id,request_id,job_id) REFERENCES crest.review_requests(business_id,id,job_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(received OR rating IS NULL),
 CHECK(received OR revision>1)
);

-- BR04.2. Each decision describes ONE shared trip against ONE immutable
-- commercial snapshot. No price, mileage or financial mutation is authorized.
CREATE TABLE crest.quote_travel_decisions (
 business_id uuid NOT NULL,
 family_id uuid NOT NULL,
 revision_id uuid NOT NULL,
 revision integer NOT NULL CHECK(revision>0),
 previous_revision integer,
 content_version bigint NOT NULL CHECK(content_version>0),
 content_hash text NOT NULL CHECK(content_hash~'^[0-9a-f]{64}$'),
 destination text NOT NULL CHECK(char_length(destination) BETWEEN 1 AND 4000),
 origin_text text,
 estimate_source text,
 departure_assumption text,
 one_way_seconds integer CHECK(one_way_seconds>=0 AND one_way_seconds%60=0),
 round_trip_seconds integer CHECK(round_trip_seconds>=0 AND round_trip_seconds%60=0),
 one_way_hundredths integer CHECK(one_way_hundredths>=0),
 round_trip_hundredths integer CHECK(round_trip_hundredths>=0),
 reviewed_long_drive boolean NOT NULL CHECK(reviewed_long_drive=coalesce(one_way_seconds>2100,false)),
 treatment text NOT NULL CHECK(treatment IN ('included','waived','explicit','embedded')),
 stable_line_key uuid,
 line_description text,
 line_gross_cents bigint,
 amount_cents bigint NOT NULL CHECK(amount_cents>=0),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 PRIMARY KEY(business_id,revision_id,revision),
 UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,family_id,revision_id) REFERENCES crest.quote_revisions(business_id,family_id,id),
 FOREIGN KEY(business_id,revision_id,stable_line_key) REFERENCES crest.quote_items(business_id,revision_id,stable_line_key),
 FOREIGN KEY(business_id,revision_id,previous_revision) REFERENCES crest.quote_travel_decisions(business_id,revision_id,revision),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(previous_revision IS NOT DISTINCT FROM CASE WHEN revision>1 THEN revision-1 END),
 CHECK(round_trip_seconds>=one_way_seconds AND round_trip_hundredths>=one_way_hundredths),
 CHECK(CASE WHEN num_nonnulls(one_way_seconds,round_trip_seconds,one_way_hundredths,round_trip_hundredths)>0
       THEN num_nonnulls(origin_text,estimate_source,departure_assumption)=3
       ELSE num_nonnulls(origin_text,estimate_source,departure_assumption)=0 END),
 CHECK(CASE WHEN treatment IN ('included','waived') THEN
   num_nonnulls(stable_line_key,line_description,line_gross_cents)=0 AND amount_cents=0
  ELSE num_nonnulls(stable_line_key,line_description,line_gross_cents)=3
    AND amount_cents BETWEEN 1 AND line_gross_cents AND (treatment<>'explicit' OR amount_cents=line_gross_cents) END)
);


ALTER TABLE crest.quote_travel_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.quote_travel_decisions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.quote_travel_decisions FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.quote_travel_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON crest.quote_travel_decisions TO crest_booking_owner;
CREATE POLICY owner_record_read ON crest.quote_travel_decisions FOR SELECT TO crest_booking_owner USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_record_append ON crest.quote_travel_decisions FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
GRANT SELECT ON crest.quote_travel_decisions TO crest_backup_reader;
CREATE POLICY owner_record_backup ON crest.quote_travel_decisions FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (business_id,family_id,revision_id,revision,previous_revision,content_version,content_hash,destination,origin_text,estimate_source,departure_assumption,one_way_seconds,round_trip_seconds,one_way_hundredths,round_trip_hundredths,reviewed_long_drive,treatment,stable_line_key,line_description,line_gross_cents,amount_cents,reason,recorded_at,operation_id,created_by) ON crest.quote_travel_decisions TO crest_business_source_owner;
CREATE POLICY owner_record_export ON crest.quote_travel_decisions FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);


ALTER TABLE crest.outreach_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.outreach_drafts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.outreach_drafts FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.outreach_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON crest.outreach_drafts TO crest_booking_owner;
CREATE POLICY owner_record_read ON crest.outreach_drafts FOR SELECT TO crest_booking_owner USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_record_append ON crest.outreach_drafts FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
GRANT SELECT ON crest.outreach_drafts TO crest_backup_reader;
CREATE POLICY owner_record_backup ON crest.outreach_drafts FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (business_id,id,job_id,customer_id,customer_version,sequence,purpose,trigger_kind,appointment_id,job_event_id,leg_id,request_id,profile_revision,template,recipient,message_body,suppression,eta_at,reason,recorded_at,operation_id,created_by) ON crest.outreach_drafts TO crest_business_source_owner;
CREATE POLICY owner_record_export ON crest.outreach_drafts FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);


ALTER TABLE crest.outreach_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.outreach_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.outreach_events FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.outreach_events
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON crest.outreach_events TO crest_booking_owner;
CREATE POLICY owner_record_read ON crest.outreach_events FOR SELECT TO crest_booking_owner USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_record_append ON crest.outreach_events FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
GRANT SELECT ON crest.outreach_events TO crest_backup_reader;
CREATE POLICY owner_record_backup ON crest.outreach_events FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (business_id,id,job_id,draft_id,primary_message_id,sequence,action,reason,recorded_at,operation_id,created_by) ON crest.outreach_events TO crest_business_source_owner;
CREATE POLICY owner_record_export ON crest.outreach_events FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);


ALTER TABLE crest.review_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.review_observations FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.review_observations FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.review_observations
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON crest.review_observations TO crest_booking_owner;
CREATE POLICY owner_record_read ON crest.review_observations FOR SELECT TO crest_booking_owner USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_record_append ON crest.review_observations FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
GRANT SELECT ON crest.review_observations TO crest_backup_reader;
CREATE POLICY owner_record_backup ON crest.review_observations FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (business_id,id,job_id,request_id,revision,received,rating,reason,recorded_at,operation_id,created_by) ON crest.review_observations TO crest_business_source_owner;
CREATE POLICY owner_record_export ON crest.review_observations FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);


ALTER TABLE crest.owner_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_preferences FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.owner_preferences FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_preferences
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON crest.owner_preferences TO crest_booking_owner;
CREATE POLICY owner_record_read ON crest.owner_preferences FOR SELECT TO crest_booking_owner USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_record_append ON crest.owner_preferences FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
GRANT SELECT ON crest.owner_preferences TO crest_backup_reader;
CREATE POLICY owner_record_backup ON crest.owner_preferences FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (business_id,revision,previous_revision,business_version,legal_name,timezone,preferences,reason,effective_at,operation_id,created_by) ON crest.owner_preferences TO crest_business_source_owner;
CREATE POLICY owner_record_export ON crest.owner_preferences FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);


ALTER TABLE crest.service_photo_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.service_photo_attempts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.service_photo_attempts FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.service_photo_attempts
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON crest.service_photo_attempts TO crest_booking_owner;
CREATE POLICY owner_record_read ON crest.service_photo_attempts FOR SELECT TO crest_booking_owner USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_record_append ON crest.service_photo_attempts FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
GRANT SELECT ON crest.service_photo_attempts TO crest_backup_reader;
CREATE POLICY owner_record_backup ON crest.service_photo_attempts FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (business_id,id,dispatch_id,declared_type,byte_size,expected_sha256,captured_at,reserved_at,recovery_epoch,operation_id,created_by) ON crest.service_photo_attempts TO crest_business_source_owner;
CREATE POLICY owner_record_export ON crest.service_photo_attempts FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);


ALTER TABLE crest.service_photo_originals ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.service_photo_originals FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.service_photo_originals FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.service_photo_originals
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON crest.service_photo_originals TO crest_booking_owner;
CREATE POLICY owner_record_read ON crest.service_photo_originals FOR SELECT TO crest_booking_owner USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_record_append ON crest.service_photo_originals FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
GRANT SELECT ON crest.service_photo_originals TO crest_backup_reader;
CREATE POLICY owner_record_backup ON crest.service_photo_originals FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (business_id,photo_id,detected_type,byte_size,sha256,validation_version,width,height,display_width,display_height,bit_depth,preview_sha256,preview_byte_size,preview_width,preview_height,verified_at,operation_id,created_by) ON crest.service_photo_originals TO crest_business_source_owner;
CREATE POLICY owner_record_export ON crest.service_photo_originals FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);


ALTER TABLE crest.service_photo_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.service_photo_revisions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.service_photo_revisions FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.service_photo_revisions
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON crest.service_photo_revisions TO crest_booking_owner;
CREATE POLICY owner_record_read ON crest.service_photo_revisions FOR SELECT TO crest_booking_owner USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_record_append ON crest.service_photo_revisions FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
GRANT SELECT ON crest.service_photo_revisions TO crest_backup_reader;
CREATE POLICY owner_record_backup ON crest.service_photo_revisions FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (business_id,id,photo_id,revision,previous_revision,state,action,category,caption,lead_id,family_id,job_id,job_vehicle_id,vehicle_id,job_wide,reason,recorded_at,operation_id,created_by) ON crest.service_photo_revisions TO crest_business_source_owner;
CREATE POLICY owner_record_export ON crest.service_photo_revisions FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);

-- Owner records use the existing authenticated operation journal. Runtime
-- callers get typed commands only. The private functions run as their caller
-- inside those commands, without the ability to grant or change scope.
CREATE POLICY owner_action_read180 ON crest_private.operations FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND command_type IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire'));
CREATE POLICY owner_action_begin180 ON crest_private.operations FOR INSERT TO crest_booking_owner
 WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire')
  AND state='pending' AND schema_version=1 AND actor_id=created_by AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_action_finish180 ON crest_private.operations FOR UPDATE TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire') AND state='pending')
 WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire')
  AND state='committed' AND result_schema_version=1 AND result->>'profile'='crest.field-record.v1'
  AND result->'financialEffect'='false'::jsonb AND octet_length(result::text)<=65536);
CREATE POLICY owner_action_audit180 ON crest_private.audit_events FOR INSERT TO crest_booking_owner
 WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND actor_id=created_by AND entity_kind='field_records' AND entity_id=operation_id AND entity_version=1
  AND action IN ('field.photo','field.photo_worker','field.preferences','field.outreach','field.travel','field.retire')
  AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_action_audit_read180 ON crest_private.audit_events FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
   AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
   AND entity_kind='field_records' AND entity_id=operation_id);

GRANT CREATE ON SCHEMA crest_commands,crest_private TO crest_booking_owner;
RESET ROLE;
SET LOCAL ROLE crest_booking_owner;
CREATE FUNCTION crest_private.record_keys180(value jsonb, fields text[])
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp
AS 'SELECT coalesce(jsonb_typeof(value)=''object'' AND value?&fields AND value-fields=''{}''::jsonb,false)';
CREATE FUNCTION crest_private.record_text180(value jsonb, maximum integer, optional boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp
AS $text$
 SELECT coalesce((optional AND value='null'::jsonb) OR
  (jsonb_typeof(value)='string' AND length(value#>>'{}') BETWEEN 1 AND maximum
   AND (value#>>'{}')=btrim(value#>>'{}') AND (value#>>'{}')!~'[[:cntrl:]]'),false)
$text$;
CREATE FUNCTION crest_private.record_id180(value jsonb, optional boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp
AS $id$
 SELECT coalesce((optional AND value='null'::jsonb)
  OR (jsonb_typeof(value)='string' AND (value#>>'{}')~'^[0-9a-f]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'),false)
$id$;
REVOKE ALL ON FUNCTION crest_private.record_keys180(jsonb,text[]),
  crest_private.record_text180(jsonb,integer,boolean),crest_private.record_id180(jsonb,boolean) FROM PUBLIC;

CREATE FUNCTION crest_private.field_owner180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $auth$
DECLARE authority jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 authority:=crest_commands.authorize_catalog_read($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',authority->>'businessId',true),set_config('crest.actor_id',authority->>'actorId',true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.active,m.role)=(business,actor,true,'owner'))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_OWNER_REQUIRED'; END IF;
END $auth$;
REVOKE ALL ON FUNCTION crest_private.field_owner180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid) FROM PUBLIC;

CREATE FUNCTION crest_private.change_field_record180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid, topic text, body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $commit$
DECLARE command_name text:='field.'||topic; capability text:=CASE WHEN topic='preferences' THEN 'identity.manage' ELSE 'crm.manage' END;
 recent boolean:=topic IN ('preferences','retire');
 saved crest_private.operations; digest text; claimed uuid; audit_id uuid; result_body jsonb; receipt jsonb;
BEGIN
 IF operation IS NULL OR topic IS NULL OR topic NOT IN ('photo','photo_worker','preferences','outreach','travel','retire')
  OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>49152
  OR topic='retire' AND body<>'{}'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FIELD_RECORD_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,recent);
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.operation_id',operation::text,true);
 -- Serialize edits and no-effect retirement across the owner's devices.
 PERFORM pg_advisory_xact_lock(hashtextextended('crest.field.record/1:'||business::text,180));
 digest:=encode(sha256(convert_to(jsonb_build_array(command_name,1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO saved FROM crest_private.operations o WHERE (o.business_id,o.operation_id)=(business,operation);
 IF FOUND THEN
  IF (saved.actor_id,saved.recovery_epoch,saved.state,saved.result->>'profile')
    IS DISTINCT FROM (actor,epoch,'committed'::text,'crest.field-record.v1'::text)
    OR (topic<>'retire' AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    OR topic='retire' AND saved.command_type NOT IN ('field.photo','field.preferences','field.outreach','field.travel','field.retire')
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,recent);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 BEGIN
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
    ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  CASE topic
   WHEN 'photo','photo_worker' THEN
    result_body:=crest_private.apply_service_photo180(business,actor,epoch,operation,body,topic='photo_worker');
   WHEN 'travel' THEN result_body:=crest_private.apply_quote_travel180(business,actor,operation,body);
   WHEN 'outreach' THEN result_body:=crest_private.apply_outreach180(business,actor,operation,body);
   WHEN 'preferences' THEN result_body:=crest_private.apply_preferences180(business,actor,operation,body);
   WHEN 'retire' THEN result_body:=jsonb_build_object('action','retire');
  END CASE;
  IF result_body IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FIELD_RECEIPT_REQUIRED'; END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
    entity_version,action,reason,delta,origin)
    VALUES(business,operation,actor,actor,'field_records',operation,1,command_name,body->>'reason',
      jsonb_build_object('schemaVersion',1,'before',NULL,'after',result_body),'manual') RETURNING id INTO audit_id;
  receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.field-record.v1','businessId',business,
    'actorId',actor,'operationId',operation,'auditEventId',audit_id,'recoveryEpoch',epoch,'topic',topic,
    'recordedAt',clock_timestamp(),'result',result_body,'financialEffect',false);
  UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt
    WHERE (o.business_id,o.operation_id)=(business,operation) AND o.state='pending';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FIELD_RECEIPT_REQUIRED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,recent);
  IF topic<>'photo_worker' AND body->>'action' IS DISTINCT FROM 'access' THEN
   PERFORM crest_commands.finish_catalog_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
  END IF;
  RETURN jsonb_build_object('state','committed','receipt',receipt);
 EXCEPTION WHEN SQLSTATE 'P1801' THEN
  RETURN jsonb_build_object('state','conflict','reason',SQLERRM);
 END;
END $commit$;
REVOKE ALL ON FUNCTION crest_private.change_field_record180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.save_owner_record180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid, topic text, body jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
BEGIN
 IF topic IS NULL OR topic NOT IN ('photo','preferences','outreach','travel','retire')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_RECORD_DENIED'; END IF;
 RETURN crest_private.change_field_record180($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.save_owner_record180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_owner_record180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,jsonb) TO crest_web;

-- The business time zone is the clock for bookings, accounting and reports.
-- Only initialize it on an unused setup. The business lock serializes with
-- ordinary mutation authority. A later cutover needs a reviewed migration.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(status) ON crest.businesses TO crest_integrity_owner;
GRANT SELECT(command_type) ON crest_private.operations TO crest_integrity_owner;
GRANT SELECT(legal_name,version,status) ON crest.businesses TO crest_booking_owner;
GRANT SELECT(timezone,status),UPDATE(timezone) ON crest.businesses TO crest_command_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_integrity_owner,crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_integrity_owner;
CREATE FUNCTION crest_private.initial_zone_open180(business uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $empty$
 SELECT business=nullif(current_setting('crest.business_id',true),'')::uuid
   AND EXISTS(SELECT FROM crest.businesses b WHERE b.id=business AND b.status='setup')
   AND NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business
     AND o.command_type NOT IN ('business.rename','field.preferences','field.retire'))
$empty$;
REVOKE ALL ON FUNCTION crest_private.initial_zone_open180(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.initial_zone_open180(uuid) TO crest_command_owner,crest_booking_owner;
RESET ROLE;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_private.initialize_zone180(business uuid,actor uuid,operation uuid,expected_version bigint,zone text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $zone$
BEGIN
 PERFORM b.id FROM crest.businesses b WHERE b.id=business AND b.status='setup' AND b.version=expected_version FOR UPDATE NOWAIT;
 IF NOT FOUND OR actor IS DISTINCT FROM nullif(current_setting('crest.actor_id',true),'')::uuid
   OR operation IS DISTINCT FROM nullif(current_setting('crest.operation_id',true),'')::uuid
   OR NOT crest_private.initial_zone_open180(business) OR
   NOT EXISTS(SELECT FROM crest_private.operations o WHERE (o.business_id,o.actor_id,o.operation_id,o.state,o.command_type)
     =(business,actor,operation,'pending','field.preferences'))
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
 IF (zone<>'UTC' AND zone!~'^[A-Za-z_]+/[A-Za-z_+0-9/-]+$') OR NOT EXISTS(SELECT FROM pg_timezone_names WHERE name=zone)
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 UPDATE crest.businesses b SET timezone=zone,version=b.version+1,updated_by=actor,operation_id=operation WHERE b.id=business;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_ZONE_DENIED'; END IF;
EXCEPTION WHEN lock_not_available THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';
END $zone$;
REVOKE ALL ON FUNCTION crest_private.initialize_zone180(uuid,uuid,uuid,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.initialize_zone180(uuid,uuid,uuid,bigint,text) TO crest_booking_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_integrity_owner,crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_booking_owner;

CREATE FUNCTION crest_private.profile_template180(value jsonb,token text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $template$
 SELECT crest_private.record_text180(value,1200,true) AND (value='null'::jsonb OR (
   length(value#>>'{}')-length(replace(value#>>'{}',token,''))=length(token)
    AND replace(value#>>'{}',token,'')!~'[{}]'))
$template$;
CREATE FUNCTION crest_private.valid_preferences180(p jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
DECLARE item jsonb; labels text[]:='{}'; link text; amount text;
BEGIN
 IF NOT crest_private.record_keys180(p,ARRAY['displayName','phone','email','address','website','reviewUrl',
    'reviewTemplate','arrivalTemplate','bookingTemplate','methods','discounts'])
  OR NOT crest_private.record_text180(p->'displayName',160,true)
  OR NOT crest_private.record_text180(p->'phone',60,true) OR p->>'phone' !~ '^[+0-9() ./#x-]+$'
  OR p->>'phone' !~ '[0-9]'
  OR NOT crest_private.record_text180(p->'email',254,true) OR p->>'email'!~'^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  OR NOT crest_private.record_text180(p->'address',500,true)
  OR NOT crest_private.profile_template180(p->'reviewTemplate','{review_url}')
  OR NOT crest_private.profile_template180(p->'arrivalTemplate','{eta}')
  OR NOT crest_private.profile_template180(p->'bookingTemplate','{appointment}')
  OR jsonb_typeof(p->'methods') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'discounts') IS DISTINCT FROM 'array'
  OR octet_length(p::text)>32768 THEN RETURN false; END IF;
 FOREACH link IN ARRAY ARRAY['website','reviewUrl'] LOOP
  IF NOT crest_private.record_text180(p->link,2048,true)
     OR p->>link!~'^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?([/?#][^[:space:]\\]*)?$'
  THEN RETURN false; END IF;
 END LOOP;
 IF jsonb_array_length(p->'methods')>20 OR jsonb_array_length(p->'discounts')>50 THEN RETURN false; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p->'methods') LOOP
   IF NOT crest_private.record_text180(item,80,false) OR lower(item#>>'{}')=ANY(labels) THEN RETURN false; END IF;
   labels:=array_append(labels,lower(item#>>'{}'));
 END LOOP;
 labels:='{}';
 FOR item IN SELECT value FROM jsonb_array_elements(p->'discounts') LOOP
  IF NOT crest_private.record_keys180(item,ARRAY['label','kind','amount','active'])
    OR NOT crest_private.record_text180(item->'label',80,false) OR lower(item->>'label')=ANY(labels)
    OR NOT crest_private.record_text180(item->'amount',24,false)
    OR jsonb_typeof(item->'active') IS DISTINCT FROM 'boolean' THEN RETURN false; END IF;
  labels:=array_append(labels,lower(item->>'label')); amount:=item->>'amount';
  IF item->>'kind'='fixed' THEN
    IF amount!~'^(0|[1-9][0-9]{0,16})([.][0-9]{1,2})?$' THEN RETURN false; END IF;
    IF amount::numeric<=0 OR amount::numeric*100>9223372036854775807 THEN RETURN false; END IF;
  ELSIF item->>'kind'='percent' THEN
    IF amount!~'^(0|[1-9][0-9]{0,2})([.][0-9]{1,6})?$' THEN RETURN false; END IF;
    IF amount::numeric<=0 OR amount::numeric>100 THEN RETURN false; END IF;
  ELSE RETURN false; END IF;
 END LOOP;
 RETURN true;
END $valid$;
REVOKE ALL ON FUNCTION crest_private.profile_template180(jsonb,text),crest_private.valid_preferences180(jsonb) FROM PUBLIC;

CREATE FUNCTION crest_private.apply_preferences180(business uuid,actor uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $preferences$
DECLARE prior crest.owner_preferences; saved crest.owner_preferences; root record;
BEGIN
 IF NOT crest_private.record_keys180(body,ARRAY['action','revision','businessVersion','timezone','preferences','reason'])
   OR body->>'action' IS DISTINCT FROM 'update'
   OR jsonb_typeof(body->'revision') IS DISTINCT FROM 'number' OR body->>'revision'!~'^(0|[1-9][0-9]{0,8})$'
   OR NOT crest_private.record_text180(body->'businessVersion',19,false) OR body->>'businessVersion'!~'^[1-9][0-9]*$'
   OR NOT crest_private.record_text180(body->'reason',500,false)
   OR NOT crest_private.record_text180(body->'timezone',128,false)
   OR NOT crest_private.valid_preferences180(body->'preferences')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PREFERENCES_INVALID'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('crest.profile/1:'||business::text,180));
 SELECT * INTO prior FROM crest.owner_preferences p WHERE p.business_id=business ORDER BY p.revision DESC LIMIT 1;
 SELECT b.legal_name,b.version,b.timezone INTO STRICT root FROM crest.businesses b WHERE b.id=business;
 IF root.version::text<>body->>'businessVersion' OR coalesce(prior.revision,0)<>(body->>'revision')::integer
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
 IF root.timezone<>body->>'timezone' THEN
   PERFORM crest_private.initialize_zone180(business,actor,operation,root.version,body->>'timezone');
   SELECT b.legal_name,b.version,b.timezone INTO STRICT root FROM crest.businesses b WHERE b.id=business;
 ELSIF prior.preferences=body->'preferences' AND prior.business_version=root.version
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 INSERT INTO crest.owner_preferences(business_id,revision,previous_revision,business_version,legal_name,timezone,
   preferences,reason,operation_id,created_by) VALUES (business,coalesce(prior.revision,0)+1,prior.revision,
     root.version,root.legal_name,root.timezone,body->'preferences',body->>'reason',operation,actor)
   RETURNING * INTO saved;
 RETURN jsonb_build_object('action','update','id',saved.operation_id,'revision',saved.revision,
   'snapshot',to_jsonb(saved)||jsonb_build_object('business_version',saved.business_version::text));
END $preferences$;
REVOKE ALL ON FUNCTION crest_private.apply_preferences180(uuid,uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_owner_preferences180(credential bytea,session_id uuid,actor uuid,issuer text,
 subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_revision integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $read$
DECLARE saved crest.owner_preferences; result jsonb;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT * INTO saved FROM crest.owner_preferences p WHERE p.business_id=business
   AND (requested_revision IS NULL OR p.revision=requested_revision) ORDER BY p.revision DESC LIMIT 1;
 IF NOT FOUND AND requested_revision IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
 SELECT jsonb_build_object('schemaVersion',1,'businessId',business,'legalName',b.legal_name,
   'businessVersion',b.version::text,'timezone',b.timezone,
   'recentMs',crest_private.profile_remaining180(session_id,actor),
   'zoneEditable',requested_revision IS NULL AND crest_private.initial_zone_open180(business),
   'version',CASE WHEN saved.revision IS NULL THEN NULL ELSE jsonb_build_object(
     'revision',saved.revision,'effectiveAt',saved.effective_at,'operationId',saved.operation_id,
     'businessVersion',saved.business_version::text,'legalName',saved.legal_name,'timezone',saved.timezone,
     'reason',saved.reason,'preferences',saved.preferences) END)
 INTO STRICT result FROM crest.businesses b WHERE b.id=business;
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_preferences180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_preferences180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,integer) TO crest_web;

-- Only the quote command principal locks the current family and draft. Lock
-- order matches save_quote_draft and apply_quote_review. No booking principal
-- gets write access to quote records. The line evidence is captured now since
-- later edits to a Draft replace the current line projection.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_quote_owner;
RESET ROLE; SET LOCAL ROLE crest_quote_owner;
CREATE FUNCTION crest_private.travel_anchor180(tenant uuid, family uuid, quote uuid, version_no bigint,
 fingerprint text, line_key uuid, choice text, cents bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $anchor$
DECLARE destination text; label text; gross bigint;
BEGIN
 PERFORM 1 FROM crest.quote_families f WHERE (f.business_id,f.id,f.current_revision_id)=(tenant,family,quote) FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 SELECT r.customer_safe_snapshot->>'workLocation' INTO destination FROM crest.quote_revisions r WHERE
   (r.business_id,r.family_id,r.id,r.content_version,r.content_hash)=(tenant,family,quote,version_no,fingerprint)
    AND r.state='Draft' AND r.customer_safe_snapshot->>'schemaVersion' IN ('1','2') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
 IF line_key IS NOT NULL THEN
   SELECT i.customer_snapshot->>'description',i.gross_cents INTO label,gross FROM crest.quote_items i
    WHERE (i.business_id,i.revision_id,i.stable_line_key)=(tenant,quote,line_key) AND i.active
     AND (choice='explicit' AND i.job_wide AND cents=i.gross_cents
       OR choice='embedded' AND cents<=i.gross_cents);
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 END IF;
 RETURN jsonb_build_object('destination',destination,'label',label,'gross',gross::text);
END $anchor$;
REVOKE ALL ON FUNCTION crest_private.travel_anchor180(uuid,uuid,uuid,bigint,text,uuid,text,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.travel_anchor180(uuid,uuid,uuid,bigint,text,uuid,text,bigint) TO crest_booking_owner;
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_quote_owner;
RESET ROLE; SET LOCAL ROLE crest_booking_owner;

CREATE FUNCTION crest_private.travel_view180(d crest.quote_travel_decisions)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET timezone='UTC' AS $view$
 SELECT to_jsonb(d)||jsonb_build_object('content_version',d.content_version::text,'line_gross_cents',d.line_gross_cents::text,
   'amount_cents',d.amount_cents::text)
$view$;
CREATE FUNCTION crest_private.apply_quote_travel180(tenant uuid, actor uuid, operation uuid, body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $decision$
DECLARE key_name text; estimated boolean; prior integer; evidence jsonb; d crest.quote_travel_decisions;
BEGIN
 IF NOT crest_private.record_keys180(body,ARRAY['familyId','revisionId','contentVersion','contentHash','revision',
      'origin','source','departure','oneWayMinutes','roundTripMinutes','oneWayHundredths','roundTripHundredths',
      'longDriveChecked','treatment','lineKey','cents','reason'])
   OR NOT crest_private.record_id180(body->'familyId',false)
   OR NOT crest_private.record_id180(body->'revisionId',false)
   OR NOT crest_private.record_id180(body->'lineKey',true)
   OR NOT crest_private.record_text180(body->'reason',1000,false)
   OR jsonb_typeof(body->'contentVersion')<>'string' OR body->>'contentVersion'!~'^[1-9][0-9]{0,18}$'
   OR jsonb_typeof(body->'contentHash')<>'string' OR body->>'contentHash'!~'^[0-9a-f]{64}$'
   OR jsonb_typeof(body->'revision')<>'number' OR body->>'revision'!~'^(0|[1-9][0-9]{0,9})$'
   OR jsonb_typeof(body->'longDriveChecked')<>'boolean'
   OR jsonb_typeof(body->'cents')<>'string' OR body->>'cents'!~'^(0|[1-9][0-9]{0,18})$'
   OR jsonb_typeof(body->'treatment')<>'string' OR body->>'treatment' NOT IN ('included','waived','explicit','embedded')
   OR (body->>'treatment' IN ('included','waived'))<>(body->>'cents'='0')
   OR (body->>'lineKey' IS NULL)<>(body->>'cents'='0')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='TRAVEL_DECISION_REQUIRED'; END IF;
 FOREACH key_name IN ARRAY ARRAY['oneWayMinutes','roundTripMinutes','oneWayHundredths','roundTripHundredths'] LOOP
  IF body->key_name<>'null'::jsonb AND (jsonb_typeof(body->key_name)<>'number' OR body->>key_name!~'^(0|[1-9][0-9]{0,9})$')
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='TRAVEL_MEASURE_REQUIRED'; END IF;
 END LOOP;
 estimated:=num_nonnulls(body->>'oneWayMinutes',body->>'roundTripMinutes',body->>'oneWayHundredths',body->>'roundTripHundredths')>0;
 IF coalesce((body->>'oneWayMinutes')::integer>35,false)<>(body->>'longDriveChecked')::boolean
   OR (body->>'oneWayMinutes')::integer>(body->>'roundTripMinutes')::integer
   OR (body->>'oneWayHundredths')::integer>(body->>'roundTripHundredths')::integer
   OR NOT crest_private.record_text180(body->'origin',2000,NOT estimated)
   OR NOT crest_private.record_text180(body->'source',500,NOT estimated)
   OR NOT crest_private.record_text180(body->'departure',500,NOT estimated)
   OR NOT estimated AND num_nonnulls(body->>'origin',body->>'source',body->>'departure')<>0
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='TRAVEL_REVIEW_REQUIRED'; END IF;
 evidence:=crest_private.travel_anchor180(tenant,(body->>'familyId')::uuid,(body->>'revisionId')::uuid,
   (body->>'contentVersion')::bigint,body->>'contentHash',(body->>'lineKey')::uuid,
   body->>'treatment',(body->>'cents')::bigint);
 SELECT max(t.revision) INTO prior FROM crest.quote_travel_decisions t
   WHERE t.business_id=tenant AND t.revision_id=(body->>'revisionId')::uuid;
 IF coalesce(prior,0)<>(body->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
 INSERT INTO crest.quote_travel_decisions(business_id,family_id,revision_id,revision,previous_revision,
   content_version,content_hash,destination,origin_text,estimate_source,departure_assumption,one_way_seconds,
   round_trip_seconds,one_way_hundredths,round_trip_hundredths,reviewed_long_drive,treatment,
   stable_line_key,line_description,line_gross_cents,amount_cents,reason,operation_id,created_by)
 VALUES(tenant,(body->>'familyId')::uuid,(body->>'revisionId')::uuid,coalesce(prior,0)+1,prior,
   (body->>'contentVersion')::bigint,body->>'contentHash',evidence->>'destination',body->>'origin',
   body->>'source',body->>'departure',(body->>'oneWayMinutes')::integer*60,(body->>'roundTripMinutes')::integer*60,
   (body->>'oneWayHundredths')::integer,(body->>'roundTripHundredths')::integer,(body->>'longDriveChecked')::boolean,
   body->>'treatment',(body->>'lineKey')::uuid,evidence->>'label',(evidence->>'gross')::bigint,(body->>'cents')::bigint,
   body->>'reason',operation,actor)
 RETURNING * INTO d;
 RETURN jsonb_build_object('action','decide','id',d.revision_id,'revision',d.revision,
   'snapshot',crest_private.travel_view180(d));
END $decision$;
REVOKE ALL ON FUNCTION crest_private.travel_view180(crest.quote_travel_decisions),
 crest_private.apply_quote_travel180(uuid,uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_quote_travel180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, target uuid, requested integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE answer jsonb;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF target IS NULL OR requested<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='TRAVEL_TARGET_REQUIRED'; END IF;
 SELECT crest_private.travel_view180(d) INTO answer FROM crest.quote_travel_decisions d
 WHERE d.business_id=business AND d.revision_id=target AND (requested IS NULL OR d.revision=requested)
 ORDER BY d.revision DESC LIMIT 1;
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('businessId',business,'revisionId',target,'decision',answer);
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_quote_travel180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_quote_travel180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer) TO crest_web;

-- All drafts below are local. Visit recipients are pinned by the booking.
-- The owner must deliberately choose a current CRM contact for a retry.
SET LOCAL ROLE crest_booking_owner;
CREATE FUNCTION crest_private.write_outreach180(j crest.jobs,c crest.customers,purpose_name text,appointment uuid,
  event_id uuid,leg uuid,request uuid,eta timestamptz,recipient_snapshot jsonb,reason_text text,review_link text,
  actor uuid,operation uuid)
RETURNS crest.outreach_drafts LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $write$
DECLARE
 profile crest.owner_preferences; saved crest.outreach_drafts; standard text; rendered text; hidden text;
 slot crest.appointments; source_copy text; zone text; ordinal integer;
BEGIN
 IF (j.business_id,j.customer_id) IS DISTINCT FROM (c.business_id,c.id) OR j.id IS NULL OR c.id IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='COMMUNICATION_OWNER_MISMATCH';END IF;
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('crest.profile/1:'||j.business_id::text,180));
 SELECT * INTO profile FROM crest.owner_preferences p WHERE p.business_id=j.business_id ORDER BY revision DESC LIMIT 1;
 SELECT coalesce(max(d.sequence),0)+1 INTO ordinal FROM crest.outreach_drafts d WHERE d.business_id=j.business_id AND d.job_id=j.id;
 IF c.outreach_opt_out THEN hidden:='opt_out';
 ELSIF c.archived_at IS NOT NULL THEN hidden:='archived';
 ELSIF recipient_snapshot IS NULL OR recipient_snapshot->>'kind'='no_contact'
    OR coalesce(length(recipient_snapshot->>'value'),0) NOT BETWEEN 1 AND 512 THEN hidden:='no_contact'; END IF;
 IF purpose_name='review' THEN
  standard:=coalesce(profile.preferences->>'reviewTemplate','Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}');
  rendered:=replace(standard,'{review_url}',review_link);
 ELSE
  SELECT * INTO STRICT slot FROM crest.appointments a WHERE (a.business_id,a.job_id,a.id)=(j.business_id,j.id,appointment);
  zone:=slot.timezone;
  IF purpose_name='appointment' THEN
   SELECT e.evidence->'confirmationDraft'->>'bodyText' INTO STRICT source_copy FROM crest.job_events e
      WHERE (e.business_id,e.job_id,e.id)=(j.business_id,j.id,event_id)
       AND e.evidence->'confirmationDraft'->>'appointmentId'=appointment::text;
   standard:=coalesce(profile.preferences->>'bookingTemplate','{appointment}');
   rendered:=replace(standard,'{appointment}',source_copy);
  ELSE
   IF NOT EXISTS(SELECT FROM crest.travel_legs l WHERE (l.business_id,l.id,l.job_context_id)=(j.business_id,leg,j.id)
      AND l.purpose=CASE purpose_name WHEN 'arrival' THEN 'mobile_work_site' WHEN 'pickup' THEN 'pickup' WHEN 'return' THEN 'return_to_customer' END)
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='COMMUNICATION_LEG_REQUIRED';END IF;
   standard:=CASE purpose_name
    WHEN 'pickup' THEN 'I''m on the way to collect your vehicle. {eta}'
    WHEN 'return' THEN 'I''m on the way to return your vehicle. {eta}'
    ELSE coalesce(profile.preferences->>'arrivalTemplate','I''m on the way for your detailing appointment. {eta}') END;
   source_copy:=CASE WHEN eta IS NULL THEN 'I''ll update you when I have an arrival estimate.'
    ELSE 'Estimated arrival around '||to_char(eta AT TIME ZONE zone,'Mon DD, YYYY HH12:MI AM')||' ('||zone||').' END;
   rendered:=replace(standard,'{eta}',source_copy);
  END IF;
 END IF;
 IF hidden IS NULL AND length(rendered)>30000 THEN hidden:='too_long'; END IF;
 IF reason_text IS NOT NULL AND hidden IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 INSERT INTO crest.outreach_drafts(business_id,job_id,customer_id,customer_version,sequence,purpose,trigger_kind,
  appointment_id,job_event_id,leg_id,request_id,profile_revision,template,recipient,message_body,suppression,eta_at,
  reason,operation_id,created_by)
 VALUES(j.business_id,j.id,c.id,c.version,ordinal,purpose_name,CASE WHEN reason_text IS NULL THEN 'automatic' ELSE 'owner' END,
  appointment,event_id,leg,request,profile.revision,standard,CASE WHEN hidden IS NULL THEN recipient_snapshot END,
  CASE WHEN hidden IS NULL THEN rendered END,hidden,eta,reason_text,operation,actor) RETURNING * INTO saved;
 RETURN saved;
END $write$;
REVOKE ALL ON FUNCTION crest_private.write_outreach180(crest.jobs,crest.customers,text,uuid,uuid,uuid,uuid,timestamptz,jsonb,text,text,uuid,uuid) FROM PUBLIC;

CREATE FUNCTION crest_private.on_outreach_source180()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $source$
DECLARE
 j crest.jobs; c crest.customers; a crest.appointments; target_job uuid; slot uuid; job_event uuid; leg uuid;
 kind text; eta timestamptz;
BEGIN
 IF NEW.business_id IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid
   OR NEW.operation_id IS DISTINCT FROM nullif(current_setting('crest.operation_id',true),'')::uuid
   OR NEW.created_by IS DISTINCT FROM nullif(current_setting('crest.actor_id',true),'')::uuid
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='COMMUNICATION_PARENT_REQUIRED';END IF;
 IF TG_TABLE_NAME='job_events' THEN
   target_job:=NEW.job_id;slot:=(NEW.evidence->'confirmationDraft'->>'appointmentId')::uuid;
   job_event:=NEW.id;kind:='appointment';
 ELSE
   target_job:=NEW.job_context_id; leg:=NEW.id; eta:=NEW.eta_at;
   kind:=CASE NEW.purpose WHEN 'mobile_work_site' THEN 'arrival' WHEN 'pickup' THEN 'pickup' ELSE 'return' END;
 END IF;
 SELECT * INTO STRICT j FROM crest.jobs x WHERE (x.business_id,x.id)=(NEW.business_id,target_job);
 SELECT * INTO STRICT c FROM crest.customers x WHERE (x.business_id,x.id)=(j.business_id,j.customer_id) FOR SHARE;
 SELECT * INTO STRICT a FROM crest.appointments x WHERE (x.business_id,x.job_id,x.id)=(j.business_id,j.id,coalesce(slot,j.current_appointment_id));
 PERFORM crest_private.write_outreach180(j,c,kind,a.id,job_event,leg,NULL,eta,a.contact_snapshot,NULL,NULL,NEW.created_by,NEW.operation_id);
 RETURN NULL;
END $source$;
REVOKE ALL ON FUNCTION crest_private.on_outreach_source180() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.on_outreach_source180() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER outreach_appointment180 AFTER INSERT ON crest.job_events FOR EACH ROW
 WHEN (jsonb_typeof(NEW.evidence->'confirmationDraft')='object') EXECUTE FUNCTION crest_private.on_outreach_source180();
CREATE TRIGGER outreach_departure180 AFTER INSERT ON crest.travel_legs FOR EACH ROW
 WHEN (NEW.job_context_id IS NOT NULL AND NEW.change_kind='depart' AND NEW.purpose IN ('mobile_work_site','pickup','return_to_customer'))
 EXECUTE FUNCTION crest_private.on_outreach_source180();
RESET ROLE;
SET LOCAL ROLE crest_booking_owner;

REVOKE EXECUTE ON FUNCTION crest_private.on_outreach_source180() FROM crest_schema_owner;
-- Recheck the effective appointment or current open travel leg at every
-- handoff. A sent message remains historical after a schedule or CRM change.
CREATE FUNCTION crest_private.outreach_current180(d crest.outreach_drafts,j crest.jobs)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $live$
 SELECT (j.business_id,j.id,j.customer_id)=(d.business_id,d.job_id,d.customer_id) AND
  CASE WHEN d.purpose='review' THEN j.state='completed'
    WHEN d.purpose='appointment' THEN j.state='scheduled' AND
     (SELECT a.id=d.appointment_id AND a.confirmation_state IN ('proposed','confirmed')
       FROM crest.appointments a WHERE (a.business_id,a.job_id)=(j.business_id,j.id) ORDER BY a.sequence DESC LIMIT 1)
    ELSE (SELECT l.state='open' FROM crest.travel_legs l WHERE (l.business_id,l.logical_id)=(d.business_id,d.leg_id)
          ORDER BY l.sequence DESC LIMIT 1) END
 AND NOT EXISTS(SELECT FROM crest.outreach_drafts later WHERE (later.business_id,later.job_id,later.purpose)=(d.business_id,d.job_id,d.purpose)
   AND later.sequence>d.sequence)
$live$;
REVOKE ALL ON FUNCTION crest_private.outreach_current180(crest.outreach_drafts,crest.jobs) FROM PUBLIC;

-- The caller has locked mutation authority and pinned the actor/operation.
-- Only the CRM record supplies a replacement recipient. No caller-provided
-- arbitrary address, rendered text or "delivered" flag is accepted.
CREATE FUNCTION crest_private.prepare_outreach180(j crest.jobs,c crest.customers,actor uuid,operation uuid,body jsonb)
RETURNS crest.outreach_drafts LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $prepare$
DECLARE
 prior crest.outreach_drafts; request crest.review_requests; target uuid:=(body->>'sourceId')::uuid;
 selected text:=body->>'channel'; recipient text; review_link text:=body->>'reviewUrl'; kind text:=body->>'purpose';
 duplicate boolean; eta timestamptz; latest integer; version_number integer;
BEGIN
 IF NOT crest_private.record_keys180(body,ARRAY['jobId','sourceId','customerVersion','revision','action','reason',
     'channel','purpose','duplicate','reviewUrl','profileRevision','etaAt','contactReviewed'])
  OR NOT crest_private.record_text180(body->'reason',1000,false)
  OR selected IS NULL OR selected NOT IN ('phone','email')
  OR kind IS NULL OR kind NOT IN ('appointment','arrival','pickup','return','review')
  OR jsonb_typeof(body->'duplicate') IS DISTINCT FROM 'boolean'
  OR jsonb_typeof(body->'profileRevision') IS DISTINCT FROM 'number'
  OR body->'contactReviewed' IS DISTINCT FROM 'true'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_PREPARATION_INVALID';END IF;
 IF c.outreach_opt_out OR c.archived_at IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('crest.profile/1:'||j.business_id::text,180));
 SELECT coalesce(max(d.sequence),0) INTO latest FROM crest.outreach_drafts d WHERE (d.business_id,d.job_id)=(j.business_id,j.id);
 SELECT coalesce(max(p.revision),0) INTO version_number FROM crest.owner_preferences p WHERE p.business_id=j.business_id;
 IF body->'revision' IS DISTINCT FROM to_jsonb(latest) OR body->'profileRevision' IS DISTINCT FROM to_jsonb(version_number)
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
 recipient:=CASE selected WHEN 'phone' THEN c.phone_raw ELSE c.email_raw END;
 IF recipient IS NULL OR selected='phone' AND c.phone_normalized IS NULL OR selected='email' AND c.email_normalized IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject';END IF;
 IF kind='review' THEN
  SELECT * INTO request FROM crest.review_requests r WHERE (r.business_id,r.id,r.job_id,r.customer_id,r.is_primary)=(j.business_id,target,j.id,c.id,true);
  IF NOT FOUND OR j.state<>'completed' OR body->'etaAt'<>'null'::jsonb
    OR NOT crest_private.record_text180(body->'reviewUrl',2048,false)
    OR review_link!~'^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?([/?#][^[:space:]\\]*)?$'
    OR (SELECT NOT t.active FROM crest.message_templates t WHERE t.business_id=j.business_id AND t.purpose='review_request' ORDER BY t.sequence DESC LIMIT 1)
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject';END IF;
  duplicate:=request.message_id IS NOT NULL OR request.duplicate_count>0
    OR EXISTS(SELECT FROM crest.outreach_drafts d WHERE (d.business_id,d.request_id)=(j.business_id,request.id));
  IF NOT duplicate THEN
   -- A linked visit may have gained a request after this job was completed.
   duplicate:=jsonb_array_length(crest_private.completion_review_details(j.business_id,j.id,
     jsonb_build_object('skipReason','Check encounter','expectedDuplicateRequestIds','[]'::jsonb),operation)->'duplicateIds')>0;
  END IF;
  IF body->'duplicate' IS DISTINCT FROM to_jsonb(duplicate) THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
 ELSE
  SELECT * INTO prior FROM crest.outreach_drafts d WHERE (d.business_id,d.job_id,d.id,d.purpose)=(j.business_id,j.id,target,kind);
  IF NOT FOUND OR NOT coalesce(crest_private.outreach_current180(prior,j),false) OR body->'reviewUrl'<>'null'::jsonb
    OR body->'duplicate' IS DISTINCT FROM to_jsonb(prior.message_body IS NOT NULL)
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject';END IF;
  IF body->'etaAt'<>'null'::jsonb THEN
   IF prior.leg_id IS NULL OR NOT crest_private.record_text180(body->'etaAt',32,false)
     OR body->>'etaAt'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,6})?Z$'
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_ETA_REQUIRED'; END IF;
   eta:=(body->>'etaAt')::timestamptz;
   IF eta<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='expired';END IF;
  END IF;
 END IF;
 RETURN crest_private.write_outreach180(j,c,kind,prior.appointment_id,prior.job_event_id,prior.leg_id,request.id,
   eta,jsonb_build_object('kind',selected,'value',recipient),body->>'reason',review_link,actor,operation);
END $prepare$;
REVOKE ALL ON FUNCTION crest_private.prepare_outreach180(crest.jobs,crest.customers,uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_private.apply_outreach180(business uuid,actor uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $apply$
DECLARE
 j crest.jobs; c crest.customers; d crest.outreach_drafts; primary_draft crest.messages; prior crest.outreach_events;
 event_row crest.outreach_events; observation crest.review_observations; current_primary jsonb;
 requested text:=body->>'action'; target uuid; latest integer; result_snapshot jsonb;
BEGIN
 IF NOT crest_private.record_id180(body->'jobId',false) OR NOT crest_private.record_id180(body->'sourceId',false)
   OR NOT crest_private.record_text180(body->'customerVersion',19,false) OR NOT crest_private.record_text180(body->'action',32,false)
   OR jsonb_typeof(body->'revision') IS DISTINCT FROM 'number' OR body->>'revision'!~'^(0|[1-9][0-9]{0,8})$'
   OR NOT crest_private.record_text180(body->'reason',1000,true)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_ACTION_INVALID'; END IF;
 target:=(body->>'sourceId')::uuid;
 SELECT * INTO j FROM crest.jobs x WHERE (x.business_id,x.id)=(business,(body->>'jobId')::uuid) FOR SHARE;
 SELECT * INTO c FROM crest.customers x WHERE (x.business_id,x.id)=(business,j.customer_id) FOR SHARE;
 IF j.id IS NULL OR c.id IS NULL OR c.version::text IS DISTINCT FROM body->>'customerVersion'
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 CASE
 WHEN requested='prepare' THEN
  d:=crest_private.prepare_outreach180(j,c,actor,operation,body);
  latest:=d.sequence;result_snapshot:=jsonb_build_object('draftId',d.id,'channel',body->'channel',
   'profileRevision',d.profile_revision,'duplicateReviewed',body->'duplicate','contactReviewed',true);
 WHEN requested='observe' THEN
  IF NOT crest_private.record_keys180(body,ARRAY['jobId','sourceId','customerVersion','revision','action','reason','received','rating'])
    OR jsonb_typeof(body->'received') IS DISTINCT FROM 'boolean' OR body->'reason'='null'::jsonb
    OR (body->'rating'<>'null'::jsonb AND (jsonb_typeof(body->'rating')<>'number' OR body->>'rating'!~'^[1-5]$' OR body->'received'<>'true'::jsonb))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='REVIEW_OBSERVATION_INVALID';END IF;
  IF j.state<>'completed' OR NOT EXISTS(SELECT FROM crest.review_requests r WHERE (r.business_id,r.job_id,r.id,r.customer_id,r.is_primary)=(business,j.id,target,c.id,true))
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject';END IF;
  SELECT coalesce(max(o.revision),0) INTO latest FROM crest.review_observations o WHERE o.business_id=business AND o.job_id=j.id;
  IF body->'revision' IS DISTINCT FROM to_jsonb(latest) OR latest=0 AND body->'received'<>'true'::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
  INSERT INTO crest.review_observations(business_id,job_id,request_id,revision,received,rating,reason,operation_id,created_by)
   VALUES(business,j.id,target,latest+1,(body->>'received')::boolean,(body->>'rating')::smallint,body->>'reason',operation,actor)
   RETURNING * INTO observation;
  latest:=observation.revision;result_snapshot:=to_jsonb(observation);
 ELSE
  IF NOT crest_private.record_keys180(body,ARRAY['jobId','sourceId','customerVersion','revision','action','reason','primaryEventId','contactReviewed'])
    OR requested NOT IN ('launch','opened','owner_confirmed_sent','failed','skipped')
    OR NOT crest_private.record_id180(body->'primaryEventId',true)
    OR requested IN ('failed','skipped') AND body->'reason'='null'::jsonb
    OR body->'contactReviewed' IS DISTINCT FROM to_jsonb(requested='launch')
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_EVENT_INVALID';END IF;
  IF requested='launch' AND (c.outreach_opt_out OR c.archived_at IS NOT NULL)
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
  IF body->'primaryEventId'<>'null'::jsonb THEN
    IF requested<>'launch' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PRIMARY_OUTCOME_REQUIRED'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('crest.review-message/1:'||business::text||':'||target::text,0));
    SELECT * INTO primary_draft FROM crest.messages m WHERE (m.business_id,m.id,m.job_id,m.customer_id)=(business,target,j.id,c.id);
    current_primary:=crest_private.review_message_head(business,j.id);
    IF primary_draft.id IS NULL OR current_primary->>'messageId' IS DISTINCT FROM target::text
      OR current_primary->'eventId' IS DISTINCT FROM body->'primaryEventId'
      OR current_primary->>'kind' NOT IN ('prepared','opened')
      OR NOT EXISTS(SELECT FROM crest.review_requests r WHERE (r.business_id,r.message_id,r.customer_version)=(business,target,c.version))
      OR EXISTS(SELECT FROM crest.outreach_drafts x WHERE (x.business_id,x.request_id)=(business,primary_draft.request_id))
    THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
    SELECT * INTO prior FROM crest.outreach_events x WHERE x.business_id=business AND x.draft_id IS NULL AND x.primary_message_id=target ORDER BY x.sequence DESC LIMIT 1;
  ELSE
    SELECT * INTO d FROM crest.outreach_drafts x WHERE (x.business_id,x.id,x.job_id,x.customer_id)=(business,target,j.id,c.id);
    IF d.id IS NULL OR d.suppression IS NOT NULL OR requested='launch' AND
       (d.customer_version<>c.version OR NOT coalesce(crest_private.outreach_current180(d,j),false) OR d.eta_at<=clock_timestamp())
    THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
    SELECT * INTO prior FROM crest.outreach_events x WHERE x.business_id=business AND x.draft_id=target AND x.primary_message_id IS NULL ORDER BY x.sequence DESC LIMIT 1;
  END IF;
  IF body->'revision' IS DISTINCT FROM to_jsonb(coalesce(prior.sequence,0)) OR prior.action='owner_confirmed_sent'
   OR requested='launch' AND prior.action IN ('failed','skipped')
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
  INSERT INTO crest.outreach_events(business_id,job_id,draft_id,primary_message_id,sequence,action,reason,operation_id,created_by)
   VALUES(business,j.id,d.id,primary_draft.id,coalesce(prior.sequence,0)+1,requested,body->>'reason',operation,actor)
   RETURNING * INTO event_row;
  latest:=event_row.sequence;result_snapshot:=to_jsonb(event_row)||jsonb_build_object('contactReviewed',body->'contactReviewed','primaryEventId',body->'primaryEventId');
 END CASE;
 RETURN jsonb_build_object('action',requested,'id',target,'revision',latest,'jobId',j.id,'snapshot',result_snapshot);
END $apply$;
REVOKE ALL ON FUNCTION crest_private.apply_outreach180(uuid,uuid,uuid,jsonb) FROM PUBLIC;

-- A page contains either job/customer drafts, an event trail, or observed
-- reviews. Event history is independent of the job's current appointment.
CREATE FUNCTION crest_private.outreach_context180(j crest.jobs,c crest.customers)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
DECLARE
 p crest.owner_preferences; r crest.review_requests; m crest.messages; o crest.review_observations;
 head jsonb; result jsonb; duplicate boolean; count_open integer; blocked boolean; enabled boolean;
BEGIN
 IF (j.business_id,j.customer_id) IS DISTINCT FROM (c.business_id,c.id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OUTREACH_DENIED';END IF;
 SELECT * INTO p FROM crest.owner_preferences x WHERE x.business_id=j.business_id ORDER BY x.revision DESC LIMIT 1;
 SELECT * INTO r FROM crest.review_requests x WHERE (x.business_id,x.job_id,x.is_primary)=(j.business_id,j.id,true);
 blocked:=c.outreach_opt_out OR c.archived_at IS NOT NULL;
 IF FOUND THEN
  SELECT * INTO o FROM crest.review_observations x WHERE (x.business_id,x.job_id)=(j.business_id,j.id) ORDER BY x.revision DESC LIMIT 1;
  SELECT * INTO m FROM crest.messages x WHERE (x.business_id,x.job_id,x.id)=(j.business_id,j.id,r.message_id);
  head:=crest_private.review_message_head(j.business_id,j.id);
  SELECT coalesce(max(x.sequence),0) INTO count_open FROM crest.outreach_events x
   WHERE x.business_id=j.business_id AND x.draft_id IS NULL AND x.primary_message_id=m.id;
  SELECT t.active INTO enabled FROM crest.message_templates t WHERE t.business_id=j.business_id AND t.purpose='review_request' ORDER BY t.sequence DESC LIMIT 1;
  duplicate:=EXISTS(SELECT FROM crest.outreach_drafts d WHERE (d.business_id,d.request_id)=(j.business_id,r.id));
  result:=jsonb_build_object('requestId',r.id,'state',r.state,'reason',r.reason,
   'enabled',coalesce(enabled,true),'url',p.preferences->'reviewUrl',
   'duplicate',duplicate OR m.id IS NOT NULL OR r.duplicate_count>0 OR
    jsonb_array_length(crest_private.completion_review_details(j.business_id,j.id,
       jsonb_build_object('skipReason','Check encounter','expectedDuplicateRequestIds','[]'::jsonb),r.operation_id)->'duplicateIds')>0,
   'original',CASE WHEN m.id IS NULL THEN NULL ELSE jsonb_build_object(
     'messageId',m.id,'eventId',head->'eventId','kind',head->'kind','recipient',m.recipient_snapshot,'body',m.body_snapshot,
     'opens',count_open,'eligible',NOT blocked AND r.customer_version=c.version AND NOT duplicate AND head->>'kind' IN ('prepared','opened')) END,
   'observation',CASE WHEN o.id IS NULL THEN NULL ELSE jsonb_build_object(
     'id',o.id,'revision',o.revision,'received',o.received,'rating',o.rating,'reason',o.reason,'recordedAt',o.recorded_at) END);
 END IF;
 RETURN jsonb_build_object('jobId',j.id,'customerId',c.id,'customerVersion',c.version::text,
   'customerName',c.display_name,'timezone',(SELECT a.timezone FROM crest.appointments a WHERE (a.business_id,a.id)=(j.business_id,j.current_appointment_id)),
   'phone',CASE WHEN c.phone_normalized IS NOT NULL THEN c.phone_raw END,
   'email',CASE WHEN c.email_normalized IS NOT NULL THEN c.email_raw END,'preference',c.contact_preference,
   'blocked',blocked,'profileRevision',coalesce(p.revision,0),'review',result,
   'latest',coalesce((SELECT max(x.sequence) FROM crest.outreach_drafts x WHERE (x.business_id,x.job_id)=(j.business_id,j.id)),0));
END $context$;
REVOKE ALL ON FUNCTION crest_private.outreach_context180(crest.jobs,crest.customers) FROM PUBLIC;

CREATE FUNCTION crest_private.outreach_draft_view180(d crest.outreach_drafts)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $item$
DECLARE
 j crest.jobs; c crest.customers; e crest.outreach_events; active boolean;
BEGIN
 SELECT * INTO STRICT j FROM crest.jobs x WHERE (x.business_id,x.id,x.customer_id)=(d.business_id,d.job_id,d.customer_id);
 SELECT * INTO STRICT c FROM crest.customers x WHERE (x.business_id,x.id)=(d.business_id,d.customer_id);
 SELECT * INTO e FROM crest.outreach_events x WHERE x.business_id=d.business_id AND x.draft_id=d.id AND x.primary_message_id IS NULL ORDER BY sequence DESC LIMIT 1;
 active:=coalesce(crest_private.outreach_current180(d,j),false);
 RETURN jsonb_build_object('id',d.id,'jobId',d.job_id,'customerId',d.customer_id,'sequence',d.sequence,
  'purpose',d.purpose,'trigger',d.trigger_kind,'recipient',d.recipient,'body',d.message_body,'suppression',d.suppression,
  'etaAt',d.eta_at,'profileRevision',coalesce(d.profile_revision,0),'reason',d.reason,'recordedAt',d.recorded_at,
  'action',coalesce(e.action,CASE WHEN d.suppression IS NULL THEN 'prepared' ELSE 'suppressed' END),
  'revision',coalesce(e.sequence,0),'active',active,'eligible',active AND d.customer_version=c.version
     AND NOT c.outreach_opt_out AND c.archived_at IS NULL AND d.suppression IS NULL
     AND coalesce(e.action,'prepared') NOT IN ('owner_confirmed_sent','failed','skipped')
     AND (d.eta_at IS NULL OR d.eta_at>clock_timestamp()));
END $item$;
REVOKE ALL ON FUNCTION crest_private.outreach_draft_view180(crest.outreach_drafts) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_outreach180(credential bytea,session_id uuid,actor uuid,issuer text,
 subject uuid,provider_session uuid,valid_until timestamptz,business uuid,scope text,target uuid,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $read$
DECLARE j crest.jobs; c crest.customers; job_scope jsonb; items jsonb; more boolean; before_version integer;
 pivot crest.outreach_drafts;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF scope IS NULL OR scope NOT IN ('job','customer','events','launches','observations') OR target IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_INPUT_REQUIRED';END IF;
 IF scope IN ('job','observations') THEN
  SELECT * INTO j FROM crest.jobs x WHERE (x.business_id,x.id)=(business,target);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OUTREACH_DENIED';END IF;
 END IF;
 IF scope IN ('job','customer') THEN
  SELECT * INTO c FROM crest.customers x WHERE (x.business_id,x.id)=(business,coalesce(j.customer_id,target));
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OUTREACH_DENIED'; END IF;
  IF scope='job' THEN job_scope:=crest_private.outreach_context180(j,c); END IF;
  IF after_id IS NOT NULL THEN
   SELECT * INTO STRICT pivot FROM crest.outreach_drafts d WHERE (d.business_id,d.customer_id,d.id)=(business,c.id,after_id)
    AND (scope='customer' OR d.job_id=j.id);
  END IF;
  IF scope='job' THEN
   WITH page AS MATERIALIZED (SELECT d FROM crest.outreach_drafts d
     WHERE (d.business_id,d.job_id)=(business,target) AND (after_id IS NULL OR d.sequence<pivot.sequence)
     ORDER BY d.sequence DESC LIMIT 7)
   SELECT jsonb_agg(crest_private.outreach_draft_view180(d) ORDER BY (d).sequence DESC) INTO items FROM page;
  ELSE
   WITH page AS MATERIALIZED (SELECT d FROM crest.outreach_drafts d
     WHERE (d.business_id,d.customer_id)=(business,target)
       AND (after_id IS NULL OR (d.recorded_at,d.id)<(pivot.recorded_at,pivot.id))
     ORDER BY d.recorded_at DESC,d.id DESC LIMIT 7)
   SELECT jsonb_agg(crest_private.outreach_draft_view180(d) ORDER BY (d).recorded_at DESC,(d).id DESC) INTO items FROM page;
  END IF;
 ELSIF scope='observations' THEN
  IF after_id IS NOT NULL THEN SELECT o.revision INTO STRICT before_version FROM crest.review_observations o
   WHERE (o.business_id,o.job_id,o.id)=(business,target,after_id); END IF;
  WITH page AS (SELECT o.* FROM crest.review_observations o WHERE (o.business_id,o.job_id)=(business,target)
    AND (before_version IS NULL OR o.revision<before_version) ORDER BY o.revision DESC LIMIT 7)
  SELECT jsonb_agg(jsonb_build_object('id',o.id,'revision',o.revision,'received',o.received,'rating',o.rating,'reason',o.reason,'recordedAt',o.recorded_at)
    ORDER BY o.revision DESC) INTO items FROM page o;
 ELSE
  IF scope='events' AND NOT EXISTS(SELECT FROM crest.outreach_drafts d WHERE (d.business_id,d.id)=(business,target))
   OR scope='launches' AND NOT EXISTS(SELECT FROM crest.messages m WHERE (m.business_id,m.id)=(business,target))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OUTREACH_DENIED'; END IF;
  IF after_id IS NOT NULL THEN SELECT x.sequence INTO STRICT before_version FROM crest.outreach_events x
   WHERE (x.business_id,x.id)=(business,after_id) AND (CASE WHEN scope='events' THEN x.draft_id ELSE x.primary_message_id END)=target; END IF;
  WITH page AS (SELECT e.* FROM crest.outreach_events e WHERE e.business_id=business
    AND e.draft_id IS NOT DISTINCT FROM CASE WHEN scope='events' THEN target END
    AND e.primary_message_id IS NOT DISTINCT FROM CASE WHEN scope='launches' THEN target END
    AND (before_version IS NULL OR e.sequence<before_version) ORDER BY e.sequence DESC LIMIT 7)
  SELECT jsonb_agg(jsonb_build_object('id',e.id,'revision',e.sequence,'action',e.action,'reason',e.reason,'recordedAt',e.recorded_at)
    ORDER BY e.sequence DESC) INTO items FROM page e;
 END IF;
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 items:=coalesce(items,'[]'::jsonb); more:=jsonb_array_length(items)>6;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'scope',scope,'target',target,'context',job_scope,
  'items',CASE WHEN more THEN items-6 ELSE items END,'more',more);
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_outreach180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_outreach180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,uuid) TO crest_web;

-- Check the proposed parent against the actual accepted encounter and the
-- immutable job-vehicle row. Never infer a vehicle or use a current owner
-- relationship to relabel historical work.
CREATE FUNCTION crest_private.photo_subject180(business uuid, actor uuid, subject jsonb)
RETURNS uuid LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $links$
DECLARE
 lead uuid:=(subject->>'leadId')::uuid;
 family uuid:=(subject->>'familyId')::uuid;
 job uuid:=(subject->>'jobId')::uuid;
 vehicle uuid:=(subject->>'jobVehicleId')::uuid;
 customer uuid; result uuid; offer crest.quote_families;
BEGIN
 IF NOT crest_private.record_keys180(subject,ARRAY['leadId','familyId','jobId','jobVehicleId','jobWide'])
   OR NOT crest_private.record_id180(subject->'leadId',true) OR NOT crest_private.record_id180(subject->'familyId',true)
   OR NOT crest_private.record_id180(subject->'jobId',true) OR NOT crest_private.record_id180(subject->'jobVehicleId',true)
   OR num_nonnulls(lead,family,job)=0 OR (job IS NULL AND vehicle IS NOT NULL)
   OR subject->'jobWide' IS DISTINCT FROM to_jsonb(job IS NOT NULL AND vehicle IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_SUBJECT_REQUIRED'; END IF;
 IF job IS NOT NULL THEN
  SELECT j.customer_id INTO customer FROM crest.jobs j
    WHERE (j.business_id,j.id,j.operator_actor_id)=(business,job,actor);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
  IF vehicle IS NOT NULL THEN
   SELECT v.vehicle_id INTO result FROM crest.job_vehicles v
     WHERE (v.business_id,v.job_id,v.id)=(business,job,vehicle);
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
  END IF;
 END IF;
 IF family IS NOT NULL THEN
  SELECT * INTO offer FROM crest.quote_families q WHERE (q.business_id,q.id)=(business,family);
  IF NOT FOUND OR (job IS NOT NULL AND NOT EXISTS(SELECT FROM crest.job_encounters e
         WHERE (e.business_id,e.job_id,e.family_id,e.customer_id)=(business,job,family,customer)))
    OR (lead IS NOT NULL AND offer.lead_id IS DISTINCT FROM lead)
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 END IF;
 IF lead IS NOT NULL AND NOT EXISTS(SELECT FROM crest.leads l WHERE (l.business_id,l.id)=(business,lead)
    AND (job IS NULL OR l.customer_id=customer))
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 RETURN result;
END $links$;
REVOKE ALL ON FUNCTION crest_private.photo_subject180(uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_private.apply_service_photo180(
 business uuid, actor uuid, epoch uuid, operation uuid, body jsonb, worker boolean
) RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $photo$
DECLARE
 task text:=body->>'action'; photo uuid:=(body->>'photoId')::uuid;
 expected_revision integer:=(body->>'revision')::integer;
 details jsonb:=body->'detail'; note text:=body->>'reason'; subject jsonb:=details->'subject';
 attempt crest.service_photo_attempts; old_version crest.service_photo_revisions;
 next_version crest.service_photo_revisions; original crest.service_photo_originals;
 metadata jsonb:=details->'metadata'; event_time timestamptz:=clock_timestamp();
BEGIN
 IF NOT crest_private.record_keys180(body,ARRAY['action','photoId','revision','detail','reason'])
   OR task IS NULL OR task NOT IN ('reserve','publish','fail','quarantine','edit','archive','restore','access')
   OR worker IS DISTINCT FROM (task IN ('publish','fail','quarantine'))
   OR NOT crest_private.record_id180(body->'photoId',false)
   OR jsonb_typeof(details)<>'object' OR jsonb_typeof(body->'revision')<>'number'
   OR expected_revision<0 OR (task='reserve')<>(expected_revision=0)
   OR NOT crest_private.record_text180(body->'reason',600,true)
   OR (task IN ('reserve','publish','access'))<>(note IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_ACTION_REQUIRED'; END IF;
 SELECT * INTO attempt FROM crest.service_photo_attempts a
   WHERE (a.business_id,a.id,a.created_by)=(business,photo,actor);
 IF task='reserve' THEN
  IF attempt.id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
  IF NOT crest_private.record_keys180(details,ARRAY['subject','category','caption','contentType','byteSize','sha256','capturedAt'])
    OR NOT crest_private.record_text180(details->'caption',500,true)
    OR jsonb_typeof(details->'byteSize')<>'number' OR (details->>'byteSize')!~'^[1-9][0-9]{0,7}$'
    OR details->'capturedAt'<>'null'::jsonb AND (details->>'capturedAt')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_RESERVATION_REQUIRED'; END IF;
  INSERT INTO crest.service_photo_attempts(business_id,id,declared_type,byte_size,expected_sha256,captured_at,
    reserved_at,recovery_epoch,operation_id,created_by)
  VALUES(business,photo,details->>'contentType',(details->>'byteSize')::integer,details->>'sha256',
    (details->>'capturedAt')::timestamptz,event_time,epoch,operation,actor)
  ON CONFLICT(id) DO NOTHING RETURNING * INTO attempt;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
  next_version.state:='pending';
 ELSE
  SELECT * INTO old_version FROM crest.service_photo_revisions r
    WHERE (r.business_id,r.photo_id)=(business,photo) ORDER BY r.revision DESC LIMIT 1;
  IF attempt.id IS NULL OR old_version.revision IS DISTINCT FROM expected_revision
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
  SELECT * INTO original FROM crest.service_photo_originals o WHERE (o.business_id,o.photo_id)=(business,photo);
  next_version:=old_version;
  IF worker THEN
   IF old_version.state<>'pending' OR original.photo_id IS NOT NULL OR attempt.recovery_epoch IS DISTINCT FROM epoch
     OR operation IS DISTINCT FROM attempt.dispatch_id OR details->>'dispatchId' IS DISTINCT FROM attempt.dispatch_id::text
     OR event_time<attempt.reserved_at OR event_time>=attempt.reserved_at+interval '10 minutes'
   THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='expired'; END IF;
   IF task='publish' THEN
    IF NOT crest_private.record_keys180(details,ARRAY['dispatchId','metadata'])
     OR NOT crest_private.record_keys180(metadata,ARRAY['detected_type','byte_size','sha256','validation_version',
        'width','height','display_width','display_height','bit_depth','preview_sha256','preview_byte_size','preview_width','preview_height'])
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_METADATA_REQUIRED'; END IF;
    original:=jsonb_populate_record(NULL::crest.service_photo_originals,metadata);
    IF to_jsonb(original)-ARRAY['business_id','photo_id','verified_at','created_by','operation_id'] IS DISTINCT FROM metadata
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_METADATA_REQUIRED'; END IF;
    original.business_id:=business; original.photo_id:=photo; original.verified_at:=event_time;
    original.operation_id:=operation; original.created_by:=actor;
    INSERT INTO crest.service_photo_originals SELECT original.*;
    next_version.state:='available';
   ELSE
    IF NOT crest_private.record_keys180(details,ARRAY['dispatchId'])
      OR note IS DISTINCT FROM (CASE WHEN task='fail' THEN 'upload_mismatch' ELSE 'unsafe_content' END)
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_FAILURE_REQUIRED'; END IF;
    next_version.state:=CASE WHEN task='fail' THEN 'failed' ELSE 'quarantined' END;
   END IF;
  ELSIF task='access' THEN
   IF old_version.state<>'available' OR original.photo_id IS NULL OR NOT crest_private.record_keys180(details,ARRAY['sha256','byteSize'])
    OR details->>'sha256' IS DISTINCT FROM original.sha256 OR details->'byteSize' IS DISTINCT FROM to_jsonb(original.byte_size)
   THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
   RETURN jsonb_build_object('photoId',photo,'revision',old_version.revision,'action',task,'original',details);
  ELSIF task='edit' THEN
   IF old_version.state<>'available' OR NOT crest_private.record_keys180(details,ARRAY['category','caption','subject'])
     OR NOT crest_private.record_text180(details->'caption',500,true)
     OR old_version.lead_id IS NOT NULL AND subject->>'leadId' IS DISTINCT FROM old_version.lead_id::text
     OR old_version.family_id IS NOT NULL AND subject->>'familyId' IS DISTINCT FROM old_version.family_id::text
   THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
  ELSE
   IF details<>'{}'::jsonb OR (old_version.state='archived')<>(task='restore')
      OR task='restore' AND original.photo_id IS NULL
   THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
   next_version.state:=CASE WHEN task='restore' THEN 'available' ELSE 'archived' END;
  END IF;
 END IF;
 IF task IN ('reserve','edit') THEN
  next_version.vehicle_id:=crest_private.photo_subject180(business,actor,subject);
  next_version.job_id:=(subject->>'jobId')::uuid;
  next_version.job_vehicle_id:=(subject->>'jobVehicleId')::uuid;
  next_version.job_wide:=(subject->>'jobWide')::boolean;
  next_version.lead_id:=(subject->>'leadId')::uuid; next_version.family_id:=(subject->>'familyId')::uuid;
  next_version.caption:=details->>'caption'; next_version.category:=details->>'category';
 END IF;
 next_version.id:=gen_random_uuid(); next_version.business_id:=business; next_version.photo_id:=photo;
 next_version.revision:=expected_revision+1; next_version.previous_revision:=nullif(expected_revision,0);
 next_version.reason:=note; next_version.recorded_at:=event_time; next_version.action:=task;
 next_version.created_by:=actor; next_version.operation_id:=operation;
 INSERT INTO crest.service_photo_revisions SELECT next_version.*;
 RETURN jsonb_build_object('photoId',photo,'revision',next_version.revision,'action',task,
   'version',to_jsonb(next_version),'reservation',CASE WHEN task='reserve' THEN to_jsonb(attempt) END,
   'original',CASE WHEN task='publish' THEN to_jsonb(original) END);
END $photo$;
REVOKE ALL ON FUNCTION crest_private.apply_service_photo180(uuid,uuid,uuid,uuid,jsonb,boolean) FROM PUBLIC;

-- Only the existing restricted photo worker can attest to a successful decode.
CREATE FUNCTION crest_commands.attest_service_photo180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid, body jsonb)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $publish$
 SELECT crest_private.change_field_record180($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'photo_worker',$11)
$publish$;
REVOKE ALL ON FUNCTION crest_commands.attest_service_photo180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.attest_service_photo180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
 TO crest_custody_photo_dispatch;

-- Stable source views for a single owner. Read authorization is checked at
-- both ends. No remote URL is present in a page, history or upload lease.
CREATE FUNCTION crest_private.photo_version180(r crest.service_photo_revisions)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $version$
 SELECT jsonb_build_object(
   'id',r.id,'revision',r.revision,'state',r.state,'action',r.action,'category',r.category,'caption',r.caption,
   'subject',jsonb_build_object('leadId',r.lead_id,'familyId',r.family_id,'jobId',r.job_id,'jobVehicleId',r.job_vehicle_id,'jobWide',r.job_wide),
   'vehicleId',r.vehicle_id,'recordedAt',r.recorded_at,'reason',r.reason)
$version$;
REVOKE ALL ON FUNCTION crest_private.photo_version180(crest.service_photo_revisions) FROM PUBLIC;

CREATE FUNCTION crest_private.service_photo_page180(business uuid,actor uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $page$
DECLARE
 scope text:=request->>'scope'; target uuid:=(request->>'target')::uuid; after_id uuid:=(request->>'after')::uuid;
 cutoff timestamptz; before_number integer; vehicles jsonb:='[]'; entries jsonb; extra boolean;
BEGIN
 IF NOT crest_private.record_keys180(request,ARRAY['scope','target','after'])
  OR scope IS NULL OR scope NOT IN ('lead','quote','job','related','vehicle','customer','attention','photo','history')
  OR NOT crest_private.record_id180(request->'target',scope='attention') OR (target IS NULL)<>(scope='attention')
  OR NOT crest_private.record_id180(request->'after',true) OR (scope='photo' AND after_id IS NOT NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_FILTER_REQUIRED'; END IF;
 IF scope IN ('job','related') THEN
  SELECT jsonb_agg(jsonb_build_object('id',v.id,'vehicleId',v.vehicle_id,'label',v.vehicle_snapshot->>'label')
         ORDER BY v.vehicle_snapshot->>'label',v.id) INTO vehicles
  FROM crest.job_vehicles v JOIN crest.jobs j ON (j.business_id,j.id)=(v.business_id,v.job_id)
  WHERE (j.business_id,j.id,j.operator_actor_id)=(business,target,actor);
  IF vehicles IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHOTO_JOB_REQUIRED'; END IF;
 END IF;
 IF scope='history' THEN
  IF after_id IS NOT NULL THEN
   SELECT r.revision INTO STRICT before_number FROM crest.service_photo_revisions r
    WHERE (r.business_id,r.photo_id,r.id,r.created_by)=(business,target,after_id,actor);
  END IF;
  WITH page AS (
   SELECT r FROM crest.service_photo_revisions r WHERE (r.business_id,r.photo_id,r.created_by)=(business,target,actor)
    AND (before_number IS NULL OR r.revision<before_number) ORDER BY r.revision DESC LIMIT 25
  ), numbered AS (SELECT r,row_number() OVER(ORDER BY (r).revision DESC) AS row_no FROM page)
  SELECT coalesce(jsonb_agg(crest_private.photo_version180(r) ORDER BY row_no) FILTER(WHERE row_no<=24),'[]'),
    count(*)>24 INTO entries,extra FROM numbered;
 ELSE
  IF after_id IS NOT NULL THEN
   SELECT a.reserved_at INTO STRICT cutoff FROM crest.service_photo_attempts a
    WHERE (a.business_id,a.id,a.created_by)=(business,after_id,actor);
  END IF;
  -- Use the newest revision, then filter. An old attribution must not leak
  -- into another customer's or vehicle's current album after a correction.
  WITH page AS MATERIALIZED (
   SELECT r,a FROM crest.service_photo_revisions r JOIN crest.service_photo_attempts a
     ON (a.business_id,a.id)=(r.business_id,r.photo_id)
   WHERE (r.business_id,r.created_by)=(business,actor) AND a.created_by=actor
     AND (cutoff IS NULL OR (a.reserved_at,a.id)<(cutoff,after_id))
     AND NOT EXISTS(SELECT FROM crest.service_photo_revisions later
       WHERE (later.business_id,later.photo_id)=(business,r.photo_id) AND later.revision>r.revision)
     AND ((scope='job' AND r.job_id=target) OR (scope='lead' AND r.lead_id=target)
       OR (scope='quote' AND r.family_id=target)
       OR (scope='vehicle' AND r.vehicle_id=target)
       OR (scope='photo' AND r.photo_id=target)
       OR (scope='attention' AND r.state IN ('pending','failed','quarantined'))
       OR (scope='related' AND r.job_id IS NULL AND r.state='available' AND EXISTS(
         SELECT FROM crest.job_encounters e JOIN crest.quote_families f ON (f.business_id,f.id)=(business,e.family_id)
         WHERE (e.business_id,e.job_id)=(business,target) AND
          (r.family_id=f.id OR (r.family_id IS NULL AND r.lead_id=f.lead_id))))
       OR (scope='customer' AND (
         EXISTS(SELECT FROM crest.jobs j WHERE (j.business_id,j.id,j.customer_id)=(business,r.job_id,target))
         OR (r.job_id IS NULL AND ((r.family_id IS NULL AND EXISTS(SELECT FROM crest.leads l
             WHERE (l.business_id,l.id,l.customer_id)=(business,r.lead_id,target)))
          OR EXISTS(SELECT FROM crest.quote_families f
             LEFT JOIN crest.leads l ON (l.business_id,l.id)=(f.business_id,f.lead_id)
             WHERE (f.business_id,f.id)=(business,r.family_id) AND coalesce(f.customer_id,l.customer_id)=target))))))
   ORDER BY a.reserved_at DESC,a.id DESC LIMIT 25
  ), numbered AS (
   SELECT r,a,row_number() OVER(ORDER BY (a).reserved_at DESC,(a).id DESC) AS row_no FROM page
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'photoId',(p.a).id,'version',crest_private.photo_version180(p.r),
    'vehicleLabel',v.vehicle_snapshot->>'label','customerName',c.display_name,'customerId',c.id,
    'capturedAt',(p.a).captured_at,'reservedAt',(p.a).reserved_at,
    'expiresAt',(p.a).reserved_at+interval '10 minutes',
    'byteSize',(p.a).byte_size,'contentType',(p.a).declared_type,'sha256',(p.a).expected_sha256,
    'verifiedAt',o.verified_at,'width',o.width,'height',o.height,
    'previewSha256',o.preview_sha256,'previewBytes',o.preview_byte_size
   ) ORDER BY p.row_no) FILTER(WHERE p.row_no<=24),'[]'),count(*)>24 INTO entries,extra
  FROM numbered p LEFT JOIN crest.service_photo_originals o ON (o.business_id,o.photo_id)=(business,(p.a).id)
   LEFT JOIN crest.job_vehicles v ON (v.business_id,v.id)=(business,(p.r).job_vehicle_id)
   LEFT JOIN crest.jobs j ON (j.business_id,j.id)=(business,(p.r).job_id)
   LEFT JOIN crest.quote_families q ON (q.business_id,q.id)=(business,(p.r).family_id)
   LEFT JOIN crest.leads l ON (l.business_id,l.id)=(business,coalesce((p.r).lead_id,q.lead_id))
   LEFT JOIN crest.customers c ON (c.business_id,c.id)=(business,coalesce(j.customer_id,q.customer_id,l.customer_id));
 END IF;
 RETURN jsonb_build_object('businessId',business,'schemaVersion',1,'request',request,
   'observedAt',statement_timestamp(),'entries',entries,'more',extra,'vehicles',vehicles);
END $page$;
REVOKE ALL ON FUNCTION crest_private.service_photo_page180(uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_service_photos180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 result:=crest_private.service_photo_page180(business,actor,request);
 PERFORM crest_commands.authorize_catalog_read($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_service_photos180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_service_photos180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb) TO crest_web;

-- The application and worker resolve keys from the same server-issued ID.
-- A worker can attest to that ID only once, and only in the issuing epoch.
CREATE FUNCTION crest_commands.service_photo_access180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, photo uuid, upload boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $access$
DECLARE result jsonb;
BEGIN
 IF upload IS NULL OR photo IS NULL OR epoch IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_SCOPE_REQUIRED'; END IF;
 -- No previously issued upload or file request crosses a recovery fence.
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'crm.manage',false);
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT jsonb_build_object('businessId',business,'photoId',photo,'revision',r.revision,'state',r.state,
   'dispatchId',a.dispatch_id,'contentType',a.declared_type,'byteSize',a.byte_size,'sha256',a.expected_sha256,
   'previewSha256',o.preview_sha256,'previewBytes',o.preview_byte_size,'epoch',epoch,
   'seconds',CASE WHEN upload THEN floor(extract(epoch FROM a.reserved_at+interval '10 minutes'-clock_timestamp()))::integer END)
 INTO result FROM crest.service_photo_attempts a
 JOIN LATERAL (SELECT v.state,v.revision FROM crest.service_photo_revisions v WHERE
    (v.business_id,v.photo_id)=(a.business_id,a.id) ORDER BY v.revision DESC LIMIT 1) r ON true
 LEFT JOIN crest.service_photo_originals o ON (o.business_id,o.photo_id)=(a.business_id,a.id)
 WHERE (a.business_id,a.id,a.created_by)=(business,photo,actor)
  AND ((upload AND r.state='pending' AND o.photo_id IS NULL AND a.recovery_epoch=epoch)
    OR (NOT upload AND r.state='available' AND o.photo_id IS NOT NULL));
 IF result IS NULL OR (upload AND (result->>'seconds')::integer NOT BETWEEN 1 AND 600)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHOTO_UNAVAILABLE'; END IF;
 PERFORM crest_commands.authorize_catalog_read($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $access$;
REVOKE ALL ON FUNCTION crest_commands.service_photo_access180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.service_photo_access180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,boolean)
 TO crest_web,crest_custody_photo_dispatch;

-- Completion can warn about a pending upload even when that photo falls
-- beyond the first album page. A failed or expired attempt is never verified.
CREATE FUNCTION crest_commands.service_photo_attention180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, job uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $attention$
DECLARE result jsonb; observed timestamptz:=statement_timestamp();
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF job IS NOT NULL AND NOT EXISTS(SELECT FROM crest.jobs j WHERE (j.business_id,j.id,j.operator_actor_id)=(business,job,actor))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHOTO_JOB_REQUIRED'; END IF;
 SELECT jsonb_build_object('schemaVersion',1,'businessId',business,'jobId',job,'observedAt',observed,
  'pending',count(*) FILTER(WHERE r.state='pending' AND a.reserved_at+interval '10 minutes'>observed),
  'expired',count(*) FILTER(WHERE r.state='pending' AND a.reserved_at+interval '10 minutes'<=observed),
  'failed',count(*) FILTER(WHERE r.state='failed'),'quarantined',count(*) FILTER(WHERE r.state='quarantined'))
 INTO result FROM crest.service_photo_revisions r
 JOIN crest.service_photo_attempts a ON (a.business_id,a.id)=(r.business_id,r.photo_id)
 WHERE (r.business_id,r.created_by)=(business,actor) AND (job IS NULL OR r.job_id=job)
  AND r.state IN ('pending','failed','quarantined')
  AND NOT EXISTS(SELECT FROM crest.service_photo_revisions later
    WHERE (later.business_id,later.photo_id)=(business,r.photo_id) AND later.revision>r.revision);
 PERFORM crest_commands.authorize_catalog_read($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $attention$;
REVOKE ALL ON FUNCTION crest_commands.service_photo_attention180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.service_photo_attention180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_web;

-- Link by recorded parties and vehicles, never current ownership. A receipt
-- or invoice belongs to a separate, accounting-authorized projection.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(state,created_at,follow_up_at) ON crest.leads TO crest_booking_owner;
GRANT SELECT(business_id,lead_id,vehicle_id,archived_at) ON crest.lead_vehicles TO crest_booking_owner;
GRANT SELECT(business_id,id,family_id,revision_id,customer_id,lead_id,kind,content_hash,channel,confirmation_effective_at)
 ON crest.quote_acceptances TO crest_booking_owner;
GRANT SELECT(business_id,id,family_id,sequence,content_hash,total_cents,customer_safe_snapshot)
 ON crest.quote_revisions TO crest_booking_owner;
GRANT SELECT(business_id,vehicle_id,revision_id,active) ON crest.quote_items TO crest_booking_owner;
CREATE POLICY relationship_quotes180 ON crest.quote_acceptances FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY relationship_revisions180 ON crest.quote_revisions FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY relationship_items180 ON crest.quote_items FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY relationship_vehicles180 ON crest.lead_vehicles FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE INDEX relationship_customer_accepted180 ON crest.quote_acceptances
 (business_id,customer_id,confirmation_effective_at DESC,id DESC);
CREATE INDEX relationship_vehicle_quoted180 ON crest.quote_items(business_id,vehicle_id,revision_id)
 WHERE active AND vehicle_id IS NOT NULL;
CREATE INDEX relationship_vehicle_maintenance180 ON crest.follow_up_tasks(business_id,vehicle_id,created_at DESC,id DESC)
 WHERE vehicle_id IS NOT NULL;

RESET ROLE; SET LOCAL ROLE crest_booking_owner;
CREATE FUNCTION crest_commands.read_relationships180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, subject_kind text, target uuid,
 section text, before_at timestamptz, before_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $related$
DECLARE page jsonb; zone text;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF subject_kind IS NULL OR subject_kind NOT IN ('vehicle','customer') OR section IS NULL OR section NOT IN ('quotes','inquiries','maintenance')
  OR target IS NULL OR (before_at IS NULL)<>(before_id IS NULL) OR NOT isfinite(before_at)
  OR (subject_kind='customer' AND NOT EXISTS(SELECT FROM crest.customers c WHERE (c.business_id,c.id)=(business,target)))
  OR (subject_kind='vehicle' AND NOT EXISTS(SELECT FROM crest.vehicles v WHERE (v.business_id,v.id)=(business,target)))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RELATIONSHIP_RECORD_REQUIRED'; END IF;
 SELECT b.timezone INTO STRICT zone FROM crest.businesses b WHERE b.id=business;
 CASE section
 WHEN 'quotes' THEN
  SELECT jsonb_agg(row.value ORDER BY row.stamp DESC,row.id DESC) INTO page FROM (
   SELECT a.id,a.confirmation_effective_at AS stamp,jsonb_build_object('id',a.id,'at',a.confirmation_effective_at,
    'contentHash',a.content_hash,'familyId',a.family_id,'revisionId',a.revision_id,'sequence',r.sequence::text,'customerId',a.customer_id,
    'leadId',a.lead_id,'kind',a.kind,'channel',a.channel,'title',r.customer_safe_snapshot->'title',
    'recipient',r.customer_safe_snapshot#>'{recipient,displayName}','totalCents',r.total_cents::text) value
   FROM crest.quote_acceptances a
   LEFT JOIN crest.quote_revisions r ON (r.business_id,r.family_id,r.id,r.content_hash)=
      (a.business_id,a.family_id,a.revision_id,a.content_hash)
   WHERE a.business_id=business AND (before_at IS NULL OR (a.confirmation_effective_at,a.id)<(before_at,before_id))
     AND (subject_kind='customer' AND a.customer_id=target OR subject_kind='vehicle' AND a.revision_id IN
       (SELECT i.revision_id FROM crest.quote_items i WHERE i.business_id=business AND i.vehicle_id=target AND i.active))
   ORDER BY a.confirmation_effective_at DESC,a.id DESC LIMIT 11
  ) row;
 WHEN 'inquiries' THEN
  SELECT jsonb_agg(row.value ORDER BY row.stamp DESC,row.id DESC) INTO page FROM (
   SELECT l.id,l.created_at AS stamp,jsonb_build_object('id',l.id,'at',l.created_at,
     'customerId',l.customer_id,'label',l.label,'state',l.state,'followUpAt',l.follow_up_at,
     'retained',v.archived_at IS NOT NULL) value
   FROM crest.leads l LEFT JOIN crest.lead_vehicles v ON subject_kind='vehicle' AND
     (v.business_id,v.lead_id,v.vehicle_id)=(l.business_id,l.id,target)
   WHERE l.business_id=business AND (before_at IS NULL OR (l.created_at,l.id)<(before_at,before_id))
     AND (subject_kind='customer' AND l.customer_id=target OR subject_kind='vehicle' AND v.lead_id IS NOT NULL)
   ORDER BY l.created_at DESC,l.id DESC LIMIT 11
  ) row;
 ELSE
  SELECT jsonb_agg(row.value ORDER BY row.stamp DESC,row.id DESC) INTO page FROM (
   SELECT t.id,t.created_at AS stamp,jsonb_build_object('id',t.id,'at',t.created_at,'customerId',t.customer_id,
     'vehicleId',t.vehicle_id,'jobId',t.source_job_id,'rebooked',e.rebooking_job_id,'dueAt',coalesce(e.snoozed_until,t.due_at),
     'updatedAt',e.created_at,'state',e.kind) value
   FROM crest.follow_up_tasks t
   LEFT JOIN LATERAL (SELECT x.kind,x.rebooking_job_id,x.created_at,x.snoozed_until FROM crest.follow_up_task_events x
     WHERE (x.business_id,x.task_id)=(t.business_id,t.id) ORDER BY x.version DESC LIMIT 1) e ON true
   WHERE t.business_id=business AND (before_at IS NULL OR (t.created_at,t.id)<(before_at,before_id))
     AND (subject_kind='customer' AND t.customer_id=target OR subject_kind='vehicle' AND t.vehicle_id=target)
   ORDER BY t.created_at DESC,t.id DESC LIMIT 11
  ) row;
 END CASE;
 page:=coalesce(page,'[]'::jsonb);
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'kind',subject_kind,'target',target,
   'section',section,'timezone',zone,'items',page-10,'more',jsonb_array_length(page)>10);
END $related$;
REVOKE ALL ON FUNCTION crest_commands.read_relationships180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,text,timestamptz,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_relationships180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,text,timestamptz,uuid) TO crest_web;

-- Invoices follow the customer and vehicles recorded on the job. Do not
-- infer that a new owner paid a previous owner's debt, or apportion a shared
-- invoice by counting cars. Opening charges have no vehicle attribution.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(business_id,id) ON crest.vehicles TO crest_finance_account_owner;
GRANT SELECT(business_id,job_id,vehicle_id) ON crest.job_vehicles TO crest_finance_account_owner;
CREATE POLICY statement_vehicle180 ON crest.vehicles FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY statement_visit180 ON crest.job_vehicles FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);

CREATE FUNCTION crest_private.owner_charges180(tenant uuid, kind text, target uuid)
RETURNS TABLE (origin text,id uuid,invoice_number text,customer_id uuid,job_id uuid,
 issued_on date,due_on date,original_cents bigint,receivable_id uuid,coherent boolean)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $query$
 SELECT 'invoice',i.id,i.invoice_number,i.customer_id,i.job_id,i.issued_on,i.due_on,i.total_cents,r.id,
   e.id IS NOT NULL AND e.effective_on=i.issued_on AND i.currency='USD' AND
   ((i.total_cents=0 AND r.id IS NULL) OR (i.total_cents>0 AND r.id IS NOT NULL
     AND (r.customer_id,r.due_on,r.original_cents) IS NOT DISTINCT FROM (i.customer_id,i.due_on,i.total_cents)))
 FROM crest.invoices i
 LEFT JOIN crest.receivable_items r ON (r.business_id,r.invoice_id)=(i.business_id,i.id)
 LEFT JOIN crest.financial_events e ON (e.business_id,e.invoice_id)=(i.business_id,i.id)
 WHERE i.business_id=tenant AND (kind='customer' AND i.customer_id=target OR kind='vehicle' AND
   i.job_id IN (SELECT v.job_id FROM crest.job_vehicles v WHERE v.business_id=tenant AND v.vehicle_id=target))
 UNION ALL
 SELECT 'opening',r.opening_origin_id,NULL,r.customer_id,NULL,c.cutover_on,r.due_on,r.original_cents,r.id,
   c.id IS NOT NULL AND r.customer_id=o.customer_id AND r.original_cents>0 AND r.invoice_id IS NULL
 FROM crest.receivable_items r
 LEFT JOIN crest.opening_receivable_origins o ON (o.business_id,o.id)=(r.business_id,r.opening_origin_id)
 LEFT JOIN crest.opening_cutovers c ON (c.business_id,c.id)=(o.business_id,o.cutover_id)
 WHERE kind='customer' AND r.business_id=tenant AND r.customer_id=target AND r.opening_origin_id IS NOT NULL
$query$;
REVOKE ALL ON FUNCTION crest_private.owner_charges180(uuid,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_charges180(uuid,text,uuid) TO crest_finance_account_owner;

-- Reuse the very same signed deltas as receivable aging. Multiple components
-- of one collection failure may reopen the same invoice in one event.
CREATE FUNCTION crest_private.owner_charge_events180(tenant uuid, charge uuid, last_on date)
RETURNS TABLE (id uuid,on_date date,ordinal bigint,position_no integer,reason text,
 signed_cents numeric,payment_id uuid,gross_cents bigint,channel text)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $query$
 WITH changes AS (
   SELECT d.effective_on,d.commit_sequence,d.event_sequence,sum(d.signed_cents) AS cents
   FROM crest_private.receivable_posted_deltas(tenant,charge) d WHERE d.effective_on<=last_on
   GROUP BY d.effective_on,d.commit_sequence,d.event_sequence
 )
 SELECT e.id,d.effective_on,d.commit_sequence,d.event_sequence,
   CASE WHEN e.payment_id IS NOT NULL THEN 'received'
        WHEN e.fund_application_id IS NOT NULL THEN 'applied'
        WHEN e.unapplication_id IS NOT NULL THEN 'unapplied'
        WHEN e.invoice_credit_id IS NOT NULL THEN 'credited'
        WHEN e.collection_failure_id IS NOT NULL THEN 'failed'
        WHEN e.collection_failure_settlement_id IS NOT NULL THEN 'settled' END,
   d.cents,e.payment_id,p.gross_cents,m.label
 FROM changes d
 LEFT JOIN crest.atomic_finance_groups g ON (g.business_id,g.commit_sequence)=(tenant,d.commit_sequence)
 LEFT JOIN crest.financial_events e ON (e.business_id,e.group_id,e.event_sequence,e.effective_on)=
   (tenant,g.id,d.event_sequence,d.effective_on)
 LEFT JOIN crest.payments p ON (p.business_id,p.id,p.actual_on)=(tenant,e.payment_id,d.effective_on)
 LEFT JOIN crest.money_channel_versions m ON (m.business_id,m.id)=(tenant,p.channel_version_id)
$query$;
REVOKE ALL ON FUNCTION crest_private.owner_charge_events180(uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_charge_events180(uuid,uuid,date) TO crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE; SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_owner_statement180(
 credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid,
 expected_provider_session uuid, provider_valid_until timestamptz, requested_business uuid,
 subject_kind text, target uuid, section text, selected_charge uuid, row_offset integer, expected_snapshot text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog, pg_temp SET row_security=on SET TimeZone='UTC' AS $statement$
DECLARE authority jsonb; verified jsonb; zone text; as_of date; report jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF subject_kind IS NULL OR subject_kind NOT IN ('customer','vehicle') OR target IS NULL
    OR section IS NULL OR section NOT IN ('invoices','outstanding','cash','activity')
    OR (section='activity')<>(selected_charge IS NOT NULL) OR (section='cash' AND subject_kind<>'customer')
    OR row_offset IS NULL OR row_offset<0 OR row_offset%10<>0 OR (row_offset>0 AND expected_snapshot IS NULL)
    OR (expected_snapshot IS NOT NULL AND expected_snapshot!~'^[0-9a-f]{64}$') THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_SCOPE_REQUIRED';
 END IF;
 authority:=crest_private.analytical_scope179($1,$2,$3,$4,$5,$6,$7,$8,false,false);
 zone:=authority->>'timezone';as_of:=(statement_timestamp() AT TIME ZONE zone)::date;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 IF subject_kind='customer' AND NOT EXISTS(SELECT FROM crest.customers c WHERE (c.business_id,c.id)=(requested_business,target))
    OR subject_kind='vehicle' AND NOT EXISTS(SELECT FROM crest.vehicles v WHERE (v.business_id,v.id)=(requested_business,target)) THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_SCOPE_REQUIRED';
 END IF;

 -- One snapshot for system controls, all balances, the active page and its
 -- fingerprint. A subsequent page must refer to the very same source records.
 WITH controls AS MATERIALIZED (
   SELECT crest_private.unclassified_report_context176(requested_business,as_of,zone) proof
 ), charges AS MATERIALIZED (
   SELECT * FROM crest_private.owner_charges180(requested_business,subject_kind,target)
 ), changes AS MATERIALIZED (
   SELECT c.receivable_id,t.*
   FROM charges c CROSS JOIN LATERAL crest_private.owner_charge_events180(requested_business,c.receivable_id,as_of) t
   WHERE c.receivable_id IS NOT NULL AND c.issued_on<=as_of
 ), totals AS (
   SELECT receivable_id,sum(signed_cents) AS delta,
     -sum(signed_cents) FILTER(WHERE reason='credited') AS credited,
     -sum(signed_cents) FILTER(WHERE reason IN ('applied','received','settled')) AS paid,
     sum(signed_cents) FILTER(WHERE reason IN ('unapplied','failed')) AS reopened
   FROM changes GROUP BY receivable_id
 ), balances AS MATERIALIZED (
   SELECT c.*,coalesce(t.credited,0) AS credited,coalesce(t.paid,0) AS paid,coalesce(t.reopened,0) AS reopened,
     CASE WHEN c.issued_on<=as_of THEN c.original_cents::numeric+coalesce(t.delta,0) END AS balance
   FROM charges c LEFT JOIN totals t ON t.receivable_id=c.receivable_id
 ), held AS (
   SELECT coalesce(sum(l.credit_cents::numeric-l.debit_cents),0) AS amount
   FROM crest.customer_fund_lots f
   JOIN crest.journal_lines l ON (l.business_id,l.fund_lot_id,l.account_id)=(f.business_id,f.id,f.account_id)
   JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE subject_kind='customer' AND f.business_id=requested_business AND f.customer_id=target AND e.effective_on<=as_of
 ), cash AS MATERIALIZED (
   SELECT t.source,t.source_id,t.on_date,t.measures,m.label
   FROM crest_private.owner_cash177(requested_business,DATE '1900-01-01',as_of) t
   LEFT JOIN crest.payments p ON t.source='payment' AND (p.business_id,p.id)=(requested_business,t.source_id)
   LEFT JOIN crest.money_channel_versions m ON (m.business_id,m.id)=(p.business_id,p.channel_version_id)
   WHERE subject_kind='customer' AND t.dimensions->>'customer'=target::text
 ), history AS MATERIALIZED (
   SELECT 'invoice' AS record_type,b.issued_on AS day,b.origin AS source,b.id,NULL::uuid AS parent,
     NULL::bigint AS ordinal,NULL::integer AS position_no,
     jsonb_build_object('origin',b.origin,'id',b.id,'customerId',b.customer_id,'invoiceNumber',b.invoice_number,
       'jobId',b.job_id,'issuedOn',b.issued_on,'dueOn',b.due_on,'receivableId',b.receivable_id,
       'originalCents',b.original_cents::text,'creditedCents',b.credited::text,'allocatedCents',b.paid::text,
       'reopenedCents',b.reopened::text,'balanceCents',b.balance::text) AS data
   FROM balances b
   UNION ALL
   SELECT 'activity',x.on_date,x.reason,x.id,x.receivable_id,x.ordinal,x.position_no,
     jsonb_build_object('id',x.id,'on',x.on_date,'action',x.reason,'receivableId',x.receivable_id,
       'paymentId',x.payment_id,'channel',x.channel,'grossCents',x.gross_cents::text,'signedCents',x.signed_cents::text,
       'sequence',x.ordinal::text,'position',x.position_no)
   FROM changes x
   UNION ALL
   SELECT 'cash',c.on_date,c.source,c.source_id,NULL,NULL,NULL,
     jsonb_build_object('id',c.source_id,'on',c.on_date,'action',c.source,'channel',c.label,
       'signedCents',c.measures->>'netCashCents','appliedCents',c.measures->>'appliedCents',
       'tipCents',c.measures->>'receivedTipsCents','heldCents',c.measures->>'excessCents')
   FROM cash c
 ), summary AS (
   SELECT coalesce(sum(balance),0) AS due,coalesce(sum(balance) FILTER(WHERE due_on<as_of),0) AS late,
     count(*) FILTER(WHERE balance>0) AS unpaid,count(*) AS issued
   FROM balances
 ), signature AS (
   SELECT encode(sha256(convert_to(jsonb_build_array(requested_business,zone,subject_kind,target,as_of,
       (SELECT amount FROM held))::text||coalesce(string_agg(encode(sha256(convert_to(data::text,'UTF8')),'hex'),
       '' ORDER BY record_type,source,id,parent),''),'UTF8')),'hex') AS digest
   FROM history
 ), selected AS (
   SELECT * FROM history h WHERE
     (section='outstanding' AND h.record_type='invoice' AND (h.data->>'balanceCents')::numeric>0)
     OR (section='invoices' AND h.record_type='invoice')
     OR (section=h.record_type AND (section='cash' OR h.parent=selected_charge))
 ), batch AS (
   SELECT *,row_number() OVER(ORDER BY day DESC,ordinal DESC,position_no DESC,source COLLATE "C",id) AS rn
   FROM selected
 )
 SELECT jsonb_build_object(
   'version',1,'businessId',requested_business,'kind',subject_kind,'target',target,'currency','USD','timeZone',zone,
   'asOf',as_of,'observedAt',proof->'observedAt','openingIncluded',proof#>'{coverage,openingBalancesIncluded}',
   'outstandingCents',due::text,'overdueCents',late::text,'heldCents',CASE WHEN subject_kind='customer' THEN amount::text END,
   'openCount',unpaid::text,'chargeCount',issued::text,'snapshot',digest,'section',section,'offset',row_offset,
   'receivableId',selected_charge,
   'charge',CASE WHEN selected_charge IS NOT NULL THEN
     (SELECT data FROM history WHERE record_type='invoice' AND data->>'receivableId'=selected_charge::text) END,
   'totalRows',(SELECT count(*)::text FROM batch),
   'rows',coalesce((SELECT jsonb_agg(data ORDER BY rn) FROM batch WHERE rn>row_offset AND rn<=row_offset::bigint+10),'[]'::jsonb))
 INTO report FROM controls CROSS JOIN summary CROSS JOIN held CROSS JOIN signature
 WHERE proof->>'businessId'=requested_business::text AND proof->>'currency'='USD'
   AND (proof->>'throughOn')::date=as_of AND proof->>'timeZone'=zone
   AND proof#>>'{controls,receivablesTie}'='true' AND proof#>>'{controls,customerFundsTie}'='true'
   AND NOT EXISTS(SELECT FROM jsonb_each_text(proof->'controls') WHERE value IS DISTINCT FROM 'true')
   AND amount>=0
   AND NOT EXISTS(SELECT FROM balances WHERE coherent IS NOT TRUE OR balance<0 OR balance>original_cents
      OR balance IS DISTINCT FROM CASE WHEN issued_on<=as_of THEN original_cents-credited-paid+reopened END)
   AND NOT EXISTS(SELECT FROM changes WHERE id IS NULL OR reason IS NULL OR signed_cents=0
      OR (reason IN ('unapplied','failed'))<>(signed_cents>0)
      OR (reason='received' AND (gross_cents IS NULL OR gross_cents < -signed_cents OR channel IS NULL)));
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_CONTROL_FAILED';END IF;
 verified:=crest_private.analytical_scope179($1,$2,$3,$4,$5,$6,$7,$8,false,true);
 IF authority IS DISTINCT FROM verified THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_TENANT_READ_DENIED';
 END IF;
 IF expected_snapshot IS NOT NULL AND expected_snapshot IS DISTINCT FROM report->>'snapshot' THEN
   RETURN jsonb_build_object('changed',true);
 END IF;
 IF section='activity' AND report->>'charge' IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_SCOPE_REQUIRED';
 END IF;
 RETURN report;
END $statement$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_statement180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,text,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_statement180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,text,uuid,integer,text) TO crest_finance_preview;
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;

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

-- The reporting account can see work remaining and source references.
-- Exclude contact file contents, notes, photo metadata, locators and hashes.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(business_id,id,created_at,row_count) ON crest.legacy_contact_batches TO crest_finance_account_owner;
GRANT SELECT(business_id,batch_id) ON crest.legacy_contact_approvals,crest.legacy_contact_applications TO crest_finance_account_owner;
GRANT SELECT(business_id,photo_id,job_id,state,recorded_at,revision) ON crest.service_photo_revisions TO crest_finance_account_owner;
CREATE POLICY owner_queue_batch180 ON crest.legacy_contact_batches FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_queue_approval180 ON crest.legacy_contact_approvals FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_queue_application180 ON crest.legacy_contact_applications FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_queue_upload180 ON crest.service_photo_revisions FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE FUNCTION crest_private.owner_priorities180(tenant uuid, zone text)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
 SELECT CASE WHEN t.kind='custody' THEN 'custody' ELSE 'active_work' END,t.id,(t.started AT TIME ZONE zone)::date,
    coalesce(t.customer,'Field work'),jsonb_build_object('job',t.job_id,'customer',t.customer_id,
      'status',replace(t.status,'_',' '),'started',t.started),
    CASE WHEN t.kind='custody' THEN jsonb_strip_nulls(jsonb_build_object('inCustody',1,
        'awaitingHandoff',CASE WHEN t.status<>'held' THEN 1 END))
      ELSE jsonb_build_object('activeWork',1) END
 FROM crest_private.owner_live180(tenant) t WHERE t.kind IN ('custody','work')
 UNION ALL
 SELECT 'contact_batch',b.id,(b.created_at AT TIME ZONE zone)::date,'Customer and vehicle import',
   jsonb_build_object('count',b.row_count::text,'status',CASE WHEN a.batch_id IS NULL THEN 'Review' ELSE 'Approved' END),
   jsonb_build_object('pendingContacts',1)
 FROM crest.legacy_contact_batches b LEFT JOIN crest.legacy_contact_approvals a
   ON (a.business_id,a.batch_id)=(b.business_id,b.id)
 WHERE b.business_id=tenant AND NOT EXISTS(SELECT FROM crest.legacy_contact_applications x
   WHERE (x.business_id,x.batch_id)=(b.business_id,b.id))
 UNION ALL
 SELECT 'service_photo',r.photo_id,(r.recorded_at AT TIME ZONE zone)::date,'Service photo',
   jsonb_strip_nulls(jsonb_build_object('job',r.job_id,'status',r.state,'revision',r.revision::text)),
   jsonb_build_object('unverifiedUploads',1)
 FROM crest.service_photo_revisions r WHERE r.business_id=tenant AND r.state IN ('pending','failed','quarantined')
   AND NOT EXISTS(SELECT FROM crest.service_photo_revisions n WHERE (n.business_id,n.photo_id)=(r.business_id,r.photo_id) AND n.revision>r.revision)
 UNION ALL
 SELECT 'bill_draft',b.bill_id,(b.payload->>'incurredOn')::date,'Supplier bill',
   jsonb_build_object('revision',b.revision::text),jsonb_build_object('unpostedBills',1)
 FROM crest.supplier_bill_draft_revisions b WHERE b.business_id=tenant
   AND NOT EXISTS(SELECT FROM crest.supplier_bill_draft_revisions n WHERE (n.business_id,n.bill_id)=(b.business_id,b.bill_id) AND n.revision>b.revision)
   AND NOT EXISTS(SELECT FROM crest.supplier_payables p WHERE (p.business_id,p.bill_id)=(b.business_id,b.bill_id))
   AND NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=b.business_id
     AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId'=b.bill_id::text)
 UNION ALL
 SELECT 'invoice_draft',d.draft_id,(d.created_at AT TIME ZONE zone)::date,c.display_name,
   jsonb_build_object('job',d.job_id,'customer',d.customer_id,'revision',d.revision::text),
   jsonb_build_object('invoiceDrafts',1)
 FROM crest.invoice_draft_revisions d JOIN crest.customers c ON (c.business_id,c.id)=(d.business_id,d.customer_id)
 WHERE d.business_id=tenant AND d.state='draft'
   AND NOT EXISTS(SELECT FROM crest.invoice_draft_revisions n WHERE (n.business_id,n.draft_id)=(d.business_id,d.draft_id) AND n.revision>d.revision)
   AND NOT EXISTS(SELECT FROM crest.invoices i WHERE (i.business_id,i.draft_id)=(d.business_id,d.draft_id))
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_priorities180(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_priorities180(uuid,text) TO crest_finance_account_owner;
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.owner_attention177(uuid,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$  SELECT 'custody',c.id,NULL::date,replace(c.mode,'_',' '),jsonb_build_object('job',c.job_id),jsonb_build_object('inCustody',1)
  FROM crest.custody_cases c WHERE c.business_id=tenant AND c.state='held'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  SELECT * FROM crest_private.owner_priorities180(tenant,zone)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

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

-- Device references are local to a viewer session. Neither session IDs,
-- token hashes, provider identifiers nor encrypted material are returned.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands,crest_private TO crest_session_owner;
GRANT SELECT(version) ON crest_private.actors TO crest_session_owner;
GRANT UPDATE(current_security_epoch,version,updated_by,operation_id) ON crest_private.actors TO crest_session_owner;
CREATE POLICY device_epoch_advance180 ON crest_private.actors FOR UPDATE TO crest_session_owner
 USING (kind='owner' AND id=nullif(current_setting('crest.device_actor',true),'')::uuid)
 WITH CHECK (kind='owner' AND id=nullif(current_setting('crest.device_actor',true),'')::uuid
   AND updated_by=id AND operation_id=nullif(current_setting('crest.device_operation',true),'')::uuid
   AND current_security_epoch=nullif(current_setting('crest.device_next_epoch',true),'')::uuid);
GRANT INSERT(id,business_id,created_at,created_by,operation_id,entity_kind,entity_id,
     entity_version,action,database_principal,payload,event_hash) ON crest_private.identity_events TO crest_session_owner;
CREATE POLICY device_epoch_history180 ON crest_private.identity_events FOR INSERT TO crest_session_owner WITH CHECK (
   business_id IS NULL AND created_by=entity_id AND entity_kind='actors' AND action='UPDATE'
   AND created_by=nullif(current_setting('crest.device_actor',true),'')::uuid
   AND operation_id=nullif(current_setting('crest.device_operation',true),'')::uuid
   AND payload#>>'{after,current_security_epoch}'=current_setting('crest.device_next_epoch',true)
   AND database_principal=session_user);
CREATE INDEX sessions_by_owner180 ON crest_private.app_sessions(actor_id,created_at DESC,id)
 WHERE revoked_at IS NULL;
RESET ROLE;
SET LOCAL ROLE crest_session_owner;
-- Return a bounded countdown only. Profile reads never enumerate other
-- devices or expose a session identifier. Writes still check the actual MFA.
CREATE FUNCTION crest_private.profile_remaining180(viewer uuid,actor uuid)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $remaining$
 SELECT greatest(0,least(900000,floor(extract(epoch FROM
   (coalesce(s.reauth_at,s.authenticated_at)+interval '15 minutes'-clock_timestamp()))*1000)))::integer
 FROM crest_private.app_sessions s WHERE s.id=viewer AND s.actor_id=actor AND s.revoked_at IS NULL
  AND actor=nullif(current_setting('crest.actor_id',true),'')::uuid
$remaining$;
REVOKE ALL ON FUNCTION crest_private.profile_remaining180(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.profile_remaining180(uuid,uuid) TO crest_booking_owner;
CREATE FUNCTION crest_private.device_key180(viewer uuid, actor uuid, target uuid)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $key$
 SELECT encode(sha256(convert_to('crest.device.1/'||viewer::text||'/'||actor::text||'/'||target::text,'UTF8')),'hex')
$key$;
CREATE FUNCTION crest_private.device_group180(viewer uuid, actor uuid)
RETURNS text LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp AS $group$
 SELECT encode(sha256(convert_to('crest.devices.1/'||viewer::text||'/'||actor::text||'/'||
   string_agg(s.id::text,',' ORDER BY s.id),'UTF8')),'hex')
 FROM crest_private.app_sessions s WHERE s.actor_id=actor AND s.revoked_at IS NULL
$group$;
REVOKE ALL ON FUNCTION crest_private.device_key180(uuid,uuid,uuid),crest_private.device_group180(uuid,uuid) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_owner_devices180(credential bytea, viewer uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, after_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $list$
DECLARE stamp timestamptz; verification timestamptz; result jsonb; first_row integer:=0;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF NOT EXISTS(SELECT FROM crest.memberships m JOIN crest_private.role_capabilities c ON c.role=m.role
    WHERE (m.business_id,m.actor_id,m.active,m.role,c.capability)=(business,actor,true,'owner','identity.manage'))
    OR (after_key IS NOT NULL AND after_key!~'^[0-9a-f]{64}$')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='DEVICE_OWNER_REQUIRED'; END IF;
 stamp:=clock_timestamp();
 SELECT coalesce(s.reauth_at,s.authenticated_at) INTO STRICT verification FROM crest_private.app_sessions s WHERE s.id=viewer;
 WITH eligible AS MATERIALIZED (
  SELECT s.id,s.trusted,s.created_at,s.last_active_at,s.authenticated_at,
    least(s.expires_at,s.created_at+CASE WHEN s.trusted THEN interval '720 hours' ELSE interval '12 hours' END,
      CASE WHEN s.trusted THEN s.last_active_at+interval '168 hours' END) AS cutoff,
    crest_private.device_key180(viewer,actor,s.id) AS handle
  FROM crest_private.app_sessions s JOIN crest_private.actors a ON a.id=s.actor_id
  WHERE s.actor_id=actor AND s.revoked_at IS NULL AND s.issued_security_epoch=a.current_security_epoch
 ), numbered AS (
   SELECT *,row_number() OVER(ORDER BY (id=viewer) DESC,created_at DESC,id) AS n
   FROM eligible WHERE cutoff>stamp
 ), page AS (
   SELECT * FROM numbered WHERE n>CASE WHEN after_key IS NULL THEN 0 ELSE
     (SELECT n FROM numbered WHERE handle=after_key) END ORDER BY n LIMIT 13
 )
 SELECT jsonb_build_object('schemaVersion',1,'businessId',business,'observedAt',stamp,
    'recentUntil',verification+interval '15 minutes','groupKey',crest_private.device_group180(viewer,actor),
    'currentCount',(SELECT count(*) FROM numbered),'more',count(*)>12,
    'items',coalesce(jsonb_agg(jsonb_build_object(
      'reference',handle,'current',id=viewer,'trusted',trusted,'signedIn',authenticated_at,
      'lastActive',last_active_at,'expires',cutoff) ORDER BY n) FILTER(WHERE n<=(SELECT min(n)+11 FROM page)),'[]'::jsonb))
 INTO result FROM page;
 IF result->'items'='[]'::jsonb THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='DEVICE_LIST_CHANGED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $list$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_devices180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_devices180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text) TO crest_web;

-- Revoke by handle only after checking current MFA, business authority and
-- actor ownership. A revoke-all preview binds the exact set of registrations.
-- A new login invalidates an old confirmation. The actor lock prevents a race
-- between invalidating every local session and rotating the security epoch.
CREATE FUNCTION crest_commands.reduce_owner_devices180(credential bytea, viewer uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid,
 selection text, reference text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $reduce$
DECLARE
 target record; next_epoch uuid; affected integer:=0; stopped integer:=0;
BEGIN
 IF operation IS NULL OR selection IS NULL OR selection NOT IN ('device','all') OR reference IS NULL
    OR reference!~'^[0-9a-f]{64}$' OR credential IS NULL OR viewer IS NULL OR actor IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DEVICE_SELECTION_REQUIRED'; END IF;
 PERFORM set_config('crest.device_actor','',true),set_config('crest.device_operation','',true),set_config('crest.device_next_epoch','',true);
 PERFORM a.id FROM crest_private.actors a WHERE a.id=actor AND a.kind='owner'
   AND EXISTS(SELECT FROM crest_private.app_sessions s WHERE (s.id,s.actor_id,s.token_hash)=(viewer,actor,credential) AND s.revoked_at IS NULL)
   FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='DEVICE_OWNER_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'identity.manage',true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.active,m.role)=(business,actor,true,'owner'))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='DEVICE_OWNER_REQUIRED'; END IF;
 IF selection='all' AND reference IS DISTINCT FROM crest_private.device_group180(viewer,actor)
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='DEVICE_LIST_CHANGED'; END IF;
 FOR target IN
  SELECT s.id,s.token_hash,s.issued_security_epoch,p.attempt_id FROM crest_private.app_sessions s
  LEFT JOIN crest_private.provider_login_attempts p ON p.reserved_app_session_id=s.id AND p.actor_id=s.actor_id
  WHERE s.actor_id=actor AND s.revoked_at IS NULL AND (selection='all'
    OR (s.id<>viewer AND crest_private.device_key180(viewer,actor,s.id)=reference))
  ORDER BY s.id FOR UPDATE OF s
 LOOP
  PERFORM crest_commands.revoke_app_session(target.token_hash,operation);
  affected:=affected+1;
  IF target.attempt_id IS NOT NULL THEN
   -- The immutable stop and cleanup reference contain no credentials.
   -- A maintenance-only executor handles verified provider targets separately.
   PERFORM crest_commands.finish_provider_login(target.attempt_id,actor,target.issued_security_epoch,issuer,subject,'stopped_review');
   stopped:=stopped+1;
  END IF;
 END LOOP;
 IF affected=0 OR (selection='device' AND affected<>1)
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='DEVICE_LIST_CHANGED'; END IF;
 IF selection='all' THEN
  next_epoch:=gen_random_uuid();
  PERFORM set_config('crest.device_actor',actor::text,true),set_config('crest.device_operation',operation::text,true),
    set_config('crest.device_next_epoch',next_epoch::text,true);
  UPDATE crest_private.actors a SET current_security_epoch=next_epoch,version=a.version+1,updated_by=actor,operation_id=operation
    WHERE a.id=actor AND a.kind='owner' AND a.disabled_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='DEVICE_OWNER_REQUIRED'; END IF;
  PERFORM set_config('crest.device_actor','',true),set_config('crest.device_operation','',true),set_config('crest.device_next_epoch','',true);
 ELSE
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'identity.manage',true);
 END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'selection',selection,
  'reference',reference,'revoked',affected,'stopped',stopped);
END $reduce$;
REVOKE ALL ON FUNCTION crest_commands.reduce_owner_devices180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.reduce_owner_devices180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,text) TO crest_web;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands,crest_private FROM crest_session_owner;
RESET ROLE;

-- This list can only queue stopped, registered, locally revoked sessions
-- with a recorded login target. It cannot create an outcome or delete a
-- provider session. Reuse existing requests after an uncertain connection.
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_inventory_owner;
RESET ROLE;
SET LOCAL ROLE crest_inventory_owner;
CREATE FUNCTION crest_commands.pending_owner_revocations180(expected_actor uuid,expected_issuer text,batch_limit integer)
RETURNS uuid[] LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $queue$
DECLARE candidate record; ids uuid[]:='{}'; next_id uuid;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' OR expected_actor IS NULL
    OR expected_issuer IS NULL OR length(expected_issuer) NOT BETWEEN 1 AND 500
    OR batch_limit IS NULL OR batch_limit NOT BETWEEN 1 AND 10
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DEVICE_MAINTENANCE_SCOPE'; END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('crest.device.queue/1:'||expected_actor::text,0))
 THEN RAISE EXCEPTION USING ERRCODE='55P03',MESSAGE='DEVICE_MAINTENANCE_BUSY'; END IF;
 FOR candidate IN
   SELECT f.id,q.request_id
   FROM crest_private.provider_login_finishes f
   JOIN crest_private.provider_login_finishes original USING(attempt_id,actor_id,provider_issuer,provider_subject,
     issued_security_epoch,provider_session_id,registration_event_id)
   JOIN crest_private.provider_login_targets t USING(attempt_id,actor_id,provider_issuer,provider_subject,
     issued_security_epoch,provider_session_id)
   LEFT JOIN crest_private.provider_cleanup_requests q ON q.source_finish_id=f.id
   WHERE f.phase='stopped_review' AND original.phase='registration_closed' AND f.local_revoked_at IS NOT NULL
     AND f.actor_id=expected_actor AND f.provider_issuer=expected_issuer
     AND NOT EXISTS(SELECT FROM crest_private.provider_cleanup_outcomes o WHERE o.request_id=q.request_id)
   ORDER BY f.created_at,f.id LIMIT batch_limit
 LOOP
   next_id:=coalesce(candidate.request_id,gen_random_uuid());
   PERFORM crest_commands.request_provider_cleanup(next_id,candidate.id,expected_actor,expected_issuer);
   ids:=array_append(ids,next_id);
 END LOOP;
 RETURN ids;
END $queue$;
REVOKE ALL ON FUNCTION crest_commands.pending_owner_revocations180(uuid,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.pending_owner_revocations180(uuid,text,integer) TO crest_inventory;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_inventory_owner;
RESET ROLE;

-- Commissioning & incident response only. No login or role membership is
-- provisioned here. The temporary installer must be independently authorized
-- to SET the existing schema owner. Definers called by web/worker identities
-- cannot use these policies. FORCE RLS, version, audit and root triggers stay on.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY access_control_read180 ON crest_private.actors FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest_private.actors FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_rotation180 ON crest_private.actors FOR UPDATE TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET')) WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest.businesses FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest.businesses FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_rotation180 ON crest.businesses FOR UPDATE TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET')) WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest.memberships FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest.memberships FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest_private.business_recovery_authorities FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest_private.business_recovery_authorities FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest_private.app_sessions FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_read180 ON crest_private.identity_events FOR SELECT TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET'));
CREATE POLICY access_control_history180 ON crest_private.identity_events FOR INSERT TO crest_schema_owner
  WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET'));
-- PostgreSQL also checks the UPDATE policy for SELECT ... FOR SHARE.
CREATE POLICY access_control_membership_lock180 ON crest.memberships FOR UPDATE TO crest_schema_owner
  USING (pg_has_role(session_user,'crest_schema_owner','SET')) WITH CHECK (false);
-- The initial evidence anchor has no posting permissions, balances, tax
-- choice, close period or activation effect.
CREATE POLICY access_control_anchor180 ON crest_private.finance_controls FOR INSERT TO crest_schema_owner
 WITH CHECK (pg_has_role(session_user,'crest_schema_owner','SET') AND origin='system');
SET LOCAL ROLE crest_auth_reader;
GRANT EXECUTE ON FUNCTION crest_commands.provider_session_is_live(uuid,uuid) TO crest_schema_owner;
SET LOCAL ROLE crest_command_owner;
GRANT EXECUTE ON FUNCTION crest_commands.revoke_app_session(bytea,uuid) TO crest_schema_owner;
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_commands.complete_job(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,integer,uuid,bigint,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$template crest.message_templates;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$template crest.message_templates;approved_copy text;$edit177$);
  anchor := $edit177$IF template.id IS NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$PERFORM pg_advisory_xact_lock_shared(hashtextextended('crest.profile/1:'||requested_business::text,180));
    SELECT prefs.preferences->>'reviewTemplate' INTO approved_copy FROM crest.owner_preferences prefs
      WHERE prefs.business_id=requested_business ORDER BY prefs.revision DESC LIMIT 1;
    IF FOUND THEN approved_copy:=coalesce(approved_copy,'Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}');
    ELSE approved_copy:=coalesce(template.body_template,'Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}'); END IF;
    IF template.id IS NULL OR (template.active AND template.body_template<>approved_copy) THEN$edit177$);
  anchor := $edit177$'review_request',1,'Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}',true,expected_actor,requested_operation$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'review_request',coalesce(template.sequence,0)+1,approved_copy,true,expected_actor,requested_operation$edit177$);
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
  target constant regprocedure := 'crest_private.check_completed_job_graph(uuid,uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$purpose<>'review_request' OR sequence<>1 OR NOT active OR body_template<>'Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}' OR r.message_id IS NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$purpose<>'review_request' OR id IS DISTINCT FROM m.template_version_id OR NOT active OR r.message_id IS NULL
       OR sequence<>(SELECT coalesce(max(prior.sequence),0)+1 FROM crest.message_templates prior
          WHERE prior.business_id=business AND prior.purpose='review_request' AND prior.sequence<t.sequence)
       OR body_template<>coalesce((SELECT prefs.preferences->>'reviewTemplate' FROM crest.owner_preferences prefs
          WHERE prefs.business_id=business AND prefs.effective_at<=t.created_at ORDER BY prefs.revision DESC LIMIT 1),'Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}')$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE; SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands,crest_private FROM crest_booking_owner;
RESET ROLE;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs
  DROP CONSTRAINT export_jobs_profile_schema_check,
  ADD CONSTRAINT export_jobs_profile_schema_check CHECK(
   (profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR
   (profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180)));
ALTER TABLE crest_private.export_job_snapshots
  DROP CONSTRAINT export_job_snapshots_source_schema_version_check,
  DROP CONSTRAINT export_job_snapshots_request_text_check,
  DROP CONSTRAINT export_job_snapshots_total_bytes_check,
  DROP CONSTRAINT export_job_snapshots_volume_index,
  ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180)),
  ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(
    octet_length(request_text) BETWEEN 1 AND CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180) THEN 33554432 ELSE 1048576 END),
  ADD CONSTRAINT export_job_snapshots_total_bytes_check CHECK(
    total_bytes BETWEEN 2 AND CASE WHEN source_schema_version IN(178,179,180) THEN 8589934592 ELSE 67108864 END),
  ADD CONSTRAINT export_job_snapshots_volume_index CHECK(
    CASE WHEN source_schema_version IN(178,179,180)
       THEN volume_parts IS NOT NULL AND jsonb_typeof(volume_parts)='array' AND jsonb_array_length(volume_parts)=file_count
       ELSE volume_parts IS NULL END);
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.request_current_source_export_v23_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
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
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',180)::text,'UTF8')),'hex');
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
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,180,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','180'::jsonb),'job',after_state,'auditEventId',event);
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
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v23_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v23_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;


RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
RESET ROLE;
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.source_export_receipt(uuid,uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'178'::jsonb,'179'::jsonb)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'178'::jsonb,'179'::jsonb,'180'::jsonb)$edit177$);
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
  target constant regprocedure := 'crest_private.source_export_request_reference_valid(jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'178'::jsonb,'179'::jsonb)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'178'::jsonb,'179'::jsonb,'180'::jsonb)$edit177$);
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
  target constant regprocedure := 'crest_private.source_export_snapshot_plan(text,crest_private.export_jobs)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$177,178,179)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>3*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180)$edit177$);
  anchor := $edit177$j.source_schema_version IN(178,179)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180)$edit177$);
  anchor := $edit177$AND crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND (crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true OR
    (j.source_schema_version<180 AND EXISTS(SELECT FROM jsonb_array_elements(p->'originals'->'files') WHERE value->>'kind'='service_photo')))$edit177$);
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
  target constant regprocedure := 'crest_private.guard_source_export_snapshot()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$j.source_schema_version IN(178,179)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180)$edit177$);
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
  anchor := $edit177$j.source_schema_version IN(178,179)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180)$edit177$);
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
  anchor := $edit177$j.source_schema_version NOT IN(178,179)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version NOT IN(178,179,180)$edit177$);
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
  target constant regprocedure := 'crest_private.native_export_storage_permit(text,text,text,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$177,178,179)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180)$edit177$);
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
  target constant regprocedure := 'crest_private.source_export_original_index_valid(jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'supplier_document','condition_photo')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'supplier_document','condition_photo','service_photo')$edit177$);
  anchor := $edit177$f->>'kind'='condition_photo' AND extension='pdf'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$f->>'kind' IN('condition_photo','service_photo') AND extension='pdf'$edit177$);
  anchor := $edit177$f->>'kind'<>'condition_photo' AND f->'attachmentId'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$f->>'kind' NOT IN('condition_photo','service_photo') AND f->'attachmentId'$edit177$);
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
  target constant regprocedure := 'crest_private.current_source_export_original(uuid,text,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$ ELSIF kind='supplier_document' THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ ELSIF kind='service_photo' THEN
  SELECT a.dispatch_id,o.detected_type,o.byte_size,o.sha256,
   'originals/'||business::text||'/'||a.dispatch_id::text,o.verified_at
  INTO source_object_id,source_media_type,source_byte_size,source_sha256,source_object_key,source_recorded_at
  FROM crest.service_photo_originals o JOIN crest.service_photo_attempts a
  ON (a.business_id,a.id,a.expected_sha256,a.byte_size,a.declared_type)=(o.business_id,o.photo_id,o.sha256,o.byte_size,o.detected_type)
  WHERE o.business_id=business AND o.photo_id=attachment;
 ELSIF kind='supplier_document' THEN$edit177$);
  anchor := $edit177$'domain',kind,'key',original_key$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'domain',CASE WHEN kind='service_photo' THEN 'condition_photo' ELSE kind END,'key',original_key$edit177$);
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
  target constant regprocedure := 'crest_commands.read_source_export_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,text,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$177,178,179)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180)$edit177$);
  anchor := $edit177$'supplier_document','condition_photo')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'supplier_document','condition_photo','service_photo')$edit177$);
  anchor := $edit177$IF NOT FOUND OR original_index->>'profile'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF NOT FOUND OR (requested_kind='service_photo' AND context->'header'->>'sourceSchemaVersion' IS DISTINCT FROM '180') OR original_index->>'profile'$edit177$);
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
  target constant regprocedure := 'crest_commands.record_financial_report_download_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"],["20270603185600","checked_reports"]]]$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"],["20270603185600","checked_reports"],["20270604185600","field_service"]]]$edit177$);
  anchor := $edit177$ORDER BY version LIMIT 180) bounded_history$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ORDER BY version LIMIT 181) bounded_history$edit177$);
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
  anchor := $edit177$UNION ALL SELECT * FROM(VALUES$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$UNION ALL SELECT * FROM(VALUES
('crest.quote_travel_decisions',ARRAY['business_id','family_id','revision_id','revision','previous_revision','content_version','content_hash','destination','origin_text','estimate_source','departure_assumption','one_way_seconds','round_trip_seconds','one_way_hundredths','round_trip_hundredths','reviewed_long_drive','treatment','stable_line_key','line_description','line_gross_cents','amount_cents','reason','recorded_at','operation_id','created_by'],'business_id'),
('crest.outreach_drafts',ARRAY['business_id','id','job_id','customer_id','customer_version','sequence','purpose','trigger_kind','appointment_id','job_event_id','leg_id','request_id','profile_revision','template','recipient','message_body','suppression','eta_at','reason','recorded_at','operation_id','created_by'],'business_id'),
('crest.outreach_events',ARRAY['business_id','id','job_id','draft_id','primary_message_id','sequence','action','reason','recorded_at','operation_id','created_by'],'business_id'),
('crest.review_observations',ARRAY['business_id','id','job_id','request_id','revision','received','rating','reason','recorded_at','operation_id','created_by'],'business_id'),
('crest.owner_preferences',ARRAY['business_id','revision','previous_revision','business_version','legal_name','timezone','preferences','reason','effective_at','operation_id','created_by'],'business_id'),
('crest.service_photo_attempts',ARRAY['business_id','id','dispatch_id','declared_type','byte_size','expected_sha256','captured_at','reserved_at','recovery_epoch','operation_id','created_by'],'business_id'),
('crest.service_photo_originals',ARRAY['business_id','photo_id','detected_type','byte_size','sha256','validation_version','width','height','display_width','display_height','bit_depth','preview_sha256','preview_byte_size','preview_width','preview_height','verified_at','operation_id','created_by'],'business_id'),
('crest.service_photo_revisions',ARRAY['business_id','id','photo_id','revision','previous_revision','state','action','category','caption','lead_id','family_id','job_id','job_vehicle_id','vehicle_id','job_wide','reason','recorded_at','operation_id','created_by'],'business_id'),$edit177$);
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
  anchor := $edit177$'crest.business.rows/operations-v29'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/field-v30'$edit177$);
  anchor := $edit177$d.source_name=ANY(ARRAY[$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$d.source_name=ANY(ARRAY['crest.quote_travel_decisions','crest.outreach_drafts','crest.outreach_events','crest.review_observations','crest.owner_preferences','crest.service_photo_attempts','crest.service_photo_originals','crest.service_photo_revisions',$edit177$);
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
  target constant regprocedure := 'crest_commands.open_business_source_rows(uuid,text,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'crest.business.rows/operations-v29'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/field-v30'$edit177$);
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
  target constant regprocedure := 'crest_commands.business_volume_controls(uuid,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'crest.business.rows/operations-v29'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/field-v30'$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $field_export$
DECLARE d record; relation regclass; found_count integer:=0;
BEGIN
 IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>241
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_EXPORT_SCOPE_REQUIRED'; END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified() WHERE source_name IN ('crest.quote_travel_decisions','crest.outreach_drafts','crest.outreach_events','crest.review_observations','crest.owner_preferences','crest.service_photo_attempts','crest.service_photo_originals','crest.service_photo_revisions')
 LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole
    AND relrowsecurity AND relforcerowsecurity)
    OR d.fields IS DISTINCT FROM (SELECT array_agg(attname::text ORDER BY attnum) FROM pg_attribute
       WHERE attrelid=relation AND attnum>0 AND NOT attisdropped)
    OR has_table_privilege('crest_web',relation,'SELECT,INSERT,UPDATE,DELETE')
    OR has_any_column_privilege('crest_web',relation,'SELECT,INSERT,UPDATE')
    OR has_any_column_privilege('crest_backup_reader',relation,'INSERT,UPDATE')
    OR has_any_column_privilege('crest_business_source_owner',relation,'INSERT,UPDATE')
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_EXPORT_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
  found_count:=found_count+1;
 END LOOP;
 IF found_count<>8 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FIELD_EXPORT_SCOPE_REQUIRED'; END IF;
END $field_export$;
RESET ROLE;
