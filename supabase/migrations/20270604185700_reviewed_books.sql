RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $required$
DECLARE observed record;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
    FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"}]$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='REVIEWED_BOOKS_PREDECESSOR_REQUIRED'; END IF;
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
  IF observed.routine_count<>2232 OR observed.sha256<>'04cdd7fe6c6e5a8b71e6e88317ae35f54dda9087706f28f2b5a88bb50e7ef4c5'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='REVIEWED_BOOKS_ROUTINES_REQUIRED'; END IF;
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
  anchor := $edit177$ORDER BY version LIMIT 181$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ORDER BY version LIMIT 182$edit177$);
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
  anchor := $edit177$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"}]$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"},{"version":"20270602185600","name":"operational_continuity"},{"version":"20270603185600","name":"checked_reports"},{"version":"20270604185600","name":"field_service"},{"version":"20270604185700","name":"reviewed_books"}]$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- Typed non-cash events with an immutable posting plan. No changes to
-- retained sources, event identifiers or their evidence hashes.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.book_adjustments (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES crest.businesses(id),
  event_id uuid NOT NULL,
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
  kind text NOT NULL CHECK(kind IN ('owner_deposit','owner_purchase','owner_ap_payment','reduce_supplier_bill',
    'split_purchase','short_count','excess_count','verify_loss','verify_gain','recover_cash','return_cash',
    'prior_charge','prior_relief','prior_reversal','reclassify',
    'borrow','debt_payment','tax_remittance','other_income','claim_settlement','cash_loss','cash_gain','owner_draw',
    'asset_purchase','prepayment','capitalize','depreciation','release','recognition_reversal','disposal','supplier_credit')),
  cents bigint NOT NULL CHECK(cents>0),
  effective_on date NOT NULL CHECK(effective_on>=DATE '1900-01-01' AND effective_on<=DATE '9999-12-31'),
  cost_line_id uuid,
  reverses_id uuid,
  schedule_sha256 text NOT NULL CHECK(schedule_sha256~'^[a-f0-9]{64}$'),
  item_reference text NOT NULL CHECK(char_length(item_reference)>0 AND char_length(item_reference)<=200),
  review jsonb NOT NULL CHECK(jsonb_typeof(review)='object' AND octet_length(review::text)<=8388608),
  request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=32768),
  source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
  UNIQUE(business_id,id), UNIQUE(business_id,event_id), UNIQUE(business_id,operation_id),
  UNIQUE(business_id,reverses_id),
  CHECK((kind IN ('reclassify','capitalize','reduce_supplier_bill'))=(cost_line_id IS NOT NULL)),
  CHECK((kind IN ('prior_reversal','recognition_reversal'))=(reverses_id IS NOT NULL) AND reverses_id IS DISTINCT FROM id),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
  FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY(business_id,cost_line_id) REFERENCES crest.journal_lines(business_id,id),
  FOREIGN KEY(business_id,reverses_id) REFERENCES crest.book_adjustments(business_id,id)
);
CREATE UNIQUE INDEX book_item_reference ON crest.book_adjustments(business_id,schedule_sha256,lower(item_reference));
CREATE INDEX book_cost_portions ON crest.book_adjustments(business_id,cost_line_id) WHERE cost_line_id IS NOT NULL;
CREATE INDEX book_target_history ON crest.book_adjustments(business_id,((request#>>'{input,targetId}')::uuid),effective_on)
  WHERE request#>>'{input,targetId}' IS NOT NULL;
CREATE UNIQUE INDEX book_capital_identity ON crest.book_adjustments(business_id,((request#>>'{input,detail,subjectId}')::uuid))
  WHERE kind IN ('asset_purchase','capitalize','prepayment');
CREATE UNIQUE INDEX book_asset_disposal ON crest.book_adjustments(business_id,((request#>>'{input,targetId}')::uuid))
  WHERE kind='disposal';
CREATE INDEX book_history ON crest.book_adjustments(business_id,effective_on,id);
ALTER TABLE crest.book_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.book_adjustments FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.book_adjustments FROM PUBLIC;
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.book_adjustments FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.book_adjustments FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.book_adjustments FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.book_adjustments TO crest_finance_account_owner;
GRANT SELECT ON crest.book_adjustments TO crest_finance_integrity_owner;
CREATE POLICY decision_read ON crest.book_adjustments FOR SELECT TO crest_finance_account_owner
  USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY decision_integrity ON crest.book_adjustments FOR SELECT TO crest_finance_integrity_owner USING(true);

-- A new owner lot can point directly to its one and only reviewed event.
-- Existing split, correction, opening and return identities stay exclusive.
ALTER TABLE crest.owner_contribution_lots DROP CONSTRAINT owner_contribution_lots_check;
ALTER TABLE crest.owner_contribution_lots ADD CONSTRAINT owner_contribution_lots_check CHECK(
  num_nonnulls(source_funding_split_id,source_correction_id,source_actual_return_id,clearing_decision_id)=1
  OR (id=event_id AND num_nonnulls(source_funding_split_id,source_correction_id,source_actual_return_id,clearing_decision_id)=0));
ALTER TABLE crest.owner_obligations DROP CONSTRAINT owner_obligations_check;
ALTER TABLE crest.owner_obligations ADD CONSTRAINT owner_obligations_check CHECK(
  num_nonnulls(source_funding_split_id,source_correction_id,source_opening_component_id)=1
  OR (id=event_id AND num_nonnulls(source_funding_split_id,source_correction_id,source_opening_component_id)=0));
CREATE UNIQUE INDEX book_paid_by_owner ON crest.book_adjustments(business_id,created_by,
  (request#>>'{input,detail,payment,idNamespace}'),(request#>>'{input,detail,payment,externalId}'))
  WHERE kind IN ('owner_purchase','owner_ap_payment');

-- The event-to-source link is a deferred one-to-one, just like P16.
-- A book line is never also a money, customer or supplier movement.
DO $exclusive$
DECLARE predecessor text;others text;
BEGIN
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
   WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
  SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
   WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped
    AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id');
  ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
  EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK(
    ((%s) OR (template IN (''P36'',''P29'',''P30'',''P28'',''P37'',''P16'',''P38'',''P22'',''P23'',''P24'',''P25'',''P26'',''P12'',''P32'',''P13'',''P15'',''P21'') AND template_version=1 AND num_nonnulls(%s)=0 AND zero_effect_reason IS NULL))
    IS TRUE)',predecessor,others);
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
   WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
  SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
   WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped
    AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id');
  ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
  EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(
    ((%s) OR (num_nonnulls(%s)=0 AND ((purpose=''book_money'')=(money_movement_id IS NOT NULL)) AND (
       (purpose IN (''book_prior'',''book_advised'',''book_money'',''book_interest'',''book_tax'',''book_shortage'') AND fixed_mapping_id IS NULL)
       OR (purpose IN (''book_cost_from'',''book_cost_to'',''book_split'',''book_principal'',''book_income'',''book_claim'',''book_draw'',
          ''book_basis'',''book_accumulated'',''book_depreciation'',''book_release'',''book_prepaid'',''book_tax_asset'',
          ''book_gain'',''book_loss'',''book_recovery'',''book_variance'',''book_contribution'',''book_obligation'',''book_supplier'') AND fixed_mapping_id IS NOT NULL)
    ) AND ((debit_cents>0 AND credit_cents=0) OR (credit_cents>0 AND debit_cents=0)))) IS TRUE)',predecessor,others);
END $exclusive$;

DO $append$
DECLARE source text;
BEGIN
  FOREACH source IN ARRAY ARRAY['book_adjustments','owner_contribution_lots','owner_obligations','posted_expenses','money_movements','external_money_evidence',
      'atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
    EXECUTE format($policy$CREATE POLICY book_append ON crest.%I FOR INSERT TO crest_finance_account_owner
      WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
        SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting('crest.business_id',true),'')::uuid
          AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
          AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
          AND o.command_type='finance.books.post' AND o.state='pending'))$policy$,source);
  END LOOP;
END $append$;
CREATE POLICY book_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(
  command_type IN ('finance.books.post','finance.books.retire') AND schema_version=1 AND state='pending'
  AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY book_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(
  command_type IN ('finance.books.post','finance.books.retire') AND state='pending'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid)
  WITH CHECK(command_type IN ('finance.books.post','finance.books.retire') AND state='committed'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY book_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(
  command_type IN ('finance.books.post','finance.books.retire')
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
-- A resolved or retired reference is single use even when a different
-- operation ID is supplied. This also protects two concurrent retirements.
CREATE UNIQUE INDEX book_reference181 ON crest_private.operations(business_id,(result->>'id'))
  WHERE command_type IN ('finance.books.post','finance.books.retire') AND state='committed';
CREATE POLICY book_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner
  USING(command_type IN ('finance.books.post','finance.books.retire'));
CREATE POLICY book_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
  USING(entity_kind='book_adjustments');
CREATE POLICY book_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(
  entity_kind='book_adjustments' AND entity_version=1 AND action IN ('post','retire')
  AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.clearing_changes177(uuid,date,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'supplier_bill_cost','unclassified_expense_target')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'supplier_bill_cost','unclassified_expense_target','book_cost_to','book_split')$edit177$);
  anchor := $edit177$er.payload->>'vendor','Posted purchase'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$er.payload->>'vendor',CASE WHEN l.purpose='book_cost_to' THEN (
           SELECT b.item_reference FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)
         ) END,'Posted purchase'$edit177$);
  anchor := $edit177$SELECT 'supplier_refund_cost',l.id,b.event_id,NULL,l.account_id,l.fixed_mapping_id,NULL,-b.cents::numeric$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT 'supplier_refund_cost',l.id,b.event_id,NULL,l.account_id,l.fixed_mapping_id,NULL,-b.cents::numeric
     FROM crest.book_adjustments b
     JOIN crest.journal_lines l ON (l.business_id,l.id)=(b.business_id,b.cost_line_id)
     WHERE b.business_id=tenant AND which='supplier_refund_cost' AND b.cost_line_id IS NOT NULL
   UNION ALL
   SELECT 'supplier_refund_cost',l.id,b.event_id,NULL,l.account_id,l.fixed_mapping_id,NULL,-b.cents::numeric$edit177$);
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
  target constant regprocedure := 'crest_private.guard_clearing_schedule177()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.cause,d.target_id)=(tenant,cause_key,target))$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.cause,d.target_id)=(tenant,cause_key,target))
      OR (cause_key='supplier_refund_cost' AND EXISTS(SELECT FROM crest.book_adjustments b
        WHERE (b.business_id,b.cost_line_id)=(tenant,target))))$edit177$);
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
  target constant regprocedure := 'crest_private.clearing_debt177(uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHERE d.business_id=tenant AND d.cause IN ('debt_principal','borrowing')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE d.business_id=tenant AND d.cause IN ('debt_principal','borrowing')
   UNION ALL
   SELECT CASE b.kind WHEN 'borrow' THEN b.id ELSE (b.request#>>'{input,targetId}')::uuid END,
     b.event_id,l.account_id,l.credit_cents::numeric-l.debit_cents,
     CASE WHEN b.kind='borrow' THEN (b.request#>>'{input,detail,lender}')||' · '||(b.request#>>'{input,detail,agreementReference}') END
   FROM crest.book_adjustments b JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(b.business_id,b.event_id)
   JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
   WHERE b.business_id=tenant AND l.purpose='book_principal'$edit177$);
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
  target constant regprocedure := 'crest_private.clearing_tax177(uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHERE d.business_id=tenant AND d.cause='tax_payable_settlement'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE d.business_id=tenant AND d.cause='tax_payable_settlement'
   UNION ALL
   SELECT b.event_id,l.account_id,coalesce(b.review#>>'{tax,jurisdiction}',b.review#>>'{source,label}'),l.credit_cents::numeric-l.debit_cents
   FROM crest.book_adjustments b JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(b.business_id,b.event_id)
   JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
   WHERE b.business_id=tenant AND l.purpose='book_tax'$edit177$);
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
  target constant regprocedure := 'crest_private.clearing_changes177(uuid,date,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHERE d.business_id=tenant AND d.kind='claim' AND which='supplier_refund_claim'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE d.business_id=tenant AND d.kind='claim' AND which='supplier_refund_claim'
   UNION ALL
   SELECT 'supplier_refund_claim',CASE WHEN l.debit_cents>0 THEN b.id ELSE (b.request#>>'{input,targetId}')::uuid END,
     b.event_id,CASE WHEN l.debit_cents>0 THEN b.item_reference END,l.account_id,
     l.fixed_mapping_id,NULL,l.debit_cents::numeric-l.credit_cents
   FROM crest.book_adjustments b JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(b.business_id,b.event_id)
   JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
   WHERE b.business_id=tenant AND l.purpose='book_claim' AND which='supplier_refund_claim'$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- Review and replay share the same calculation. Historical replay uses the
-- original posting clock and the prefix before that commit sequence.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_valid181(input jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE
  keys constant text[]:=ARRAY['kind','effectiveOn','cents','costLineId','targetId','reversesId','schedule',
    'approval','policyVersion','itemReference','reason','detail'];
  k text:=input->>'kind';
BEGIN
  IF input IS NULL OR jsonb_typeof(input)<>'object' OR octet_length(input::text)>16384 THEN RETURN false; END IF;
  IF (input?&keys AND input-keys='{}'::jsonb
    AND jsonb_typeof(input->'kind')='string'
    AND jsonb_typeof(input->'effectiveOn')='string' AND input->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    AND jsonb_typeof(input->'cents')='string' AND input->>'cents'~'^[1-9][0-9]{0,18}$'
    AND CASE WHEN k IN ('reclassify','capitalize','reduce_supplier_bill') THEN crest_private.unclassified_uuid(input->'costLineId')
      ELSE input->'costLineId'='null' END
    AND CASE WHEN k='prior_reversal' THEN crest_private.unclassified_uuid(input->'reversesId') AND input->'targetId'='null'
      WHEN k='recognition_reversal' THEN crest_private.unclassified_uuid(input->'reversesId') AND crest_private.unclassified_uuid(input->'targetId')
      WHEN k IN ('owner_deposit','owner_purchase','short_count','excess_count','asset_purchase','prepayment','capitalize','borrow','other_income','owner_draw','cash_gain','cash_loss') THEN
        input->'reversesId'='null' AND input->'targetId'='null'
      ELSE input->'reversesId'='null' AND crest_private.unclassified_uuid(input->'targetId') END
    AND crest_private.unclassified_document(input->'schedule')
    AND crest_private.unclassified_document(input->'approval')
    AND crest_private.business_transfer_text(input->'policyVersion',120)
    AND crest_private.business_transfer_text(input->'itemReference',200)
    AND crest_private.business_transfer_text(input->'reason',1000)
    AND jsonb_typeof(input->'detail')='object'
    AND CASE WHEN k IN ('prior_charge','prior_relief','prior_reversal','reclassify') THEN input->'detail'='{}'::jsonb
      WHEN k IN ('asset_purchase','prepayment','capitalize','depreciation','release','recognition_reversal','disposal','supplier_credit') THEN
        crest_private.book_capital_valid181(k,input->'detail')
      WHEN k IN ('short_count','excess_count','verify_loss','verify_gain','recover_cash','return_cash') THEN crest_private.book_variance_valid181(k,input->'detail')
      WHEN k IN ('owner_deposit','owner_purchase','owner_ap_payment','reduce_supplier_bill') THEN crest_private.book_owner_valid181(k,input->'detail')
      WHEN k='split_purchase' THEN crest_private.book_split_valid181(input->'detail')
      ELSE crest_private.book_cash_valid181(k,input->'detail') END) IS NOT TRUE THEN RETURN false; END IF;
  RETURN (input->>'cents')::numeric<=9223372036854775807
     AND (input->>'effectiveOn')::date BETWEEN DATE '1900-01-01' AND DATE '9999-12-31';
EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN RETURN false;
END $sql$;

CREATE FUNCTION crest_private.book_digest181(d crest.book_adjustments) RETURNS text
LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
 SELECT crest_private.clearing_hash177(jsonb_build_array('crest.book.v1',to_jsonb(d)-'source_sha256'-'created_at'))
$sql$;

CREATE FUNCTION crest_private.book_line181(
  tenant uuid, target uuid, mapping uuid, tag text, signed_amount bigint, observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE snapshot jsonb;
BEGIN
  IF signed_amount IS NULL OR signed_amount=0 THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_LINE_AMOUNT_REQUIRED';
  END IF;
  SELECT jsonb_build_object('accountId',a.id,'version',v.version::text,'code',a.code,'name',v.name,
    'mappingId',mapping,'purpose',tag,'debitCents',greatest(signed_amount,0)::text,
    'creditCents',greatest(-signed_amount,0)::text)
  INTO snapshot FROM crest.accounts a
  JOIN LATERAL(SELECT v.* FROM crest.account_versions v WHERE (v.business_id,v.account_id)=(a.business_id,a.id)
    AND v.created_at<=observed ORDER BY v.version DESC LIMIT 1)v ON v.active
  WHERE (a.business_id,a.id,a.currency)=(tenant,target,'USD')
    AND (mapping IS NULL OR EXISTS(SELECT FROM crest.account_mapping_versions m
      WHERE (m.business_id,m.id,m.account_id)=(tenant,mapping,target) AND m.created_at<=observed
      AND crest_private.fixed_finance_mapping_matches(m.purpose,a)));
  IF snapshot IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ACTIVE_ACCOUNT_REQUIRED'; END IF;
  RETURN snapshot;
END $sql$;

CREATE FUNCTION crest_private.book_ordinary181(a crest.accounts) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT a.account_type='expense' AND a.normal_side='debit' AND a.currency='USD' AND a.control_kind IS NULL
     AND a.code~'^(5[0-9]{3}|6000|6100)$'
$sql$;

-- Keep each destination as a new child of the original cost debit. A second
-- correction uses its own remaining balance and the same root coordinates.
CREATE FUNCTION crest_private.book_cost181(
  tenant uuid, line uuid, amount bigint, selected date, before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE cap record; parent jsonb; base numeric; assigned numeric; debit bigint; original uuid;
BEGIN
  SELECT * INTO cap FROM crest_private.clearing_capacity177(tenant,selected,'supplier_refund_cost',line,before_sequence);
  IF NOT FOUND OR cap.available<amount OR cap.started>selected OR cap.mapping_id IS NULL
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_UNASSIGNED_COST_REQUIRED'; END IF;
  SELECT l.debit_cents,d.review->'source',j.event_id INTO STRICT debit,parent,original
  FROM crest.journal_lines l
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  LEFT JOIN crest.book_adjustments d ON (d.business_id,d.event_id)=(j.business_id,j.event_id)
  JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id,m.account_id)=(l.business_id,l.fixed_mapping_id,l.account_id)
  WHERE (l.business_id,l.id,l.account_id,l.fixed_mapping_id)=(tenant,line,cap.account_id,cap.mapping_id)
    AND crest_private.book_ordinary181(a) AND crest_private.expense_category_mapping_purpose(m.purpose)
    AND l.purpose IN ('expense_cost','supplier_bill_cost','unclassified_expense_target','book_cost_to','book_split');
  SELECT coalesce(sum(b.cents::numeric),0) INTO assigned FROM crest.book_adjustments b
  JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE (b.business_id,b.cost_line_id)=(tenant,line) AND (before_sequence IS NULL OR g.commit_sequence<before_sequence);
  IF assigned+amount>debit THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_RANGE_REQUIRED'; END IF;
  base:=coalesce((parent->>'offsetCents')::numeric,0);
  RETURN jsonb_build_object('id',line,'eventId',original,'rootLineId',coalesce((parent->>'rootLineId')::uuid,line),
    'accountId',cap.account_id,'mappingId',cap.mapping_id,'label',cap.label,'startedOn',cap.started,
    'availableCents',cap.available::text,'offsetCents',(base+assigned)::text,'cents',amount::text,
    'historySha256',cap.fingerprint);
END $sql$;

CREATE FUNCTION crest_private.book_non_cash181(tenant uuid,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind'; amount bigint:=(input->>'cents')::bigint; selected date:=(input->>'effectiveOn')::date;
  target uuid:=(input->>'targetId')::uuid; prior uuid; original crest.book_adjustments; signed_amount bigint;
  source jsonb; destination crest.account_mapping_versions; entries jsonb;
BEGIN
  IF k='reclassify' THEN
    source:=crest_private.book_cost181(tenant,(input->>'costLineId')::uuid,amount,selected,before_sequence);
    SELECT * INTO destination FROM crest.account_mapping_versions m
    WHERE (m.business_id,m.id)=(tenant,target) AND m.effective_from<=selected AND m.created_at<=observed
      AND crest_private.expense_category_mapping_purpose(m.purpose)
      AND NOT EXISTS(SELECT FROM crest.account_mapping_versions v WHERE (v.business_id,v.purpose)=(tenant,m.purpose)
        AND v.effective_from<=selected AND v.created_at<=observed AND v.version>m.version);
    IF destination.account_id IS NULL OR destination.account_id=(source->>'accountId')::uuid
      OR NOT EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id)=(tenant,destination.account_id)
         AND crest_private.book_ordinary181(a)) THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DIFFERENT_CATEGORY_REQUIRED';
    END IF;
    entries:=jsonb_build_array(
      crest_private.book_line181(tenant,destination.account_id,target,'book_cost_to',amount,observed),
      crest_private.book_line181(tenant,(source->>'accountId')::uuid,(source->>'mappingId')::uuid,'book_cost_from',-amount,observed));
  ELSIF k IN ('prior_charge','prior_relief','prior_reversal') THEN
    IF k='prior_reversal' THEN
      SELECT b.* INTO original FROM crest.book_adjustments b
      JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
      JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
      WHERE (b.business_id,b.id,b.cents)=(tenant,(input->>'reversesId')::uuid,amount)
        AND b.kind IN ('prior_charge','prior_relief') AND b.effective_on<=selected
        AND (before_sequence IS NULL OR g.commit_sequence<before_sequence)
        AND b.source_sha256=crest_private.book_digest181(b) AND NOT EXISTS(
          SELECT FROM crest.book_adjustments r JOIN crest.financial_events re ON (re.business_id,re.id)=(r.business_id,r.event_id)
          JOIN crest.atomic_finance_groups rg ON (rg.business_id,rg.id)=(re.business_id,re.group_id)
          WHERE (r.business_id,r.reverses_id)=(tenant,b.id) AND (before_sequence IS NULL OR rg.commit_sequence<before_sequence));
      IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ORIGINAL_REQUIRED'; END IF;
      source:=jsonb_build_object('id',original.id,'eventId',original.event_id,'label',original.item_reference,
          'startedOn',original.effective_on,'historySha256',original.source_sha256);
      target:=(original.request#>>'{input,targetId}')::uuid;
    END IF;
    signed_amount:=CASE WHEN k='prior_charge' OR original.kind='prior_relief' THEN amount ELSE -amount END;
    SELECT a.id INTO prior FROM crest.accounts a WHERE (a.business_id,a.code,a.account_type,a.normal_side,a.report_role)
      =(tenant,'3300','equity','credit','prior_equity') AND a.control_kind IS NULL;
    IF prior IS NULL OR NOT EXISTS(SELECT FROM crest.accounts a
      WHERE (a.business_id,a.id)=(tenant,target) AND crest_private.book_ordinary181(a)) THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PRIOR_PAIR_REQUIRED';
    END IF;
    entries:=jsonb_build_array(crest_private.book_line181(tenant,target,NULL,'book_advised',signed_amount,observed),
      crest_private.book_line181(tenant,prior,NULL,'book_prior',-signed_amount,observed));
  ELSE
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PLAN_REQUIRED';
  END IF;
  RETURN jsonb_build_object('template','P36','source',source,'lines',entries);
END $sql$;

CREATE FUNCTION crest_private.book_prepare181(
  tenant uuid,actor uuid,epoch uuid,zone text,input jsonb,observed timestamptz DEFAULT 'infinity',
  before_sequence bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  today date:=(CASE WHEN before_sequence IS NULL THEN statement_timestamp() ELSE observed END AT TIME ZONE zone)::date;
  selected date; fiscal record; reviewed jsonb; plan jsonb; balance numeric;
BEGIN
  IF (before_sequence IS NULL AND tenant IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid)
     OR epoch IS NULL OR actor IS NULL OR NOT crest_private.book_valid181(input) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_INPUT_REQUIRED';
  END IF;
  selected:=(input->>'effectiveOn')::date;
  IF selected>today THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DATE_REQUIRED'; END IF;
  SELECT p.id,coalesce(l.generation,0) AS generation INTO fiscal FROM crest.accounting_periods p
  LEFT JOIN LATERAL(SELECT h.state,h.generation FROM crest.accounting_period_locks h
    WHERE(h.business_id,h.period_id)=(p.business_id,p.id) AND h.created_at<=observed
    ORDER BY h.generation DESC LIMIT 1)l ON true
  WHERE p.business_id=tenant AND p.time_zone=zone AND selected BETWEEN p.starts_on AND p.through_on
    AND p.created_at<=observed AND l.state IS DISTINCT FROM 'locked';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_OPEN_PERIOD_REQUIRED'; END IF;
  IF before_sequence IS NULL AND EXISTS(SELECT FROM crest.book_adjustments b
    WHERE (b.business_id,b.schedule_sha256,lower(b.item_reference))=
      (tenant,input#>>'{schedule,sha256}',lower(input->>'itemReference'))) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_SCHEDULE_ALREADY_POSTED';
  END IF;
  IF input->>'kind' IN ('prior_charge','prior_relief','prior_reversal','reclassify') THEN
    plan:=crest_private.book_non_cash181(tenant,input,observed,before_sequence);
  ELSIF input->>'kind' IN ('asset_purchase','prepayment','capitalize','depreciation','release','recognition_reversal','disposal','supplier_credit') THEN
    plan:=crest_private.book_capital_plan181(tenant,zone,input,observed,before_sequence);
  ELSIF input->>'kind' IN ('short_count','excess_count','verify_loss','verify_gain','recover_cash','return_cash') THEN
    plan:=crest_private.book_variance181(tenant,zone,input,observed,before_sequence);
  ELSIF input->>'kind' IN ('owner_deposit','owner_purchase','owner_ap_payment','reduce_supplier_bill') THEN
    plan:=crest_private.book_owner181(tenant,actor,zone,input,observed,before_sequence);
  ELSIF input->>'kind'='split_purchase' THEN
    plan:=crest_private.book_purchase181(tenant,zone,input,observed,before_sequence);
  ELSE
    plan:=crest_private.book_cash_plan181(tenant,zone,input,observed,before_sequence);
  END IF;
  SELECT sum((x->>'debitCents')::numeric-(x->>'creditCents')::numeric)
    INTO balance FROM jsonb_array_elements(plan->'lines') x;
  IF balance IS DISTINCT FROM 0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_BALANCE_REQUIRED'; END IF;
  reviewed:=plan||jsonb_build_object('schemaVersion',1,'businessId',tenant,'actorId',actor,'recoveryEpoch',epoch,
    'businessOn',today,'timeZone',zone,'periodId',fiscal.id,'generation',fiscal.generation::text,
    'inputSha256',crest_private.clearing_hash177(input));
  RETURN reviewed||jsonb_build_object('sha256',crest_private.clearing_hash177(reviewed));
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_valid181(jsonb),
  crest_private.book_digest181(crest.book_adjustments),
  crest_private.book_line181(uuid,uuid,uuid,text,bigint,timestamptz),
  crest_private.book_ordinary181(crest.accounts),
  crest_private.book_cost181(uuid,uuid,bigint,date,bigint),
  crest_private.book_non_cash181(uuid,jsonb,timestamptz,bigint),
  crest_private.book_prepare181(uuid,uuid,uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_valid181(jsonb),
  crest_private.book_digest181(crest.book_adjustments),
  crest_private.book_line181(uuid,uuid,uuid,text,bigint,timestamptz),
  crest_private.book_ordinary181(crest.accounts),
  crest_private.book_cost181(uuid,uuid,bigint,date,bigint),
  crest_private.book_non_cash181(uuid,jsonb,timestamptz,bigint),
  crest_private.book_prepare181(uuid,uuid,uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- One movement and one exact external identity per reviewed payment.
-- Do not create provider evidence for owner custody or a journal-only change.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_amount181(value jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT CASE WHEN jsonb_typeof(value)='string' AND value#>>'{}'~'^(0|[1-9][0-9]{0,18})$'
    THEN (value#>>'{}')::numeric<=9223372036854775807 ELSE false END
$sql$;
CREATE FUNCTION crest_private.book_date181(value jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $sql$
BEGIN
  RETURN CASE WHEN jsonb_typeof(value)='string' AND value#>>'{}'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    THEN (value#>>'{}')::date BETWEEN DATE '1900-01-01' AND DATE '9999-12-31' ELSE false END;
EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN RETURN false;
END $sql$;
CREATE FUNCTION crest_private.book_money_valid181(m jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT coalesce(jsonb_typeof(m)='object' AND m-ARRAY['channelId','idNamespace','externalId','rawReference','confirmed']='{}'
    AND crest_private.unclassified_uuid(m->'channelId') AND jsonb_typeof(m->'idNamespace')='string'
    AND m->>'idNamespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
    AND crest_private.business_transfer_text(m->'externalId',200)
    AND crest_private.business_transfer_text(m->'rawReference',1000)
    AND m->'confirmed'='true'::jsonb,false)
$sql$;
CREATE FUNCTION crest_private.book_cash_valid181(k text,d jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
BEGIN
  IF NOT crest_private.book_money_valid181(d->'money') THEN RETURN false; END IF;
  RETURN coalesce(CASE
    WHEN k='borrow' THEN d-ARRAY['money','lender','agreementReference']='{}'
       AND crest_private.business_transfer_text(d->'lender',200)
       AND crest_private.business_transfer_text(d->'agreementReference',200)
    WHEN k='debt_payment' THEN d-ARRAY['money','principalCents','interestCents']='{}'
       AND crest_private.book_amount181(d->'principalCents') AND crest_private.book_amount181(d->'interestCents')
    WHEN k='tax_remittance' THEN d-ARRAY['money','startsOn','throughOn','filingReference']='{}'
       AND crest_private.book_date181(d->'startsOn') AND crest_private.book_date181(d->'throughOn')
       AND d->>'startsOn'<=d->>'throughOn' AND crest_private.business_transfer_text(d->'filingReference',200)
    WHEN k='other_income' THEN d-ARRAY['money','classification']='{}'
       AND d->>'classification' IN ('bank_interest','documented_non_service')
    WHEN k='claim_settlement' THEN d-'money'='{}'
    WHEN k='owner_draw' THEN d-ARRAY['money','ownerApproved']='{}' AND d->'ownerApproved'='true'::jsonb
    WHEN k IN ('cash_loss','cash_gain') THEN d-ARRAY['money','countedCents','cause','verified']='{}'
       AND crest_private.book_amount181(d->'countedCents') AND crest_private.business_transfer_text(d->'cause',500)
       AND d->'verified'='true'::jsonb
    ELSE false END,false);
END $sql$;

CREATE FUNCTION crest_private.book_fixed181(tenant uuid,purpose_key text,selected date,observed timestamptz)
RETURNS crest.account_mapping_versions LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE m crest.account_mapping_versions;
BEGIN
  SELECT * INTO m FROM crest.account_mapping_versions v WHERE (v.business_id,v.purpose)=(tenant,purpose_key)
    AND v.effective_from<=selected AND v.created_at<=observed ORDER BY v.version DESC LIMIT 1;
  IF m.id IS NULL OR NOT EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id)=(tenant,m.account_id)
    AND crest_private.fixed_finance_mapping_matches(purpose_key,a)) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_MAPPING_REQUIRED',DETAIL=purpose_key;
  END IF;
  RETURN m;
END $sql$;

CREATE FUNCTION crest_private.book_mapped181(
  tenant uuid,purpose_key text,tag text,signed_amount bigint,selected date,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE m crest.account_mapping_versions;
BEGIN
  m:=crest_private.book_fixed181(tenant,purpose_key,selected,observed);
  RETURN crest_private.book_line181(tenant,m.account_id,m.id,tag,signed_amount,observed);
END $sql$;

CREATE FUNCTION crest_private.book_money181(
  tenant uuid,zone text,selected date,observed timestamptz,m jsonb,signed_amount bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE v crest.money_channel_versions; active_on date; provider text;
BEGIN
  active_on:=(CASE WHEN isfinite(observed) THEN observed ELSE statement_timestamp() END AT TIME ZONE zone)::date;
  SELECT * INTO v FROM crest.money_channel_versions x
  WHERE (x.business_id,x.channel_id)=(tenant,(m->>'channelId')::uuid) AND x.created_at<=observed AND x.effective_from<=selected
  ORDER BY x.version DESC LIMIT 1;
  IF (v.active AND v.ownership_scope IN ('dedicated_business','physical_business_cash')
      AND ((v.opening_state='verified_zero' AND v.opening_on<=selected)
        OR crest_private.opening_channel_approved(v,selected,zone))
      AND EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id)=(tenant,v.account_id)
        AND crest_private.money_channel_account_matches(v.kind,v.ownership_scope,a))
      AND (SELECT c.active FROM crest.money_channel_versions c WHERE (c.business_id,c.channel_id)=(tenant,v.channel_id)
        AND c.effective_from<=active_on AND c.created_at<=observed ORDER BY c.version DESC LIMIT 1)) IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_MONEY_CHANNEL_REQUIRED'; END IF;
  provider:=coalesce(v.provider_namespace,'physical_cash');
  IF NOT isfinite(observed) AND EXISTS(SELECT FROM crest.external_money_evidence x WHERE
    (x.business_id,x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id)=
    (tenant,provider,v.account_id,m->>'idNamespace',m->>'externalId')) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EVIDENCE_ALREADY_POSTED';
  END IF;
  RETURN jsonb_build_object('channelId',v.channel_id,'versionId',v.id,'label',v.label,'kind',v.kind,'accountId',v.account_id,
    'providerNamespace',provider,'signedCents',signed_amount::text);
END $sql$;

CREATE FUNCTION crest_private.book_count181(
  tenant uuid,account uuid,selected date,before_sequence bigint,measured bigint,variance bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE ledger numeric; last_seq bigint;
BEGIN
  SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0),coalesce(max(g.commit_sequence),0)
  INTO ledger,last_seq FROM crest.journal_lines l
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE (l.business_id,l.account_id)=(tenant,account) AND e.effective_on<=selected
    AND (before_sequence IS NULL OR g.commit_sequence<before_sequence);
  IF ledger<0 OR measured-ledger<>variance THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_COUNT_VARIANCE_REQUIRED';
  END IF;
  RETURN jsonb_build_object('ledgerCents',ledger::text,'countedCents',measured::text,'varianceCents',variance::text,
    'lastSequence',last_seq::text);
END $sql$;

CREATE FUNCTION crest_private.book_cash_plan181(
  tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind'; d jsonb:=input->'detail'; amount bigint:=(input->>'cents')::bigint;
  target uuid:=(input->>'targetId')::uuid; selected date:=(input->>'effectiveOn')::date; signed_amount bigint;
  entries jsonb; money jsonb; template_key text; source jsonb; specialist uuid; allocation record;
  principal bigint; interest bigint; purpose_key text; mapping crest.account_mapping_versions;
BEGIN
  signed_amount:=CASE WHEN k IN ('borrow','other_income','claim_settlement','cash_gain') THEN amount ELSE -amount END;
  money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',signed_amount);
  entries:=jsonb_build_array(crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',signed_amount,observed));
  IF k IN ('debt_payment','tax_remittance','claim_settlement') THEN
    purpose_key:=CASE k WHEN 'debt_payment' THEN 'debt_principal' WHEN 'tax_remittance' THEN 'tax_payable_settlement'
      ELSE 'supplier_refund_claim' END;
    SELECT * INTO allocation FROM crest_private.clearing_capacity177(tenant,selected,purpose_key,target,before_sequence);
    IF NOT FOUND OR allocation.started>selected OR allocation.available<coalesce((d->>'principalCents')::bigint,amount)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_OBLIGATION_CAPACITY_REQUIRED'; END IF;
    source:=jsonb_build_object('id',target,'label',allocation.label,'historySha256',allocation.fingerprint,
      'accountId',allocation.account_id,'availableCents',allocation.available::text,'startedOn',allocation.started);
  END IF;
  IF k IN ('cash_gain','cash_loss') THEN
    IF money->>'kind'<>'cash' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PHYSICAL_CASH_REQUIRED'; END IF;
    source:=crest_private.book_count181(tenant,(money->>'accountId')::uuid,selected,before_sequence,
      (d->>'countedCents')::bigint,signed_amount);
  END IF;
  CASE k
  WHEN 'borrow' THEN
    template_key:='P29';
    entries:=entries||crest_private.book_mapped181(tenant,'debt','book_principal',-amount,selected,observed);
  WHEN 'debt_payment' THEN
    template_key:='P30'; principal:=(d->>'principalCents')::bigint; interest:=(d->>'interestCents')::bigint;
    mapping:=crest_private.book_fixed181(tenant,'debt',selected,observed);
    IF principal::numeric+interest<>amount OR allocation.account_id<>mapping.account_id THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DEBT_SPLIT_REQUIRED';
    END IF;
    IF principal>0 THEN
      entries:=entries||crest_private.book_line181(tenant,mapping.account_id,mapping.id,'book_principal',principal,observed);
    END IF;
    IF interest>0 THEN
      SELECT a.id INTO specialist FROM crest.accounts a WHERE (a.business_id,a.code,a.account_type,a.normal_side)
        =(tenant,'6400','expense','debit') AND a.control_kind IS NULL;
      entries:=entries||crest_private.book_line181(tenant,specialist,NULL,'book_interest',interest,observed);
    END IF;
  WHEN 'tax_remittance' THEN
    template_key:='P28';
    IF (d->>'throughOn')::date>selected OR NOT EXISTS(SELECT FROM crest.tax_payable_mapping_versions t
      JOIN crest.accounts a ON (a.business_id,a.id)=(t.business_id,t.account_id)
      WHERE (t.business_id,t.id,t.account_id,t.jurisdiction)=(tenant,target,allocation.account_id,allocation.label)
        AND t.created_at<=observed AND t.effective_from<=selected AND crest_private.invoice_tax_payable_account_matches(a))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_TAX_PERIOD_REQUIRED'; END IF;
    entries:=entries||crest_private.book_line181(tenant,allocation.account_id,NULL,'book_tax',amount,observed);
  WHEN 'claim_settlement' THEN
    template_key:='P16';
    IF allocation.mapping_id IS NULL OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m
      WHERE (m.business_id,m.id,m.purpose,m.account_id)=(tenant,allocation.mapping_id,'other_receivable',allocation.account_id))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_CLAIM_REQUIRED'; END IF;
    entries:=entries||crest_private.book_line181(tenant,allocation.account_id,allocation.mapping_id,'book_claim',-amount,observed);
  WHEN 'other_income','cash_gain' THEN
    template_key:=CASE WHEN k='cash_gain' THEN 'P38' ELSE 'P37' END;
    entries:=entries||crest_private.book_mapped181(tenant,'other_income','book_income',-amount,selected,observed);
  WHEN 'cash_loss' THEN
    template_key:='P38';
    SELECT a.id INTO specialist FROM crest.accounts a WHERE (a.business_id,a.code,a.account_type,a.normal_side)
      =(tenant,'6100','expense','debit') AND a.control_kind IS NULL;
    entries:=entries||crest_private.book_line181(tenant,specialist,NULL,'book_shortage',amount,observed);
  WHEN 'owner_draw' THEN
    template_key:='P22';
    entries:=entries||crest_private.book_mapped181(tenant,'owner_draw','book_draw',amount,selected,observed);
  ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_CASH_PLAN_REQUIRED';
  END CASE;
  RETURN jsonb_build_object('template',template_key,'source',source,'money',money,'lines',entries);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_amount181(jsonb),
  crest_private.book_date181(jsonb),
  crest_private.book_money_valid181(jsonb),
  crest_private.book_cash_valid181(text,jsonb),
  crest_private.book_fixed181(uuid,text,date,timestamptz),
  crest_private.book_mapped181(uuid,text,text,bigint,date,timestamptz),
  crest_private.book_money181(uuid,text,date,timestamptz,jsonb,bigint),
  crest_private.book_count181(uuid,uuid,date,bigint,bigint,bigint),
  crest_private.book_cash_plan181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_amount181(jsonb),
  crest_private.book_date181(jsonb),
  crest_private.book_money_valid181(jsonb),
  crest_private.book_cash_valid181(text,jsonb),
  crest_private.book_fixed181(uuid,text,date,timestamptz),
  crest_private.book_mapped181(uuid,text,text,bigint,date,timestamptz),
  crest_private.book_money181(uuid,text,date,timestamptz,jsonb,bigint),
  crest_private.book_count181(uuid,uuid,date,bigint,bigint,bigint),
  crest_private.book_cash_plan181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- D03 amount plans. Tax, book methods and ownership must be supported by
-- the selected source and documents. There is no threshold or tax default.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_capital_valid181(k text,d jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE common constant text[]:=ARRAY['subjectId','label','category','vendor','ownershipEvidence','businessUseEvidence'];
BEGIN
  IF k IN ('asset_purchase','capitalize','prepayment') THEN
    IF (crest_private.unclassified_uuid(d->'subjectId') AND crest_private.business_transfer_text(d->'label',200)
      AND crest_private.business_transfer_text(d->'category',200) AND crest_private.business_transfer_text(d->'vendor',200)
      AND crest_private.unclassified_document(d->'ownershipEvidence') AND crest_private.unclassified_document(d->'businessUseEvidence'))
      IS NOT TRUE THEN RETURN false; END IF;
    d:=d-common;
    IF k<>'capitalize' THEN
      IF (crest_private.book_money_valid181(d->'money') AND crest_private.book_amount181(d->'taxCents')
        AND d->>'taxTreatment' IN ('included','recoverable') AND crest_private.unclassified_document(d->'taxReview'))
        IS NOT TRUE THEN RETURN false; END IF;
      d:=d-ARRAY['money','taxCents','taxTreatment','taxReview'];
    END IF;
    IF k='prepayment' THEN
      RETURN d-ARRAY['benefitStartsOn','benefitThroughOn']='{}'
        AND crest_private.book_date181(d->'benefitStartsOn') AND crest_private.book_date181(d->'benefitThroughOn')
        AND d->>'benefitStartsOn'<=d->>'benefitThroughOn';
    END IF;
    RETURN coalesce(d-ARRAY['placedInServiceOn','residualCents','method','usefulLifeMonths']='{}'
      AND (d->'placedInServiceOn'='null' OR crest_private.book_date181(d->'placedInServiceOn'))
      AND (d->'residualCents'='null' OR crest_private.book_amount181(d->'residualCents'))
      AND (d->'method'='null' OR crest_private.business_transfer_text(d->'method',200))
      AND (d->'usefulLifeMonths'='null' OR (crest_private.book_amount181(d->'usefulLifeMonths')
        AND d->>'usefulLifeMonths'<>'0')),false);
  ELSIF k IN ('depreciation','release') THEN
    IF (crest_private.book_date181(d->'startsOn') AND crest_private.book_date181(d->'throughOn')
      AND d->>'throughOn'>=d->>'startsOn') IS NOT TRUE THEN RETURN false; END IF;
    d:=d-ARRAY['startsOn','throughOn'];
    IF k='release' THEN RETURN d-'mappingId'='{}' AND crest_private.unclassified_uuid(d->'mappingId'); END IF;
    RETURN coalesce(d-ARRAY['placedInServiceOn','residualCents','method','usefulLifeMonths']='{}'
      AND crest_private.book_date181(d->'placedInServiceOn') AND crest_private.book_amount181(d->'residualCents')
      AND crest_private.business_transfer_text(d->'method',200)
      AND (d->'usefulLifeMonths'='null' OR (crest_private.book_amount181(d->'usefulLifeMonths')
        AND d->>'usefulLifeMonths'<>'0')),false);
  ELSIF k='recognition_reversal' THEN RETURN d='{}';
  ELSIF k='disposal' THEN
    RETURN coalesce(d-ARRAY['grossCents','taxCents','taxMappingId','taxReview','settlement','money','counterparty','claimReference']='{}'
      AND crest_private.book_amount181(d->'grossCents') AND crest_private.book_amount181(d->'taxCents')
      AND CASE WHEN d->>'taxCents'='0' THEN d->'taxMappingId'='null' ELSE crest_private.unclassified_uuid(d->'taxMappingId') END
      AND crest_private.unclassified_document(d->'taxReview') AND crest_private.business_transfer_text(d->'counterparty',200)
      AND CASE d->>'settlement'
        WHEN 'none' THEN d->>'grossCents'='0' AND d->'money'='null' AND d->'claimReference'='null'
        WHEN 'received' THEN d->>'grossCents'<>'0' AND crest_private.book_money_valid181(d->'money') AND d->'claimReference'='null'
        WHEN 'claim' THEN d->>'grossCents'<>'0' AND d->'money'='null' AND crest_private.business_transfer_text(d->'claimReference',200)
        ELSE false END,false);
  ELSIF k='supplier_credit' THEN
    RETURN coalesce(d-ARRAY['basisReductionCents','accumulatedReductionCents','recoveryCents','recoveryMappingId',
      'taxReductionCents','supplier','claimReference','unconditional','taxReview']='{}'
      AND crest_private.book_amount181(d->'basisReductionCents') AND crest_private.book_amount181(d->'accumulatedReductionCents')
      AND crest_private.book_amount181(d->'recoveryCents') AND crest_private.book_amount181(d->'taxReductionCents')
      AND CASE WHEN d->>'recoveryCents'='0' THEN d->'recoveryMappingId'='null'
        ELSE crest_private.unclassified_uuid(d->'recoveryMappingId') END
      AND crest_private.unclassified_document(d->'taxReview') AND crest_private.business_transfer_text(d->'supplier',200)
      AND crest_private.business_transfer_text(d->'claimReference',200) AND d->'unconditional'='true'::jsonb,false);
  END IF;
  RETURN false;
END $sql$;

CREATE FUNCTION crest_private.book_acquire181(
  tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d jsonb:=input->'detail'; k text:=input->>'kind'; prepaid boolean:=k='prepayment'; selected date:=(input->>'effectiveOn')::date;
  amount bigint:=(input->>'cents')::bigint; recoverable bigint:=0; source jsonb; entries jsonb; money jsonb; basis bigint;
  subject uuid:=(d->>'subjectId')::uuid; acquired date:=selected;
BEGIN
  IF EXISTS(SELECT FROM crest.unclassified_capital_resolutions c JOIN crest.unclassified_outflow_resolutions r
    ON (r.business_id,r.id)=(c.business_id,c.id) JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE c.business_id=tenant AND c.schedule->>'subjectId'=subject::text AND r.action='classify'
      AND (before_sequence IS NULL OR g.commit_sequence<before_sequence))
    OR EXISTS(SELECT FROM crest.opening_posted_components c WHERE c.business_id=tenant
       AND c.source_kind='equipment_cost' AND c.basis#>>'{source,detail,assetId}'=subject::text)
    OR (before_sequence IS NULL AND EXISTS(SELECT FROM crest.book_adjustments b WHERE b.business_id=tenant
      AND b.kind IN ('asset_purchase','capitalize','prepayment') AND (b.request#>>'{input,detail,subjectId}')::uuid=subject))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REGISTER_DISTINCT_SUBJECT_REQUIRED'; END IF;
  IF k='capitalize' THEN
    source:=crest_private.book_cost181(tenant,(input->>'costLineId')::uuid,amount,selected,before_sequence);
    SELECT e.effective_on INTO STRICT acquired FROM crest.journal_lines l
      JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
      JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
      WHERE (l.business_id,l.id)=(tenant,(source->>'rootLineId')::uuid);
  ELSE
    IF (d->>'taxCents')::bigint>amount THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PURCHASE_TAX_REQUIRED'; END IF;
    IF d->>'taxTreatment'='recoverable' THEN recoverable:=(d->>'taxCents')::bigint; END IF;
    money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',-amount);
  END IF;
  basis:=amount-recoverable;
  IF basis<=0 OR (d->>'residualCents')::bigint>basis OR (d->>'benefitStartsOn')::date<selected
    OR (d->>'placedInServiceOn')::date NOT BETWEEN acquired AND selected
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ACQUISITION_BASIS_REQUIRED'; END IF;
  entries:=jsonb_build_array(crest_private.book_mapped181(tenant,CASE WHEN prepaid THEN 'prepaid' ELSE 'fixed_asset' END,
    CASE WHEN prepaid THEN 'book_prepaid' ELSE 'book_basis' END,basis,selected,observed));
  IF recoverable>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,'purchase_tax_recoverable','book_tax_asset',recoverable,selected,observed);
  END IF;
  IF k='capitalize' THEN
    entries:=entries||crest_private.book_line181(tenant,(source->>'accountId')::uuid,(source->>'mappingId')::uuid,
      'book_cost_from',-amount,observed);
  ELSE
    entries:=entries||crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',-amount,observed);
  END IF;
  RETURN jsonb_build_object('template',CASE k WHEN 'capitalize' THEN 'P24' WHEN 'prepayment' THEN 'P12' ELSE 'P23' END,
    'source',source,'money',money,'lines',entries,'capital',jsonb_build_object('subjectId',subject,'acquiredOn',acquired,
      'basisCents',basis::text,'recoverableTaxCents',recoverable::text));
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_capital_valid181(text,jsonb),
  crest_private.book_acquire181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_capital_valid181(text,jsonb),
  crest_private.book_acquire181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- One register across directly paid, reclassified, opening and suspense
-- costs. All carrying amounts below are derived, never editable balances.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_register181(tenant uuid,focus uuid DEFAULT NULL,before_sequence bigint DEFAULT NULL)
RETURNS TABLE(id uuid,event_id uuid,origin text,asset_type text,subject_id uuid,label text,started date,
  acquired date,cost numeric,accumulated numeric,tax numeric,residual numeric,in_service date,
  benefit_start date,benefit_end date,method text,life text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  WITH roots AS (
    SELECT b.id,b.event_id,'reviewed' AS origin,
      CASE b.kind WHEN 'prepayment' THEN 'prepaid' ELSE 'fixed_asset' END AS asset_type,
      (b.review#>>'{capital,subjectId}')::uuid AS subject_id,b.request#>>'{input,detail,label}' AS label,
      (b.review#>>'{capital,acquiredOn}')::date AS acquired,
      (b.review#>>'{capital,basisCents}')::numeric AS cost,0::numeric AS accumulated,
      (b.review#>>'{capital,recoverableTaxCents}')::numeric AS tax,b.request#>'{input,detail}' AS detail
    FROM crest.book_adjustments b WHERE b.business_id=tenant AND b.kind IN ('asset_purchase','capitalize','prepayment')
      AND (focus IS NULL OR b.id=focus)
    UNION ALL
    SELECT r.id,r.event_id,'suspense',r.cause,(c.schedule->>'subjectId')::uuid,c.schedule->>'label',c.incurred_on,
      r.cents::numeric,0,0,c.schedule
    FROM crest.unclassified_outflow_resolutions r JOIN crest.unclassified_capital_resolutions c
      ON (c.business_id,c.id)=(r.business_id,r.id)
    WHERE r.business_id=tenant AND r.action='classify' AND r.cause IN ('fixed_asset','prepaid')
      AND (focus IS NULL OR r.id=focus)
    UNION ALL
    SELECT p.id,o.event_id,'opening',CASE p.source_kind WHEN 'prepaid' THEN 'prepaid' ELSE 'fixed_asset' END,
      coalesce((p.basis#>>'{source,detail,assetId}')::uuid,p.id),
      coalesce(p.basis#>>'{source,detail,description}',p.basis#>>'{source,detail,purpose}'),
      coalesce(p.basis#>>'{source,detail,acquiredOn}',p.basis#>>'{source,detail,paidOn}')::date,
      p.debit_cents::numeric-p.credit_cents,coalesce((
        SELECT sum(x.credit_cents::numeric-x.debit_cents) FROM crest.opening_posted_components x
        WHERE (x.business_id,x.cutover_id,x.source_kind)=(tenant,p.cutover_id,'accumulated_depreciation')
         AND x.basis#>>'{source,detail,assetId}'=p.basis#>>'{source,detail,assetId}'),0),0,
      jsonb_build_object('benefitStartsOn',p.basis#>>'{source,detail,benefitFrom}',
        'benefitThroughOn',p.basis#>>'{source,detail,benefitThrough}')
    FROM crest.opening_posted_components p JOIN crest.opening_cutovers o ON (o.business_id,o.id)=(p.business_id,p.cutover_id)
    WHERE p.business_id=tenant AND p.source_kind IN ('equipment_cost','prepaid') AND (focus IS NULL OR p.id=focus)
  )
  SELECT r.id,r.event_id,r.origin,r.asset_type,r.subject_id,r.label,e.effective_on,r.acquired,r.cost,r.accumulated,r.tax,
    (r.detail->>'residualCents')::numeric,(r.detail->>'placedInServiceOn')::date,(r.detail->>'benefitStartsOn')::date,
    (r.detail->>'benefitThroughOn')::date,r.detail->>'method',r.detail->>'usefulLifeMonths'
  FROM roots r JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,r.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE before_sequence IS NULL OR g.commit_sequence<before_sequence
$sql$;

CREATE FUNCTION crest_private.book_capital_deltas181(tenant uuid,focus uuid,before_sequence bigint)
RETURNS TABLE(id uuid,origin_id uuid,kind text,reverses_id uuid,cost numeric,recognized numeric,tax numeric,returned numeric,
 starts_on date,through_on date,detail jsonb,digest text,effective_on date,ordinal bigint)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  WITH deltas AS (
    SELECT b.id,(b.request#>>'{input,targetId}')::uuid AS origin_id,b.kind,b.event_id,b.reverses_id,
      CASE b.kind WHEN 'supplier_credit' THEN -(b.request#>>'{input,detail,basisReductionCents}')::numeric
        -CASE WHEN b.review#>>'{source,assetType}'='prepaid' THEN (b.request#>>'{input,detail,recoveryCents}')::numeric ELSE 0 END
        ELSE 0::numeric END AS cost,
      CASE b.kind WHEN 'supplier_credit' THEN -CASE WHEN b.review#>>'{source,assetType}'='prepaid'
        THEN (b.request#>>'{input,detail,recoveryCents}')::numeric ELSE (b.request#>>'{input,detail,accumulatedReductionCents}')::numeric END
        WHEN 'recognition_reversal' THEN -b.cents::numeric WHEN 'disposal' THEN 0 ELSE b.cents::numeric END AS recognized,
      -coalesce((b.request#>>'{input,detail,taxReductionCents}')::numeric,0) AS tax,
      CASE b.kind WHEN 'supplier_credit' THEN b.cents::numeric ELSE 0 END AS returned,
      (b.request#>>'{input,detail,startsOn}')::date AS starts_on,(b.request#>>'{input,detail,throughOn}')::date AS through_on,
      b.request#>'{input,detail}' AS detail,b.source_sha256 AS digest
    FROM crest.book_adjustments b WHERE b.business_id=tenant AND b.kind IN (
      'release','depreciation','recognition_reversal','disposal','supplier_credit')
      AND (focus IS NULL OR (b.request#>>'{input,targetId}')::uuid=focus)
    UNION ALL
    SELECT h.id,h.origin_id,h.kind,h.event_id,h.reverses_id,0,CASE h.action WHEN 'post' THEN h.cents::numeric ELSE -h.cents::numeric END,
      0,0,h.starts_on,h.through_on,h.request->'review',h.source_sha256
    FROM crest.capital_recognition_events h WHERE h.business_id=tenant AND (focus IS NULL OR h.origin_id=focus)
    UNION ALL
    SELECT r.id,r.reverses_id,r.cause,r.event_id,NULL,-r.cents::numeric,0,0,r.cents::numeric,NULL,NULL,NULL,r.source_sha256
    FROM crest.unclassified_outflow_resolutions r WHERE r.business_id=tenant AND r.action='reverse'
      AND r.cause IN ('fixed_asset','prepaid') AND (focus IS NULL OR r.reverses_id=focus)
  )
  SELECT d.id,d.origin_id,d.kind,d.reverses_id,d.cost,d.recognized,d.tax,d.returned,d.starts_on,d.through_on,d.detail,d.digest,
    e.effective_on,g.commit_sequence
  FROM deltas d JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,d.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE before_sequence IS NULL OR g.commit_sequence<before_sequence
$sql$;

CREATE FUNCTION crest_private.book_basis181(tenant uuid,focus uuid,selected date,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  r record; s record; basis numeric; recognized numeric; remaining_tax numeric; residual numeric; service date;
BEGIN
  SELECT * INTO STRICT r FROM crest_private.book_register181(tenant,focus,before_sequence);
  WITH deltas AS MATERIALIZED (
    SELECT * FROM crest_private.book_capital_deltas181(tenant,focus,before_sequence)
  ), dated AS (
    SELECT greatest(selected,d.effective_on) AS day,d.cost,d.recognized FROM deltas d
    UNION ALL SELECT selected,r.cost,r.accumulated
  ), boundaries AS (
    SELECT day,sum(sum(dated.cost-dated.recognized)) OVER(ORDER BY day) AS remaining,
      sum(sum(dated.recognized)) OVER(ORDER BY day) AS assessed FROM dated GROUP BY day
  )
  SELECT r.cost+coalesce(sum(d.cost),0) AS cost,r.accumulated+coalesce(sum(d.recognized),0) AS accumulated,
    r.tax+coalesce(sum(d.tax),0) AS tax,r.cost+r.tax-coalesce(sum(d.returned),0) AS refundable,
    coalesce(max(d.effective_on),r.started) AS last_on,max(d.effective_on) FILTER(WHERE d.kind='disposal') AS disposed,
    (array_agg(d.detail ORDER BY d.ordinal) FILTER(WHERE d.recognized>0 AND d.starts_on IS NOT NULL))[1] AS first_review,
    (SELECT min(remaining) FROM boundaries) AS available,(SELECT min(assessed) FROM boundaries) AS reversible,
    crest_private.clearing_hash177(jsonb_build_array(r.id,r.cost,r.accumulated,r.tax,
       jsonb_agg(jsonb_build_array(d.id,d.effective_on,d.ordinal::text,d.digest) ORDER BY d.ordinal,d.id))) AS digest
  INTO s FROM deltas d;
  basis:=s.cost;recognized:=s.accumulated;remaining_tax:=s.tax;
  residual:=coalesce(r.residual,(s.first_review->>'residualCents')::numeric);
  service:=coalesce(r.in_service,(s.first_review->>'placedInServiceOn')::date);
  IF selected<r.started OR r.acquired IS NULL OR r.label IS NULL OR s.refundable<0 OR s.available<0 OR s.reversible<0
    OR remaining_tax<0 OR basis<0 OR recognized<0 OR recognized>basis
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_CAPITAL_HISTORY_REQUIRED'; END IF;
  RETURN jsonb_build_object('id',r.id,'eventId',r.event_id,'origin',r.origin,'assetType',r.asset_type,'subjectId',r.subject_id,
    'label',r.label,'startedOn',r.started,'acquiredOn',r.acquired,'basisCents',basis::text,'recognizedCents',recognized::text,
    'recoverableTaxCents',remaining_tax::text,'refundableCents',s.refundable::text,'carryingCents',CASE WHEN s.disposed IS NULL THEN (basis-recognized)::text ELSE '0' END,
    'residualCents',residual::text,'placedInServiceOn',service,'benefitStartsOn',r.benefit_start,'benefitThroughOn',r.benefit_end,
    'method',coalesce(r.method,s.first_review->>'method'),'usefulLifeMonths',coalesce(r.life,s.first_review->>'usefulLifeMonths'),
    'availableCents',s.available::text,'reversibleCents',s.reversible::text,'lastOn',s.last_on,'disposedOn',s.disposed,
    'historySha256',s.digest);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_register181(uuid,uuid,bigint),
  crest_private.book_capital_deltas181(uuid,uuid,bigint),
  crest_private.book_basis181(uuid,uuid,date,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_register181(uuid,uuid,bigint),
  crest_private.book_capital_deltas181(uuid,uuid,bigint),
  crest_private.book_basis181(uuid,uuid,date,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- Manual recognition and corrections use the original basis, service
-- chronology and an adviser calculation. A disposal removes the whole item.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_category181(
  tenant uuid,mapping uuid,tag text,signed_amount bigint,selected date,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE m crest.account_mapping_versions;
BEGIN
  SELECT * INTO m FROM crest.account_mapping_versions v WHERE (v.business_id,v.id)=(tenant,mapping)
    AND v.created_at<=observed AND v.effective_from<=selected;
  IF m.id IS NULL OR NOT (crest_private.expense_category_mapping_purpose(m.purpose)
       OR (tag='book_recovery' AND m.purpose IN ('depreciation_expense','disposal_loss')))
    OR NOT EXISTS(SELECT FROM crest.accounts a WHERE (a.business_id,a.id)=(tenant,m.account_id)
      AND a.account_type='expense' AND a.control_kind IS NULL AND
        (crest_private.book_ordinary181(a) OR m.purpose IN ('depreciation_expense','disposal_loss')))
    OR (crest_private.book_fixed181(tenant,m.purpose,selected,observed)).id<>mapping
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EXPENSE_MAPPING_REQUIRED'; END IF;
  RETURN crest_private.book_line181(tenant,m.account_id,m.id,tag,signed_amount,observed);
END $sql$;

CREATE FUNCTION crest_private.book_recognize181(
  tenant uuid,input jsonb,source jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind'; d jsonb:=input->'detail'; amount bigint:=(input->>'cents')::bigint;
  focus uuid:=(source->>'id')::uuid; selected date:=(input->>'effectiveOn')::date;
  first_on date:=(d->>'startsOn')::date;last_on date:=(d->>'throughOn')::date;
  prepaid boolean:=source->>'assetType'='prepaid';entries jsonb; original crest.book_adjustments;
  residual bigint:=coalesce((d->>'residualCents')::bigint,0);service date:=(d->>'placedInServiceOn')::date;
BEGIN
  IF source->>'disposedOn' IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DISPOSED'; END IF;
  IF k='recognition_reversal' THEN
    SELECT b.* INTO original FROM crest.book_adjustments b
    JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE (b.business_id,b.id,b.cents,b.review#>>'{source,id}')=(tenant,(input->>'reversesId')::uuid,amount,focus::text)
      AND b.effective_on<=selected AND b.kind IN ('release','depreciation')
      AND b.source_sha256=crest_private.book_digest181(b) AND (before_sequence IS NULL OR g.commit_sequence<before_sequence);
    IF NOT FOUND OR amount>(source->>'reversibleCents')::numeric OR EXISTS(
      SELECT FROM crest_private.book_capital_deltas181(tenant,focus,before_sequence) x WHERE x.reverses_id=original.id)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ORIGINAL_REQUIRED'; END IF;
    SELECT jsonb_agg(crest_private.book_line181(tenant,(x->>'accountId')::uuid,(x->>'mappingId')::uuid,x->>'purpose',
        (x->>'creditCents')::bigint-(x->>'debitCents')::bigint,observed) ORDER BY n)
    INTO entries FROM jsonb_array_elements(original.review->'lines') WITH ORDINALITY f(x,n);
  ELSE
    IF (k='release')<>prepaid OR last_on>selected OR first_on<(source->>'startedOn')::date
      OR amount::numeric+residual>(source->>'availableCents')::numeric OR EXISTS(
        WITH prior AS MATERIALIZED (SELECT * FROM crest_private.book_capital_deltas181(tenant,focus,before_sequence))
        SELECT FROM prior p WHERE p.starts_on<=last_on AND p.through_on>=first_on AND p.recognized>0 AND p.reverses_id IS NULL
          AND p.recognized+coalesce((SELECT sum(r.recognized) FROM prior r
            WHERE r.reverses_id=p.id AND r.effective_on<=selected),0)>0)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_BENEFIT_CAPACITY_REQUIRED'; END IF;
    IF prepaid THEN
      IF first_on<(source->>'benefitStartsOn')::date OR last_on>(source->>'benefitThroughOn')::date THEN
        RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PREPAID_BENEFIT_REQUIRED';
      END IF;
      entries:=jsonb_build_array(crest_private.book_category181(tenant,(d->>'mappingId')::uuid,'book_release',amount,selected,observed),
        crest_private.book_mapped181(tenant,'prepaid','book_prepaid',-amount,selected,observed));
    ELSE
      IF service<(source->>'acquiredOn')::date OR service>first_on
        OR EXISTS(SELECT FROM unnest(ARRAY['residualCents','placedInServiceOn','method','usefulLifeMonths']) axis
          WHERE source->>axis IS NOT NULL AND d->>axis IS DISTINCT FROM source->>axis)
      THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DEPRECIATION_REVIEW_REQUIRED'; END IF;
      entries:=jsonb_build_array(crest_private.book_mapped181(tenant,'depreciation_expense','book_depreciation',amount,selected,observed),
        crest_private.book_mapped181(tenant,'accumulated_depreciation','book_accumulated',-amount,selected,observed));
    END IF;
  END IF;
  RETURN jsonb_build_object('template',CASE WHEN prepaid THEN 'P32' ELSE 'P25' END,'source',source,'lines',entries);
END $sql$;

CREATE FUNCTION crest_private.book_dispose181(
  tenant uuid,zone text,input jsonb,source jsonb,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  selected date:=(input->>'effectiveOn')::date; d jsonb:=input->'detail'; basis bigint:=(source->>'basisCents')::bigint;
  gross bigint:=(d->>'grossCents')::bigint; tax bigint:=(d->>'taxCents')::bigint; net bigint;
  accumulated bigint:=(source->>'recognizedCents')::bigint; difference bigint;
  entries jsonb:='[]'; money jsonb; jurisdiction jsonb; t crest.tax_payable_mapping_versions;
BEGIN
  IF source->>'assetType'<>'fixed_asset' OR source->>'disposedOn' IS NOT NULL OR basis<>(input->>'cents')::bigint
    OR (source->>'lastOn')::date>selected OR tax>gross OR accumulated>basis THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_FULL_DISPOSAL_REQUIRED';
  END IF;
  net:=gross-tax;difference:=net-(basis-accumulated);
  IF gross>0 THEN
    IF d->>'settlement'='received' THEN
      money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',gross);
      entries:=entries||crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',gross,observed);
    ELSE
      entries:=entries||crest_private.book_mapped181(tenant,'other_receivable','book_claim',gross,selected,observed);
    END IF;
  END IF;
  IF accumulated>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,'accumulated_depreciation','book_accumulated',accumulated,selected,observed);
  END IF;
  IF difference<0 THEN entries:=entries||crest_private.book_mapped181(tenant,'disposal_loss','book_loss',-difference,selected,observed); END IF;
  entries:=entries||crest_private.book_mapped181(tenant,'fixed_asset','book_basis',-basis,selected,observed);
  IF difference>0 THEN entries:=entries||crest_private.book_mapped181(tenant,'disposal_gain','book_gain',-difference,selected,observed); END IF;
  IF tax>0 THEN
    SELECT m.* INTO t FROM crest.tax_payable_mapping_versions m JOIN crest.accounts a
      ON (a.business_id,a.id)=(m.business_id,m.account_id)
    WHERE (m.business_id,m.id)=(tenant,(d->>'taxMappingId')::uuid) AND m.effective_from<=selected AND m.created_at<=observed
      AND crest_private.invoice_tax_payable_account_matches(a) AND NOT EXISTS(
        SELECT FROM crest.tax_payable_mapping_versions later WHERE (later.business_id,later.jurisdiction)=(tenant,m.jurisdiction)
          AND later.effective_from<=selected AND later.created_at<=observed AND later.version>m.version);
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DISPOSAL_TAX_REQUIRED'; END IF;
    jurisdiction:=jsonb_build_object('id',t.id,'jurisdiction',t.jurisdiction,'cents',tax::text);
    entries:=entries||crest_private.book_line181(tenant,t.account_id,NULL,'book_tax',-tax,observed);
  END IF;
  RETURN jsonb_build_object('template','P26','source',source,'lines',entries,'money',money,'tax',jurisdiction,
    'disposal',jsonb_build_object('netCents',net::text,'differenceCents',difference::text));
END $sql$;

-- The adviser names each component. A reduction of accumulated depreciation
-- is a debit. A recoverable purchase-tax reduction is a credit to 1180.
CREATE FUNCTION crest_private.book_supplier_credit181(tenant uuid,input jsonb,source jsonb,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d jsonb:=input->'detail'; selected date:=(input->>'effectiveOn')::date; amount bigint:=(input->>'cents')::bigint;
  basis bigint:=(d->>'basisReductionCents')::bigint; accumulated bigint:=(d->>'accumulatedReductionCents')::bigint;
  recovery bigint:=(d->>'recoveryCents')::bigint; tax bigint:=(d->>'taxReductionCents')::bigint;
  prepaid boolean:=source->>'assetType'='prepaid'; disposed boolean:=source->>'disposedOn' IS NOT NULL; entries jsonb;
  residual numeric:=coalesce((source->>'residualCents')::numeric,0);
BEGIN
  IF amount::numeric+accumulated<>basis::numeric+recovery+tax OR amount>(source->>'refundableCents')::numeric
    OR tax>(source->>'recoverableTaxCents')::numeric OR (source->>'lastOn')::date>selected
    OR (disposed AND (basis<>0 OR accumulated<>0))
    OR (prepaid AND (accumulated<>0 OR recovery>(source->>'recognizedCents')::numeric))
    OR accumulated>(source->>'recognizedCents')::numeric OR basis>(source->>'basisCents')::numeric
    OR basis-accumulated>(source->>'carryingCents')::numeric
    OR (basis<(source->>'basisCents')::numeric AND (source->>'carryingCents')::numeric-basis+accumulated<residual)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_SUPPLIER_COMPONENTS_REQUIRED'; END IF;
  entries:=jsonb_build_array(crest_private.book_mapped181(tenant,'other_receivable','book_claim',amount,selected,observed));
  IF accumulated>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,'accumulated_depreciation','book_accumulated',accumulated,selected,observed);
  END IF;
  IF basis>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,CASE WHEN prepaid THEN 'prepaid' ELSE 'fixed_asset' END,
      CASE WHEN prepaid THEN 'book_prepaid' ELSE 'book_basis' END,-basis,selected,observed);
  END IF;
  IF recovery>0 THEN
    entries:=entries||crest_private.book_category181(tenant,(d->>'recoveryMappingId')::uuid,'book_recovery',-recovery,selected,observed);
  END IF;
  IF tax>0 THEN
    entries:=entries||crest_private.book_mapped181(tenant,'purchase_tax_recoverable','book_tax_asset',-tax,selected,observed);
  END IF;
  RETURN jsonb_build_object('template','P16','source',source,'lines',entries);
END $sql$;

CREATE FUNCTION crest_private.book_capital_plan181(
  tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE k text:=input->>'kind'; source jsonb;
BEGIN
  IF k IN ('capitalize','prepayment','asset_purchase') THEN
    RETURN crest_private.book_acquire181(tenant,zone,input,observed,before_sequence);
  END IF;
  source:=crest_private.book_basis181(tenant,(input->>'targetId')::uuid,(input->>'effectiveOn')::date,before_sequence);
  CASE k
    WHEN 'depreciation','release','recognition_reversal' THEN
      RETURN crest_private.book_recognize181(tenant,input,source,observed,before_sequence);
    WHEN 'disposal' THEN RETURN crest_private.book_dispose181(tenant,zone,input,source,observed);
    WHEN 'supplier_credit' THEN RETURN crest_private.book_supplier_credit181(tenant,input,source,observed);
    ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_CAPITAL_PLAN_REQUIRED';
  END CASE;
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_category181(uuid,uuid,text,bigint,date,timestamptz),
  crest_private.book_recognize181(uuid,jsonb,jsonb,timestamptz,bigint),
  crest_private.book_dispose181(uuid,text,jsonb,jsonb,timestamptz),
  crest_private.book_supplier_credit181(uuid,jsonb,jsonb,timestamptz),
  crest_private.book_capital_plan181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_category181(uuid,uuid,text,bigint,date,timestamptz),
  crest_private.book_recognize181(uuid,jsonb,jsonb,timestamptz,bigint),
  crest_private.book_dispose181(uuid,text,jsonb,jsonb,timestamptz),
  crest_private.book_supplier_credit181(uuid,jsonb,jsonb,timestamptz),
  crest_private.book_capital_plan181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- Same-day payment from a dedicated account, including a personal share
-- (draw) and several business purposes on one validated expense revision.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_split_valid181(d jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE k constant text[]:=ARRAY['money','revision','parts','personalCents','personalTaxCents','taxCents',
  'taxTreatment','receiptId','missingReceiptReason','unknownVendorReason']; part jsonb; gross numeric; tax numeric;
BEGIN
  IF (d?&k AND d-k='{}' AND crest_private.book_money_valid181(d->'money')
    AND crest_private.book_amount181(d->'revision') AND d->>'revision'<>'0'
    AND jsonb_typeof(d->'parts')='array' AND crest_private.book_amount181(d->'personalCents')
    AND crest_private.book_amount181(d->'personalTaxCents') AND crest_private.book_amount181(d->'taxCents')
    AND CASE WHEN d->>'taxCents'='0' THEN d->>'taxTreatment'='none' ELSE d->>'taxTreatment'='verified_nonrecoverable' END
    AND CASE WHEN d->'receiptId'='null' THEN crest_private.business_transfer_text(d->'missingReceiptReason',1000)
      ELSE crest_private.unclassified_uuid(d->'receiptId') AND d->'missingReceiptReason'='null' END
    AND (d->'unknownVendorReason'='null' OR crest_private.business_transfer_text(d->'unknownVendorReason',1000)))
      IS NOT TRUE THEN RETURN false; END IF;
  IF jsonb_array_length(d->'parts') NOT BETWEEN 1 AND 40 THEN RETURN false; END IF;
  gross:=(d->>'personalCents')::numeric;tax:=(d->>'personalTaxCents')::numeric;
  IF tax>gross THEN RETURN false; END IF;
  FOR part IN SELECT * FROM jsonb_array_elements(d->'parts') LOOP
    IF (jsonb_typeof(part)='object' AND part-ARRAY['mappingId','cents','taxCents']='{}'
      AND crest_private.unclassified_uuid(part->'mappingId') AND crest_private.book_amount181(part->'cents')
      AND part->>'cents'<>'0' AND crest_private.book_amount181(part->'taxCents')) IS NOT TRUE THEN RETURN false; END IF;
    IF (part->>'taxCents')::numeric>(part->>'cents')::numeric THEN RETURN false; END IF;
    tax:=tax+(part->>'taxCents')::numeric;
  END LOOP;
  RETURN tax=(d->>'taxCents')::numeric AND
    (SELECT count(DISTINCT p->>'mappingId') FROM jsonb_array_elements(d->'parts') p)=jsonb_array_length(d->'parts');
END $sql$;

CREATE FUNCTION crest_private.book_purchase181(
  tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d jsonb:=input->'detail'; selected date:=(input->>'effectiveOn')::date;
  amount bigint:=(input->>'cents')::bigint; personal bigint:=(d->>'personalCents')::bigint;
  draft crest.expense_revisions; mapping crest.account_mapping_versions; part jsonb; entries jsonb:='[]'; money jsonb;
  receipt_sha text; source jsonb;
BEGIN
  SELECT * INTO draft FROM crest.expense_revisions r WHERE (r.business_id,r.expense_id)=(tenant,(input->>'targetId')::uuid)
    ORDER BY r.revision DESC LIMIT 1;
  IF NOT FOUND OR (draft.revision,draft.payload->>'paidOn',draft.payload->>'currency',draft.payload->>'amountCents',
      draft.payload->'voided',draft.payload->>'vendor' IS NULL) IS DISTINCT FROM
        ((d->>'revision')::bigint,selected::text,'USD',amount::text,'false'::jsonb,d->>'unknownVendorReason' IS NOT NULL)
    OR draft.recorded_at>observed OR (before_sequence IS NULL AND EXISTS(SELECT FROM crest.posted_expenses p
      WHERE (p.business_id,p.expense_id)=(tenant,draft.expense_id))) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EXPENSE_REVISION_REQUIRED';
  END IF;
  IF d->>'receiptId' IS NOT NULL THEN
    SELECT crest_private.clearing_hash177(r.candidate) INTO receipt_sha FROM crest.expense_receipt_revisions r
    WHERE (r.business_id,r.expense_id,r.expense_revision,r.receipt_id,r.revision)=
      (tenant,draft.expense_id,draft.revision,(d->>'receiptId')::uuid,2)
      AND r.candidate IS NOT NULL AND r.recorded_at<=observed;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EXPENSE_RECEIPT_REQUIRED'; END IF;
  END IF;
  mapping:=crest_private.book_fixed181(tenant,'category_'||(draft.payload->>'category'),selected,observed);
  IF d#>>'{parts,0,mappingId}' IS DISTINCT FROM mapping.id::text OR
    (SELECT sum((p->>'cents')::numeric) FROM jsonb_array_elements(d->'parts') p)+personal<>amount
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PURCHASE_SPLIT_REQUIRED'; END IF;
  FOR part IN SELECT * FROM jsonb_array_elements(d->'parts') LOOP
    entries:=entries||crest_private.book_category181(tenant,(part->>'mappingId')::uuid,'book_split',
      (part->>'cents')::bigint,selected,observed);
  END LOOP;
  IF personal>0 THEN entries:=entries||crest_private.book_mapped181(tenant,'owner_draw','book_draw',personal,selected,observed); END IF;
  money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',-amount);
  entries:=entries||crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',-amount,observed);
  source:=jsonb_build_object('id',draft.expense_id,'revision',draft.revision::text,'startedOn',selected,
    'label',draft.payload->>'description','vendor',draft.payload->>'vendor','receiptSha256',receipt_sha,
    'historySha256',crest_private.clearing_hash177(draft.payload),'businessCents',(amount-personal)::text);
  RETURN jsonb_build_object('template','P12','source',source,'lines',entries,'money',money);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_split_valid181(jsonb),
  crest_private.book_purchase181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_split_valid181(jsonb),
  crest_private.book_purchase181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- P38 retains an unresolved shortage/overage and its owner follow-up.
-- A loss, a verified gain and a genuine return of cash are distinct plans.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_variance_valid181(k text,d jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT coalesce(CASE
    WHEN k IN ('short_count','excess_count') THEN
      d-ARRAY['money','countedCents','dueOn','investigation']='{}' AND crest_private.book_money_valid181(d->'money')
      AND crest_private.book_amount181(d->'countedCents') AND crest_private.book_date181(d->'dueOn')
      AND crest_private.business_transfer_text(d->'investigation',500)
    WHEN k IN ('verify_loss','verify_gain') THEN
      d-ARRAY['cause','claimsExcluded']='{}' AND d->'claimsExcluded'='true'::jsonb
      AND crest_private.business_transfer_text(d->'cause',500)
    WHEN k IN ('recover_cash','return_cash') THEN
      d-ARRAY['money','counterparty']='{}' AND crest_private.book_money_valid181(d->'money')
      AND crest_private.business_transfer_text(d->'counterparty',200)
    ELSE false END,false)
$sql$;

CREATE FUNCTION crest_private.book_variances181(tenant uuid,last_on date,focus uuid DEFAULT NULL,before_sequence bigint DEFAULT NULL)
RETURNS TABLE(id uuid,kind text,account_id uuid,mapping_id uuid,started date,due date,task text,
  as_of numeric,remaining numeric,digest text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
  WITH relevant AS MATERIALIZED (
    SELECT b.id,b.kind,b.effective_on,b.request,b.review,b.cents::numeric AS cents,b.source_sha256,g.commit_sequence
    FROM crest.book_adjustments b JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE b.business_id=tenant AND b.kind IN ('short_count','excess_count','verify_loss','verify_gain','recover_cash','return_cash')
      AND (focus IS NULL OR b.id=focus OR b.request#>>'{input,targetId}'=focus::text)
      AND (before_sequence IS NULL OR g.commit_sequence<before_sequence)
  ), settled AS (
    SELECT r.request#>>'{input,targetId}' AS target,sum(r.cents) AS consumed,
      sum(r.cents) FILTER(WHERE r.effective_on<=last_on) AS dated,
      jsonb_agg(r.source_sha256 ORDER BY r.commit_sequence) AS changes
    FROM relevant r WHERE r.kind NOT IN ('short_count','excess_count') GROUP BY 1
  )
  SELECT r.id,CASE r.kind WHEN 'short_count' THEN 'outflow' ELSE 'inflow' END,
    (r.review#>>'{lines,1,accountId}')::uuid,(r.review#>>'{lines,1,mappingId}')::uuid,
    r.effective_on,(r.request#>>'{input,detail,dueOn}')::date,r.request#>>'{input,detail,investigation}',
    r.cents-coalesce(s.dated,0),r.cents-coalesce(s.consumed,0),
    crest_private.clearing_hash177(jsonb_build_array(r.source_sha256,s.changes))
  FROM relevant r LEFT JOIN settled s ON s.target=r.id::text
  WHERE r.kind IN ('short_count','excess_count') AND r.effective_on<=last_on
$sql$;

CREATE FUNCTION crest_private.book_variance181(tenant uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind';d jsonb:=input->'detail';amount bigint:=(input->>'cents')::bigint;
  selected date:=(input->>'effectiveOn')::date; signed_amount bigint; money jsonb; source jsonb;
  short boolean:=k IN ('short_count','recover_cash','verify_loss');position record;entries jsonb; expense uuid;
BEGIN
  signed_amount:=CASE WHEN k IN ('short_count','return_cash','verify_gain') THEN -amount ELSE amount END;
  IF k IN ('excess_count','short_count','recover_cash','return_cash') THEN
    money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',signed_amount);
    IF money->>'kind'<>'cash' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PHYSICAL_CASH_REQUIRED'; END IF;
    entries:=jsonb_build_array(crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',signed_amount,observed));
  END IF;
  IF k IN ('short_count','excess_count') THEN
    IF (d->>'dueOn')::date<selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_COUNT_TASK_REQUIRED'; END IF;
    source:=crest_private.book_count181(tenant,(money->>'accountId')::uuid,selected,before_sequence,
      (d->>'countedCents')::bigint,signed_amount);
    entries:=entries||crest_private.book_mapped181(tenant,CASE WHEN short THEN 'suspense_outflow' ELSE 'unidentified_inflow' END,
      'book_variance',-signed_amount,selected,observed);
  ELSE
    SELECT * INTO position FROM crest_private.book_variances181(tenant,selected,(input->>'targetId')::uuid,before_sequence);
    IF NOT FOUND OR (position.kind='outflow')<>short OR position.remaining<amount THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_COUNT_CAPACITY_REQUIRED';
    END IF;
    IF k='verify_gain' THEN entries:=jsonb_build_array(crest_private.book_mapped181(tenant,'other_income','book_income',-amount,selected,observed));
    ELSIF k='verify_loss' THEN
      SELECT a.id INTO expense FROM crest.accounts a WHERE (a.business_id,a.code)=(tenant,'6100') AND crest_private.book_ordinary181(a);
      entries:=jsonb_build_array(crest_private.book_line181(tenant,expense,NULL,'book_shortage',amount,observed));
    END IF;
    entries:=entries||crest_private.book_line181(tenant,position.account_id,position.mapping_id,'book_variance',-signed_amount,observed);
    source:=jsonb_build_object('id',position.id,'label',position.task,'dueOn',position.due,'startedOn',position.started,
      'availableCents',position.remaining::text,'historySha256',position.digest);
  END IF;
  RETURN jsonb_build_object('template','P38','source',source,'money',money,'lines',entries);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_variance_valid181(text,jsonb),
  crest_private.book_variances181(uuid,date,uuid,bigint),
  crest_private.book_variance181(uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_variance_valid181(text,jsonb),
  crest_private.book_variances181(uuid,date,uuid,bigint),
  crest_private.book_variance181(uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- Owner-paid costs do not invent a withdrawal from a Crest channel.
-- Personal portions never enter the business journal. A due-owner balance
-- remains a real, consumable obligation with the normal repayment controls.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_owner_valid181(k text,d jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE p jsonb:=d->'payment';
BEGIN
  IF k='owner_deposit' THEN RETURN d-'money'='{}' AND crest_private.book_money_valid181(d->'money'); END IF;
  IF k='reduce_supplier_bill' THEN
    RETURN coalesce(d-ARRAY['unconditional','creditReference']='{}' AND d->'unconditional'='true'
      AND crest_private.business_transfer_text(d->'creditReference',200),false);
  END IF;
  IF (jsonb_typeof(p)='object' AND p-ARRAY['idNamespace','externalId','rawReference','confirmed']='{}'
      AND jsonb_typeof(p->'idNamespace')='string' AND p->>'idNamespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
      AND crest_private.business_transfer_text(p->'externalId',200) AND crest_private.business_transfer_text(p->'rawReference',1000)
      AND p->'confirmed'='true' AND d->>'funding' IN ('contribution','reimbursement_due')) IS NOT TRUE THEN RETURN false; END IF;
  d:=d-ARRAY['payment','funding'];
  IF k='owner_ap_payment' THEN RETURN d='{}'; END IF;
  RETURN coalesce(k='owner_purchase' AND d-ARRAY['grossCents','excludedCents','taxCents','taxTreatment',
      'vendor','mappingId','description','taxReview']='{}'
    AND crest_private.book_amount181(d->'grossCents') AND crest_private.book_amount181(d->'excludedCents')
    AND crest_private.book_amount181(d->'taxCents') AND d->>'taxTreatment' IN ('included','recoverable')
    AND crest_private.business_transfer_text(d->'vendor',200) AND crest_private.business_transfer_text(d->'description',500)
    AND crest_private.unclassified_uuid(d->'mappingId') AND crest_private.unclassified_document(d->'taxReview'),false);
END $sql$;

CREATE FUNCTION crest_private.book_payable181(
  tenant uuid,payable uuid,amount bigint,selected date,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE cap jsonb; available numeric;
BEGIN
  cap:=crest_private.supplier_payable_capacity_context(tenant,payable,before_sequence);
  WITH dated AS (
    SELECT selected AS day,(cap->>'originalCents')::numeric AS cents
    UNION ALL SELECT greatest(selected,x.effective_on),-x.signed_paid
      FROM crest_private.supplier_payable_settlement_deltas(tenant,payable) x
      WHERE before_sequence IS NULL OR x.commit_sequence<before_sequence
  ), positions AS (SELECT sum(sum(cents)) OVER(ORDER BY day) AS balance FROM dated GROUP BY day)
  SELECT min(balance) INTO available FROM positions;
  IF cap IS NULL OR (cap->>'originEffectiveOn')::date>selected OR available<amount THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_BILL_REMAINING_REQUIRED';
  END IF;
  RETURN jsonb_build_object('id',payable,'startedOn',cap->'originEffectiveOn','eventId',cap->'originEventId',
    'historySha256',cap->'sourceSha256','availableCents',available::text,'accountId',cap->'payableAccountId',
    'mappingId',cap->'payableMappingId','label',coalesce(cap#>>'{sourceReview,vendorName}','Supplier bill'));
END $sql$;

CREATE FUNCTION crest_private.book_owner181(
  tenant uuid,actor uuid,zone text,input jsonb,observed timestamptz,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  k text:=input->>'kind'; selected date:=(input->>'effectiveOn')::date; amount bigint:=(input->>'cents')::bigint;
  d jsonb:=input->'detail'; funding text:=d->>'funding'; money jsonb; source jsonb; entries jsonb;
  payable uuid:=(input->>'targetId')::uuid; original jsonb; tax bigint:=0; template_key text;
BEGIN
  IF k IN ('owner_purchase','owner_ap_payment') AND before_sequence IS NULL AND EXISTS(
    SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.created_by)=(tenant,actor)
      AND b.kind IN ('owner_purchase','owner_ap_payment') AND
      (b.request#>>'{input,detail,payment,idNamespace}',b.request#>>'{input,detail,payment,externalId}')=
      (d#>>'{payment,idNamespace}',d#>>'{payment,externalId}'))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EVIDENCE_ALREADY_POSTED'; END IF;
  IF k='owner_deposit' THEN
    funding:='contribution';template_key:='P21';
    money:=crest_private.book_money181(tenant,zone,selected,observed,d->'money',amount);
    entries:=jsonb_build_array(crest_private.book_line181(tenant,(money->>'accountId')::uuid,NULL,'book_money',amount,observed));
  ELSIF k='owner_purchase' THEN
    template_key:='P13';
    IF (d->>'grossCents')::numeric<>amount::numeric+(d->>'excludedCents')::numeric OR (d->>'taxCents')::numeric>=amount THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_OWNER_EXCLUSION_REQUIRED';
    END IF;
    IF d->>'taxTreatment'='recoverable' THEN tax:=(d->>'taxCents')::bigint; END IF;
    entries:=jsonb_build_array(crest_private.book_category181(tenant,(d->>'mappingId')::uuid,'book_split',amount-tax,selected,observed));
  ELSIF k IN ('owner_ap_payment','reduce_supplier_bill') THEN
    source:=crest_private.book_payable181(tenant,payable,amount,selected,before_sequence);
    template_key:=CASE WHEN k='owner_ap_payment' THEN 'P15' ELSE 'P16' END;
    entries:=jsonb_build_array(crest_private.book_line181(tenant,(source->>'accountId')::uuid,
      (source->>'mappingId')::uuid,'book_supplier',amount,observed));
    IF k='reduce_supplier_bill' THEN
      original:=crest_private.book_cost181(tenant,(input->>'costLineId')::uuid,amount,selected,before_sequence);
      IF NOT EXISTS(SELECT FROM crest.journal_lines l
        WHERE (l.business_id,l.id,l.supplier_payable_id,l.purpose)=
          (tenant,(original->>'rootLineId')::uuid,payable,'supplier_bill_cost'))
      THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_ORIGINAL_SUPPLIER_COST_REQUIRED'; END IF;
      source:=source||jsonb_build_object('cost',original);
      entries:=entries||crest_private.book_line181(tenant,(original->>'accountId')::uuid,
        (original->>'mappingId')::uuid,'book_cost_from',-amount,observed);
    END IF;
  ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_FUNDING_PLAN_REQUIRED';
  END IF;
  IF funding IS NOT NULL THEN
    entries:=entries||crest_private.book_mapped181(tenant,CASE funding WHEN 'contribution' THEN 'owner_contribution' ELSE 'due_owner' END,
      CASE funding WHEN 'contribution' THEN 'book_contribution' ELSE 'book_obligation' END,-amount,selected,observed);
  END IF;
  IF tax>0 THEN entries:=entries||crest_private.book_mapped181(tenant,'purchase_tax_recoverable','book_tax_asset',tax,selected,observed); END IF;
  RETURN jsonb_build_object('template',template_key,'source',source,'money',money,'lines',entries,'funding',funding);
END $sql$;

REVOKE ALL ON FUNCTION crest_private.book_owner_valid181(text,jsonb),
  crest_private.book_payable181(uuid,uuid,bigint,date,bigint),
  crest_private.book_owner181(uuid,uuid,text,jsonb,timestamptz,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_owner_valid181(text,jsonb),
  crest_private.book_payable181(uuid,uuid,bigint,date,bigint),
  crest_private.book_owner181(uuid,uuid,text,jsonb,timestamptz,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.owner_contribution_original_mapping(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHEN d.id IS NOT NULL THEN d.target_mapping_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHEN book.id IS NOT NULL THEN (book.review#>>'{lines,1,mappingId}')::uuid WHEN d.id IS NOT NULL THEN d.target_mapping_id$edit177$);
  anchor := $edit177$FROM crest.owner_contribution_lots l LEFT JOIN crest.owner_funding_splits$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$FROM crest.owner_contribution_lots l
     LEFT JOIN crest.book_adjustments book ON
       (book.business_id,book.event_id,book.event_id,book.created_by,book.cents,book.review->>'funding',book.review#>>'{lines,1,accountId}')=
       (l.business_id,l.id,l.event_id,l.owner_actor_id,l.cents,'contribution',l.account_id::text)
     LEFT JOIN crest.owner_funding_splits$edit177$);
  anchor := $edit177$AND(d.id IS NOT NULL OR$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND(book.id IS NOT NULL OR d.id IS NOT NULL OR$edit177$);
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
  target constant regprocedure := 'crest_private.owner_obligation_original_mapping(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHEN o.source_funding_split_id IS NOT NULL THEN f.mapping_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHEN book.id IS NOT NULL THEN (book.review#>>'{lines,1,mappingId}')::uuid WHEN o.source_funding_split_id IS NOT NULL THEN f.mapping_id$edit177$);
  anchor := $edit177$FROM crest.owner_obligations o LEFT JOIN crest.owner_funding_splits$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$FROM crest.owner_obligations o
     LEFT JOIN crest.book_adjustments book ON
       (book.business_id,book.event_id,book.event_id,book.created_by,book.cents,book.review->>'funding',book.review#>>'{lines,1,accountId}')=
       (o.business_id,o.id,o.event_id,o.owner_actor_id,o.cents,'reimbursement_due',o.account_id::text)
     LEFT JOIN crest.owner_funding_splits$edit177$);
  anchor := $edit177$AND((f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND(book.id IS NOT NULL OR (f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)$edit177$);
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
  target constant regprocedure := 'crest_private.owner_money_directory_v2(uuid,text,date,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$c.cents,c.event_id,CASE WHEN c.source_actual_return_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$c.cents,c.event_id,CASE
        WHEN c.clearing_decision_id IS NOT NULL THEN 'identified_inflow'
        WHEN c.id=c.event_id AND c.source_funding_split_id IS NULL AND c.source_correction_id IS NULL AND c.source_actual_return_id IS NULL
          THEN 'reviewed_book'
        WHEN c.source_actual_return_id$edit177$);
  anchor := $edit177$o.cents,o.event_id,CASE WHEN o.source_opening_component_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$o.cents,o.event_id,CASE
        WHEN o.id=o.event_id AND o.source_funding_split_id IS NULL AND o.source_correction_id IS NULL AND o.source_opening_component_id IS NULL
          THEN 'reviewed_book'
        WHEN o.source_opening_component_id$edit177$);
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
  target constant regprocedure := 'crest_private.verify_owner_funding_row()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF TG_TABLE_NAME='owner_contribution_lots' AND to_jsonb(NEW)->>'clearing_decision_id' IS NOT NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF TG_TABLE_NAME IN ('owner_obligations','owner_contribution_lots') AND NEW.id=NEW.event_id
       AND EXISTS(SELECT FROM crest.book_adjustments WHERE (business_id,event_id)=(NEW.business_id,NEW.event_id))
     THEN PERFORM crest_private.verify_book181(NEW.business_id,NEW.event_id);RETURN NULL;END IF;
     IF TG_TABLE_NAME='owner_contribution_lots' AND to_jsonb(NEW)->>'clearing_decision_id' IS NOT NULL THEN$edit177$);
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
  target constant regprocedure := 'crest_private.supplier_payable_settlement_deltas(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHERE(d.business_id,d.payable_id)=(business,payable);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE(d.business_id,d.payable_id)=(business,payable)
     UNION ALL SELECT b.id,b.event_id,b.effective_on,g.commit_sequence,b.cents::numeric
       FROM crest.book_adjustments b JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
       JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
       WHERE b.business_id=business AND (b.request#>>'{input,targetId}')::uuid=payable
         AND b.kind IN ('owner_ap_payment','reduce_supplier_bill');$edit177$);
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
  target constant regprocedure := 'crest_private.verify_supplier_payables_report(uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHERE s.business_id=requested_business AND s.actual_on<=through_on$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE s.business_id=requested_business AND s.actual_on<=through_on
    UNION ALL SELECT b.id,p.id,p.payable_account_id,b.effective_on,-b.cents::numeric
    FROM crest.book_adjustments b JOIN crest.supplier_payables p
      ON (p.business_id,p.id)=(b.business_id,(b.request#>>'{input,targetId}')::uuid)
    WHERE b.business_id=requested_business AND b.effective_on<=through_on
      AND b.kind IN ('owner_ap_payment','reduce_supplier_bill')$edit177$);
  anchor := $edit177$coalesce(resolved.id,e.supplier_payable_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce(book.id,resolved.id,e.supplier_payable_id$edit177$);
  anchor := $edit177$coalesce(resolved.payable_id,e.supplier_payable_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce((book.request#>>'{input,targetId}')::uuid,resolved.payable_id,e.supplier_payable_id$edit177$);
  anchor := $edit177$LEFT JOIN crest.unclassified_payable_resolutions resolved$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$LEFT JOIN crest.book_adjustments book ON (book.business_id,book.event_id)=(e.business_id,e.id)
       AND book.kind IN ('owner_ap_payment','reduce_supplier_bill')
     LEFT JOIN crest.unclassified_payable_resolutions resolved$edit177$);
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
  anchor := $edit177$l.purpose IN('expense_owner_funding',$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$l.purpose IN('book_obligation','expense_owner_funding',$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- A plan is never an authorization. Require a fresh owner, an unchanged
-- review after acquiring the posting lock, and one atomic audit receipt.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_receipt181(d crest.book_adjustments)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $sql$
  SELECT jsonb_build_object('schemaVersion',1,'state','posted','businessId',d.business_id,
    'actorId',d.created_by,'recoveryEpoch',d.review->'recoveryEpoch','operationId',d.operation_id,
    'id',d.id,'eventId',d.event_id,'kind',d.kind,'template',d.review->>'template',
    'costLineId',d.cost_line_id,'reversesId',d.reverses_id,'cents',d.cents::text,
    'effectiveOn',d.effective_on,'sourceSha256',d.source_sha256)
$sql$;
REVOKE ALL ON FUNCTION crest_private.book_receipt181(crest.book_adjustments) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_receipt181(crest.book_adjustments)
  TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

CREATE FUNCTION crest_private.book_post181(
  tenant uuid,actor uuid,epoch uuid,operation uuid,zone text,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  input jsonb:=body->'input'; review jsonb; d crest.book_adjustments;
  locked record; bundle uuid; journal uuid; evidence uuid; movement uuid; money jsonb; proof jsonb;
BEGIN
  IF input->>'kind'='split_purchase' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(tenant::text||(input->>'targetId'),0));
  END IF;
  SELECT * INTO STRICT locked FROM crest_private.require_open_accounting_period(tenant,(input->>'effectiveOn')::date,zone);
  review:=crest_private.book_prepare181(tenant,actor,epoch,zone,input);
  IF (body->>'reviewSha256',locked.period_id::text,locked.generation::text)
     IS DISTINCT FROM (review->>'sha256',review->>'periodId',review->>'generation')
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='BOOK_REVIEW_CHANGED'; END IF;
  d.business_id:=tenant;d.id:=(body->>'id')::uuid;d.operation_id:=operation;d.created_by:=actor;
  d.event_id:=gen_random_uuid();d.kind:=input->>'kind';
  d.cost_line_id:=(input->>'costLineId')::uuid;d.reverses_id:=(input->>'reversesId')::uuid;
  d.cents:=(input->>'cents')::bigint;d.effective_on:=(input->>'effectiveOn')::date;
  d.schedule_sha256:=input#>>'{schedule,sha256}';d.item_reference:=input->>'itemReference';
  d.review:=review;d.request:=body;
  d.created_at:=clock_timestamp();d.source_sha256:=crest_private.book_digest181(d);
  INSERT INTO crest.book_adjustments SELECT d.*;
  INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
    SELECT tenant,coalesce(max(commit_sequence),0)+1,epoch,actor,operation
    FROM crest.atomic_finance_groups WHERE business_id=tenant RETURNING id INTO bundle;
  money:=review->'money';
  IF money IS NOT NULL AND money<>'null'::jsonb THEN
    proof:=input#>'{detail,money}';
    INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,
      external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
    VALUES(tenant,money->>'providerNamespace',(money->>'accountId')::uuid,proof->>'idNamespace',
      proof->>'externalId',proof->>'rawReference','exact_case_v1',d.effective_on,(money->>'signedCents')::bigint,'USD')
      RETURNING id INTO evidence;
  END IF;
  IF d.kind='split_purchase' THEN
    INSERT INTO crest.posted_expenses(id,business_id,expense_id,expense_revision,incurred_on,paid_on,gross_cents,purchase_tax_cents,
      purchase_tax_treatment,mapping_id,expense_account_id,channel_version_id,money_account_id,evidence_id,receipt_id,receipt_revision,
      missing_receipt_reason,unknown_vendor_reason,review_reason,operation_id,created_by)
    VALUES(d.id,tenant,(input->>'targetId')::uuid,(input#>>'{detail,revision}')::bigint,d.effective_on,d.effective_on,d.cents,
      (input#>>'{detail,taxCents}')::bigint,input#>>'{detail,taxTreatment}',(review#>>'{lines,0,mappingId}')::uuid,
      (review#>>'{lines,0,accountId}')::uuid,(money->>'versionId')::uuid,(money->>'accountId')::uuid,evidence,
      (input#>>'{detail,receiptId}')::uuid,CASE WHEN input#>>'{detail,receiptId}' IS NOT NULL THEN 2 END,
      input#>>'{detail,missingReceiptReason}',input#>>'{detail,unknownVendorReason}',input->>'reason',operation,actor);
  END IF;
  INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,
    effective_on,time_zone,template,template_version,posted_expense_id)
  VALUES(d.event_id,tenant,bundle,1,locked.period_id,locked.generation,d.effective_on,zone,review->>'template',1,
    CASE WHEN d.kind='split_purchase' THEN d.id END);
  IF review->>'funding'='contribution' THEN
    INSERT INTO crest.owner_contribution_lots(id,business_id,event_id,owner_actor_id,account_id,cents)
    VALUES(d.event_id,tenant,d.event_id,actor,(review#>>'{lines,1,accountId}')::uuid,d.cents);
  ELSIF review->>'funding'='reimbursement_due' THEN
    INSERT INTO crest.owner_obligations(id,business_id,event_id,owner_actor_id,account_id,cents)
    VALUES(d.event_id,tenant,d.event_id,actor,(review#>>'{lines,1,accountId}')::uuid,d.cents);
  END IF;
  IF d.kind IN ('owner_ap_payment','reduce_supplier_bill') THEN
    PERFORM crest_private.verify_supplier_payable_capacity(tenant,(input->>'targetId')::uuid);
  END IF;
  IF evidence IS NOT NULL THEN
    INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
    VALUES(tenant,d.event_id,(money->>'accountId')::uuid,evidence,(money->>'signedCents')::bigint)
    RETURNING id INTO movement;
  END IF;
  INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(tenant,d.event_id,1) RETURNING id INTO journal;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id)
  SELECT tenant,journal,(x->>'accountId')::uuid,x->>'purpose',(x->>'debitCents')::bigint,
    (x->>'creditCents')::bigint,(x->>'mappingId')::uuid,CASE WHEN x->>'purpose'='book_money' THEN movement END
    FROM jsonb_array_elements(review->'lines') x;
  RETURN crest_private.book_receipt181(d);
END $sql$;
REVOKE ALL ON FUNCTION crest_private.book_post181(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.save_book181(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  retiring boolean:=body->>'mode'='retire';
  command_name text:=CASE WHEN retiring THEN 'finance.books.retire' ELSE 'finance.books.post' END;
  auth jsonb;digest text;claimed uuid;saved crest_private.operations;receipt jsonb;id_key uuid;reason_key text;
BEGIN
  IF operation IS NULL OR body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>32768
    OR NOT crest_private.unclassified_uuid(body->'id') OR body->>'id'=operation::text
    OR (body->>'approvedBy',body->>'businessId',body->'schemaVersion') IS DISTINCT FROM (actor::text,business::text,'1'::jsonb)
    OR (CASE WHEN retiring THEN
      body-ARRAY['schemaVersion','businessId','id','mode','approvedBy','originalEpoch','reason']<>'{}'::jsonb
      OR NOT crest_private.unclassified_uuid(body->'originalEpoch')
      OR NOT crest_private.business_transfer_text(body->'reason',1000)
    ELSE
      body-ARRAY['schemaVersion','businessId','id','mode','approvedBy','input','reviewSha256']<>'{}'::jsonb
      OR body->>'mode' IS DISTINCT FROM 'post' OR NOT crest_private.book_valid181(body->'input')
      OR (jsonb_typeof(body->'reviewSha256')='string' AND body->>'reviewSha256'~'^[a-f0-9]{64}$') IS NOT TRUE
    END)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_INPUT_REQUIRED'; END IF;
  id_key:=(body->>'id')::uuid;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
    set_config('crest.operation_id',operation::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BOOK_OWNER_REQUIRED'; END IF;
  digest:=crest_private.clearing_hash177(jsonb_build_array(command_name,1,business,actor,epoch,body));
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
  ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
    SELECT * INTO saved FROM crest_private.operations o WHERE (o.business_id,o.operation_id,o.actor_id)=(business,operation,actor)
      AND o.command_type IN ('finance.books.post','finance.books.retire') AND o.state='committed';
    IF NOT FOUND OR (saved.result->>'recoveryEpoch',saved.result->>'id') IS DISTINCT FROM
      (CASE WHEN retiring THEN body->>'originalEpoch' ELSE epoch::text END,id_key::text)
      OR (NOT retiring AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
  IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business
      AND o.command_type IN ('finance.books.post','finance.books.retire') AND o.state='committed'
      AND o.result->>'id'=id_key::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REFERENCE_ALREADY_REVIEWED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  IF retiring THEN
    reason_key:=body->>'reason';
    receipt:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,
      'operationId',operation,'id',id_key,'recoveryEpoch',body->'originalEpoch','reviewEpoch',epoch);
  ELSE
    reason_key:=body#>>'{input,reason}';
    receipt:=crest_private.book_post181(business,actor,epoch,operation,auth->>'timezone',body);
  END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
    entity_version,action,reason,delta,origin)
  VALUES(business,operation,actor,actor,'book_adjustments',id_key,1,
    CASE WHEN retiring THEN 'retire' ELSE 'post' END,
    reason_key,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
    WHERE (business_id,operation_id)=(business,operation);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_COMMIT_REQUIRED'; END IF;
  RETURN jsonb_build_object('state','committed','receipt',receipt);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.save_book181(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_book181(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.book_directory181(tenant uuid,section text,selected date,search_term text,skip integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE result jsonb;
BEGIN
  IF section NOT IN ('costs','categories','expenses','history','register','debts','claims','taxes','channels','recovery','shortages','overages','drafts','bills') OR skip NOT BETWEEN 0 AND 1000000 OR skip%25<>0
    OR char_length(search_term)>160 OR search_term~'[[:cntrl:]]' THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_FILTER_REQUIRED';
  END IF;
  IF section='history' THEN
    WITH matched AS MATERIALIZED (
      SELECT b.id,b.effective_on,b.created_at FROM crest.book_adjustments b WHERE b.business_id=tenant
        AND strpos(lower(concat_ws(' ',b.item_reference,b.id,b.kind,b.request#>>'{input,schedule,reference}',
             b.request#>>'{input,reason}',b.cost_line_id,b.event_id,b.request#>>'{input,targetId}',b.review#>>'{source,label}',replace(b.kind,'_',' '))),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY effective_on DESC,created_at DESC,id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',b.id,'eventId',b.event_id,'kind',b.kind,'label',b.item_reference,'effectiveOn',b.effective_on,'cents',b.cents::text,
      'schedule',b.request#>'{input,schedule}','approval',b.request#>'{input,approval}','policyVersion',b.request#>'{input,policyVersion}',
      'reason',b.request#>'{input,reason}','detail',b.request#>'{input,detail}','template',b.review->'template','lines',b.review->'lines','source',b.review->'source',
      'sourceSha256',b.source_sha256,'reversedBy',r.id)
      ORDER BY b.effective_on DESC,b.created_at DESC,b.id),'[]')) INTO result FROM page p
      JOIN crest.book_adjustments b ON (b.business_id,b.id)=(tenant,p.id)
      LEFT JOIN crest.book_adjustments r ON (r.business_id,r.reverses_id)=(tenant,p.id);
  ELSIF section='drafts' THEN
    WITH matched AS MATERIALIZED (
      SELECT r.expense_id AS id,r.revision,r.payload,r.recorded_at FROM crest.expense_revisions r
      WHERE r.business_id=tenant AND r.payload->'voided'='false' AND (r.payload->>'paidOn')::date=selected
        AND NOT EXISTS(SELECT FROM crest.expense_revisions v WHERE (v.business_id,v.expense_id)=(tenant,r.expense_id)
          AND v.revision>r.revision)
        AND NOT EXISTS(SELECT FROM crest.posted_expenses p WHERE (p.business_id,p.expense_id)=(tenant,r.expense_id))
        AND strpos(lower(concat_ws(' ',r.payload->>'description',r.payload->>'vendor',r.expense_id)),search_term)>0
    ), page AS MATERIALIZED (
      SELECT * FROM matched ORDER BY recorded_at DESC,id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'label',p.payload->>'description','vendor',p.payload->>'vendor','revision',p.revision::text,
      'mappingId',crest_private.expense_posting_mapping(tenant,p.payload->>'category',selected),
      'category',p.payload->>'category','effectiveOn',selected,'capacityCents',p.payload->>'amountCents',
      'receipts',(SELECT coalesce(jsonb_agg(r.receipt_id ORDER BY r.recorded_at,r.receipt_id),'[]') FROM crest.expense_receipt_revisions r
        WHERE (r.business_id,r.expense_id,r.expense_revision,r.revision)=(tenant,p.id,p.revision,2) AND r.candidate IS NOT NULL))
      ORDER BY p.recorded_at DESC,p.id),'[]')) INTO result FROM page p;
  ELSIF section='register' THEN
    WITH matched AS MATERIALIZED (
      SELECT r.id,r.started,r.label FROM crest_private.book_register181(tenant) r
      WHERE r.started<=selected AND strpos(lower(concat_ws(' ',r.label,r.id,r.asset_type,r.subject_id,r.origin)),search_term)>0
    ), page AS MATERIALIZED (
      SELECT * FROM matched ORDER BY started DESC,lower(label),id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(
        crest_private.book_basis181(tenant,p.id,selected,NULL)
        ORDER BY p.started DESC,lower(p.label),p.id),'[]')) INTO result FROM page p;
  ELSIF section IN ('debts','claims','taxes') THEN
    WITH matched AS MATERIALIZED (
      SELECT x.source_id AS id,x.label,x.started,x.available FROM crest_private.clearing_capacity177(tenant,selected,
        CASE section WHEN 'debts' THEN 'debt_principal' WHEN 'claims' THEN 'supplier_refund_claim' ELSE 'tax_payable_settlement' END) x
      WHERE section<>'taxes' AND x.started<=selected AND (x.available>0 OR section='debts')
        AND strpos(lower(concat_ws(' ',x.label,x.source_id)),search_term)>0
      UNION ALL
      SELECT m.id,m.jurisdiction,m.effective_from,coalesce(x.available,0)
      FROM (SELECT DISTINCT ON(t.jurisdiction) t.* FROM crest.tax_payable_mapping_versions t
        WHERE t.business_id=tenant AND t.effective_from<=selected ORDER BY t.jurisdiction,t.version DESC)m
      LEFT JOIN crest_private.clearing_capacity177(tenant,selected,'tax_payable_settlement') x ON x.source_id=m.id
      WHERE section='taxes' AND strpos(lower(concat_ws(' ',m.jurisdiction,m.id)),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY started DESC,lower(label),id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'label',p.label,'effectiveOn',p.started,'capacityCents',greatest(p.available,0)::text)
      ORDER BY p.started DESC,lower(p.label),p.id),'[]')) INTO result FROM page p;
  ELSIF section='channels' THEN
    WITH latest AS (
      SELECT DISTINCT ON (v.channel_id) v.* FROM crest.money_channel_versions v
      WHERE v.business_id=tenant AND v.effective_from<=selected ORDER BY v.channel_id,v.version DESC
    ), matched AS MATERIALIZED (
      SELECT v.channel_id AS id,v.label,v.kind,v.effective_from AS started,v.account_id
      FROM latest v WHERE v.active AND v.ownership_scope IN ('dedicated_business','physical_business_cash')
        AND strpos(lower(concat_ws(' ',v.label,v.channel_id,v.kind)),search_term)>0
    ), page AS (SELECT * FROM matched ORDER BY lower(label),id OFFSET skip LIMIT 25)
    SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'label',p.label,'effectiveOn',p.started,'kind',p.kind,'capacityCents',
      CASE WHEN p.kind='cash' THEN (
        SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0)::text FROM crest.journal_lines l
        JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
        JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
        WHERE (l.business_id,l.account_id)=(tenant,p.account_id) AND e.effective_on<=selected) END)
      ORDER BY lower(p.label),p.id),'[]')) INTO result FROM page p;
  ELSE
    WITH categories AS (
      SELECT DISTINCT ON (m.purpose) m.id,m.account_id,m.purpose,m.effective_from
      FROM crest.account_mapping_versions m WHERE section IN ('categories','recovery') AND m.business_id=tenant
        AND m.effective_from<=selected AND (crest_private.expense_category_mapping_purpose(m.purpose)
          OR (section='recovery' AND m.purpose IN ('depreciation_expense','disposal_loss')))
      ORDER BY m.purpose,m.version DESC
    ), candidates AS (
      SELECT coalesce(m.id,a.id) AS id,a.code||' · '||v.name||
        coalesce(' · '||replace(substr(m.purpose,10),'_',' '),'') AS label,
        m.effective_from AS started,NULL::numeric AS available
      FROM crest.accounts a JOIN LATERAL(SELECT v.name,v.active FROM crest.account_versions v
        WHERE (v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON v.active
      LEFT JOIN categories m ON m.account_id=a.id
      WHERE (section='expenses' OR (section IN ('categories','recovery') AND m.id IS NOT NULL))
        AND a.business_id=tenant AND (crest_private.book_ordinary181(a)
          OR (section='recovery' AND m.purpose IN ('depreciation_expense','disposal_loss')))
      UNION ALL
      SELECT p.id,coalesce(p.review->>'vendorName','Supplier bill')||' · '||coalesce(p.review->>'documentReference',left(p.id::text,8)),
        o.effective_on,p.gross_cents::numeric-crest_private.supplier_payable_settled_cents(tenant,p.id,NULL)
      FROM crest.supplier_payables p JOIN LATERAL crest_private.supplier_payable_origin(p) o ON true
      WHERE section='bills' AND p.business_id=tenant AND o.effective_on<=selected
        AND p.gross_cents>crest_private.supplier_payable_settled_cents(tenant,p.id,NULL)
      UNION ALL
      SELECT x.id,x.task||' · due '||x.due::text,x.started,x.remaining
      FROM crest_private.book_variances181(tenant,selected) x
      WHERE section IN ('shortages','overages') AND (x.kind='outflow')=(section='shortages') AND x.remaining>0
      UNION ALL
      SELECT cap.source_id,cap.label,cap.started,cap.available
      FROM crest_private.clearing_capacity177(tenant,selected,'supplier_refund_cost') cap
      JOIN crest.accounts a ON (a.business_id,a.id)=(tenant,cap.account_id)
      WHERE section='costs' AND cap.available>0 AND crest_private.book_ordinary181(a)
    ), matched AS MATERIALIZED (
      SELECT * FROM candidates c WHERE strpos(lower(c.label||' '||c.id::text),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY started DESC,lower(label),id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'label',p.label,'effectiveOn',p.started,'capacityCents',p.available::text)
      ORDER BY p.started DESC,lower(p.label),p.id),'[]')) INTO result FROM page p;
  END IF;
  RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.book_directory181(uuid,text,date,text,integer) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_book181(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  auth jsonb; section text:=request->>'section'; page jsonb; today date; saved crest_private.operations;
  keys constant text[]:=ARRAY['section','effectiveOn','filter','offset'];
BEGIN
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BOOK_OWNER_REQUIRED'; END IF;
  IF request IS NULL OR jsonb_typeof(request)<>'object' OR octet_length(request::text)>32768 OR section IS NULL
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_QUERY_REQUIRED'; END IF;
  today:=(statement_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
  IF section='preview' AND request-ARRAY['section','input']='{}'::jsonb THEN
    RETURN crest_private.book_prepare181(business,actor,epoch,auth->>'timezone',request->'input');
  ELSIF section='lookup' AND request-ARRAY['section','operationId','id','recoveryEpoch']='{}'::jsonb
    AND crest_private.unclassified_uuid(request->'operationId') AND crest_private.unclassified_uuid(request->'id')
    AND crest_private.unclassified_uuid(request->'recoveryEpoch') THEN
    SELECT * INTO saved FROM crest_private.operations o
      WHERE (o.business_id,o.operation_id,o.actor_id)=(business,(request->>'operationId')::uuid,actor);
    IF NOT FOUND THEN
      RETURN jsonb_build_object('state',CASE WHEN request->>'recoveryEpoch'=epoch::text THEN 'absent' ELSE 'restored' END);
    END IF;
    IF saved.command_type NOT IN ('finance.books.post','finance.books.retire') OR saved.state<>'committed'
      OR (saved.result->>'id',saved.result->>'recoveryEpoch') IS DISTINCT FROM (request->>'id',request->>'recoveryEpoch')
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  IF (request?&keys AND request-keys='{}'::jsonb AND jsonb_typeof(request->'section')='string'
    AND jsonb_typeof(request->'filter')='string' AND jsonb_typeof(request->'effectiveOn')='string'
    AND request->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    AND jsonb_typeof(request->'offset')='number' AND request->>'offset'~'^(0|[1-9][0-9]{0,6})$') IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_QUERY_REQUIRED'; END IF;
  IF (request->>'effectiveOn')::date NOT BETWEEN DATE '1900-01-01' AND today
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DATE_REQUIRED'; END IF;
  page:=crest_private.book_directory181(business,section,(request->>'effectiveOn')::date,
    lower(request->>'filter'),(request->>'offset')::integer);
  RETURN page||jsonb_build_object('businessId',business,'businessOn',today,'recoveryEpoch',epoch,'request',request);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.read_book181(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_book181(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;

-- Independently reconstruct the reviewed accounts, periods, source ranges
-- and exact multiset of posted lines. Also used when replaying a backup.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_book181(tenant uuid,event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d crest.book_adjustments; e crest.financial_events; g crest.atomic_finance_groups;
  o crest_private.operations; input jsonb; review jsonb; receipt jsonb; journal uuid;
  money jsonb; proof jsonb; movement uuid;
BEGIN
  SELECT * INTO d FROM crest.book_adjustments x WHERE (x.business_id,x.event_id)=(tenant,event);
  IF d.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_SOURCE_REQUIRED'; END IF;
  SELECT * INTO STRICT e FROM crest.financial_events x WHERE (x.business_id,x.id)=(tenant,event);
  SELECT * INTO STRICT g FROM crest.atomic_finance_groups x WHERE (x.business_id,x.id)=(tenant,e.group_id);
  SELECT * INTO STRICT o FROM crest_private.operations x WHERE (x.business_id,x.operation_id)=(tenant,d.operation_id);
  input:=d.request->'input';review:=d.review;receipt:=crest_private.book_receipt181(d);
  IF NOT crest_private.book_valid181(input) OR d.source_sha256<>crest_private.book_digest181(d)
    OR d.request IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',tenant,'id',d.id,
      'mode','post','input',input,'approvedBy',d.created_by,'reviewSha256',crest_private.clearing_hash177(review-'sha256'))
    OR (d.kind,d.cost_line_id::text,d.reverses_id::text,d.cents::text,d.effective_on::text,d.item_reference,d.schedule_sha256)
      IS DISTINCT FROM (input->>'kind',input->>'costLineId',input->>'reversesId',input->>'cents',input->>'effectiveOn',
        input->>'itemReference',input#>>'{schedule,sha256}')
    OR (e.event_sequence,e.template,e.template_version,e.effective_on,e.period_id::text,e.period_generation::text)
      IS DISTINCT FROM (1,review->>'template',1,d.effective_on,review->>'periodId',review->>'generation')
    OR d.created_at>g.created_at OR g.created_at>e.posted_at
    OR (g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM (d.operation_id,d.created_by,o.recovery_epoch)
    OR (o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.result,o.payload_hash)
       IS DISTINCT FROM ('finance.books.post','committed',1,1,d.created_by,receipt,
         crest_private.clearing_hash177(jsonb_build_array('finance.books.post',1,tenant,d.created_by,o.recovery_epoch,d.request)))
    OR (SELECT count(*) FROM crest.financial_events x WHERE (x.business_id,x.group_id)=(tenant,g.id))<>1
    OR (SELECT count(*) FROM crest_private.audit_events a WHERE
      (a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)
      =(tenant,d.operation_id,d.created_by,d.created_by,'book_adjustments',d.id,1,'post',input->>'reason')
      AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REVIEW_PROOF_REQUIRED'; END IF;
  IF review IS DISTINCT FROM crest_private.book_prepare181(tenant,d.created_by,g.recovery_epoch,e.time_zone,
    input,g.created_at,g.commit_sequence)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PLAN_PROOF_REQUIRED'; END IF;
  money:=review->'money';
  IF money IS NOT NULL AND money<>'null'::jsonb THEN
    proof:=input#>'{detail,money}';
    SELECT m.id INTO STRICT movement FROM crest.money_movements m
    JOIN crest.external_money_evidence x ON (x.business_id,x.id)=(m.business_id,m.evidence_id)
    WHERE (m.business_id,m.event_id,m.account_id,m.signed_cents)=
      (tenant,event,(money->>'accountId')::uuid,(money->>'signedCents')::bigint)
      AND (x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,
         x.confirmed_on,x.signed_cents,x.currency)=
        (money->>'providerNamespace',m.account_id,proof->>'idNamespace',proof->>'externalId',proof->>'rawReference',
         'exact_case_v1',d.effective_on,m.signed_cents,'USD')
      AND num_nonnulls(m.business_transfer_leg_id,m.opening_transfer_settlement_id,m.money_account_fee_id,
        m.unclassified_money_item_id,x.zero_net_receipt_payment_id)=0;
  END IF;
  IF (review->>'funding' IS NOT DISTINCT FROM 'contribution') IS DISTINCT FROM EXISTS(
    SELECT FROM crest.owner_contribution_lots l WHERE (l.business_id,l.id,l.event_id,l.owner_actor_id,l.account_id,l.cents)=
      (tenant,event,event,d.created_by,(review#>>'{lines,1,accountId}')::uuid,d.cents)
      AND num_nonnulls(l.source_funding_split_id,l.source_correction_id,l.source_actual_return_id,l.clearing_decision_id)=0)
    OR (review->>'funding' IS NOT DISTINCT FROM 'reimbursement_due') IS DISTINCT FROM EXISTS(
    SELECT FROM crest.owner_obligations o2 WHERE (o2.business_id,o2.id,o2.event_id,o2.owner_actor_id,o2.account_id,o2.cents)=
      (tenant,event,event,d.created_by,(review#>>'{lines,1,accountId}')::uuid,d.cents)
      AND num_nonnulls(o2.source_funding_split_id,o2.source_correction_id,o2.source_opening_component_id)=0)
    OR (SELECT count(*) FROM crest.owner_contribution_lots l WHERE (l.business_id,l.event_id)=(tenant,event))
       + (SELECT count(*) FROM crest.owner_obligations x WHERE (x.business_id,x.event_id)=(tenant,event))
       <>(CASE WHEN review->>'funding' IS NULL THEN 0 ELSE 1 END)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_OWNER_FUNDING_REQUIRED'; END IF;
  IF e.posted_expense_id IS DISTINCT FROM (CASE WHEN d.kind='split_purchase' THEN d.id ELSE NULL::uuid END)
    OR (d.kind='split_purchase' AND NOT EXISTS(
      SELECT FROM crest.posted_expenses p JOIN crest.money_movements m ON (m.business_id,m.evidence_id)=(p.business_id,p.evidence_id)
      WHERE (p.business_id,p.id,m.id)=(tenant,d.id,movement)
        AND (p.expense_id,p.expense_revision,p.incurred_on,p.paid_on,p.gross_cents,p.purchase_tax_cents,p.purchase_tax_treatment,
          p.mapping_id,p.expense_account_id,p.channel_version_id,p.money_account_id,p.receipt_id,p.receipt_revision,
          p.missing_receipt_reason,p.unknown_vendor_reason,p.review_reason,p.operation_id,p.created_by)
        IS NOT DISTINCT FROM ((input->>'targetId')::uuid,(input#>>'{detail,revision}')::bigint,d.effective_on,d.effective_on,d.cents,
          (input#>>'{detail,taxCents}')::bigint,input#>>'{detail,taxTreatment}',(review#>>'{lines,0,mappingId}')::uuid,
          (review#>>'{lines,0,accountId}')::uuid,(money->>'versionId')::uuid,(money->>'accountId')::uuid,
          (input#>>'{detail,receiptId}')::uuid,CASE WHEN input#>>'{detail,receiptId}' IS NOT NULL THEN 2 END,
          input#>>'{detail,missingReceiptReason}',input#>>'{detail,unknownVendorReason}',input->>'reason',d.operation_id,d.created_by)))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EXPENSE_PROOF_REQUIRED'; END IF;
  IF EXISTS(SELECT FROM crest.money_movements x WHERE (x.business_id,x.event_id)=(tenant,event)
      AND x.id IS DISTINCT FROM movement) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_MOVEMENT_REQUIRED'; END IF;
  SELECT j.id INTO STRICT journal FROM crest.journal_entries j
    WHERE (j.business_id,j.event_id)=(tenant,event) AND j.entry_sequence=1;
  IF EXISTS(SELECT FROM crest.journal_entries j WHERE (j.business_id,j.event_id)=(tenant,event) AND j.id<>journal)
    OR EXISTS(WITH expected AS (
        SELECT (x->>'accountId')::uuid,(x->>'mappingId')::uuid,x->>'purpose',(x->>'debitCents')::bigint,(x->>'creditCents')::bigint,
          CASE WHEN x->>'purpose'='book_money' THEN movement END
        FROM jsonb_array_elements(review->'lines') x
      ), actual AS (
        SELECT l.account_id,l.fixed_mapping_id,l.purpose,l.debit_cents,l.credit_cents,l.money_movement_id
        FROM crest.journal_lines l WHERE (l.business_id,l.entry_id)=(tenant,journal)
      )
      (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_JOURNAL_REQUIRED'; END IF;
END $sql$;

CREATE FUNCTION crest_private.check_book181() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
BEGIN
  PERFORM crest_private.verify_book181(NEW.business_id,NEW.event_id);
  RETURN NULL;
END $sql$;
-- The original suspense commands and the unified register share the same
-- finance lock. A later legacy command must not release a disposed or reassigned basis.
CREATE FUNCTION crest_private.check_register181() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE focus uuid; event uuid;
BEGIN
  IF TG_TABLE_NAME='unclassified_capital_resolutions' THEN
    IF EXISTS(SELECT FROM crest.book_adjustments b WHERE b.business_id=NEW.business_id AND b.kind IN ('asset_purchase','capitalize','prepayment')
        AND (b.request#>>'{input,detail,subjectId}')::uuid=(NEW.schedule->>'subjectId')::uuid)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REGISTER_DISTINCT_SUBJECT_REQUIRED'; END IF;
    RETURN NULL;
  ELSIF TG_TABLE_NAME='capital_recognition_events' THEN focus:=NEW.origin_id;event:=NEW.event_id;
  ELSE focus:=NEW.reverses_id;event:=NEW.event_id; END IF;
  IF EXISTS(SELECT FROM crest.book_adjustments b JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    JOIN crest.financial_events h ON (h.business_id,h.id)=(NEW.business_id,event)
    JOIN crest.atomic_finance_groups gh ON (gh.business_id,gh.id)=(h.business_id,h.group_id)
    WHERE b.business_id=NEW.business_id AND (b.request#>>'{input,targetId}')::uuid=focus
      AND b.kind IN ('disposal','supplier_credit','depreciation','release') AND g.commit_sequence<=gh.commit_sequence)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REGISTER_REVIEW_REQUIRED'; END IF;
  RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.check_register181() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_register181() TO crest_schema_owner;
REVOKE ALL ON FUNCTION crest_private.verify_book181(uuid,uuid),crest_private.check_book181() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_book181() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER book_capital_subject AFTER INSERT ON crest.unclassified_capital_resolutions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_register181();
CREATE CONSTRAINT TRIGGER book_capital_owner AFTER INSERT ON crest.capital_recognition_events
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_register181();
CREATE CONSTRAINT TRIGGER book_capital_reversal AFTER INSERT ON crest.unclassified_outflow_resolutions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.action='reverse' AND NEW.cause IN ('fixed_asset','prepaid'))
  EXECUTE FUNCTION crest_private.check_register181();
CREATE CONSTRAINT TRIGGER book_proof AFTER INSERT ON crest.book_adjustments
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_book181();
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'remainingCents',cents::text)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'remainingCents',cents::text)||CASE WHEN EXISTS(
        SELECT FROM crest.book_adjustments ba WHERE (ba.business_id,ba.id)=(business,item_id) AND ba.kind IN ('excess_count','short_count'))
        THEN jsonb_build_object('physicalCashCount',true) ELSE '{}'::jsonb END$edit177$);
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
  target constant regprocedure := 'crest_private.owner_positions177(uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHERE i.business_id=tenant AND e.effective_on<=last_on$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE i.business_id=tenant AND e.effective_on<=last_on
    UNION ALL SELECT x.id,x.kind,x.account_id,x.as_of FROM crest_private.book_variances181(tenant,last_on) x$edit177$);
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
  target constant regprocedure := 'crest_private.owner_book177(uuid,date,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$FROM suspense s JOIN crest.unclassified_money_items u ON (u.business_id,u.id)=(tenant,s.id)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$FROM suspense s JOIN crest.unclassified_money_items u ON (u.business_id,u.id)=(tenant,s.id)
    UNION ALL SELECT 'suspense',u.id,u.effective_on,CASE u.kind WHEN 'short_count' THEN 'outflow' ELSE 'inflow' END,
      jsonb_build_object('due',u.request#>>'{input,detail,dueOn}','event',u.event_id,'classification','cash_count'),
      jsonb_build_object(CASE u.kind WHEN 'short_count' THEN 'unknownOutCents' ELSE 'unknownInCents' END,s.cents,'unclassifiedItems',1)
    FROM suspense s JOIN crest.book_adjustments u ON (u.business_id,u.id)=(tenant,s.id)
    WHERE u.kind IN ('short_count','excess_count')$edit177$);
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
  anchor := $edit177$WHERE i.business_id=requested_business AND i.kind='outflow' AND original.effective_on<=through_on GROUP BY i.id,i.cents$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE i.business_id=requested_business AND i.kind='outflow' AND original.effective_on<=through_on GROUP BY i.id,i.cents
      UNION ALL SELECT c.id,c.as_of FROM crest_private.book_variances181(requested_business,through_on) c WHERE c.kind='outflow'$edit177$);
  anchor := $edit177$(e.template IN ('P16','P35') AND e.template_version=1 AND EXISTS($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(e.template_version=1 AND EXISTS(SELECT FROM crest.book_adjustments b
          WHERE (b.business_id,b.event_id,b.review->>'template')=(e.business_id,e.id,e.template)))
    OR (e.template IN ('P16','P35') AND e.template_version=1 AND EXISTS($edit177$);
  anchor := $edit177$WHERE d.business_id=requested_business AND d.cause='tax_payable_settlement' AND d.effective_on<=through_on GROUP BY m.account_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE d.business_id=requested_business AND d.cause='tax_payable_settlement' AND d.effective_on<=through_on GROUP BY m.account_id
    UNION ALL
    SELECT (p->>'accountId')::uuid,sum((p->>'creditCents')::numeric-(p->>'debitCents')::numeric)
    FROM crest.book_adjustments b CROSS JOIN LATERAL jsonb_array_elements(b.review->'lines') p
    WHERE b.business_id=requested_business AND b.effective_on<=through_on AND p->>'purpose'='book_tax'
    GROUP BY 1$edit177$);
  anchor := $edit177$'P34','P35','P27') ELSE '[]'::jsonb END)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'P34','P35','P27') ELSE '[]'::jsonb END||
      CASE WHEN EXISTS(SELECT FROM crest.book_adjustments b WHERE b.business_id=requested_business AND b.effective_on<=through_on)
       THEN jsonb_build_array('P13','P22','P23','P24','P26','P28','P29','P30','P36','P37','P38') ELSE '[]'::jsonb END)$edit177$);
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
  target constant regprocedure := 'crest_private.clearing_balances177(uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$AND (d.kind='claim' OR d.cause IN ('borrowing','debt_principal','transfer_arrival','supplier_refund_claim'))$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND (d.kind='claim' OR d.cause IN ('borrowing','debt_principal','transfer_arrival','supplier_refund_claim'))
  UNION ALL
  SELECT b.event_id,(p->>'accountId')::uuid,p->>'purpose',(p->>'debitCents')::numeric-(p->>'creditCents')::numeric
  FROM crest.book_adjustments b CROSS JOIN LATERAL jsonb_array_elements(b.review->'lines') p
  WHERE b.business_id=tenant AND b.effective_on<=as_of AND p->>'purpose' IN
    ('book_basis','book_prepaid','book_accumulated','book_tax_asset','book_claim','book_principal')$edit177$);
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
  anchor := $edit177$CASE WHEN line.clearing_decision_id IS NOT NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN book.id IS NOT NULL THEN 'book_adjustment' WHEN line.clearing_decision_id IS NOT NULL$edit177$);
  anchor := $edit177$coalesce(line.clearing_decision_id,bank_ret.id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce(book.id,line.clearing_decision_id,bank_ret.id$edit177$);
  anchor := $edit177$LEFT JOIN crest.capital_recognition_events recognition$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$LEFT JOIN crest.book_adjustments book ON(book.business_id,book.event_id)=(event.business_id,event.id)
  LEFT JOIN crest.capital_recognition_events recognition$edit177$);
  anchor := $edit177$('clearing_decision',line.clearing_decision_id)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$('clearing_decision',line.clearing_decision_id),('book_adjustment',book.id),('book_origin',(book.review#>>'{source,id}')::uuid)$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$jsonb_build_array(to_jsonb(e),$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$jsonb_build_array(to_jsonb(e)||coalesce((SELECT jsonb_build_object('bookSourceSha256',b.source_sha256)
        FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)),'{}'::jsonb),$edit177$);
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
  target constant regprocedure := 'crest_private.verify_same_day_expense(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$BEGIN IF EXISTS(SELECT FROM crest.owner_funding_splits$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$BEGIN
      IF EXISTS(SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=( $1,$2))
      THEN PERFORM crest_private.verify_book181($1,$2);RETURN; END IF;
      IF EXISTS(SELECT FROM crest.owner_funding_splits$edit177$);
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
  target constant regprocedure := 'crest_private.verify_report_expenses179(uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$e.template='P12' AND e.posted_expense_id IS NOT NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$e.template='P12' AND e.posted_expense_id IS NOT NULL
       AND NOT EXISTS(SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(business,e.id))$edit177$);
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
  target constant regprocedure := 'crest_private.verify_owner_actual_return_report_sources(uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$e.template IS DISTINCT FROM 'P12' OR e.posted_expense_id IS NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$e.template IS DISTINCT FROM 'P12' OR e.posted_expense_id IS NULL
      OR EXISTS(SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(business,e.id))$edit177$);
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
  anchor := $edit177$IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template='P16')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template IN ('P36','P29','P30','P28','P37','P38','P22','P23','P24','P26','P13'))
   OR EXISTS(SELECT FROM crest.book_adjustments WHERE business_id=$1 AND event_id=$2)
 THEN PERFORM crest_private.verify_book181($1,$2);RETURN;END IF;
 IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template='P16')$edit177$);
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
   (profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181)));
ALTER TABLE crest_private.export_job_snapshots
  DROP CONSTRAINT export_job_snapshots_source_schema_version_check,
  DROP CONSTRAINT export_job_snapshots_request_text_check,
  DROP CONSTRAINT export_job_snapshots_total_bytes_check,
  DROP CONSTRAINT export_job_snapshots_volume_index,
  ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181)),
  ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(
    octet_length(request_text) BETWEEN 1 AND CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177,178,179,180,181) THEN 33554432 ELSE 1048576 END),
  ADD CONSTRAINT export_job_snapshots_total_bytes_check CHECK(
    total_bytes BETWEEN 2 AND CASE WHEN source_schema_version IN(178,179,180,181) THEN 8589934592 ELSE 67108864 END),
  ADD CONSTRAINT export_job_snapshots_volume_index CHECK(
    CASE WHEN source_schema_version IN(178,179,180,181)
       THEN volume_parts IS NOT NULL AND jsonb_typeof(volume_parts)='array' AND jsonb_array_length(volume_parts)=file_count
       ELSE volume_parts IS NULL END);
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
RESET ROLE;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.request_current_source_export_v24_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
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
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',181)::text,'UTF8')),'hex');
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
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,181,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','181'::jsonb),'job',after_state,'auditEventId',event);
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
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v24_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v24_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;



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
  anchor := $edit177$'179'::jsonb,'180'::jsonb)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb)$edit177$);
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
  anchor := $edit177$'179'::jsonb,'180'::jsonb)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'179'::jsonb,'180'::jsonb,'181'::jsonb)$edit177$);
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
  anchor := $edit177$177,178,179,180)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>3*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181)$edit177$);
  anchor := $edit177$j.source_schema_version IN(178,179,180)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181)$edit177$);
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
  anchor := $edit177$j.source_schema_version IN(178,179,180)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181)$edit177$);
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
  anchor := $edit177$j.source_schema_version IN(178,179,180)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version IN(178,179,180,181)$edit177$);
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
  anchor := $edit177$j.source_schema_version NOT IN(178,179,180)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$j.source_schema_version NOT IN(178,179,180,181)$edit177$);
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
  anchor := $edit177$177,178,179,180)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181)$edit177$);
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
  anchor := $edit177$177,178,179,180)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>2*length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$177,178,179,180,181)$edit177$);
  anchor := $edit177$context->'header'->>'sourceSchemaVersion' IS DISTINCT FROM '180'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce(context->'header'->>'sourceSchemaVersion','') NOT IN('180','181')$edit177$);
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
  anchor := $edit177$[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"],["20270603185600","checked_reports"],["20270604185600","field_service"]]]$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"],["20270602185600","operational_continuity"],["20270603185600","checked_reports"],["20270604185600","field_service"],["20270604185700","reviewed_books"]]]$edit177$);
  anchor := $edit177$ORDER BY version LIMIT 181) bounded_history$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ORDER BY version LIMIT 182) bounded_history$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE; SET LOCAL ROLE crest_schema_owner;

GRANT SELECT ON crest.book_adjustments TO crest_backup_reader;
CREATE POLICY book_backup ON crest.book_adjustments FOR SELECT TO crest_backup_reader USING(true);
GRANT SELECT (id,business_id,event_id,operation_id,created_by,created_at,kind,cents,effective_on,cost_line_id,reverses_id,schedule_sha256,item_reference,review,request,source_sha256) ON crest.book_adjustments TO crest_business_source_owner;
CREATE POLICY book_export_scope ON crest.book_adjustments FOR SELECT TO crest_business_source_owner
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
('crest.book_adjustments',ARRAY['id','business_id','event_id','operation_id','created_by','created_at','kind','cents','effective_on','cost_line_id','reverses_id','schedule_sha256','item_reference','review','request','source_sha256'],'business_id'),$edit177$);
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
  anchor := $edit177$'crest.business.rows/field-v30'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/books-v31'$edit177$);
  anchor := $edit177$d.source_name=ANY(ARRAY[$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$d.source_name=ANY(ARRAY['crest.book_adjustments',$edit177$);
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
  anchor := $edit177$'crest.business.rows/field-v30'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/books-v31'$edit177$);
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
  anchor := $edit177$'crest.business.rows/field-v30'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/books-v31'$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $book_export$
DECLARE d record; relation regclass; found_count integer:=0;
BEGIN
 IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>242
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BOOK_EXPORT_SCOPE_REQUIRED'; END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified() WHERE source_name IN ('crest.book_adjustments')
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
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BOOK_EXPORT_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
  found_count:=found_count+1;
 END LOOP;
 IF found_count<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BOOK_EXPORT_SCOPE_REQUIRED'; END IF;
END $book_export$;
RESET ROLE;
