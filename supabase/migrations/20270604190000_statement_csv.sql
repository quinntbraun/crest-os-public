RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"},{"version":"20270604185700","name":"reviewed_books"},{"version":"20270604185800","name":"physical_money"},{"version":"20270604185900","name":"settlement_close"}]$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='STATEMENT_CSV_PREDECESSOR_REQUIRED'; END IF;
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
  IF observed.routine_count<>2320 OR observed.sha256<>'9b786e1d18eb894c51e30b3c76334f996a28c62ab541af261901fd515b4e4124'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='STATEMENT_CSV_ROUTINES_REQUIRED'; END IF;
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
  anchor := $edit177$ORDER BY version LIMIT 184$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ORDER BY version LIMIT 185$edit177$);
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
  anchor := $edit177$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"},{"version":"20270604185700","name":"reviewed_books"},{"version":"20270604185800","name":"physical_money"},{"version":"20270604185900","name":"settlement_close"}]$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"},{"version":"20270604185700","name":"reviewed_books"},{"version":"20270604185800","name":"physical_money"},{"version":"20270604185900","name":"settlement_close"},{"version":"20270604190000","name":"statement_csv"}]$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- Explicit file interpretation for nonposting bank and wallet evidence.
-- The matched account, operation and original statement are never inferred from a free-text provider label.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.statement_csv_batches (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL,
 account_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 provider text COLLATE "C" NOT NULL CHECK(provider ~ '^[a-z][a-z0-9._-]{0,47}$'),
 mapping jsonb NOT NULL CHECK(jsonb_typeof(mapping)='object' AND octet_length(mapping::text)<=2048),
 review_sha256 text NOT NULL CHECK(review_sha256 ~ '^[0-9a-f]{64}$'),
 content_sha256 text NOT NULL CHECK(content_sha256 ~ '^[0-9a-f]{64}$'),
 UNIQUE(business_id,id,account_id,provider),
 UNIQUE(business_id,operation_id),
 FOREIGN KEY (business_id,id) REFERENCES crest.statement_imports(business_id,id),
 FOREIGN KEY (business_id,operation_id) REFERENCES crest_private.operations(business_id,operation_id)
);
CREATE TABLE crest.statement_csv_entries (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL,
 statement_id uuid NOT NULL,
 account_id uuid NOT NULL,
 source_row integer NOT NULL CHECK(source_row BETWEEN 2 AND 251),
 provider text COLLATE "C" NOT NULL,
 external_id text COLLATE "C" CHECK(external_id ~ '^[A-Za-z0-9][A-Za-z0-9._:/+-]{0,95}$' AND external_id !~ '[0-9]{13,19}'),
 entry_state text NOT NULL CHECK(entry_state IN ('booked','pending','reversed','metadata')),
 statement_on date NOT NULL CHECK(statement_on BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
 signed_cents bigint NOT NULL CHECK((entry_state='metadata')=(signed_cents=0)),
 repeat_of integer CHECK(repeat_of>=2 AND repeat_of<source_row),
 decision text NOT NULL CHECK(decision IN ('new','excluded','alias','distinct')),
 prior_statement_id uuid,
 prior_id uuid,
 UNIQUE(business_id,statement_id,source_row),
 FOREIGN KEY (business_id,statement_id,account_id,provider) REFERENCES crest.statement_csv_batches(business_id,id,account_id,provider),
 FOREIGN KEY (business_id,statement_id,repeat_of) REFERENCES crest.statement_csv_entries(business_id,statement_id,source_row),
 FOREIGN KEY (business_id,prior_statement_id,prior_id) REFERENCES crest.statement_import_rows(business_id,statement_id,id),
 CHECK((decision='excluded')=(repeat_of IS NOT NULL OR entry_state IN ('pending','metadata'))),
 CHECK((decision='alias')=(prior_id IS NOT NULL) AND (prior_id IS NULL)=(prior_statement_id IS NULL) AND prior_statement_id IS DISTINCT FROM statement_id)
);
CREATE UNIQUE INDEX statement_csv_external184 ON crest.statement_csv_entries(business_id,account_id,provider,external_id)
 WHERE external_id IS NOT NULL AND decision IN ('new','distinct');
CREATE UNIQUE INDEX statement_csv_once184 ON crest.statement_csv_entries(business_id,statement_id,prior_statement_id,prior_id)
 WHERE prior_id IS NOT NULL;
CREATE INDEX statement_csv_alias184 ON crest.statement_csv_entries(business_id,account_id,provider,external_id) WHERE decision<>'excluded' AND external_id IS NOT NULL;
CREATE INDEX statement_csv_dates184 ON crest.statement_import_rows(business_id,statement_on,signed_cents,statement_id);
DO $scope$
DECLARE relation text;
BEGIN
 FOREACH relation IN ARRAY ARRAY['statement_csv_batches','statement_csv_entries']
 LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
  EXECUTE format('REVOKE ALL ON crest.%I FROM PUBLIC',relation);
  EXECUTE format('CREATE TRIGGER csv_immutable BEFORE DELETE OR UPDATE OR TRUNCATE ON crest.%I
    FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation);
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);
  EXECUTE format($policy$CREATE POLICY csv_read ON crest.%I FOR SELECT TO crest_finance_account_owner
    USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid)$policy$,relation);
  EXECUTE format('CREATE POLICY csv_integrity ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
  EXECUTE format($policy$CREATE POLICY csv_append ON crest.%I FOR INSERT TO crest_finance_account_owner
   WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
    SELECT FROM crest.statement_imports s JOIN crest_private.operations o
     ON o.business_id=s.business_id AND o.operation_id=s.operation_id AND o.actor_id=s.created_by
    WHERE s.business_id=%I.business_id AND s.id=%I.%I AND s.account_id=%I.account_id
     AND o.command_type='finance.statement.stage' AND o.state='pending'
     AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
     AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid))$policy$,
     relation,relation,relation,CASE WHEN relation='statement_csv_batches' THEN 'id' ELSE 'statement_id' END,relation);
 END LOOP;
