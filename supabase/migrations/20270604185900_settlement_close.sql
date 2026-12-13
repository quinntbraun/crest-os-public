RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"},{"version":"20270604185700","name":"reviewed_books"},{"version":"20270604185800","name":"physical_money"}]$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SETTLEMENT_CLOSE_PREDECESSOR_REQUIRED'; END IF;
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
  IF observed.routine_count<>2290 OR observed.sha256<>'8735df6302814fc912e9762c1c02dd36f2d03d48323ef0855d0667374410b6c5'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SETTLEMENT_CLOSE_ROUTINES_REQUIRED'; END IF;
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
  anchor := $edit177$ORDER BY version LIMIT 183$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ORDER BY version LIMIT 184$edit177$);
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
  anchor := $edit177$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"},{"version":"20270604185700","name":"reviewed_books"},{"version":"20270604185800","name":"physical_money"}]$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"},{"version":"20270604185700","name":"reviewed_books"},{"version":"20270604185800","name":"physical_money"},{"version":"20270604185900","name":"settlement_close"}]$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- A registration has a funding origin and no journal. Every later adjustment
-- has exactly one event and the original receipt, component and coordinates.
-- Matching IDs bind the typed branches without changing historical row images.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.legacy_settlements(
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL REFERENCES crest.businesses(id),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL CHECK(isfinite(created_at)),
 customer_id uuid NOT NULL,
 cutover_id uuid NOT NULL,
 root_id uuid NOT NULL,
 part integer,
 target_id uuid,
 event_id uuid,
 kind text NOT NULL CHECK(kind IN ('register','service_credit','charge_failure','tip_return','tip_failure','tip_to_funds','payout','fund_failure','payout_failed','charge_recovery','fund_recovery','tip_recovery','credit_reversal','tip_restoration')),
 effective_on date NOT NULL CHECK(effective_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 cents bigint NOT NULL CHECK(cents>0),
 first_cent bigint NOT NULL CHECK(first_cent>0),
 last_cent bigint NOT NULL CHECK(last_cent>=first_cent AND last_cent-first_cent=cents-1),
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=65536),
 review jsonb NOT NULL CHECK(jsonb_typeof(review)='object' AND octet_length(review::text)<=262144),
 source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 UNIQUE(business_id,id),
 UNIQUE(business_id,operation_id),
 UNIQUE(business_id,event_id),
 CHECK(((kind='register' AND id=root_id AND part IS NULL AND event_id IS NULL AND target_id IS NULL AND first_cent=1)
   OR (kind<>'register' AND id<>root_id AND id=event_id AND part BETWEEN 1 AND 200 AND target_id IS DISTINCT FROM id)) IS TRUE),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,customer_id) REFERENCES crest.customers(business_id,id),
 FOREIGN KEY(business_id,cutover_id) REFERENCES crest.opening_cutovers(business_id,id),
 FOREIGN KEY(business_id,root_id) REFERENCES crest.legacy_settlements(business_id,id),
 FOREIGN KEY(business_id,target_id) REFERENCES crest.legacy_settlements(business_id,id),
 FOREIGN KEY(business_id,root_id) REFERENCES crest.funding_origins(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,root_id,part) REFERENCES crest.funding_partitions(business_id,origin_id,position)
);
CREATE UNIQUE INDEX legacy_receipt183 ON crest.legacy_settlements
 (business_id,lower(request#>>'{input,detail,source}'),lower(request#>>'{input,detail,receipt}')) WHERE kind='register';
CREATE UNIQUE INDEX legacy_reference183 ON crest.legacy_settlements
 (business_id,lower(request#>>'{input,caseReference}'));
CREATE INDEX legacy_scope183 ON crest.legacy_settlements(business_id,root_id,part,effective_on,id);
CREATE INDEX legacy_link183 ON crest.legacy_settlements(business_id,target_id) WHERE target_id IS NOT NULL;
CREATE INDEX legacy_customer183 ON crest.legacy_settlements(business_id,customer_id,created_at DESC,id);
ALTER TABLE crest.legacy_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.legacy_settlements FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.legacy_settlements FROM PUBLIC;
CREATE TRIGGER retain_legacy BEFORE DELETE OR UPDATE OR TRUNCATE ON crest.legacy_settlements
 FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.legacy_settlements TO crest_finance_account_owner;
GRANT SELECT ON crest.legacy_settlements TO crest_finance_integrity_owner;
CREATE POLICY legacy_read ON crest.legacy_settlements FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY legacy_integrity ON crest.legacy_settlements FOR SELECT TO crest_finance_integrity_owner USING(true);

-- Keep the original exclusive alternatives. The otherwise empty shapes must
-- pass the deferred typed-source checks, including the exact source ID.
ALTER TABLE crest.receivable_items DROP CONSTRAINT receivable_one_typed_origin;
ALTER TABLE crest.receivable_items ADD CONSTRAINT receivable_one_typed_origin
 CHECK(num_nonnulls(invoice_id,opening_origin_id)<=1);
ALTER TABLE crest.fund_lot_range_consumptions DROP CONSTRAINT fund_lot_range_consumption_kind;
ALTER TABLE crest.fund_lot_range_consumptions ADD CONSTRAINT fund_lot_range_consumption_kind
 CHECK(num_nonnulls(fund_application_id,tip_realization_id,service_refund_id,excess_return_id,collection_failure_component_id,clearing_decision_id)<=1);

DO $exclusive$
DECLARE predecessor text; others text;
BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
  WHERE conrelid='crest.funding_origins'::regclass AND conname='funding_one_typed_origin';
 ALTER TABLE crest.funding_origins DROP CONSTRAINT funding_one_typed_origin;
 EXECUTE format('ALTER TABLE crest.funding_origins ADD CONSTRAINT funding_one_typed_origin CHECK(
  ((%s) OR (customer_id IS NOT NULL AND num_nonnulls(payment_id,opening_root_id,opening_cutover_id)=0)) IS TRUE)',predecessor);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
  WHERE conrelid='crest.customer_fund_lots'::regclass AND conname='fund_lot_one_source';
 ALTER TABLE crest.customer_fund_lots DROP CONSTRAINT fund_lot_one_source;
 EXECUTE format('ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT fund_lot_one_source CHECK(
  ((%s) OR num_nonnulls(unapplication_id,receipt_event_id,receipt_tip_event_id,
   collection_failure_recredit_event_id,collection_failure_settlement_component_id,
   opening_cutover_id,opening_item_id,opening_refundable_cents,opening_refund_evidence,clearing_decision_id)=0) IS TRUE)',predecessor);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
  WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
  WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped
   AND right(attname,3)='_id' AND attname NOT IN('business_id','group_id','period_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK(
   ((%s) OR (template IN (''P07'',''P08'',''P10'',''P11'') AND template_version=1 AND num_nonnulls(%s)=0 AND zero_effect_reason IS NULL))
   IS TRUE)',predecessor,others);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
  WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
  WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped
   AND right(attname,3)='_id' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','receivable_id','fund_lot_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(
   ((%s) OR (num_nonnulls(%s)=0 AND purpose IN(''legacy_money'',''legacy_funds'',''legacy_ar'',''legacy_returns'',''legacy_discount'',''legacy_tips'',''legacy_tax'',''legacy_fee'')
    AND (purpose=''legacy_money'')=(money_movement_id IS NOT NULL)
    AND (purpose=''legacy_ar'')=(receivable_id IS NOT NULL) AND (purpose=''legacy_funds'')=(fund_lot_id IS NOT NULL)
    AND (purpose IN(''legacy_money'',''legacy_tax''))=(fixed_mapping_id IS NULL)
    AND ((debit_cents>0 AND credit_cents=0) OR (credit_cents>0 AND debit_cents=0)))) IS TRUE)',predecessor,others);
END $exclusive$;

DO $append$
DECLARE source text;
BEGIN
 FOREACH source IN ARRAY ARRAY['legacy_settlements','funding_origins','funding_partitions','customer_fund_lots',
   'fund_lot_range_consumptions','receivable_items','money_movements','external_money_evidence',
   'atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
   EXECUTE format($policy$CREATE POLICY legacy_append ON crest.%I FOR INSERT TO crest_finance_account_owner
     WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
       SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting('crest.business_id',true),'')::uuid
        AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
        AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
        AND o.command_type='finance.legacy.post' AND o.state='pending'))$policy$,source);
 END LOOP;
END $append$;
CREATE POLICY legacy_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(
  command_type IN ('finance.legacy.post','finance.legacy.retire') AND schema_version=1 AND state='pending'
  AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY legacy_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(
  command_type IN ('finance.legacy.post','finance.legacy.retire') AND state='pending'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid)
  WITH CHECK(command_type IN ('finance.legacy.post','finance.legacy.retire') AND state='committed'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY legacy_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(
  command_type IN ('finance.legacy.post','finance.legacy.retire')
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
-- A resolved or retired reference is single use even when a different
-- operation ID is supplied. This also protects two concurrent retirements.
CREATE UNIQUE INDEX legacy_operation183 ON crest_private.operations(business_id,(result->>'id'))
  WHERE command_type IN ('finance.legacy.post','finance.legacy.retire') AND state='committed';
CREATE POLICY legacy_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner
  USING(command_type IN ('finance.legacy.post','finance.legacy.retire'));
CREATE POLICY legacy_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
  USING(entity_kind='legacy_settlements');
CREATE POLICY legacy_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(
  entity_kind='legacy_settlements' AND entity_version=1 AND action IN ('post','record','retire')
  AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;

-- An inclusive amount and a net discount are kept separately. The selected
-- offsets are on the original historical line, never the current tax rate.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.legacy_part183(p jsonb, received date, boundary date)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 names constant text[]:=ARRAY['invoice','line','kind','description','chargedOn','dueOn','netCents','taxCents',
  'discountCents','taxBasis','jurisdiction','firstCent','lastCent','status','closedOn','history'];
 net numeric; tax numeric; discount numeric; first_cent numeric;last_cent numeric;
BEGIN
 IF (jsonb_typeof(p)='object' AND p?&names AND p-names='{}'::jsonb
    AND crest_private.business_transfer_text(p->'invoice',200) AND crest_private.business_transfer_text(p->'line',120)
    AND p->>'kind' IN ('service','tip') AND crest_private.business_transfer_text(p->'description',500)
    AND crest_private.book_date181(p->'chargedOn') AND (p->>'chargedOn')::date<boundary
    AND ((p->'dueOn'='null'::jsonb) OR (p->>'kind'='service' AND crest_private.book_date181(p->'dueOn')))
    AND crest_private.book_amount181(p->'netCents') AND crest_private.book_amount181(p->'taxCents')
    AND crest_private.book_amount181(p->'discountCents') AND crest_private.book_amount181(p->'firstCent')
    AND crest_private.book_amount181(p->'lastCent')
    AND p->>'taxBasis' IN ('nontaxable','exempt','inclusive')
    AND crest_private.business_transfer_text(p->'jurisdiction',120)
    AND p->>'status' IN ('settled','credited','refunded','failed')
    AND CASE WHEN p->>'status'='settled' THEN p->'closedOn'='null' AND p->'history'='null'
      ELSE crest_private.book_date181(p->'closedOn') AND (p->>'closedOn')::date>=received
        AND (p->>'closedOn')::date<boundary AND crest_private.business_transfer_text(p->'history',500) END) IS NOT TRUE
 THEN RETURN false; END IF;
 net:=(p->>'netCents')::numeric;tax:=(p->>'taxCents')::numeric;discount:=(p->>'discountCents')::numeric;
 first_cent:=(p->>'firstCent')::numeric;last_cent:=(p->>'lastCent')::numeric;
 RETURN (net>0 AND net+tax<=9223372036854775807 AND net+discount<=9223372036854775807
   AND (discount=0 OR p->>'kind'='service') AND (tax=0 OR p->>'taxBasis'='inclusive')
   AND first_cent BETWEEN 1 AND last_cent AND last_cent<=net+tax) IS TRUE;
END $sql$;

CREATE FUNCTION crest_private.legacy_valid183(input jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE
 keys constant text[]:=ARRAY['kind','cents','effectiveOn','detail','caseReference','evidence','approval','reason','money','feeCents','feeIdentity','confirmed'];
 k text:=input->>'kind';d jsonb:=input->'detail';fee jsonb:=input->'feeIdentity';names text[];
BEGIN
 IF (jsonb_typeof(input)='object' AND octet_length(input::text)<=60000 AND input?&keys AND input-keys='{}'
   AND k IN ('register','service_credit','charge_failure','tip_return','tip_failure','tip_to_funds','payout','fund_failure','payout_failed','charge_recovery','fund_recovery','tip_recovery','credit_reversal','tip_restoration') AND jsonb_typeof(d)='object'
   AND crest_private.book_date181(input->'effectiveOn') AND crest_private.book_amount181(input->'cents') AND input->>'cents'<>'0'
   AND crest_private.business_transfer_text(input->'caseReference',200) AND crest_private.unclassified_document(input->'evidence')
   AND crest_private.unclassified_document(input->'approval') AND crest_private.business_transfer_text(input->'reason',1000)
   AND input->'confirmed'='true' AND crest_private.book_amount181(input->'feeCents')
   AND CASE WHEN k IN ('register','service_credit','tip_to_funds','credit_reversal','tip_restoration') THEN input->'money'='null'
    ELSE crest_private.book_money_valid181(input->'money') END
   AND ((input->>'feeCents'='0' AND fee='null'::jsonb) OR (input->>'feeCents'<>'0'
     AND jsonb_typeof(fee)='object' AND fee?&ARRAY['namespace','id','evidence'] AND fee-ARRAY['namespace','id','evidence']='{}'
     AND jsonb_typeof(fee->'namespace')='string' AND fee->>'namespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
     AND crest_private.business_transfer_text(fee->'id',200) AND crest_private.unclassified_document(fee->'evidence')
     AND k IN ('payout_failed','charge_recovery','fund_recovery','tip_recovery')
     AND (input->>'feeCents')::numeric<(input->>'cents')::numeric))) IS NOT TRUE THEN RETURN false; END IF;
 IF k='register' THEN
  names:=ARRAY['cutoverId','customerId','source','receipt','parts','bridgeVerified'];
  RETURN (d?&names AND d-names='{}' AND crest_private.unclassified_uuid(d->'cutoverId')
    AND crest_private.unclassified_uuid(d->'customerId') AND d->'bridgeVerified'='true'
    AND crest_private.business_transfer_text(d->'source',120) AND crest_private.business_transfer_text(d->'receipt',200)
    AND jsonb_typeof(d->'parts')='array' AND jsonb_array_length(d->'parts') BETWEEN 1 AND 200) IS TRUE;
 END IF;
 names:=ARRAY['rootId','part','targetId','enforceable','originalTaxVerified'];
 RETURN (d?&names AND d-names='{}' AND crest_private.unclassified_uuid(d->'rootId')
   AND jsonb_typeof(d->'part')='string' AND d->>'part'~'^[1-9][0-9]{0,2}$' AND (d->>'part')::int<=200
   AND d->'originalTaxVerified'='true'
   AND d->'enforceable'=to_jsonb(k='charge_failure')
   AND CASE WHEN k IN ('service_credit','charge_failure','tip_return','tip_failure','tip_to_funds')
    THEN d->'targetId'='null' ELSE crest_private.unclassified_uuid(d->'targetId') END) IS TRUE;
END $sql$;

CREATE FUNCTION crest_private.legacy_receipt183(d crest.legacy_settlements)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' SET DateStyle='ISO,YMD' AS $sql$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',d.business_id,'id',d.id,
  'state',CASE WHEN d.kind='register' THEN 'registered' ELSE 'posted' END,
  'actorId',d.created_by,'operationId',d.operation_id,'recoveryEpoch',d.review->'recoveryEpoch',
  'recordedAt',to_char(d.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'input',d.request->'input','review',d.review,'eventId',d.event_id,'sourceSha256',d.source_sha256)
$sql$;
CREATE FUNCTION crest_private.legacy_digest183(d crest.legacy_settlements)
RETURNS text LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' SET DateStyle='ISO,YMD' AS $sql$
 SELECT encode(sha256(convert_to((to_jsonb(d)-'source_sha256')::text,'UTF8')),'hex')
$sql$;

-- No cent-by-cent expansion. Round the two prefixes independently using
-- integer quotient, including ties and the residual at the final cent.
CREATE FUNCTION crest_private.legacy_portion183(total bigint, amount bigint, lo bigint, hi bigint)
RETURNS bigint LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
 SELECT (div(2::numeric*total*hi+amount,2::numeric*amount) -
   div(2::numeric*total*(lo-1)+amount,2::numeric*amount))::bigint
$sql$;
REVOKE ALL ON FUNCTION crest_private.legacy_part183(jsonb,date,date),
 crest_private.legacy_valid183(jsonb),
 crest_private.legacy_receipt183(crest.legacy_settlements),
 crest_private.legacy_digest183(crest.legacy_settlements),
 crest_private.legacy_portion183(bigint,bigint,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.legacy_part183(jsonb,date,date),
 crest_private.legacy_valid183(jsonb),
 crest_private.legacy_receipt183(crest.legacy_settlements),
 crest_private.legacy_digest183(crest.legacy_settlements),
 crest_private.legacy_portion183(bigint,bigint,bigint,bigint) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- A component is one contiguous, evidenced portion of the receipt. A
-- partially consumed line can appear multiple times with disjoint offsets.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.legacy_bridge183(tenant uuid,input jsonb,c crest.opening_cutovers,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 d jsonb:=input->'detail';customer uuid:=(d->>'customerId')::uuid; received date:=(input->>'effectiveOn')::date;
 p jsonb;total numeric:=0; available numeric:=0; width numeric; schedule jsonb:='[]';
BEGIN
 IF (d->>'cutoverId')::uuid<>c.id OR received>=c.cutover_on
   OR NOT EXISTS(SELECT FROM crest.customers r WHERE (r.business_id,r.id)=(tenant,customer))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_CUTOVER_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM crest.opening_funds_origins r WHERE r.business_id=tenant
       AND lower(r.external_id)=lower(d->>'receipt') AND lower(r.source_namespace)=lower(d->>'source'))
    OR EXISTS(SELECT FROM crest.external_money_evidence r WHERE r.business_id=tenant
       AND lower(r.external_id)=lower(d->>'receipt')
       AND lower(d->>'source') IN (lower(r.id_namespace),lower(r.provider_namespace)))
    OR EXISTS(SELECT FROM crest.legacy_settlements r WHERE r.business_id=tenant AND r.created_at<observed AND r.kind='register'
       AND lower(r.request#>>'{input,detail,receipt}')=lower(d->>'receipt')
       AND lower(r.request#>>'{input,detail,source}')=lower(d->>'source'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_RECEIPT_OVERLAP'; END IF;
 FOR p IN SELECT value FROM jsonb_array_elements(d->'parts') LOOP
  IF NOT crest_private.legacy_part183(p,received,c.cutover_on) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_PART_REQUIRED';
  END IF;
  -- The opening ledger has no sub-line offsets. Matching charge references
  -- cannot prove distinct ownership and therefore require reconciliation.
  IF EXISTS(SELECT FROM crest.opening_receivable_origins r WHERE r.business_id=tenant AND r.cutover_id=c.id
     AND ((r.customer_id=customer AND lower(r.legacy_reference)=lower(p->>'invoice'))
        OR r.charge_evidence_sha256=input#>>'{evidence,sha256}')) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_OPENING_OVERLAP';
  END IF;
  width:=(p->>'lastCent')::numeric-(p->>'firstCent')::numeric+1;
  schedule:=schedule||jsonb_build_array(jsonb_build_object('firstCent',(total+1)::text,'lastCent',(total+width)::text));
  total:=total+width;
  IF p->>'status'='settled' THEN available:=available+width; END IF;
 END LOOP;
 IF total<>(input->>'cents')::numeric OR available=0 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_TOTAL_REQUIRED';
 END IF;
 -- A charge line can be split across receipts. All original component
 -- attributes must agree, and the same original cents cannot be used twice.
 IF EXISTS(
  WITH parts AS MATERIALIZED(
    SELECT x.p,x.idx FROM jsonb_array_elements(d->'parts') WITH ORDINALITY x(p,idx)
  ), earlier AS (
    SELECT x.p AS part,x.idx,customer AS payer FROM parts x
    UNION ALL SELECT x.p,0,r.customer_id FROM crest.legacy_settlements r
     CROSS JOIN LATERAL jsonb_array_elements(r.request#>'{input,detail,parts}') x(p)
     WHERE r.business_id=tenant AND r.kind='register' AND r.created_at<observed
       AND lower(r.request#>>'{input,detail,source}')=lower(d->>'source')
  )
  SELECT FROM parts x JOIN earlier y ON x.idx>y.idx
    AND lower(x.p->>'invoice')=lower(y.part->>'invoice') AND lower(x.p->>'line')=lower(y.part->>'line')
  WHERE y.payer<>customer OR
    x.p-ARRAY['firstCent','lastCent','status','history','closedOn']<>y.part-ARRAY['firstCent','lastCent','status','history','closedOn']
    OR numrange((x.p->>'firstCent')::numeric,(x.p->>'lastCent')::numeric,'[]') &&
       numrange((y.part->>'firstCent')::numeric,(y.part->>'lastCent')::numeric,'[]')
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_CHARGE_OVERLAP'; END IF;
 RETURN jsonb_build_object('customerId',customer,'part',NULL,'rootId',NULL,'targetId',NULL,
   'caseReference',input->'caseReference','firstCent','1','lastCent',total::text,'availableCents',available::text,
   'schedule',schedule,'lines','[]'::jsonb,'template',NULL,'money',NULL);
END $sql$;REVOKE ALL ON FUNCTION crest_private.legacy_bridge183(uuid,jsonb,crest.opening_cutovers,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.legacy_bridge183(uuid,jsonb,crest.opening_cutovers,timestamptz) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
-- Reconstruct the available root offsets at the original commit. Restoring
-- an old slice reopens that exact interval, even after later partial uses.
CREATE FUNCTION crest_private.legacy_open183(tenant uuid,root uuid,position_key integer,observed timestamptz)
RETURNS nummultirange LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE available nummultirange;part_span numrange;op record;piece numrange;
BEGIN
 SELECT numrange(p.first_cent::numeric,p.last_cent::numeric+1,'[)') INTO STRICT part_span
 FROM crest.funding_partitions p WHERE (p.business_id,p.origin_id,p.position)=(tenant,root,position_key);
 available:=nummultirange(part_span);
 FOR op IN SELECT x.kind,x.first_cent,x.last_cent FROM crest.legacy_settlements x
   WHERE (x.business_id,x.root_id,x.part)=(tenant,root,position_key) AND x.created_at<observed
   AND x.kind IN ('service_credit','tip_return','charge_failure','tip_failure','tip_to_funds',
     'credit_reversal','tip_restoration','charge_recovery','tip_recovery')
   ORDER BY x.created_at,x.id LOOP
  piece:=numrange(op.first_cent::numeric,op.last_cent::numeric+1,'[)');
  IF op.kind IN ('credit_reversal','tip_restoration','charge_recovery','tip_recovery') THEN
    IF available && piece OR NOT (part_span @> piece) THEN
     RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_RECOVERY_OVERLAP';
    END IF;
    available:=available+nummultirange(piece);
  ELSE
    IF NOT (available @> piece) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_ROOT_OVERLAP'; END IF;
    available:=available-nummultirange(piece);
  END IF;
 END LOOP;
 RETURN available;
END $sql$;

-- A fund lot can also have been consumed by the existing application and
-- held-tip commands. Their ranges and the common exclusion constraint apply.
CREATE FUNCTION crest_private.legacy_remaining183(t crest.legacy_settlements, observed timestamptz)
RETURNS nummultirange LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE used nummultirange;
BEGIN
 IF t.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery') THEN
  SELECT range_agg(numrange(a.first_cent::numeric,a.last_cent::numeric+1,'[)')) INTO used
   FROM crest.fund_lot_range_consumptions a
   WHERE (a.business_id,a.fund_lot_id)=(t.business_id,t.id) AND (NOT isfinite(observed) OR EXISTS(
    SELECT FROM crest.financial_events e WHERE e.business_id=t.business_id AND e.posted_at<observed AND (
      e.id=a.id OR e.fund_application_id=a.fund_application_id OR e.tip_realization_id=a.tip_realization_id
      OR e.service_refund_id=a.service_refund_id OR e.excess_return_id=a.excess_return_id
      OR EXISTS(SELECT FROM crest.collection_failure_components c WHERE (c.business_id,c.id,c.collection_failure_id)=(a.business_id,a.collection_failure_component_id,e.collection_failure_id))
      OR EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.id,d.event_id)=(a.business_id,a.clearing_decision_id,e.id)))));
 ELSE
  SELECT range_agg(numrange(x.first_cent::numeric,x.last_cent::numeric+1,'[)')) INTO used
   FROM crest.legacy_settlements x WHERE (x.business_id,x.target_id)=(t.business_id,t.id) AND x.created_at<observed;
 END IF;
 RETURN nummultirange(numrange(t.first_cent::numeric,t.last_cent::numeric+1,'[)'))-coalesce(used,'{}'::nummultirange);
END $sql$;

-- An AR recovery may only settle a surviving charge. A customer might
-- already have paid through the ordinary collection workflow. Check every
-- affected effective-date boundary, including later allocations.
CREATE FUNCTION crest_private.legacy_debt183(tenant uuid,ref uuid,day date,observed timestamptz,into_funds boolean)
RETURNS bigint LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 WITH timeline AS (
  SELECT d.* FROM crest_private.receivable_posted_deltas(tenant,ref) d
   JOIN crest.atomic_finance_groups g ON (g.business_id,g.commit_sequence)=(tenant,d.commit_sequence)
   WHERE g.created_at<observed
 ), balances AS (
   SELECT coalesce(sum(signed_cents),0) AS delta FROM timeline WHERE effective_on<=day
   UNION ALL
   SELECT delta FROM (
     SELECT effective_on,sum(signed_cents) OVER (ORDER BY effective_on,commit_sequence,event_sequence) AS delta
       FROM timeline
   ) daily WHERE daily.effective_on>day
 )
 -- Only an already paid portion can become funds. Future payments cannot
 -- be borrowed to justify an earlier recredit or cause negative AR later.
 SELECT (r.original_cents+(SELECT CASE WHEN into_funds THEN max(delta) ELSE min(delta) END FROM balances))::bigint
 FROM crest.receivable_items r WHERE (r.business_id,r.id)=(tenant,ref)
$sql$;

CREATE FUNCTION crest_private.legacy_allocate183(tenant uuid,input jsonb,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 k text:=input->>'kind';d jsonb:=input->'detail';n bigint:=(input->>'cents')::bigint;
 part_key integer:=(d->>'part')::int;selected date:=(input->>'effectiveOn')::date;
 r crest.legacy_settlements;t crest.legacy_settlements;p jsonb;slot crest.funding_partitions;
 lo bigint;hi bigint;a bigint;net bigint;discount bigint;start_at bigint;stop_at bigint;
 available nummultirange;gap numrange;debt bigint;remaining numeric;
BEGIN
 SELECT * INTO r FROM crest.legacy_settlements x WHERE (x.business_id,x.id,x.kind)=(tenant,(d->>'rootId')::uuid,'register') AND x.created_at<observed;
 IF r.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_SOURCE_REQUIRED';END IF;
 p:=r.request#>ARRAY['input','detail','parts',(part_key-1)::text];
 SELECT * INTO slot FROM crest.funding_partitions x WHERE (x.business_id,x.origin_id,x.position)=(tenant,r.id,part_key);
 IF slot.id IS NULL OR (p->>'status') IS DISTINCT FROM 'settled' OR
   (k IN ('service_credit','charge_failure') AND p->>'kind'<>'service')
   OR (k IN ('tip_to_funds','tip_failure','tip_return') AND p->>'kind'<>'tip')
   OR (k='charge_failure' AND p->>'dueOn' IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_COMPONENT_REQUIRED'; END IF;
 IF d->>'targetId' IS NULL THEN
   available:=crest_private.legacy_open183(tenant,r.id,part_key,observed);
 ELSE
   SELECT * INTO t FROM crest.legacy_settlements x
   WHERE (x.business_id,x.id,x.root_id,x.part)=(tenant,(d->>'targetId')::uuid,r.id,part_key)
    AND x.created_at<observed AND x.effective_on<=selected;
   IF t.id IS NULL OR NOT (CASE k
     WHEN 'payout' THEN t.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery')
     WHEN 'fund_failure' THEN t.kind IN ('service_credit','tip_to_funds','fund_recovery')
     WHEN 'payout_failed' THEN t.kind IN ('tip_return','payout')
     WHEN 'charge_recovery' THEN t.kind='charge_failure'
     WHEN 'fund_recovery' THEN t.kind IN ('charge_failure','tip_failure','fund_failure')
     WHEN 'tip_recovery' THEN t.kind='tip_failure'
     WHEN 'credit_reversal' THEN t.kind='service_credit'
     WHEN 'tip_restoration' THEN t.kind='tip_to_funds' ELSE false END)
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_DEPENDENCY_REQUIRED'; END IF;
   available:=crest_private.legacy_remaining183(t,observed);
   IF t.kind='charge_failure' THEN
    debt:=crest_private.legacy_debt183(tenant,t.id,selected,observed,k='fund_recovery');
    SELECT coalesce(sum(upper(x)-lower(x)),0) INTO remaining FROM unnest(available) x;
    IF debt IS NULL OR (k='charge_recovery' AND n>debt) OR (k='fund_recovery' AND n>remaining-debt) THEN
     RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_AR_CAPACITY_REQUIRED';
    END IF;
   END IF;
 END IF;
 SELECT x INTO gap FROM unnest(available) x ORDER BY lower(x) LIMIT 1;
 IF gap IS NULL OR upper(gap)-lower(gap)<n THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_RANGE_REQUIRED';
 END IF;
 start_at:=lower(gap)::bigint;stop_at:=start_at+(n-1);
 IF t.id IS NULL AND EXISTS(
   SELECT FROM crest.legacy_settlements x WHERE (x.business_id,x.root_id,x.part)=(tenant,r.id,part_key)
     AND x.created_at<observed AND x.effective_on>selected AND x.first_cent<=stop_at AND x.last_cent>=start_at
     AND x.kind IN ('credit_reversal','tip_restoration','charge_recovery','tip_recovery')
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_DEPENDENCY_REQUIRED'; END IF;
 lo:=(p->>'firstCent')::bigint+(start_at-slot.first_cent);hi:=lo+(n-1);
 a:=(p->>'netCents')::bigint+(p->>'taxCents')::bigint;
 net:=crest_private.legacy_portion183((p->>'netCents')::bigint,a,lo,hi);
 discount:=crest_private.legacy_portion183((p->>'discountCents')::bigint,a,lo,hi);
 RETURN jsonb_build_object('customerId',r.customer_id,'caseReference',r.request#>>'{input,caseReference}',
   'rootId',r.id,'rootSha256',r.source_sha256,'part',part_key::text,'partitionId',slot.id,
   'targetId',t.id,'targetSha256',t.source_sha256,'firstCent',start_at::text,'lastCent',stop_at::text,
   'originalFirstCent',lo::text,'originalLastCent',hi::text,'netCents',net::text,'taxCents',(n-net)::text,
   'discountCents',discount::text,'invoice',p->'invoice','line',p->'line','dueOn',p->'dueOn',
   'component',p->'kind','taxBasis',p->'taxBasis','jurisdiction',p->'jurisdiction');
END $sql$;REVOKE ALL ON FUNCTION crest_private.legacy_open183(uuid,uuid,integer,timestamptz),
 crest_private.legacy_remaining183(crest.legacy_settlements,timestamptz),
 crest_private.legacy_debt183(uuid,uuid,date,timestamptz,boolean),
 crest_private.legacy_allocate183(uuid,jsonb,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.legacy_open183(uuid,uuid,integer,timestamptz),
 crest_private.legacy_remaining183(crest.legacy_settlements,timestamptz),
 crest_private.legacy_debt183(uuid,uuid,date,timestamptz,boolean),
 crest_private.legacy_allocate183(uuid,jsonb,timestamptz) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
-- All plans use the same mapping and channel resolvers as the books. Recoveries
-- and reversals keep the linked original account, including a prior tax map.
CREATE FUNCTION crest_private.legacy_lines183(tenant uuid,zone text,input jsonb,slice jsonb,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 k text:=input->>'kind';selected date:=(input->>'effectiveOn')::date;
 n bigint:=(input->>'cents')::bigint; fee bigint:=(input->>'feeCents')::bigint;
 tax bigint:=(slice->>'taxCents')::bigint; discount bigint:=(slice->>'discountCents')::bigint;
 net bigint:=(slice->>'netCents')::bigint; m bigint;
 target crest.legacy_settlements; mode text; tax_map uuid;
 sign integer:=CASE WHEN k IN ('tip_recovery','tip_restoration','credit_reversal') THEN -1 ELSE 1 END;
 line record; before_line jsonb; value jsonb; entries jsonb:='[]'; money jsonb; account uuid;
BEGIN
 IF slice->>'targetId' IS NOT NULL THEN
  SELECT * INTO STRICT target FROM crest.legacy_settlements t WHERE (t.business_id,t.id)=(tenant,(slice->>'targetId')::uuid);
 END IF;
 mode:=CASE WHEN k IN ('service_credit','credit_reversal') THEN 'P07'
   WHEN k='tip_return' OR k IN ('tip_to_funds','tip_restoration') THEN 'P10'
   WHEN k IN ('payout','payout_failed') THEN CASE WHEN target.review->>'template'='P10' THEN 'P10' ELSE 'P08' END
   ELSE 'P11' END;
 m:=CASE WHEN k IN ('register','service_credit','tip_to_funds','credit_reversal','tip_restoration') THEN 0
   WHEN k IN ('payout_failed','charge_recovery','fund_recovery','tip_recovery') THEN n-fee ELSE -n END;
 IF m<>0 THEN
  money:=crest_private.book_money181(tenant,zone,selected,observed,input->'money',m);
  IF fee<>0 AND money->>'kind'='cash' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_FEE_CHANNEL_REQUIRED';END IF;
 END IF;
 FOR line IN SELECT * FROM (VALUES
   ('returns','legacy_returns',CASE WHEN k IN ('service_credit','credit_reversal') THEN sign*(net+discount) END),
   ('tips_revenue','legacy_tips',CASE WHEN k IN ('tip_failure','tip_return','tip_to_funds','tip_restoration','tip_recovery') THEN sign*net END),
   (NULL,'legacy_tax',CASE WHEN k IN ('service_credit','credit_reversal','tip_failure','tip_return','tip_to_funds','tip_restoration','tip_recovery') THEN sign*tax END),
   ('discount','legacy_discount',CASE WHEN k IN ('service_credit','credit_reversal') THEN -sign*discount END),
   ('ar','legacy_ar',CASE WHEN k='charge_failure' THEN n WHEN k='charge_recovery' THEN -n END),
   ('customer_funds','legacy_funds',CASE WHEN k IN ('service_credit','tip_to_funds','fund_recovery','payout_failed') THEN -n
        WHEN k IN ('payout','fund_failure','credit_reversal','tip_restoration') THEN n END),
   ('fee','legacy_fee',fee),
   (NULL,'legacy_money',m)
  ) x(purpose,tag,amount) WHERE x.amount<>0 LOOP
   SELECT x INTO before_line FROM jsonb_array_elements(target.review->'lines') x
     WHERE x->>'purpose'=line.tag AND line.tag NOT IN ('legacy_money','legacy_fee');
   IF line.tag='legacy_money' THEN
    value:=crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,line.tag,line.amount,observed);
   ELSIF line.tag='legacy_tax' THEN
    IF before_line IS NOT NULL THEN
     tax_map:=(target.review->>'taxMappingId')::uuid;
     account:=(before_line->>'accountId')::uuid;
    ELSE
     SELECT v.id,v.account_id INTO tax_map,account FROM crest.tax_payable_mapping_versions v
     WHERE (v.business_id,v.jurisdiction)=(tenant,slice->>'jurisdiction') AND v.effective_from<=selected AND v.created_at<=observed
     ORDER BY v.effective_from DESC,v.version DESC LIMIT 1;
    END IF;
    IF tax_map IS NULL OR NOT EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id,a.code,a.control_kind)=(tenant,account,'2100','tax_payable'))
     THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_TAX_MAPPING_REQUIRED';END IF;
    value:=crest_private.book_line181(tenant,account,NULL,line.tag,line.amount,observed);
   ELSIF before_line IS NOT NULL THEN
    value:=crest_private.book_line181(tenant,(before_line->>'accountId')::uuid,(before_line->>'mappingId')::uuid,line.tag,line.amount,observed);
   ELSE
    value:=crest_private.book_mapped181(tenant,line.purpose,line.tag,line.amount,selected,observed);
   END IF;
   entries:=entries||jsonb_build_array(value);
 END LOOP;
 IF jsonb_array_length(entries)<2 OR (SELECT sum((l->>'debitCents')::numeric-(l->>'creditCents')::numeric)
       FROM jsonb_array_elements(entries) l) IS DISTINCT FROM 0
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_BALANCE_REQUIRED'; END IF;
 RETURN jsonb_build_object('template',mode,'lines',entries,'money',money,'taxMappingId',tax_map);
END $sql$;

CREATE FUNCTION crest_private.legacy_plan183(tenant uuid,actor uuid,epoch uuid,zone text,input jsonb,observed timestamptz DEFAULT 'infinity')
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 c crest.opening_cutovers;
 today date:=(CASE WHEN isfinite(observed) THEN observed ELSE statement_timestamp() END AT TIME ZONE zone)::date;
 selected date;period_key uuid; gen bigint;plan jsonb;
BEGIN
 IF (NOT isfinite(observed) AND tenant IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid)
   OR epoch IS NULL OR actor IS NULL OR NOT crest_private.legacy_valid183(input) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_INPUT_REQUIRED';
 END IF;
 SELECT * INTO c FROM crest.opening_cutovers x WHERE x.business_id=tenant AND x.time_zone=zone AND x.posted_at<=observed;
 IF c.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_CUTOVER_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.legacy_settlements x WHERE x.business_id=tenant AND x.created_at<observed
   AND lower(x.request#>>'{input,caseReference}')=lower(input->>'caseReference')) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_DUPLICATE_REQUIRED';
 END IF;
 selected:=(input->>'effectiveOn')::date;
 IF input->>'kind'='register' THEN
  plan:=crest_private.legacy_bridge183(tenant,input,c,observed);
 ELSE
  IF selected>today OR selected<c.cutover_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_DATE_REQUIRED'; END IF;
  SELECT p.id,coalesce(l.generation,0) INTO period_key,gen FROM crest.accounting_periods p
   LEFT JOIN LATERAL(SELECT h.state,h.generation FROM crest.accounting_period_locks h
    WHERE(h.business_id,h.period_id)=(p.business_id,p.id) AND h.created_at<=observed
    ORDER BY h.generation DESC LIMIT 1)l ON true
   WHERE p.business_id=tenant AND p.time_zone=zone AND selected BETWEEN p.starts_on AND p.through_on
    AND p.created_at<=observed AND l.state IS DISTINCT FROM 'locked';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_OPEN_PERIOD_REQUIRED'; END IF;
  plan:=crest_private.legacy_allocate183(tenant,input,observed);
  plan:=plan||crest_private.legacy_lines183(tenant,zone,input,plan,observed);
 END IF;
 plan:=plan||jsonb_build_object('schemaVersion',1,'businessId',tenant,'actorId',actor,'recoveryEpoch',epoch,
   'businessOn',today,'timeZone',zone,'periodId',period_key,'generation',gen::text,
   'cutoverOn',c.cutover_on,'cutoverId',c.id,'approvalId',c.approval_id,'inputSha256',crest_private.clearing_hash177(input));
 RETURN plan||jsonb_build_object('sha256',crest_private.clearing_hash177(plan));
END $sql$;REVOKE ALL ON FUNCTION crest_private.legacy_lines183(uuid,text,jsonb,jsonb,timestamptz),
 crest_private.legacy_plan183(uuid,uuid,uuid,text,jsonb,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.legacy_lines183(uuid,text,jsonb,jsonb,timestamptz),
 crest_private.legacy_plan183(uuid,uuid,uuid,text,jsonb,timestamptz) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.legacy_post183(tenant uuid,actor uuid,epoch uuid,operation uuid,zone text,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
 input jsonb:=body->'input';review jsonb;d crest.legacy_settlements;
 locked record;bundle uuid;journal uuid;evidence uuid;movement uuid;money jsonb;proof jsonb;
 line jsonb;ar uuid;lot uuid;
BEGIN
 review:=crest_private.legacy_plan183(tenant,actor,epoch,zone,input);
 IF body->>'reviewSha256' IS DISTINCT FROM review->>'sha256' THEN
   RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='LEGACY_REVIEW_CHANGED';
 END IF;
 d.business_id:=tenant;d.id:=(body->>'id')::uuid;d.operation_id:=operation;d.created_by:=actor;
 d.kind:=input->>'kind';d.cents:=(input->>'cents')::bigint;d.effective_on:=(input->>'effectiveOn')::date;
 d.customer_id:=(review->>'customerId')::uuid;d.cutover_id:=(review->>'cutoverId')::uuid;
 d.root_id:=coalesce((review->>'rootId')::uuid,d.id);d.target_id:=(review->>'targetId')::uuid;
 d.part:=(review->>'part')::integer;d.first_cent:=(review->>'firstCent')::bigint;d.last_cent:=(review->>'lastCent')::bigint;
 d.review:=review;d.request:=body;
 IF d.kind<>'register' THEN
  SELECT * INTO STRICT locked FROM crest_private.require_open_accounting_period(tenant,d.effective_on,zone);
  IF (locked.period_id::text,locked.generation::text) IS DISTINCT FROM (review->>'periodId',review->>'generation')
   THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='LEGACY_REVIEW_CHANGED'; END IF;
  d.event_id:=d.id;
 END IF;
 d.created_at:=clock_timestamp();
 IF EXISTS(SELECT FROM crest.legacy_settlements x WHERE x.business_id=tenant AND x.created_at>=d.created_at) THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='LEGACY_CLOCK_REQUIRED';
 END IF;
 d.source_sha256:=crest_private.legacy_digest183(d);
 INSERT INTO crest.legacy_settlements SELECT d.*;
 IF d.kind='register' THEN
  INSERT INTO crest.funding_origins(business_id,id,customer_id,cents,currency) VALUES(tenant,d.id,d.customer_id,d.cents,'USD');
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
   SELECT tenant,d.id,idx,(x->>'firstCent')::bigint,(x->>'lastCent')::bigint FROM jsonb_array_elements(review->'schedule') WITH ORDINALITY a(x,idx);
  RETURN crest_private.legacy_receipt183(d);
 END IF;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
   SELECT tenant,coalesce(max(commit_sequence),0)+1,epoch,actor,operation
   FROM crest.atomic_finance_groups WHERE business_id=tenant RETURNING id INTO bundle;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,
   effective_on,time_zone,template,template_version)
 VALUES(d.id,tenant,bundle,1,locked.period_id,locked.generation,d.effective_on,zone,review->>'template',1);

 IF d.kind IN ('charge_failure','charge_recovery') THEN
  ar:=CASE WHEN d.kind='charge_failure' THEN d.id ELSE d.target_id END;
  IF d.kind='charge_failure' THEN
   SELECT x INTO STRICT line FROM jsonb_array_elements(review->'lines') x WHERE x->>'purpose'='legacy_ar';
   INSERT INTO crest.receivable_items(id,business_id,account_id,customer_id,original_cents,due_on)
   VALUES(ar,tenant,(line->>'accountId')::uuid,d.customer_id,d.cents,(review->>'dueOn')::date);
  END IF;
 ELSIF d.kind IN ('service_credit','tip_to_funds','fund_recovery','payout_failed') THEN
  lot:=d.id;
  SELECT x INTO STRICT line FROM jsonb_array_elements(review->'lines') x WHERE x->>'purpose'='legacy_funds';
  INSERT INTO crest.customer_fund_lots(id,business_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents)
  VALUES(lot,tenant,d.root_id,(review->>'partitionId')::uuid,d.customer_id,(line->>'accountId')::uuid,(line->>'mappingId')::uuid,d.cents);
 ELSIF d.kind IN ('payout','fund_failure','credit_reversal','tip_restoration') THEN
  lot:=d.target_id;
  INSERT INTO crest.fund_lot_range_consumptions(id,business_id,fund_lot_id,first_cent,last_cent)
  VALUES(d.id,tenant,lot,d.first_cent,d.last_cent);
 END IF;
 money:=review->'money';proof:=input->'money';
 IF money<>'null' THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,
    external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
   VALUES(tenant,money->>'providerNamespace',(money->>'accountId')::uuid,proof->>'idNamespace',
    proof->>'externalId',proof->>'rawReference','exact_case_v1',d.effective_on,(money->>'signedCents')::bigint,'USD')
   RETURNING id INTO evidence;
  INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
   VALUES(tenant,d.id,(money->>'accountId')::uuid,evidence,(money->>'signedCents')::bigint) RETURNING id INTO movement;
 END IF;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(tenant,d.id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,
    fixed_mapping_id,money_movement_id,receivable_id,fund_lot_id)
   SELECT tenant,journal,(x->>'accountId')::uuid,x->>'purpose',(x->>'debitCents')::bigint,
    (x->>'creditCents')::bigint,(x->>'mappingId')::uuid,CASE WHEN x->>'purpose'='legacy_money' THEN movement END,
    CASE WHEN x->>'purpose'='legacy_ar' THEN ar END,CASE WHEN x->>'purpose'='legacy_funds' THEN lot END
    FROM jsonb_array_elements(review->'lines') x;
 RETURN crest_private.legacy_receipt183(d);
END $sql$;
REVOKE ALL ON FUNCTION crest_private.legacy_post183(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_legacy183(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  retiring boolean:=body->>'mode'='retire';
  command_name text:=CASE WHEN retiring THEN 'finance.legacy.retire' ELSE 'finance.legacy.post' END;
  auth jsonb;digest text;claimed uuid;saved crest_private.operations;receipt jsonb;id_key uuid;reason_key text;fee_line uuid;fee jsonb;fee_result jsonb;
BEGIN
  IF operation IS NULL OR body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>65536
    OR NOT crest_private.unclassified_uuid(body->'id') OR body->>'id'=operation::text
    OR (body->>'approvedBy',body->>'businessId',body->'schemaVersion') IS DISTINCT FROM (actor::text,business::text,'1'::jsonb)
    OR (CASE WHEN retiring THEN
      body-ARRAY['schemaVersion','businessId','id','mode','approvedBy','originalEpoch','reason']<>'{}'::jsonb
      OR NOT crest_private.unclassified_uuid(body->'originalEpoch')
      OR NOT crest_private.business_transfer_text(body->'reason',1000)
    ELSE
      body-ARRAY['schemaVersion','businessId','id','mode','approvedBy','input','reviewSha256']<>'{}'::jsonb
      OR body->>'mode' IS DISTINCT FROM 'post' OR NOT crest_private.legacy_valid183(body->'input')
      OR (jsonb_typeof(body->'reviewSha256')='string' AND body->>'reviewSha256'~'^[a-f0-9]{64}$') IS NOT TRUE
    END)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_INPUT_REQUIRED'; END IF;
  id_key:=(body->>'id')::uuid;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
    set_config('crest.operation_id',operation::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='LEGACY_OWNER_REQUIRED'; END IF;
  digest:=crest_private.clearing_hash177(jsonb_build_array(command_name,1,business,actor,epoch,body));
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
  ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
    SELECT * INTO saved FROM crest_private.operations o WHERE (o.business_id,o.operation_id,o.actor_id)=(business,operation,actor)
      AND o.command_type IN ('finance.legacy.post','finance.legacy.retire') AND o.state='committed';
    IF NOT FOUND OR (saved.result->>'recoveryEpoch',saved.result->>'id') IS DISTINCT FROM
      (CASE WHEN retiring THEN body->>'originalEpoch' ELSE epoch::text END,id_key::text)
      OR (NOT retiring AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
  IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business
      AND o.command_type IN ('finance.legacy.post','finance.legacy.retire') AND o.state='committed'
      AND o.result->>'id'=id_key::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_REFERENCE_ALREADY_REVIEWED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  IF retiring THEN
    reason_key:=body->>'reason';
    receipt:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,
      'operationId',operation,'id',id_key,'recoveryEpoch',body->'originalEpoch','reviewEpoch',epoch);
  ELSE
    reason_key:=body#>>'{input,reason}';
    receipt:=crest_private.legacy_post183(business,actor,epoch,operation,auth->>'timezone',body);
  END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
    entity_version,action,reason,delta,origin)
  VALUES(business,operation,actor,actor,'legacy_settlements',id_key,1,
    CASE WHEN retiring THEN 'retire' WHEN receipt->>'state'='registered' THEN 'record' ELSE 'post' END,
    reason_key,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
    WHERE (business_id,operation_id)=(business,operation);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_COMMIT_REQUIRED'; END IF;
  -- Claim the exact provider fee with the normal P20 identity checks.
  -- This operation shares the transaction and is absent on exact replay.
  IF NOT retiring AND receipt#>>'{input,feeCents}'<>'0' THEN
    fee:=receipt#>'{input,feeIdentity}';
    SELECT l.id INTO STRICT fee_line FROM crest.journal_lines l
     JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
     WHERE (l.business_id,j.event_id,l.purpose)=(business,id_key,'legacy_fee');
    fee_result:=crest_commands.attribute_fictional_embedded_fee($1,$2,$3,$4,$5,$6,$7,$8,$9,gen_random_uuid(),
      jsonb_build_object('componentId',id_key,'eventId',id_key,'journalLineId',fee_line,
        'expectedRemainingCents',receipt#>'{input,feeCents}','cents',receipt#>'{input,feeCents}',
        'economicFee',jsonb_build_object('businessId',business,'providerNamespace',receipt#>'{review,money,providerNamespace}',
          'externalAccountId',receipt#>'{review,money,accountId}','namespace',fee->'namespace','id',fee->'id',
          'normalizationRule','exact_case_v1'),'feeEvidence',fee->'evidence','reason',reason_key));
    IF fee_result->>'state' IS DISTINCT FROM 'committed' THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_FEE_REQUIRED'; END IF;
    PERFORM set_config('crest.operation_id',operation::text,true);
  END IF;
  RETURN jsonb_build_object('state','committed','receipt',receipt);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.save_legacy183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_legacy183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;

-- Recompute from the original input and the records visible at posting.
-- Trigger dispatch also checks the child rows so an anonymous source, an
-- extra partition or a later journal line cannot impersonate this workflow.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_legacy183(tenant uuid,ref uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
 d crest.legacy_settlements; o crest_private.operations; e crest.financial_events; g crest.atomic_finance_groups;
 input jsonb; review jsonb; receipt jsonb; zone text; money jsonb; proof jsonb; line jsonb;
 lot uuid; ar uuid; movement uuid; journal uuid; creates_lot boolean; uses_lot boolean;
BEGIN
 SELECT * INTO d FROM crest.legacy_settlements x WHERE (x.business_id,x.id)=(tenant,ref);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_SOURCE_REQUIRED'; END IF;
 SELECT * INTO STRICT o FROM crest_private.operations x WHERE (x.business_id,x.operation_id)=(tenant,d.operation_id);
 SELECT c.time_zone INTO STRICT zone FROM crest.opening_cutovers c WHERE (c.business_id,c.id)=(tenant,d.cutover_id);
 input:=d.request->'input';
 review:=crest_private.legacy_plan183(tenant,d.created_by,o.recovery_epoch,zone,input,d.created_at);
 receipt:=crest_private.legacy_receipt183(d);
 IF d.review IS DISTINCT FROM review OR d.source_sha256<>crest_private.legacy_digest183(d)
  OR d.request IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',tenant,'id',ref,
    'mode','post','input',input,'approvedBy',d.created_by,'reviewSha256',review->>'sha256')
  OR (d.kind,d.effective_on::text,d.cents::text,d.customer_id::text,d.cutover_id::text,
        d.root_id::text,d.part::text,d.target_id::text,d.first_cent::text,d.last_cent::text)
    IS DISTINCT FROM (input->>'kind',input->>'effectiveOn',input->>'cents',review->>'customerId',review->>'cutoverId',
        coalesce(review->>'rootId',ref::text),review->>'part',review->>'targetId',review->>'firstCent',review->>'lastCent')
  OR (o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.created_by,o.origin,o.result,o.payload_hash)
    IS DISTINCT FROM ('finance.legacy.post','committed',1,1,d.created_by,d.created_by,'manual',receipt,
      crest_private.clearing_hash177(jsonb_build_array('finance.legacy.post',1,tenant,d.created_by,o.recovery_epoch,d.request)))
  OR (SELECT count(*) FROM crest_private.audit_events a WHERE
     (a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)
       =(tenant,d.operation_id,d.created_by,d.created_by,'legacy_settlements',ref,1,
         CASE WHEN d.kind='register' THEN 'record' ELSE 'post' END,input->>'reason','manual')
     AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_PROOF_REQUIRED'; END IF;

 creates_lot:=d.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery');
 uses_lot:=d.kind IN ('payout','fund_failure','credit_reversal','tip_restoration');
 IF creates_lot IS DISTINCT FROM EXISTS(SELECT FROM crest.customer_fund_lots x WHERE (x.business_id,x.id)=(tenant,ref))
  OR uses_lot IS DISTINCT FROM EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.id)=(tenant,ref))
  OR (d.kind='charge_failure') IS DISTINCT FROM EXISTS(SELECT FROM crest.receivable_items x WHERE (x.business_id,x.id)=(tenant,ref))
  OR (d.kind='register') IS DISTINCT FROM EXISTS(SELECT FROM crest.funding_origins x WHERE (x.business_id,x.id)=(tenant,ref))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_KIND_REQUIRED'; END IF;
 IF d.kind='register' THEN
  IF EXISTS(SELECT FROM crest.atomic_finance_groups x WHERE (x.business_id,x.operation_id)=(tenant,d.operation_id))
   OR EXISTS(SELECT FROM crest.financial_events x WHERE (x.business_id,x.id)=(tenant,ref))
   OR NOT EXISTS(SELECT FROM crest.funding_origins x
      WHERE (x.business_id,x.id,x.customer_id,x.currency,x.cents)=(tenant,ref,d.customer_id,'USD',d.cents)
       AND num_nonnulls(x.payment_id,x.opening_root_id,x.opening_cutover_id)=0)
   OR EXISTS(WITH expected AS (
       SELECT idx,(x->>'firstCent')::bigint,(x->>'lastCent')::bigint FROM jsonb_array_elements(review->'schedule') WITH ORDINALITY a(x,idx)
      ), actual AS (
       SELECT x.position,x.first_cent,x.last_cent FROM crest.funding_partitions x WHERE (x.business_id,x.origin_id)=(tenant,ref)
      ) (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_PARTITIONS_REQUIRED'; END IF;
  RETURN;
 END IF;

 SELECT * INTO STRICT e FROM crest.financial_events x WHERE (x.business_id,x.id)=(tenant,d.event_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups x WHERE (x.business_id,x.id)=(tenant,e.group_id);
 IF (e.event_sequence,e.template,e.template_version,e.time_zone,e.effective_on,e.period_id::text,e.period_generation::text)
    IS DISTINCT FROM (1,review->>'template',1,zone,d.effective_on,review->>'periodId',review->>'generation')
  OR d.created_at>g.created_at OR g.created_at>e.posted_at
  OR (g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM (d.operation_id,d.created_by,o.recovery_epoch)
  OR (SELECT count(*) FROM crest.financial_events x WHERE (x.business_id,x.group_id)=(tenant,g.id))<>1
  OR EXISTS(SELECT FROM jsonb_each(to_jsonb(e)) z WHERE right(z.key,3)='_id' AND z.value<>'null'
             AND z.key NOT IN ('business_id','period_id','group_id'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_EVENT_REQUIRED'; END IF;

 IF d.kind IN ('charge_failure','charge_recovery') THEN
  ar:=coalesce(d.target_id,ref);
  SELECT x INTO STRICT line FROM jsonb_array_elements(review->'lines') x WHERE x->>'purpose'='legacy_ar';
  IF NOT EXISTS(SELECT FROM crest.receivable_items x WHERE
    (x.business_id,x.id,x.customer_id,x.account_id,x.due_on)=(tenant,ar,d.customer_id,(line->>'accountId')::uuid,(review->>'dueOn')::date)
    AND x.invoice_id IS NULL AND x.opening_origin_id IS NULL AND (ar<>ref OR x.original_cents=d.cents))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_AR_REQUIRED';END IF;
 ELSIF creates_lot OR uses_lot THEN
  lot:=CASE WHEN creates_lot THEN ref ELSE d.target_id END;
  SELECT x INTO STRICT line FROM jsonb_array_elements(review->'lines') x WHERE x->>'purpose'='legacy_funds';
  IF NOT EXISTS(SELECT FROM crest.customer_fund_lots x WHERE
     (x.business_id,x.id,x.customer_id,x.origin_id,x.parent_partition_id,x.account_id,x.mapping_id)=
     (tenant,lot,d.customer_id,d.root_id,(review->>'partitionId')::uuid,(line->>'accountId')::uuid,(line->>'mappingId')::uuid)
     AND (NOT creates_lot OR x.original_cents=d.cents)
     AND num_nonnulls(x.unapplication_id,x.receipt_event_id,x.receipt_tip_event_id,x.collection_failure_recredit_event_id,
       x.collection_failure_settlement_component_id,x.opening_cutover_id,x.opening_item_id,x.opening_refundable_cents,
       x.opening_refund_evidence,x.clearing_decision_id)=0)
    OR (uses_lot AND NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE
       (x.business_id,x.id,x.fund_lot_id,x.first_cent,x.last_cent)=(tenant,ref,lot,d.first_cent,d.last_cent)
       AND num_nonnulls(x.fund_application_id,x.tip_realization_id,x.service_refund_id,x.excess_return_id,
         x.collection_failure_component_id,x.clearing_decision_id)=0))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_FUNDS_REQUIRED';END IF;
 END IF;

 money:=review->'money';
 IF money<>'null'::jsonb THEN
  proof:=input->'money';
  SELECT m.id INTO STRICT movement FROM crest.money_movements m
   JOIN crest.external_money_evidence x ON (x.business_id,x.id)=(m.business_id,m.evidence_id)
   WHERE (m.business_id,m.event_id,m.account_id,m.signed_cents)=
    (tenant,ref,(money->>'accountId')::uuid,(money->>'signedCents')::bigint)
    AND (x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,
      x.confirmed_on,x.signed_cents,x.currency)=
      (money->>'providerNamespace',m.account_id,proof->>'idNamespace',proof->>'externalId',proof->>'rawReference',
       'exact_case_v1',d.effective_on,m.signed_cents,'USD')
    AND num_nonnulls(m.business_transfer_leg_id,m.opening_transfer_settlement_id,m.money_account_fee_id,
      m.unclassified_money_item_id,x.zero_net_receipt_payment_id)=0;
 END IF;
 IF input->>'feeCents'<>'0' AND NOT EXISTS(SELECT FROM crest.fee_components c WHERE
    (c.business_id,c.id,c.event_id,c.created_by,c.cents::text,c.mode,c.id_namespace,c.external_id,c.evidence_reference,c.evidence_sha256)
     =(tenant,ref,ref,d.created_by,input->>'feeCents','embedded',input#>>'{feeIdentity,namespace}',input#>>'{feeIdentity,id}',
       input#>>'{feeIdentity,evidence,reference}',input#>>'{feeIdentity,evidence,sha256}'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_FEE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.money_movements x WHERE (x.business_id,x.event_id)=(tenant,ref) AND x.id IS DISTINCT FROM movement)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_MOVEMENT_REQUIRED'; END IF;
 SELECT j.id INTO STRICT journal FROM crest.journal_entries j
   WHERE (j.business_id,j.event_id)=(tenant,ref) AND j.entry_sequence=1;
 IF EXISTS(SELECT FROM crest.journal_entries x WHERE (x.business_id,x.event_id)=(tenant,ref) AND x.id<>journal)
   OR EXISTS(WITH expected AS (
     SELECT (x->>'accountId')::uuid,(x->>'mappingId')::uuid,x->>'purpose',(x->>'debitCents')::bigint,(x->>'creditCents')::bigint,
       CASE WHEN x->>'purpose'='legacy_money' THEN movement END,
       CASE WHEN x->>'purpose'='legacy_ar' THEN ar END,CASE WHEN x->>'purpose'='legacy_funds' THEN lot END
     FROM jsonb_array_elements(review->'lines') x
    ), actual AS (
     SELECT x.account_id,x.fixed_mapping_id,x.purpose,x.debit_cents,x.credit_cents,x.money_movement_id,x.receivable_id,x.fund_lot_id
      FROM crest.journal_lines x WHERE (x.business_id,x.entry_id)=(tenant,journal)
    ) (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_JOURNAL_REQUIRED'; END IF;
END $sql$;
CREATE FUNCTION crest_private.check_legacy183() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
BEGIN
 PERFORM crest_private.verify_legacy183(NEW.business_id,NEW.id);
 RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.verify_legacy183(uuid,uuid),crest_private.check_legacy183() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_legacy183() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER legacy_proof183 AFTER INSERT ON crest.legacy_settlements
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_legacy183();
CREATE CONSTRAINT TRIGGER legacy_range183 AFTER INSERT ON crest.fund_lot_range_consumptions
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
 WHEN (num_nonnulls(NEW.fund_application_id,NEW.tip_realization_id,NEW.service_refund_id,NEW.excess_return_id,
   NEW.collection_failure_component_id,NEW.clearing_decision_id)=0)
 EXECUTE FUNCTION crest_private.check_legacy183();
RESET ROLE;

-- Search only the signed-in owner's business. Lists omit evidence and bank
-- details. A single selected record carries its complete original snapshot.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.legacy_capacity183(d crest.legacy_settlements,selected date)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE
 result jsonb:='[]';piece record;available nummultirange;remaining numeric;capacity numeric;debt bigint;paid numeric;
BEGIN
 FOR piece IN
   SELECT x.idx::integer AS part,x.p->>'status' AS state FROM jsonb_array_elements(
    CASE WHEN d.kind='register' THEN d.request#>'{input,detail,parts}' ELSE '[]'::jsonb END) WITH ORDINALITY x(p,idx)
   UNION ALL SELECT d.part,'settled' WHERE d.kind<>'register'
 LOOP
   available:=CASE WHEN piece.state<>'settled' THEN '{}'::nummultirange
       WHEN d.kind='register' THEN crest_private.legacy_open183(d.business_id,d.root_id,piece.part,'infinity')
       ELSE crest_private.legacy_remaining183(d,'infinity') END;
   SELECT coalesce(sum(upper(r)-lower(r)),0) INTO remaining FROM unnest(available) r;
   SELECT upper(r)-lower(r) INTO capacity FROM unnest(available) r ORDER BY lower(r) LIMIT 1;
   IF d.kind='charge_failure' THEN
     debt:=crest_private.legacy_debt183(d.business_id,d.id,selected,'infinity',false);
     paid:=greatest(0,remaining-crest_private.legacy_debt183(d.business_id,d.id,selected,'infinity',true));
   END IF;
   result:=result||jsonb_build_array(jsonb_build_object('part',piece.part::text,'remainingCents',remaining::text,
     'nextCents',coalesce(capacity,0)::text,'collectableCents',debt::text,'alreadyPaidCents',paid::text));
 END LOOP;
 RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.legacy_capacity183(crest.legacy_settlements,date) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_legacy183(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
 auth jsonb; section text:=request->>'section'; page jsonb;today date; saved crest_private.operations; selected date;
 cutover crest.opening_cutovers; d crest.legacy_settlements; root crest.legacy_settlements; name text;
 search_term text;skip integer;
 keys constant text[]:=ARRAY['section','effectiveOn','filter','offset'];
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='LEGACY_OWNER_REQUIRED'; END IF;
 IF request IS NULL OR jsonb_typeof(request)<>'object' OR octet_length(request::text)>65536 OR section IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_QUERY_REQUIRED'; END IF;
 today:=(statement_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
 IF section='preview' AND request-ARRAY['section','input']='{}'::jsonb THEN
   RETURN crest_private.legacy_plan183(business,actor,epoch,auth->>'timezone',request->'input');
 ELSIF section='lookup' AND request-ARRAY['section','operationId','id','recoveryEpoch']='{}'::jsonb
   AND crest_private.unclassified_uuid(request->'operationId') AND crest_private.unclassified_uuid(request->'id')
   AND crest_private.unclassified_uuid(request->'recoveryEpoch') THEN
   SELECT * INTO saved FROM crest_private.operations o
      WHERE (o.business_id,o.operation_id,o.actor_id)=(business,(request->>'operationId')::uuid,actor);
   IF NOT FOUND THEN
     RETURN jsonb_build_object('state',CASE WHEN request->>'recoveryEpoch'=epoch::text THEN 'absent' ELSE 'restored' END);
   END IF;
   IF saved.command_type NOT IN ('finance.legacy.post','finance.legacy.retire') OR saved.state<>'committed'
     OR (saved.result->>'id',saved.result->>'recoveryEpoch') IS DISTINCT FROM (request->>'id',request->>'recoveryEpoch')
   THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
   RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 SELECT * INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=business AND c.time_zone=auth->>'timezone';
 IF section='entry' AND request-ARRAY['section','id','effectiveOn']='{}'::jsonb
      AND crest_private.unclassified_uuid(request->'id') AND crest_private.book_date181(request->'effectiveOn') THEN
   selected:=(request->>'effectiveOn')::date;
   SELECT * INTO d FROM crest.legacy_settlements x WHERE (x.business_id,x.id)=(business,($10->>'id')::uuid);
   IF d.id IS NULL OR selected>today OR selected<cutover.cutover_on THEN
     RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_SOURCE_REQUIRED';
   END IF;
   SELECT * INTO STRICT root FROM crest.legacy_settlements x WHERE (x.business_id,x.id)=(business,d.root_id);
   SELECT c.display_name INTO STRICT name FROM crest.customers c WHERE (c.business_id,c.id)=(business,d.customer_id);
   RETURN jsonb_build_object('businessId',business,'businessOn',today,'recoveryEpoch',epoch,'request',request,
     'customer',name,'receipt',crest_private.legacy_receipt183(d),
     'original',CASE WHEN d.id<>root.id THEN crest_private.legacy_receipt183(root) END,
     'capacity',crest_private.legacy_capacity183(d,selected));
 END IF;
 IF (request?&keys AND request-keys='{}'::jsonb AND section IN ('history','customers','channels')
    AND jsonb_typeof(request->'filter')='string' AND char_length(request->>'filter')<=200
    AND request->>'filter'!~'[[:cntrl:]]' AND crest_private.book_date181(request->'effectiveOn')
    AND jsonb_typeof(request->'offset')='number' AND request->>'offset'~'^(0|[1-9][0-9]{0,8})$') IS NOT TRUE
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_QUERY_REQUIRED'; END IF;
 selected:=(request->>'effectiveOn')::date;skip:=(request->>'offset')::integer;search_term:=lower(request->>'filter');
 IF selected>today OR skip%25<>0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_QUERY_REQUIRED';END IF;
 IF section='history' THEN
   WITH matches AS MATERIALIZED(
     SELECT x.id,x.created_at,c.display_name FROM crest.legacy_settlements x
     JOIN crest.customers c ON (c.business_id,c.id)=(x.business_id,x.customer_id)
     WHERE x.business_id=business AND (search_term='' OR strpos(lower(concat_ws(' ',c.display_name,x.id,x.root_id,x.customer_id,
       x.request#>>'{input,caseReference}',x.request#>>'{input,detail,receipt}',x.request#>>'{input,detail,source}',
       x.review->>'invoice',replace(x.kind,'_',' '))),search_term)>0 OR
       (x.kind='register' AND EXISTS(SELECT FROM jsonb_array_elements(x.request#>'{input,detail,parts}') p
          WHERE strpos(lower(p->>'invoice'),search_term)>0)))
   ), slice AS (SELECT * FROM matches ORDER BY created_at DESC,id OFFSET skip LIMIT 25)
   SELECT jsonb_build_object('total',(SELECT count(*) FROM matches),'rows',coalesce(jsonb_agg(jsonb_build_object(
     'id',x.id,'rootId',x.root_id,'customerId',x.customer_id,'label',s.display_name,'kind',x.kind,
     'effectiveOn',x.effective_on,'cents',x.cents::text,'reference',x.request#>'{input,caseReference}',
     'source',coalesce(x.request#>'{input,detail,receipt}',x.review->'invoice'))
     ORDER BY x.created_at DESC,x.id),'[]')) INTO page FROM slice s JOIN crest.legacy_settlements x ON (x.business_id,x.id)=(business,s.id);
 ELSIF section='customers' THEN
   WITH matches AS MATERIALIZED(
     SELECT c.id,c.display_name,c.archived_at IS NOT NULL AS archived FROM crest.customers c
      WHERE c.business_id=business AND strpos(lower(concat_ws(' ',c.display_name,c.id)),search_term)>0
   ), slice AS (SELECT * FROM matches ORDER BY lower(display_name),id OFFSET skip LIMIT 25)
   SELECT jsonb_build_object('total',(SELECT count(*) FROM matches),'rows',coalesce(jsonb_agg(
     jsonb_build_object('id',s.id,'label',s.display_name,'archived',s.archived) ORDER BY lower(s.display_name),s.id),'[]'))
    INTO page FROM slice s;
 ELSE
   page:=crest_private.book_directory181(business,section,selected,search_term,skip);
 END IF;
 RETURN page||jsonb_build_object('businessId',business,'businessOn',today,'recoveryEpoch',epoch,'request',request,
   'cutoverId',cutover.id,'cutoverOn',cutover.cutover_on);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.read_legacy183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_legacy183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.verify_direct_receipt_rows()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF NEW.payment_id IS NULL AND NEW.opening_root_id IS NULL AND NEW.opening_cutover_id IS NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF NEW.payment_id IS NULL AND NEW.opening_root_id IS NULL AND NEW.opening_cutover_id IS NULL THEN
   IF NEW.customer_id IS NOT NULL THEN PERFORM crest_private.verify_legacy183(NEW.business_id,NEW.id);RETURN NULL;END IF;$edit177$);
  anchor := $edit177$ELSIF TG_TABLE_NAME='funding_partitions' THEN
  IF EXISTS(SELECT FROM crest.funding_origins f WHERE(f.business_id,f.id)=(NEW.business_id,NEW.origin_id) AND f.payment_id IS NULL AND f.opening_root_id IS NULL AND f.opening_cutover_id IS NULL) THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ELSIF TG_TABLE_NAME='funding_partitions' THEN
  IF EXISTS(SELECT FROM crest.funding_origins f WHERE(f.business_id,f.id)=(NEW.business_id,NEW.origin_id) AND f.payment_id IS NULL AND f.opening_root_id IS NULL AND f.opening_cutover_id IS NULL) THEN
   IF EXISTS(SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.id,s.kind)=(NEW.business_id,NEW.origin_id,'register'))
    THEN PERFORM crest_private.verify_legacy183(NEW.business_id,NEW.origin_id);RETURN NULL;END IF;$edit177$);
  anchor := $edit177$IF TG_TABLE_NAME='external_money_evidence' THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF TG_TABLE_NAME='external_money_evidence' THEN
  IF EXISTS(SELECT FROM crest.legacy_settlements s WHERE s.business_id=NEW.business_id AND s.kind='register'
      AND lower(s.request#>>'{input,detail,receipt}')=lower(NEW.external_id)
      AND lower(s.request#>>'{input,detail,source}') IN (lower(NEW.provider_namespace),lower(NEW.id_namespace)))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_RECEIPT_OVERLAP'; END IF;$edit177$);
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
  target constant regprocedure := 'crest_private.verify_finance_posting_rows()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF TG_TABLE_NAME='receivable_items' THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF TG_TABLE_NAME='receivable_items' THEN
  IF NEW.invoice_id IS NULL AND NEW.opening_origin_id IS NULL THEN PERFORM crest_private.verify_legacy183(NEW.business_id,NEW.id);RETURN NULL;END IF;$edit177$);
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
  target constant regprocedure := 'crest_private.verify_fictional_unapplication_row()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF TG_TABLE_NAME='customer_fund_lots' THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF TG_TABLE_NAME='customer_fund_lots' THEN
  IF num_nonnulls(NEW.unapplication_id,NEW.receipt_event_id,NEW.receipt_tip_event_id,
    NEW.collection_failure_recredit_event_id,NEW.collection_failure_settlement_component_id,
    NEW.opening_cutover_id,NEW.clearing_decision_id)=0 THEN PERFORM crest_private.verify_legacy183(NEW.business_id,NEW.id);RETURN NULL;END IF;$edit177$);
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
  target constant regprocedure := 'crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$BEGIN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$BEGIN
 IF EXISTS(SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id)=($1,$2))
 THEN PERFORM crest_private.verify_legacy183($1,$2);RETURN;END IF;$edit177$);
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
  target constant regprocedure := 'crest_private.customer_fund_lot_origin(crest.customer_fund_lots)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$(l.business_id,l.clearing_decision_id,l.customer_id,'customer_payment','classify',l.original_cents);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(l.business_id,l.clearing_decision_id,l.customer_id,'customer_payment','classify',l.original_cents)
  UNION ALL
  SELECT s.event_id,s.first_cent,s.last_cent FROM crest.legacy_settlements s
   WHERE (s.business_id,s.id,s.root_id,s.customer_id,s.cents)=(l.business_id,l.id,l.origin_id,l.customer_id,l.original_cents)
    AND s.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery');$edit177$);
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
  target constant regprocedure := 'crest_private.receivable_origin(crest.receivable_items)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$AND p.receivable_id=r.id AND p.account_id=r.account_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND p.receivable_id=r.id AND p.account_id=r.account_id
 UNION ALL
 SELECT s.event_id,s.effective_on,'legacy_collection_failure'::text,NULL::text,NULL::uuid,s.cutover_id,s.review->>'invoice'
 FROM crest.legacy_settlements s
 WHERE (s.business_id,s.id,s.customer_id,s.kind,s.cents)=(r.business_id,r.id,r.customer_id,'charge_failure',r.original_cents)
  AND r.invoice_id IS NULL AND r.opening_origin_id IS NULL$edit177$);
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
  target constant regprocedure := 'crest_private.receivable_posted_deltas(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$GROUP BY e.id,g.id;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$GROUP BY e.id,g.id
 UNION ALL
 SELECT e.effective_on,g.commit_sequence,e.event_sequence,-s.cents::numeric FROM crest.legacy_settlements s
 JOIN crest.financial_events e ON (e.business_id,e.id)=(s.business_id,s.event_id)
 JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE (s.business_id,s.target_id,s.kind)=(requested_business,requested_receivable,'charge_recovery');$edit177$);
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
  target constant regprocedure := 'crest_private.unclassified_report_context176(uuid,date,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$AND ((l.clearing_decision_id IS NOT NULL AND EXISTS($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND ((e.id=l.id AND EXISTS(SELECT FROM crest.legacy_settlements s
       WHERE (s.business_id,s.event_id)=(l.business_id,l.id)))
      OR (l.clearing_decision_id IS NOT NULL AND EXISTS($edit177$);
  anchor := $edit177$AND ((a.clearing_decision_id IS NOT NULL AND EXISTS($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND ((applied.id=a.id AND EXISTS(SELECT FROM crest.legacy_settlements s
       WHERE (s.business_id,s.event_id)=(a.business_id,a.id)))
      OR (a.clearing_decision_id IS NOT NULL AND EXISTS($edit177$);
  anchor := $edit177$AND p->>'purpose'='book_tax'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND p->>'purpose'='book_tax'
    GROUP BY 1
    UNION ALL
    SELECT (p->>'accountId')::uuid,sum((p->>'creditCents')::numeric-(p->>'debitCents')::numeric)
    FROM crest.legacy_settlements b CROSS JOIN LATERAL jsonb_array_elements(b.review->'lines') p
    WHERE b.business_id=requested_business AND b.effective_on<=through_on AND p->>'purpose'='legacy_tax'$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_customer_funds_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$AND ((l.clearing_decision_id IS NOT NULL AND EXISTS($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND ((e.id=l.id AND EXISTS(SELECT FROM crest.legacy_settlements s
       WHERE (s.business_id,s.event_id)=(l.business_id,l.id)))
      OR (l.clearing_decision_id IS NOT NULL AND EXISTS($edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_receivable_aging_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$issue.source_kind='opening'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$issue.source_kind<>'invoice'$edit177$);
  anchor := $edit177$'schemaVersion',CASE WHEN EXISTS(SELECT FROM outstanding$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'schemaVersion',CASE WHEN EXISTS(
      SELECT FROM outstanding WHERE invoice_id IS NULL AND opening_origin_id IS NULL) THEN 3
      WHEN EXISTS(SELECT FROM outstanding$edit177$);
  anchor := $edit177$FROM outstanding WHERE opening_origin_id IS NOT NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$FROM outstanding WHERE cutover_id IS NOT NULL$edit177$);
  anchor := $edit177$CASE WHEN p.opening_origin_id IS NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN p.opening_origin_id IS NULL AND p.cutover_id IS NOT NULL THEN jsonb_build_object('failure',jsonb_build_object(
         'originId',p.id,'cutoverId',p.cutover_id,'reference',p.legacy_reference,'openedOn',to_char(p.opened_on,'YYYY-MM-DD')))
       WHEN p.opening_origin_id IS NULL THEN$edit177$);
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
  target constant regprocedure := 'crest_commands.read_direct_fictional_receipt_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$CASE WHEN x.opening IS NOT NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN x.failure IS NOT NULL THEN jsonb_build_object('failure',x.failure)
    WHEN x.opening IS NOT NULL THEN$edit177$);
  anchor := $edit177$END AS opening,r.original_cents+$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$END AS opening,
   CASE WHEN i.source_kind='legacy_collection_failure' THEN jsonb_build_object('originId',i.event_id,'cutoverId',i.cutover_id,
    'legacyReference',i.legacy_reference,'openedOn',to_char(i.effective_on,'YYYY-MM-DD')) END AS failure,r.original_cents+$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_receivable_funds_application_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF source_ar.source_kind='opening' THEN origin:=$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF source_ar.source_kind='legacy_collection_failure' THEN origin:=jsonb_build_object(
    'kind','legacy_collection_failure','originId',source_ar.event_id,'cutoverId',source_ar.cutover_id,
    'reference',source_ar.legacy_reference,'effectiveOn',to_char(source_ar.effective_on,'YYYY-MM-DD'));
 ELSIF source_ar.source_kind='opening' THEN origin:=$edit177$);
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
  target constant regprocedure := 'crest_private.owner_charges180(uuid,text,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$AND r.opening_origin_id IS NOT NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND r.opening_origin_id IS NOT NULL
 UNION ALL
 SELECT 'legacy_collection_failure',s.id,NULL,s.customer_id,NULL,s.effective_on,r.due_on,s.cents,r.id,
   s.id=r.id AND s.cents=r.original_cents AND r.invoice_id IS NULL AND r.opening_origin_id IS NULL
 FROM crest.legacy_settlements s JOIN crest.receivable_items r
    ON (r.business_id,r.id,r.customer_id)=(s.business_id,s.id,s.customer_id)
 WHERE $2='customer' AND s.business_id=tenant AND s.customer_id=target AND s.kind='charge_failure'$edit177$);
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
  target constant regprocedure := 'crest_private.owner_charge_events180(uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHEN e.collection_failure_settlement_id IS NOT NULL THEN 'settled'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHEN e.collection_failure_settlement_id IS NOT NULL OR EXISTS(
         SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id,s.kind)=(tenant,e.id,'charge_recovery'))
         THEN 'settled'$edit177$);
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
  target constant regprocedure := 'crest_private.fictional_journal_body_v21(uuid,date,uuid,uuid,integer,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$CASE WHEN book.id IS NOT NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN legacy.id IS NOT NULL THEN 'legacy_settlement' WHEN book.id IS NOT NULL$edit177$);
  anchor := $edit177$coalesce(book.id,line.clearing_decision_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce(legacy.id,book.id,line.clearing_decision_id$edit177$);
  anchor := $edit177$LEFT JOIN crest.book_adjustments book$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$LEFT JOIN crest.legacy_settlements legacy ON(legacy.business_id,legacy.event_id)=(event.business_id,event.id)
  LEFT JOIN crest.book_adjustments book$edit177$);
  anchor := $edit177$('book_adjustment',book.id)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$('legacy_settlement',legacy.id),('funding_origin',legacy.root_id),
    ('funding_partition',(legacy.review->>'partitionId')::uuid),('legacy_target',legacy.target_id),
    ('book_adjustment',book.id)$edit177$);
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
  target constant regprocedure := 'crest_private.fictional_fund_application_receipt(crest.customer_fund_applications,crest.customer_fund_lots,crest.financial_events,crest.receivable_items)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$AND r.opening_origin_id IS NULL AND l.clearing_decision_id IS NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND r.invoice_id IS NOT NULL AND l.clearing_decision_id IS NULL AND NOT EXISTS(
   SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id)=(l.business_id,l.id)) THEN$edit177$);
  anchor := $edit177$IF l.clearing_decision_id IS NOT NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF stock.event_id=l.id AND EXISTS(SELECT FROM crest.legacy_settlements s WHERE
    (s.business_id,s.event_id)=(l.business_id,l.id)) THEN
   fund_source:=jsonb_build_object('kind','legacy_settlement','eventId',stock.event_id);
 ELSIF l.clearing_decision_id IS NOT NULL THEN$edit177$);
  anchor := $edit177$IF charge.source_kind='opening' THEN receivable_source:=$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF charge.source_kind='legacy_collection_failure' THEN receivable_source:=jsonb_build_object(
    'kind','legacy_collection_failure','originId',charge.event_id,'cutoverId',charge.cutover_id,
    'reference',charge.legacy_reference,'effectiveOn',to_char(charge.effective_on,'YYYY-MM-DD'));
 ELSIF charge.source_kind='opening' THEN receivable_source:=$edit177$);
  anchor := $edit177$CASE WHEN l.clearing_decision_id IS NULL THEN 5 ELSE 6 END$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN charge.source_kind='legacy_collection_failure' OR fund_source->>'kind'='legacy_settlement'
    THEN 7 WHEN l.clearing_decision_id IS NULL THEN 5 ELSE 6 END$edit177$);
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
  target constant regprocedure := 'crest_private.verify_fictional_fund_application(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$held.template IN('P03','P05')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$held.template IN('P03','P05') OR EXISTS(
       SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id,s.id)=(l.business_id,held.id,l.id)
         AND s.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery'))$edit177$);
  anchor := $edit177$issued.template NOT IN('P01','P02','P27')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(issued.template NOT IN('P01','P02','P27') AND NOT EXISTS(
       SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id,s.id,s.kind)=(r.business_id,issued.id,r.id,'charge_failure')))$edit177$);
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
  target constant regprocedure := 'crest_private.verify_fictional_tip_realization(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$held.template NOT IN ('P03','P05','P11','P27','P35')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(held.template NOT IN ('P03','P05','P11','P27','P35') AND NOT EXISTS(
       SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id,s.id)=(l.business_id,held.id,l.id)
         AND s.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery')))$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_period_close_cost_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$body jsonb;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$body jsonb;proof jsonb;detailed uuid[];cutover date;$edit177$);
  anchor := $edit177$ WITH expense_roots AS MATERIALIZED (
  SELECT DISTINCT r.expense_id FROM crest.expense_revisions r WHERE r.business_id=business AND ((r.payload->>'paidOn')::date<=period.through_on OR EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=business AND p.expense_id=r.expense_id AND p.incurred_on<=period.through_on))
 ),bill_roots AS MATERIALIZED ($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$
 IF EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=business
         AND p.paid_on<=period.through_on OFFSET 127) THEN
  SELECT min(p.starts_on) INTO cutover FROM crest.accounting_periods p WHERE p.business_id=business AND p.opening_boundary;
  IF cutover IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_OPENING_REQUIRED'; END IF;
  -- Active work, moved drafts, boundary errors, cancellation references and
-- repeated files stay individually inspectable. A completed expense can
-- be folded into the proof only if the posted revision is still its head.
-- Compare against all documents, even later ones. This may retain more
-- detail, but a new cross-document match must invalidate an earlier review.
WITH possible AS MATERIALIZED (
 SELECT r.expense_id,max(r.revision) AS latest, count(*) AS revisions,
   bool_or((r.payload->>'paidOn')::date<=period.through_on) AS in_range
 FROM crest.expense_revisions r WHERE r.business_id=business GROUP BY r.expense_id
), files AS MATERIALIZED (
 SELECT r.expense_id,r.candidate#>>'{source,sha256}' AS sha
 FROM crest.expense_receipt_revisions r
 WHERE r.business_id=business AND r.candidate IS NOT NULL
), duplicated AS (
 SELECT sha FROM files GROUP BY sha HAVING count(DISTINCT expense_id)>1
 UNION SELECT o.file_sha256 FROM crest.supplier_bill_originals o WHERE o.business_id=business
), required AS (
 SELECT f.expense_id FROM files f JOIN duplicated d USING(sha)
 UNION
 SELECT (o.result->>'retainedExpenseId')::uuid FROM crest_private.operations o
 WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel'
   AND o.state='committed' AND o.result->>'retainedExpenseId' IS NOT NULL
), classified AS MATERIALIZED (
 SELECT a.expense_id,
   (p.expense_revision=a.latest AND a.latest=a.revisions AND p.paid_on BETWEEN cutover AND period.through_on
     AND d.expense_id IS NULL) IS TRUE AS complete
 FROM possible a LEFT JOIN crest.posted_expenses p ON (p.business_id,p.expense_id)=(business,a.expense_id)
 LEFT JOIN required d ON d.expense_id=a.expense_id
 WHERE a.in_range OR p.incurred_on<=period.through_on
), revisions AS (
 SELECT r.expense_id,
  encode(sha256(convert_to(jsonb_agg(jsonb_build_object('businessId',r.business_id,'expenseId',r.expense_id,'revision',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'payload',r.payload) ORDER BY r.revision)::text,'UTF8')),'hex') AS revision_digest
 FROM crest.expense_revisions r JOIN classified c ON r.expense_id=c.expense_id AND c.complete
 WHERE r.business_id=business GROUP BY r.expense_id
), receipts AS (
 SELECT r.expense_id,
   encode(sha256(convert_to(jsonb_agg(jsonb_build_object('receiptVersion',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'reservation',r.reservation,'candidate',r.candidate) ORDER BY r.receipt_id,r.revision)::text,'UTF8')),'hex') AS receipt_digest
 FROM crest.expense_receipt_revisions r JOIN classified c ON r.expense_id=c.expense_id AND c.complete
 WHERE r.business_id=business GROUP BY r.expense_id
), fingerprints AS (
    SELECT p.expense_id, p.expense_id::text||':'||v.revision_digest||':'||
      encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex')||':'||
      coalesce(r.receipt_digest,encode(sha256(convert_to('[]','UTF8')),'hex')) AS fingerprint
    FROM crest.posted_expenses p JOIN revisions v USING(expense_id) LEFT JOIN receipts r USING(expense_id)
    WHERE p.business_id=business
  ), numbered AS (
    SELECT row_number() OVER (ORDER BY expense_id) AS n, fingerprint
    FROM fingerprints
  ), pages AS (
    SELECT (n-1)/1024 AS page_number, count(*) AS items,
      encode(sha256(convert_to(string_agg(fingerprint,E'\n' ORDER BY n),'UTF8')),'hex') AS digest
    FROM numbered GROUP BY 1
  )
  SELECT ARRAY(SELECT expense_id FROM classified WHERE NOT complete ORDER BY expense_id LIMIT 10001),
    CASE WHEN count(*)>0 THEN jsonb_build_object(
    'profile','crest.period-close-posted-costs.v1',
    'count',coalesce(sum(items),0)::text,
    'sha256',encode(sha256(convert_to(coalesce(string_agg(digest,E'\n' ORDER BY page_number),''),'UTF8')),'hex')
  ) END INTO detailed,proof FROM pages;

 ELSE
  SELECT ARRAY(
    SELECT r.expense_id FROM crest.expense_revisions r WHERE r.business_id=business AND (r.payload->>'paidOn')::date<=period.through_on
    UNION SELECT p.expense_id FROM crest.posted_expenses p WHERE p.business_id=business AND p.incurred_on<=period.through_on
    ORDER BY expense_id LIMIT 10001
  ) INTO detailed;
 END IF;
 IF cardinality(detailed)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COST_CAPACITY_REQUIRED';END IF;
 WITH expense_roots AS MATERIALIZED (
  SELECT unnest(detailed) AS expense_id
 ),bill_roots AS MATERIALIZED ($edit177$);
  anchor := $edit177$ RETURN body||jsonb_build_object('sourceSha256'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ IF proof IS NOT NULL THEN body:=body||jsonb_build_object('postedCostProof',proof,'proofFrom',cutover); END IF;
 RETURN body||jsonb_build_object('sourceSha256'$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF (receipt->>'cutoverOn')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF (inventory?'postedCostProof' AND inventory->>'proofFrom' IS DISTINCT FROM receipt->>'cutoverOn') OR (receipt->>'cutoverOn')$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$ PERFORM crest_private.verify_owner_report_sources(business,as_of);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ -- The verified context already checks every expense, owner movement and journal.$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_private.unclassified_report_context176(business,as_of,period.time_zone)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN ($11->>'asOf')::date=as_of THEN $11->'report' ELSE crest_private.unclassified_report_context176(business,as_of,period.time_zone) END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_period_close_balance_controls_v6(', 'CREATE FUNCTION crest_private.close_balances183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_balances183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_balances183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_period_close_physical_counts_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'balances' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_period_close_physical_counts_v167(', 'CREATE FUNCTION crest_private.close_physicalcounts183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_physicalcounts183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_physicalcounts183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_period_close_balance_reviews_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'balances' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v167(', 'CREATE FUNCTION crest_private.close_balancereviews183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_balancereviews183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_balancereviews183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'costs' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_close_cost_reviews(', 'CREATE FUNCTION crest_private.close_costreviews183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_costreviews183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_costreviews183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'costs' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_period_close_cost_duplicates(', 'CREATE FUNCTION crest_private.close_costduplicates183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_costduplicates183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_costduplicates183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'costs' END)$new$);
  anchor:=$old$crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'costDuplicates' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_period_close_cost_duplicate_groups(', 'CREATE FUNCTION crest_private.close_costgroups183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_costgroups183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_costgroups183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_close_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_cost_duplicate_groups($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_cost_duplicate_groups($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'costGroups' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_close_duplicate_reviews(', 'CREATE FUNCTION crest_private.close_duplicatereviews183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_duplicatereviews183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_duplicatereviews183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'costs' END)$new$);
  anchor:=$old$crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'costDuplicates' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_period_close_document_duplicates(', 'CREATE FUNCTION crest_private.close_documentduplicates183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_documentduplicates183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_documentduplicates183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_period_close_document_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_document_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_document_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'documentDuplicates' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_period_close_document_duplicate_groups(', 'CREATE FUNCTION crest_private.close_documentgroups183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_documentgroups183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_documentgroups183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


DO $share$
DECLARE target constant regprocedure := 'crest_commands.read_fictional_close_document_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
  anchor:=$old$crest_commands.read_fictional_period_close_document_duplicate_groups($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$(CASE WHEN $11 IS NULL THEN crest_commands.read_fictional_period_close_document_duplicate_groups($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ELSE $11->'documentGroups' END)$new$);
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION crest_commands.read_fictional_close_document_duplicate_reviews(', 'CREATE FUNCTION crest_private.close_documentreviews183('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN crest_private.close_documentreviews183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION crest_private.close_documentreviews183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;


CREATE FUNCTION crest_commands.read_period_close_batch183(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,
 valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on SET TimeZone='UTC' SET DateStyle='ISO,YMD'
AS $batch$
DECLARE auth jsonb; period crest.accounting_periods; generation bigint; as_of date; bundle jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';
 END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';
 END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l
 WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 as_of:=least((clock_timestamp() AT TIME ZONE period.time_zone)::date,period.through_on);
 IF as_of<period.starts_on THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_NOT_STARTED';END IF;
 bundle:=jsonb_build_object('asOf',as_of,'report',crest_commands.read_fictional_trial_balance_v16($1,$2,$3,$4,$5,$6,$7,$8,as_of));
 bundle:=bundle||jsonb_build_object('workflow',crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('reconciliations',crest_commands.read_fictional_period_close_reconciliation_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('balances',crest_private.close_balances183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('physicalCounts',crest_private.close_physicalcounts183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('balanceReviews',crest_private.close_balancereviews183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('outstanding',crest_commands.read_fictional_period_close_outstanding_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('workDisclosures',crest_commands.read_fictional_period_close_work_disclosures($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('costs',crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('costReviews',crest_private.close_costreviews183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('costDuplicates',crest_private.close_costduplicates183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('costGroups',crest_private.close_costgroups183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('duplicateReviews',crest_private.close_duplicatereviews183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('documentDuplicates',crest_private.close_documentduplicates183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('documentGroups',crest_private.close_documentgroups183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('documentReviews',crest_private.close_documentreviews183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,bundle));
 bundle:=bundle||jsonb_build_object('ownership',crest_commands.read_fictional_period_close_owner_ownership_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('custodyReviews',crest_commands.read_fictional_period_close_custody_reviews_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('ownerMatching',crest_commands.read_fictional_period_close_owner_matching($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('taxClassifications',crest_commands.read_fictional_period_close_tax_classifications($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 bundle:=bundle||jsonb_build_object('suspense',crest_commands.read_fictional_period_close_suspense_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
 IF (bundle#>>'{balances,asOfOn}')::date IS DISTINCT FROM as_of THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_DAY_CHANGED';
 END IF;
 IF auth IS DISTINCT FROM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8) THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';
 END IF;
 RETURN jsonb_build_object('components',bundle-ARRAY['asOf','report','costGroups','documentGroups'],'trialBalance',bundle->'report');
END $batch$;
REVOKE ALL ON FUNCTION crest_commands.read_period_close_batch183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_period_close_batch183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;

RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$posted_events jsonb;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$posted_events jsonb; batch jsonb;$edit177$);
  anchor := $edit177$ components:=components||jsonb_build_object('workflow',crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));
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
 components:=components||jsonb_build_object('suspense',crest_commands.read_fictional_period_close_suspense_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10));$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ batch:=crest_commands.read_period_close_batch183($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 components:=batch->'components';$edit177$);
  anchor := $edit177$ SELECT coalesce(jsonb_agg(jsonb_build_object('eventId',e.id,'effectiveOn',e.effective_on,'sourceSha256',encode(sha256(convert_to(jsonb_build_array(to_jsonb(e)||coalesce((SELECT jsonb_build_object('bookSourceSha256',b.source_sha256)
        FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)),'{}'::jsonb),
  coalesce((SELECT jsonb_agg(to_jsonb(j) ORDER BY j.id) FROM crest.journal_entries j WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb),
  coalesce((SELECT jsonb_agg(CASE WHEN l.clearing_decision_id IS NULL
     THEN to_jsonb(l)-'clearing_decision_id' ELSE to_jsonb(l) END ORDER BY l.id) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb))::text,'UTF8')),'hex')) ORDER BY e.effective_on,e.id),'[]'::jsonb) INTO posted_events
 FROM(SELECT * FROM crest.financial_events WHERE business_id=business AND effective_on<=period.through_on ORDER BY effective_on,id LIMIT 10001)e;
 IF jsonb_array_length(posted_events)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_SOURCE_CAPACITY_REQUIRED';END IF;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$
 IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=business AND effective_on<=period.through_on OFFSET 10000) THEN
  WITH fingerprints AS (
    SELECT e.effective_on, e.id,
      e.effective_on::text||':'||e.id::text||':'||encode(sha256(convert_to(jsonb_build_array(to_jsonb(e)||coalesce((SELECT jsonb_build_object('legacySourceSha256',s.source_sha256)
        FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id)=(e.business_id,e.id)),'{}'::jsonb)
        ||coalesce((SELECT jsonb_build_object('bookSourceSha256',b.source_sha256)
        FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)),'{}'::jsonb),
  coalesce((SELECT jsonb_agg(to_jsonb(j) ORDER BY j.id) FROM crest.journal_entries j WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb),
  coalesce((SELECT jsonb_agg(CASE WHEN l.clearing_decision_id IS NULL
     THEN to_jsonb(l)-'clearing_decision_id' ELSE to_jsonb(l) END ORDER BY l.id) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb))::text,'UTF8')),'hex') AS fingerprint
    FROM crest.financial_events e
    WHERE e.business_id=business AND e.effective_on<=period.through_on
  ), numbered AS (
    SELECT row_number() OVER (ORDER BY effective_on,id) AS n, fingerprint
    FROM fingerprints
  ), pages AS (
    SELECT (n-1)/1024 AS page_number, count(*) AS items,
      encode(sha256(convert_to(string_agg(fingerprint,E'\n' ORDER BY n),'UTF8')),'hex') AS digest
    FROM numbered GROUP BY 1
  )
  SELECT jsonb_build_object(
    'profile','crest.period-close-posted-events.v1',
    'count',coalesce(sum(items),0)::text,
    'sha256',encode(sha256(convert_to(coalesce(string_agg(digest,E'\n' ORDER BY page_number),''),'UTF8')),'hex')
  ) INTO posted_events FROM pages;
 ELSE
 SELECT coalesce(jsonb_agg(jsonb_build_object('eventId',e.id,'effectiveOn',e.effective_on,'sourceSha256',encode(sha256(convert_to(jsonb_build_array(to_jsonb(e)||coalesce((SELECT jsonb_build_object('legacySourceSha256',s.source_sha256)
        FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id)=(e.business_id,e.id)),'{}'::jsonb)
        ||coalesce((SELECT jsonb_build_object('bookSourceSha256',b.source_sha256)
        FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)),'{}'::jsonb),
  coalesce((SELECT jsonb_agg(to_jsonb(j) ORDER BY j.id) FROM crest.journal_entries j WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb),
  coalesce((SELECT jsonb_agg(CASE WHEN l.clearing_decision_id IS NULL
     THEN to_jsonb(l)-'clearing_decision_id' ELSE to_jsonb(l) END ORDER BY l.id) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb))::text,'UTF8')),'hex')) ORDER BY e.effective_on,e.id),'[]'::jsonb) INTO posted_events
 FROM(SELECT * FROM crest.financial_events WHERE business_id=business AND effective_on<=period.through_on ORDER BY effective_on,id LIMIT 10001)e;
 END IF;$edit177$);
  anchor := $edit177$report:=crest_commands.read_fictional_trial_balance_v16($1,$2,$3,$4,$5,$6,$7,$8,period.through_on);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$report:=batch->'trialBalance';$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs
  DROP CONSTRAINT export_jobs_profile_schema_check,
  ADD CONSTRAINT export_jobs_profile_schema_check CHECK(
   (profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR
   (profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181,182,183)));
ALTER TABLE crest_private.export_job_snapshots
  DROP CONSTRAINT export_job_snapshots_source_schema_version_check,
  DROP CONSTRAINT export_job_snapshots_request_text_check,
  DROP CONSTRAINT export_job_snapshots_total_bytes_check,
  DROP CONSTRAINT export_job_snapshots_volume_index,
  ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181,182,183)),
  ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(
    octet_length(request_text) BETWEEN 1 AND CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181,182,183) THEN 33554432 ELSE 1048576 END),
  ADD CONSTRAINT export_job_snapshots_total_bytes_check CHECK(
    total_bytes BETWEEN 2 AND CASE WHEN source_schema_version IN(178,179,180,181,182,183) THEN 8589934592 ELSE 67108864 END),
  ADD CONSTRAINT export_job_snapshots_volume_index CHECK(
    CASE WHEN source_schema_version IN(178,179,180,181,182,183)
       THEN volume_parts IS NOT NULL AND jsonb_typeof(volume_parts)='array' AND jsonb_array_length(volume_parts)=file_count
       ELSE volume_parts IS NULL END);
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.request_current_source_export_v26_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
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
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',183)::text,'UTF8')),'hex');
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
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,183,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','183'::jsonb),'job',after_state,'auditEventId',event);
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
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v26_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v26_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;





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
  anchor := $edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb,'182'::jsonb)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb,'182'::jsonb,'183'::jsonb)$edit177$);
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
  anchor := $edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb,'182'::jsonb)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb,'182'::jsonb,'183'::jsonb)$edit177$);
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
  anchor := $edit177$177,178,179,180,181,182)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>3*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181,182,183)$edit177$);
  anchor := $edit177$j.source_schema_version IN(178,179,180,181,182)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181,182,183)$edit177$);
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
  anchor := $edit177$j.source_schema_version IN(178,179,180,181,182)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181,182,183)$edit177$);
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
  anchor := $edit177$j.source_schema_version IN(178,179,180,181,182)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181,182,183)$edit177$);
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
  anchor := $edit177$j.source_schema_version NOT IN(178,179,180,181,182)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version NOT IN(178,179,180,181,182,183)$edit177$);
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
  anchor := $edit177$177,178,179,180,181,182)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181,182,183)$edit177$);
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
  anchor := $edit177$177,178,179,180,181,182)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181,182,183)$edit177$);
  anchor := $edit177$coalesce(context->'header'->>'sourceSchemaVersion','') NOT IN('180','181','182')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce(context->'header'->>'sourceSchemaVersion','') NOT IN('180','181','182','183')$edit177$);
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
  anchor := $edit177$[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"],["20270603185600","checked_reports"],["20270604185600","field_service"],["20270604185700","reviewed_books"],["20270604185800","physical_money"]]]$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"],["20270603185600","checked_reports"],["20270604185600","field_service"],["20270604185700","reviewed_books"],["20270604185800","physical_money"],["20270604185900","settlement_close"]]]$edit177$);
  anchor := $edit177$ORDER BY version LIMIT 183) bounded_history$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ORDER BY version LIMIT 184) bounded_history$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE; SET LOCAL ROLE crest_schema_owner;

GRANT SELECT ON crest.legacy_settlements TO crest_backup_reader;
CREATE POLICY settlement_backup ON crest.legacy_settlements FOR SELECT TO crest_backup_reader USING(true);
GRANT SELECT (id,business_id,operation_id,created_by,created_at,customer_id,cutover_id,root_id,part,target_id,event_id,kind,effective_on,cents,first_cent,last_cent,request,review,source_sha256) ON crest.legacy_settlements TO crest_business_source_owner;
CREATE POLICY settlement_export_scope ON crest.legacy_settlements FOR SELECT TO crest_business_source_owner
 USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);

RESET ROLE;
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
('crest.legacy_settlements',ARRAY['id','business_id','operation_id','created_by','created_at','customer_id','cutover_id','root_id','part','target_id','event_id','kind','effective_on','cents','first_cent','last_cent','request','review','source_sha256'],'business_id'),$edit177$);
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
  anchor := $edit177$'crest.business.rows/physical-v32'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/settlement-v33'$edit177$);
  anchor := $edit177$d.source_name=ANY(ARRAY[$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$d.source_name=ANY(ARRAY['crest.legacy_settlements',$edit177$);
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
  anchor := $edit177$'crest.business.rows/physical-v32'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/settlement-v33'$edit177$);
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
  anchor := $edit177$'crest.business.rows/physical-v32'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/settlement-v33'$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $settlement_export$
DECLARE d record; relation regclass; found_count integer:=0;
BEGIN
 IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>244
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SETTLEMENT_EXPORT_SCOPE_REQUIRED'; END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified() WHERE source_name IN ('crest.legacy_settlements')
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
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SETTLEMENT_EXPORT_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
  found_count:=found_count+1;
 END LOOP;
 IF found_count<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SETTLEMENT_EXPORT_SCOPE_REQUIRED'; END IF;
END $settlement_export$;
RESET ROLE;