END $scope$;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

-- A mapped CSV has its own envelope. The existing statement command still owns
-- the lock, operation reference, file uniqueness, totals and normal ledger rows.
CREATE FUNCTION crest_private.normalize_statement_csv184(input jsonb) RETURNS jsonb
 LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $normalize$
DECLARE m jsonb:=input->'mapping'; entries jsonb:=input->'entries'; current_row jsonb; earlier jsonb;
 column_count integer; column_number integer; columns_used integer[]:='{}'; label text; states text[]:='{}';
 pos integer:=1; f text; seen_ids uuid[]:='{}'; seen_refs text[]:='{}'; booked_rows jsonb:='[]';
BEGIN
 IF jsonb_typeof(input) IS DISTINCT FROM 'object' OR NOT input ?& ARRAY['provider','mapping','entries']
   OR input-ARRAY['provider','mapping','entries']<>'{}'::jsonb OR jsonb_typeof(input->'provider')<>'string'
   OR input->>'provider' !~ '^[a-z][a-z0-9._-]{0,47}$' OR jsonb_typeof(entries)<>'array'
   OR jsonb_array_length(entries) NOT BETWEEN 1 AND 250 OR octet_length(input::text)>104857
   OR jsonb_typeof(m)<>'object' OR NOT m ?& ARRAY['version','columns','date','order','mode','amount','credit','external','status','booked','pending','reversed','metadata']
   OR m-ARRAY['version','columns','date','order','mode','amount','credit','external','status','booked','pending','reversed','metadata']<>'{}'::jsonb
   OR m->'version'<>'1'::jsonb OR jsonb_typeof(m->'columns')<>'number' OR m->>'columns' !~ '^[1-9][0-9]{0,2}$'
   OR m->>'order' IS NULL OR m->>'order' NOT IN ('iso','mdy','dmy')
   OR m->>'mode' IS NULL OR m->>'mode' NOT IN ('signed','inverted','separate')
   OR (m->>'mode'='separate')<>(m->>'credit' IS NOT NULL) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED';
 END IF;
 column_count:=(m->>'columns')::integer;
 FOREACH f IN ARRAY ARRAY['date','amount','credit','external','status'] LOOP
  IF m->>f IS NULL AND f NOT IN ('date','amount') THEN CONTINUE; END IF;
  column_number:=(m->>f)::integer;
  IF jsonb_typeof(m->f)<>'number' OR column_count>100 OR column_number NOT BETWEEN 1 AND column_count
    OR column_number=ANY(columns_used) OR column_number::text<>m->>f THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  columns_used:=array_append(columns_used,column_number);
 END LOOP;
 FOREACH f IN ARRAY ARRAY['booked','pending','reversed','metadata'] LOOP
  label:=m->>f;
  IF m->>'status' IS NULL THEN
   IF label IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  ELSIF label IS NOT NULL THEN
   IF jsonb_typeof(m->f)<>'string' OR label !~ '^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,39}$' OR btrim(label)<>label OR label=ANY(states)
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
   states:=array_append(states,label);
  ELSIF f='booked' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
 END LOOP;
 FOR current_row IN SELECT value FROM jsonb_array_elements(entries) LOOP
  pos:=pos+1;
  IF jsonb_typeof(current_row)<>'object' OR NOT current_row ?& ARRAY['id','statementOn','signedCents','state','externalId','repeatOf']
    OR current_row-ARRAY['id','statementOn','signedCents','state','externalId','repeatOf']<>'{}'::jsonb
    OR jsonb_typeof(current_row->'id')<>'string' OR current_row->>'id' !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
    OR (current_row->>'id')::uuid=ANY(seen_ids)
    OR jsonb_typeof(current_row->'statementOn')<>'string' OR current_row->>'statementOn' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    OR (current_row->>'statementOn')::date NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'
    OR jsonb_typeof(current_row->'signedCents')<>'string' OR current_row->>'signedCents' !~ '^(0|-?[1-9][0-9]{0,18})$'
    OR (current_row->>'signedCents')::bigint::text<>current_row->>'signedCents'
    OR current_row->>'state' IS NULL OR current_row->>'state' NOT IN ('booked','pending','reversed','metadata')
    OR (current_row->>'state'='metadata')<>(current_row->>'signedCents'='0')
    OR (current_row->>'state'<>'booked' AND m->>(current_row->>'state') IS NULL)
    OR (current_row->>'externalId' IS NOT NULL AND (m->>'external' IS NULL OR jsonb_typeof(current_row->'externalId')<>'string'
      OR current_row->>'externalId' !~ '^[A-Za-z0-9][A-Za-z0-9._:/+-]{0,95}$' OR current_row->>'externalId' ~ '[0-9]{13,19}'))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  seen_ids:=array_append(seen_ids,(current_row->>'id')::uuid);
  IF current_row->>'repeatOf' IS NOT NULL THEN
   earlier:=entries->((current_row->>'repeatOf')::integer-2);
   IF jsonb_typeof(current_row->'repeatOf')<>'number' OR current_row->>'repeatOf' !~ '^[1-9][0-9]{0,2}$'
    OR (current_row->>'repeatOf')::integer NOT BETWEEN 2 AND pos-1 OR earlier->>'repeatOf' IS NOT NULL
    OR earlier-ARRAY['id','repeatOf'] IS DISTINCT FROM current_row-ARRAY['id','repeatOf']
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  ELSIF current_row->>'state' IN ('booked','reversed') THEN
   IF current_row->>'externalId' IS NOT NULL THEN
    IF current_row->>'externalId'=ANY(seen_refs) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
    seen_refs:=array_append(seen_refs,current_row->>'externalId');
   END IF;
   booked_rows:=booked_rows||jsonb_build_array(current_row-ARRAY['externalId','state','repeatOf']);
  END IF;
 END LOOP;
 RETURN booked_rows;
EXCEPTION WHEN data_exception THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED';
END $normalize$;
REVOKE ALL ON FUNCTION crest_private.normalize_statement_csv184(jsonb) FROM PUBLIC;

-- Exact references take precedence. The same amount and day are a prompt for
-- review only. A prior alias supplies its original target, never a new chain.
CREATE FUNCTION crest_private.compare_statement_csv184(b uuid, a uuid, channel uuid, file_hash text, input jsonb)
 RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $compare$
DECLARE matches jsonb; retained uuid; result jsonb;
BEGIN
 SELECT id INTO retained FROM crest.statement_imports WHERE business_id=b AND account_id=a AND file_sha256=file_hash;
 WITH rows AS MATERIALIZED (
   SELECT (ord+1)::integer AS record, val->>'externalId' AS external_id,val->>'state' AS entry_state,
          (val->>'statementOn')::date AS statement_on,(val->>'signedCents')::bigint AS cents
   FROM jsonb_array_elements(input->'entries') WITH ORDINALITY AS t(val,ord)
   WHERE val->>'repeatOf' IS NULL AND val->>'state' IN ('booked','reversed')
 ), exact_ids AS MATERIALIZED (
   SELECT DISTINCT ON (r.record) r.record,coalesce(e.prior_statement_id,e.statement_id) AS statement_id,
    coalesce(e.prior_id,e.id) AS id,CASE WHEN e.prior_id IS NULL THEN e.source_row END AS source_row,
    CASE WHEN (e.statement_on,e.signed_cents,e.entry_state)=(r.statement_on,r.cents,r.entry_state)
      THEN 'same' ELSE 'conflict' END AS kind
   FROM rows r JOIN crest.statement_csv_entries e ON
    (e.business_id,e.account_id,e.provider,e.external_id)=(b,a,input->>'provider',r.external_id)
    AND e.decision<>'excluded'
   ORDER BY r.record, e.prior_id IS NOT NULL,e.statement_id,e.id
 ), candidates AS (
   SELECT record,kind,statement_id,id,source_row FROM exact_ids
   UNION ALL
   SELECT r.record,'check',sr.statement_id,sr.id,e.source_row
   FROM rows r JOIN crest.statement_import_rows sr ON
    (sr.business_id,sr.statement_on,sr.signed_cents)=(b,r.statement_on,r.cents)
   JOIN crest.statement_imports s ON (s.business_id,s.id,s.account_id)=(b,sr.statement_id,a)
   LEFT JOIN crest.statement_csv_entries e ON (e.business_id,e.statement_id,e.id)=(b,s.id,sr.id)
   WHERE NOT EXISTS(SELECT FROM exact_ids z WHERE z.record=r.record)
    AND (e.id IS NULL OR (e.decision<>'alias' AND e.entry_state=r.entry_state
      AND (e.external_id IS NULL OR r.external_id IS NULL OR e.provider<>input->>'provider')))
 ), ranked AS (
   SELECT *,row_number() OVER(PARTITION BY record ORDER BY statement_id,id) AS ordinal FROM candidates
 ), per_record AS (
   SELECT record,kind,count(*) AS total,
    jsonb_agg(jsonb_build_object('statementId',statement_id,'id',id,'sourceRow',source_row)
      ORDER BY ordinal) FILTER(WHERE ordinal<=20) AS options
   FROM ranked GROUP BY record,kind
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('record',record,'kind',kind,'total',total,'options',options) ORDER BY record),'[]'::jsonb)
 INTO matches FROM per_record;
 result:=jsonb_build_object('schemaVersion',1,'businessId',b,'channelId',channel,'accountId',a,
   'retainedStatementId',retained,'matches',matches);
 RETURN result||jsonb_build_object('reviewSha256',encode(sha256(convert_to(jsonb_build_array(file_hash,input,result)::text,'UTF8')),'hex'));
END $compare$;
REVOKE ALL ON FUNCTION crest_private.compare_statement_csv184(uuid,uuid,uuid,text,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.review_statement_csv184(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,file_hash text,input jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE account uuid; result jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true);
 PERFORM crest_private.normalize_statement_csv184(input);
 IF file_hash IS NULL OR file_hash !~ '^[0-9a-f]{64}$' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
 SELECT account_id INTO account FROM crest.money_channel_versions
 WHERE business_id=requested_business AND channel_id=requested_channel AND active AND kind IN('bank','wallet')
 AND ownership_scope='dedicated_business' AND ownership_evidence IS NOT NULL ORDER BY version DESC LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_IMPORT_DEDICATED_CHANNEL_REQUIRED'; END IF;
 result:=crest_private.compare_statement_csv184(requested_business,account,requested_channel,file_hash,input);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $review$;
REVOKE ALL ON FUNCTION crest_commands.review_statement_csv184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.review_statement_csv184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb) TO crest_finance_preview;

-- Called after the normal finance lock is held, before the stage writes rows.
CREATE FUNCTION crest_private.verify_statement_csv184(b uuid, a uuid, channel uuid, file_hash text, csv jsonb)
 RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp AS $verify$
DECLARE current_review jsonb; item jsonb; choice jsonb; i integer:=0; seen uuid[]:='{}';
BEGIN
 current_review:=crest_private.compare_statement_csv184(b,a,channel,file_hash,csv->'input');
 IF current_review->>'reviewSha256' IS DISTINCT FROM csv->>'reviewSha256' OR current_review->>'retainedStatementId' IS NOT NULL
  OR jsonb_typeof(csv->'links') IS DISTINCT FROM 'array' OR jsonb_array_length(csv->'links')<>jsonb_array_length(current_review->'matches')
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_IMPORT_REVIEW_CHANGED'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(current_review->'matches') LOOP
  choice:=csv->'links'->i;
  IF jsonb_typeof(choice)<>'object' OR NOT choice ?& ARRAY['record','id','statementId']
    OR choice-ARRAY['record','id','statementId']<>'{}'::jsonb OR choice->'record'<>item->'record'
    OR item->>'kind'='conflict' OR (item->>'total')::integer>20
    OR (choice->>'id' IS NULL AND (choice->>'statementId' IS NOT NULL OR item->>'kind'<>'check'))
    OR (choice->>'id' IS NOT NULL AND (
      (choice->>'id')::uuid=ANY(seen)
      OR NOT EXISTS(SELECT FROM jsonb_array_elements(item->'options') opt
        WHERE opt-'sourceRow'=choice-'record')))
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_IMPORT_REVIEW_CHANGED'; END IF;
  IF choice->>'id' IS NOT NULL THEN seen:=array_append(seen,(choice->>'id')::uuid); END IF;
  i:=i+1;
 END LOOP;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_statement_csv184(uuid,uuid,uuid,text,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_private.retain_statement_csv184(saved crest.statement_imports,csv jsonb)
 RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $retain$
DECLARE input jsonb:=csv->'input';
BEGIN
 INSERT INTO crest.statement_csv_batches(id,business_id,account_id,operation_id,provider,mapping,review_sha256,content_sha256)
 VALUES(saved.id,saved.business_id,saved.account_id,saved.operation_id,input->>'provider',input->'mapping',
   csv->>'reviewSha256',encode(sha256(convert_to(csv::text,'UTF8')),'hex'));
 INSERT INTO crest.statement_csv_entries(id,business_id,statement_id,account_id,source_row,provider,external_id,
   entry_state,statement_on,signed_cents,repeat_of,decision,prior_statement_id,prior_id)
 SELECT (entry->>'id')::uuid,saved.business_id,saved.id,saved.account_id,ord+1,input->>'provider',entry->>'externalId',
   entry->>'state',(entry->>'statementOn')::date,(entry->>'signedCents')::bigint,(entry->>'repeatOf')::integer,
   CASE WHEN entry->>'state' IN ('pending','metadata') OR entry->>'repeatOf' IS NOT NULL THEN 'excluded'
        WHEN choice->>'id' IS NOT NULL THEN 'alias' WHEN choice IS NOT NULL THEN 'distinct' ELSE 'new' END,
   (choice->>'statementId')::uuid,(choice->>'id')::uuid
 FROM jsonb_array_elements(input->'entries') WITH ORDINALITY AS r(entry,ord)
 LEFT JOIN jsonb_array_elements(csv->'links') AS l(choice) ON (choice->>'record')::integer=ord+1;
END $retain$;
REVOKE ALL ON FUNCTION crest_private.retain_statement_csv184(crest.statement_imports,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_statement_csv184(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
 SET datestyle='ISO,YMD' AS $read$
DECLARE batch crest.statement_csv_batches; csv jsonb; file_hash text;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true);
 SELECT * INTO batch FROM crest.statement_csv_batches WHERE business_id=requested_business AND id=requested_statement;
 IF FOUND THEN
  SELECT file_sha256 INTO STRICT file_hash FROM crest.statement_imports
   WHERE business_id=requested_business AND id=requested_statement AND account_id=batch.account_id AND operation_id=batch.operation_id;
  SELECT jsonb_build_object('input',jsonb_build_object('provider',batch.provider,'mapping',batch.mapping,
    'entries',jsonb_agg(jsonb_build_object('id',id,'statementOn',statement_on,'signedCents',signed_cents::text,'state',entry_state,
     'externalId',external_id,'repeatOf',repeat_of) ORDER BY source_row)),
    'links',coalesce(jsonb_agg(jsonb_build_object('record',source_row,'id',prior_id,'statementId',prior_statement_id)
       ORDER BY source_row) FILTER(WHERE decision IN ('alias','distinct')),'[]'::jsonb),
    'reviewSha256',batch.review_sha256)
  INTO csv FROM crest.statement_csv_entries WHERE business_id=requested_business AND statement_id=requested_statement;
  IF encode(sha256(convert_to(csv::text,'UTF8')),'hex') IS DISTINCT FROM batch.content_sha256
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_IMPORT_ROW_PROOF_REQUIRED'; END IF;
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'statementId',requested_statement,
   'fileSha256',file_hash,'csv',csv);
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_statement_csv184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_statement_csv184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
RESET ROLE;

-- Never permit a late request after the owner has reviewed and closed an
-- absent operation. Race the exact original claim under the retirement lock.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY statement_close_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.statement.retire' AND state='pending' AND schema_version=1
  AND origin='manual' AND import_row_id IS NULL AND actor_id=created_by
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY statement_close_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.statement.retire' AND state='pending'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid)
 WITH CHECK(command_type='finance.statement.retire' AND state='committed'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY statement_close_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.statement.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY statement_close_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND action='retire' AND entity_version=1 AND origin='manual' AND reason IS NOT NULL
  AND import_row_id IS NULL AND actor_id=created_by AND EXISTS(SELECT FROM crest_private.operations o
   WHERE o.id=audit_events.entity_id AND o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id
   AND o.command_type='finance.statement.retire' AND o.state='pending'));
CREATE UNIQUE INDEX statement_reference184 ON crest_private.operations(business_id,(result->>'statementId'))
 WHERE command_type IN ('finance.statement.stage','finance.statement.retire') AND state='committed';
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.retire_statement_import184(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 requested_operation uuid,original_epoch uuid,requested_statement uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid; event_id uuid:=gen_random_uuid(); decision jsonb; digest text; prior_result jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF requested_operation IS NULL OR original_epoch IS NULL OR requested_statement IS NULL
   OR reason IS NULL OR NOT crest_private.business_transfer_text(to_jsonb(reason),1000)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',requested_business,'statementId',requested_statement,
  'operationId',requested_operation,'originalEpoch',original_epoch,'auditEventId',event_id,'reviewEpoch',review_epoch);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.statement.retire',expected_actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.statement.retire',1,review_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  prior_result:=crest_commands.lookup_fictional_statement_import($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);
  IF prior_result->>'state'='absent' THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  RETURN prior_result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,requested_business,requested_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision
 WHERE business_id=requested_business AND operation_id=requested_operation;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_IMPORT_HISTORY_PROOF_REQUIRED'; END IF;
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired');
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_statement_import184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.retire_statement_import184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_commands.lookup_fictional_statement_import(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$AND o.command_type='finance.statement.stage' AND o.state='committed';$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND o.command_type IN ('finance.statement.stage','finance.statement.retire') AND o.state='committed';$edit177$);
  anchor := $edit177$IF saved.recovery_epoch<>original_epoch$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF saved.command_type='finance.statement.retire' THEN
   IF (saved.result->>'originalEpoch',saved.result->>'statementId') IS DISTINCT FROM
    (original_epoch::text,original_statement::text) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
   RETURN jsonb_build_object('state','retired');
 END IF;
 IF saved.recovery_epoch<>original_epoch$edit177$);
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
  target constant regprocedure := 'crest_commands.stage_fictional_statement_import(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,date,bigint,bigint,text,text,text,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$DECLARE auth jsonb;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$DECLARE csv jsonb; auth jsonb;$edit177$);
  anchor := $edit177$IF requested_operation IS NULL OR requested_statement IS NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF jsonb_typeof(source_rows)='object' THEN
  csv:=source_rows;
  IF NOT csv ?& ARRAY['input','reviewSha256','links'] OR csv-ARRAY['input','reviewSha256','links']<>'{}'::jsonb
   OR jsonb_typeof(csv->'reviewSha256')<>'string' OR csv->>'reviewSha256' !~ '^[0-9a-f]{64}$'
   OR jsonb_typeof(csv->'links')<>'array' OR octet_length(csv::text)>139264 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  source_rows:=crest_private.normalize_statement_csv184(csv->'input');
 END IF;
 IF requested_operation IS NULL OR requested_statement IS NULL$edit177$);
  anchor := $edit177$INSERT INTO crest_private.operations($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF csv IS NOT NULL THEN
  payload_digest:=encode(sha256(convert_to(jsonb_build_array(payload_digest,csv)::text,'UTF8')),'hex');
 END IF;
 INSERT INTO crest_private.operations($edit177$);
  anchor := $edit177$INSERT INTO crest.statement_imports($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF csv IS NOT NULL THEN
  PERFORM crest_private.verify_statement_csv184(requested_business,channel.account_id,requested_channel,file_sha256,csv);
 END IF;
 INSERT INTO crest.statement_imports($edit177$);
  anchor := $edit177$receipt:=jsonb_build_object('schemaVersion',1$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF csv IS NOT NULL THEN PERFORM crest_private.retain_statement_csv184(saved,csv); END IF;
 receipt:=jsonb_build_object('schemaVersion',1$edit177$);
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
   (profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181,182,183,184)));
ALTER TABLE crest_private.export_job_snapshots
  DROP CONSTRAINT export_job_snapshots_source_schema_version_check,
  DROP CONSTRAINT export_job_snapshots_request_text_check,
  DROP CONSTRAINT export_job_snapshots_total_bytes_check,
  DROP CONSTRAINT export_job_snapshots_volume_index,
  ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181,182,183,184)),
  ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(
    octet_length(request_text) BETWEEN 1 AND CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181,182,183,184) THEN 33554432 ELSE 1048576 END),
  ADD CONSTRAINT export_job_snapshots_total_bytes_check CHECK(
    total_bytes BETWEEN 2 AND CASE WHEN source_schema_version IN(178,179,180,181,182,183,184) THEN 8589934592 ELSE 67108864 END),
  ADD CONSTRAINT export_job_snapshots_volume_index CHECK(
    CASE WHEN source_schema_version IN(178,179,180,181,182,183,184)
       THEN volume_parts IS NOT NULL AND jsonb_typeof(volume_parts)='array' AND jsonb_array_length(volume_parts)=file_count
       ELSE volume_parts IS NULL END);
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.request_current_source_export_v27_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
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
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',184)::text,'UTF8')),'hex');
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
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,184,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','184'::jsonb),'job',after_state,'auditEventId',event);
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
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v27_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v27_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;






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
  anchor := $edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb,'182'::jsonb,'183'::jsonb)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb,'182'::jsonb,'183'::jsonb,'184'::jsonb)$edit177$);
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
  anchor := $edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb,'182'::jsonb,'183'::jsonb)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb,'182'::jsonb,'183'::jsonb,'184'::jsonb)$edit177$);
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
  anchor := $edit177$177,178,179,180,181,182,183)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>3*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181,182,183,184)$edit177$);
  anchor := $edit177$j.source_schema_version IN(178,179,180,181,182,183)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181,182,183,184)$edit177$);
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
  anchor := $edit177$j.source_schema_version IN(178,179,180,181,182,183)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181,182,183,184)$edit177$);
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
  anchor := $edit177$j.source_schema_version IN(178,179,180,181,182,183)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181,182,183,184)$edit177$);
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
  anchor := $edit177$j.source_schema_version NOT IN(178,179,180,181,182,183)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version NOT IN(178,179,180,181,182,183,184)$edit177$);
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
  anchor := $edit177$177,178,179,180,181,182,183)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181,182,183,184)$edit177$);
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
  anchor := $edit177$177,178,179,180,181,182,183)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181,182,183,184)$edit177$);
  anchor := $edit177$coalesce(context->'header'->>'sourceSchemaVersion','') NOT IN('180','181','182','183')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce(context->'header'->>'sourceSchemaVersion','') NOT IN('180','181','182','183','184')$edit177$);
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
  anchor := $edit177$[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"],["20270603185600","checked_reports"],["20270604185600","field_service"],["20270604185700","reviewed_books"],["20270604185800","physical_money"],["20270604185900","settlement_close"]]]$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"],["20270603185600","checked_reports"],["20270604185600","field_service"],["20270604185700","reviewed_books"],["20270604185800","physical_money"],["20270604185900","settlement_close"],["20270604190000","statement_csv"]]]$edit177$);
  anchor := $edit177$ORDER BY version LIMIT 184) bounded_history$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ORDER BY version LIMIT 185) bounded_history$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE; SET LOCAL ROLE crest_schema_owner;

GRANT SELECT ON crest.statement_csv_batches TO crest_backup_reader;
CREATE POLICY csv_backup ON crest.statement_csv_batches FOR SELECT TO crest_backup_reader USING(true);
GRANT SELECT (id,business_id,account_id,operation_id,provider,mapping,review_sha256,content_sha256) ON crest.statement_csv_batches TO crest_business_source_owner;
CREATE POLICY csv_export_scope ON crest.statement_csv_batches FOR SELECT TO crest_business_source_owner
 USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);


GRANT SELECT ON crest.statement_csv_entries TO crest_backup_reader;
CREATE POLICY csv_backup ON crest.statement_csv_entries FOR SELECT TO crest_backup_reader USING(true);
GRANT SELECT (id,business_id,statement_id,account_id,source_row,provider,external_id,entry_state,statement_on,signed_cents,repeat_of,decision,prior_statement_id,prior_id) ON crest.statement_csv_entries TO crest_business_source_owner;
CREATE POLICY csv_export_scope ON crest.statement_csv_entries FOR SELECT TO crest_business_source_owner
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
('crest.statement_csv_batches',ARRAY['id','business_id','account_id','operation_id','provider','mapping','review_sha256','content_sha256'],'business_id'),
('crest.statement_csv_entries',ARRAY['id','business_id','statement_id','account_id','source_row','provider','external_id','entry_state','statement_on','signed_cents','repeat_of','decision','prior_statement_id','prior_id'],'business_id'),$edit177$);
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
  anchor := $edit177$'crest.business.rows/settlement-v33'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/csv-v34'$edit177$);
  anchor := $edit177$d.source_name=ANY(ARRAY[$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$d.source_name=ANY(ARRAY['crest.statement_csv_batches','crest.statement_csv_entries',$edit177$);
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
  anchor := $edit177$'crest.business.rows/settlement-v33'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/csv-v34'$edit177$);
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
  anchor := $edit177$'crest.business.rows/settlement-v33'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/csv-v34'$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $csv_export$
DECLARE d record; relation regclass; found_count integer:=0;
BEGIN
 IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>246
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CSV_EXPORT_SCOPE_REQUIRED'; END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified() WHERE source_name IN ('crest.statement_csv_batches','crest.statement_csv_entries')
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
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CSV_EXPORT_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
  found_count:=found_count+1;
 END LOOP;
 IF found_count<>2 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CSV_EXPORT_SCOPE_REQUIRED'; END IF;
END $csv_export$;
RESET ROLE;
