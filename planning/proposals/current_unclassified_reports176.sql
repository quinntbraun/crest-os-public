-- Proposed normal report readers for held176 revision3. Historical readers remain unchanged.
-- Exact predecessor is checked by assemble-unclassified-reports176.mjs. No posting or runtime activation.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
RESET ROLE;
SET LOCAL ROLE crest_auth_reader;
CREATE FUNCTION crest_commands.read_unclassified_report_history176() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $function$
DECLARE history jsonb;
BEGIN
 SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) INTO history FROM(SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 177) bounded;
 IF history IS DISTINCT FROM $expected$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"}]$expected$::jsonb THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_REPORT_VERSION_REQUIRED';END IF;
 RETURN history;
END $function$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_report_history176() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_unclassified_report_history176() TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
CREATE FUNCTION crest_private.unclassified_report_context176(requested_business uuid, through_on date, zone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE event_count bigint; coverage_start date; unresolved_count bigint; unresolved_cents numeric; invalid_suspense boolean; suspense jsonb;
BEGIN
 PERFORM crest_commands.read_unclassified_report_history176();
 IF through_on<DATE '1900-01-01' OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM crest_private.verify_owner_actual_return_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_opening_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_fee_report_sources(requested_business,through_on);
 SELECT count(*),min(e.effective_on) INTO event_count,coverage_start FROM crest.financial_events e
 WHERE e.business_id=requested_business AND e.effective_on<=through_on;
 IF EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=requested_business AND e.effective_on<=through_on
  AND (NOT (
   (e.template='P33' AND e.template_version=1 AND EXISTS(SELECT FROM crest.unclassified_money_items i WHERE(i.business_id,i.id,i.event_id,i.kind)=(e.business_id,e.unclassified_money_item_id,e.id,'outflow')))
   OR(e.template='P34' AND e.template_version=1 AND EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.event_id)=(e.business_id,e.id) AND r.cause IN('owner_distribution','ordinary_expense','fixed_asset','prepaid','bank_error_return','payable_settlement','transfer_dispatch')))
   OR(e.template IN('P25','P32') AND e.template_version=1 AND EXISTS(SELECT FROM crest.capital_recognition_events h WHERE(h.business_id,h.event_id)=(e.business_id,e.id) AND(e.template,h.kind) IN(('P25','depreciation'),('P32','prepaid_release'))))
   OR (e.template_version IN(1,2,3) AND e.template IN('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12'))
   OR (true AND e.template_version=1 AND e.template IN('P14','P15','P17','P18','P19','P20','P27')) OR(e.template='P31' AND e.template_version=1 AND e.owner_settlement_id IS NOT NULL) OR(e.template='P21' AND e.template_version IN(2,3,4,5) AND num_nonnulls(e.owner_settlement_id,e.owner_funding_correction_id,e.owner_capital_return_reversal_id,e.owner_actual_capital_return_id)=1)))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TEMPLATE_REVIEW_REQUIRED';
 END IF;
 IF EXISTS(
  SELECT FROM crest.financial_events e LEFT JOIN crest.journal_entries j
   ON j.business_id=e.business_id AND j.event_id=e.id
  LEFT JOIN LATERAL(SELECT count(*) AS n,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
   FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=j.id) amounts ON true
  WHERE e.business_id=requested_business AND e.effective_on<=through_on
   AND ((e.zero_effect_reason IS NULL AND (j.id IS NULL OR amounts.n<2 OR amounts.debit IS DISTINCT FROM amounts.credit))
    OR (e.zero_effect_reason IS NOT NULL AND j.id IS NOT NULL))
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_LEDGER_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT r.id,r.account_id,r.original_cents::numeric+coalesce((
    SELECT sum(d.signed_cents) FROM crest_private.receivable_posted_deltas(r.business_id,r.id) d WHERE d.effective_on<=through_on
   ),0) AS outstanding
   FROM crest.receivable_items r JOIN LATERAL crest_private.receivable_origin(r) issue ON true
   WHERE r.business_id=requested_business AND issue.effective_on<=through_on
  ), ledger AS (
   SELECT l.receivable_id,l.account_id,sum(l.debit_cents::numeric-l.credit_cents::numeric) AS balance
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.receivable_id IS NOT NULL AND e.effective_on<=through_on
   GROUP BY l.receivable_id,l.account_id
  )
  SELECT FROM booked b FULL JOIN ledger l ON l.receivable_id=b.id AND l.account_id=b.account_id
  WHERE b.id IS NULL OR l.receivable_id IS NULL OR b.outstanding<0 OR b.outstanding IS DISTINCT FROM l.balance
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_RECEIVABLE_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH source AS (
   SELECT m.id,m.event_id,m.account_id,m.signed_cents FROM crest.money_movements m
   JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on
  ), ledger AS (
   SELECT l.money_movement_id,j.event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS net
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.money_movement_id IS NOT NULL AND e.effective_on<=through_on
  )
  SELECT FROM source s FULL JOIN ledger l ON l.money_movement_id=s.id AND l.event_id=s.event_id AND l.account_id=s.account_id
  WHERE s.id IS NULL OR l.money_movement_id IS NULL OR s.signed_cents IS DISTINCT FROM l.net
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 -- A no-movement correction adjusts the recorded account. It must match the
 -- retained source and ties independently of the verified external-movement rows.
 IF EXISTS(
  WITH corrections AS (
   SELECT e.id AS event_id,s.money_account_id AS account_id,-s.cents::numeric AS cents
   FROM crest.collection_failures s
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(s.business_id,s.id)
   WHERE s.business_id=requested_business AND s.kind='recording_error' AND e.effective_on<=through_on
  ), ledger AS (
   SELECT e.id AS event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE l.business_id=requested_business AND l.purpose='collection_failure_money'
    AND l.money_movement_id IS NULL AND e.effective_on<=through_on
  )
  SELECT FROM corrections c FULL JOIN ledger l ON (l.event_id,l.account_id)=(c.event_id,c.account_id)
  WHERE c.event_id IS NULL OR l.event_id IS NULL OR c.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH ordinary_lots AS (
   SELECT l.id,l.account_id,l.original_cents::numeric-coalesce((
    SELECT sum(a.last_cent::numeric-a.first_cent+1) FROM crest.fund_lot_range_consumptions a
    JOIN crest.financial_events applied ON applied.business_id=a.business_id
     AND ((a.fund_application_id IS NOT NULL AND applied.fund_application_id=a.fund_application_id)
      OR (a.tip_realization_id IS NOT NULL AND applied.tip_realization_id=a.tip_realization_id)
      OR (a.service_refund_id IS NOT NULL AND applied.service_refund_id=a.service_refund_id)
      OR (a.excess_return_id IS NOT NULL AND applied.excess_return_id=a.excess_return_id)
      OR (a.collection_failure_component_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.collection_failure_components c
       WHERE (c.business_id,c.id,c.collection_failure_id)=(a.business_id,a.collection_failure_component_id,applied.collection_failure_id))))
    WHERE a.business_id=l.business_id AND a.fund_lot_id=l.id AND applied.effective_on<=through_on
   ),0) AS available FROM crest.customer_fund_lots l
   JOIN crest.financial_events e ON e.business_id=l.business_id AND (e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id OR e.id=l.receipt_tip_event_id OR e.id=l.collection_failure_recredit_event_id OR (e.template='P27' AND e.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR EXISTS(SELECT FROM crest.collection_failure_settlement_components cc
    WHERE (cc.business_id,cc.id,cc.settlement_id)=(l.business_id,l.collection_failure_settlement_component_id,e.collection_failure_settlement_id)))
   WHERE l.business_id=requested_business AND e.effective_on<=through_on
  ), refund_due AS (
   SELECT q.fund_lot_id,q.account_id,sum(q.remaining_cents) AS cents
   FROM crest_private.fictional_refund_due_amounts(requested_business,through_on) q
   GROUP BY q.fund_lot_id,q.account_id
  ), journal AS (
   SELECT l.fund_lot_id,l.account_id,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NULL),0) AS ordinary,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NOT NULL),0) AS refund_due
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND e.effective_on<=through_on AND l.fund_lot_id IS NOT NULL
   GROUP BY l.fund_lot_id,l.account_id
  )
  SELECT FROM ordinary_lots a FULL JOIN journal j ON (j.fund_lot_id,j.account_id)=(a.id,a.account_id)
  FULL JOIN refund_due d ON (d.fund_lot_id,d.account_id)=
   (coalesce(a.id,j.fund_lot_id),coalesce(a.account_id,j.account_id))
  WHERE a.id IS NULL OR a.available<0 OR a.available IS DISTINCT FROM coalesce(j.ordinary,0)
   OR coalesce(d.cents,0)<0 OR coalesce(d.cents,0) IS DISTINCT FROM coalesce(j.refund_due,0)
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CUSTOMER_FUNDS_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents
   FROM crest.opening_posted_components component JOIN crest.opening_cutovers cutover
    ON cutover.business_id=component.business_id AND cutover.id=component.cutover_id
   WHERE component.business_id=requested_business AND component.source_kind='tax_liability' AND cutover.cutover_on<=through_on
   GROUP BY component.account_id
   UNION ALL
   SELECT m.account_id,sum(m.cents::numeric) AS cents
   FROM crest.invoice_tax_payable_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on GROUP BY m.account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN crest.financial_events e ON e.business_id=t.business_id AND e.tip_realization_id=t.id
   WHERE t.business_id=requested_business AND t.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(r.tax_cents::numeric)
   FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.tip_return_id)=(r.business_id,r.id) AND e.template='P10'
   WHERE r.business_id=requested_business AND r.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.collection_failure_components c
   JOIN crest.tip_realizations t ON (t.business_id,t.id)=(c.business_id,c.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(c.business_id,c.collection_failure_id)
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT c.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.invoice_credits c JOIN crest.financial_events e ON e.business_id=c.business_id AND e.invoice_credit_id=c.id
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY c.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN LATERAL crest_private.tip_generation_posting(t) posted ON posted.effective_on<=through_on
   WHERE t.business_id=requested_business AND t.restored_settlement_component_id IS NOT NULL AND t.tax_cents>0 GROUP BY t.tax_account_id
  ), source AS (
   SELECT account_id,sum(cents) AS cents FROM booked GROUP BY account_id
  ), ledger AS (
   SELECT l.account_id,sum(l.credit_cents::numeric-l.debit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   JOIN crest.accounts a ON a.business_id=l.business_id AND a.id=l.account_id
   WHERE l.business_id=requested_business AND a.control_kind='tax_payable' AND e.effective_on<=through_on
   GROUP BY l.account_id
  )
  SELECT FROM source s FULL JOIN ledger l ON l.account_id=s.account_id
  WHERE s.account_id IS NULL OR l.account_id IS NULL OR s.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TAX_CONTROL_FAILED';END IF;
 IF true THEN
  PERFORM crest_private.verify_supplier_payables_report(requested_business,through_on);
 END IF;
 WITH positions AS (
  SELECT i.id,i.cents::numeric-coalesce(sum(CASE WHEN re.effective_on<=through_on THEN CASE r.action WHEN 'classify' THEN r.cents::numeric WHEN 'reverse' THEN -r.cents::numeric END ELSE 0::numeric END),0) AS cents
  FROM crest.unclassified_money_items i JOIN crest.financial_events original ON(original.business_id,original.id)=(i.business_id,i.event_id)
  LEFT JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.item_id)=(i.business_id,i.id)
  LEFT JOIN crest.financial_events re ON(re.business_id,re.id)=(r.business_id,r.event_id)
  WHERE i.business_id=requested_business AND i.kind='outflow' AND original.effective_on<=through_on GROUP BY i.id,i.cents
 ) SELECT count(*) FILTER(WHERE cents>0),coalesce(sum(cents),0),coalesce(bool_or(cents<0),false) INTO unresolved_count,unresolved_cents,invalid_suspense FROM positions;
 IF invalid_suspense THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_SUSPENSE_CONTROL_FAILED';END IF;
 suspense:=jsonb_build_object('unresolvedOutflowCount',unresolved_count::text,'unresolvedOutflowCents',unresolved_cents::text);
 RETURN jsonb_build_object('schemaVersion',16,'businessId',requested_business,'currency','USD','timeZone',zone,
  'throughOn',to_char(through_on,'YYYY-MM-DD'),'observedAt',
  to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'postedEventCount',event_count::text,'coverageStart',to_char(coverage_start,'YYYY-MM-DD'),
  'refundDue',crest_private.fictional_refund_due_body(requested_business,through_on),'suspense',suspense,
  'coverage',jsonb_build_object('complete',false,'openingBalancesIncluded',EXISTS(SELECT FROM crest.opening_cutovers c WHERE c.business_id=requested_business AND c.cutover_on<=through_on),'reconciliationVerified',false,
   'templates',jsonb_build_array('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12')||
    CASE WHEN true THEN jsonb_build_array('P14','P15','P17','P18','P19','P20','P21','P31','P25','P32','P33','P34','P27') ELSE '[]'::jsonb END),
  'controls',jsonb_build_object('ledgerBalanced',true,'receivablesTie',true,'moneyMovementsTie',true,'customerFundsTie',true,'taxPayableTie',true)||
   CASE WHEN true THEN jsonb_build_object('supplierPayablesTie',true,'openingSourcesTie',true,'feeSourcesTie',true,'ownerSourcesTie',true,'unclassifiedSourcesTie',true,'capitalRecognitionSourcesTie',true) ELSE '{}'::jsonb END);
END $function$;
REVOKE ALL ON FUNCTION crest_private.unclassified_report_context176(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_report_context176(uuid,date,text) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.fictional_journal_body_v21(requested_business uuid, through_on date, requested_account uuid, after_line uuid, page_limit integer, expected_source_sha256 text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE body jsonb; found_cursor boolean; source_sha text;
BEGIN
 IF page_limit IS NULL OR page_limit NOT BETWEEN 1 AND 100
  OR (after_line IS NULL) IS DISTINCT FROM (expected_source_sha256 IS NULL)
  OR (expected_source_sha256 IS NOT NULL AND expected_source_sha256!~'^[a-f0-9]{64}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF requested_account IS NOT NULL AND NOT EXISTS(SELECT FROM crest.accounts WHERE business_id=requested_business AND id=requested_account)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_ACCOUNT_REQUIRED'; END IF;
 WITH ledger AS MATERIALIZED (
  SELECT line.id AS line_id,event.id AS event_id,entry.id AS entry_id,event.effective_on,
   CASE WHEN event.template='P27' THEN 0 ELSE 1 END AS opening_order,groups.commit_sequence,event.event_sequence,entry.entry_sequence,
   event.template,line.purpose,line.account_id,account.code,version.name,line.debit_cents,line.credit_cents,
   groups.operation_id,
   jsonb_build_object('kind',CASE WHEN event.template='P33' THEN 'unclassified_outflow' WHEN event.template='P34' THEN CASE resolution.cause WHEN 'owner_distribution' THEN 'unclassified_owner_distribution' WHEN 'ordinary_expense' THEN 'unclassified_expense' WHEN 'fixed_asset' THEN 'unclassified_capital' WHEN 'prepaid' THEN 'unclassified_capital' WHEN 'bank_error_return' THEN 'unclassified_bank_return' WHEN 'payable_settlement' THEN 'unclassified_payable_resolution' WHEN 'transfer_dispatch' THEN 'unclassified_transfer_dispatch' END WHEN event.template IN('P25','P32') THEN 'capital_recognition' WHEN event.owner_actual_capital_return_id IS NOT NULL THEN 'owner_actual_capital_return' WHEN event.owner_capital_return_reversal_id IS NOT NULL THEN 'owner_capital_return_reversal' WHEN event.owner_funding_correction_id IS NOT NULL THEN 'owner_funding_correction' WHEN event.owner_settlement_id IS NOT NULL THEN 'owner_settlement' WHEN event.refund_transfer_adjustment_id IS NOT NULL THEN 'refund_transfer_adjustment' ELSE CASE event.template
    WHEN 'P01' THEN 'invoice' WHEN 'P02' THEN 'invoice' WHEN 'P03' THEN 'payment'
    WHEN 'P04' THEN 'fund_application' WHEN 'P05' THEN 'unapplication' WHEN 'P06' THEN 'tip_realization'
    WHEN 'P07' THEN 'invoice_credit' WHEN 'P08' THEN 'service_refund' WHEN 'P09' THEN 'excess_return'
    WHEN 'P10' THEN 'tip_return' WHEN 'P11' THEN CASE WHEN event.collection_failure_id IS NOT NULL THEN 'collection_failure'
     WHEN event.collection_failure_recredit_id IS NOT NULL THEN 'collection_failure_recredit' ELSE 'collection_failure_settlement' END
    WHEN 'P12' THEN 'posted_expense' WHEN 'P14' THEN 'supplier_payable' WHEN 'P15' THEN 'supplier_settlement'
    WHEN 'P17' THEN 'business_transfer_leg' WHEN 'P19' THEN 'business_transfer_leg' WHEN 'P18' THEN CASE WHEN event.opening_transfer_settlement_id IS NOT NULL THEN 'opening_transfer_settlement' ELSE 'business_transfer_leg' END WHEN 'P20' THEN 'money_account_fee' WHEN 'P27' THEN 'opening_cutover' END END,
    'id',coalesce(event.unclassified_money_item_id,resolution.id,recognition.id,event.owner_actual_capital_return_id,event.owner_capital_return_reversal_id,event.owner_funding_correction_id,event.owner_settlement_id,event.invoice_id,event.payment_id,event.fund_application_id,event.unapplication_id,event.tip_realization_id,
     event.invoice_credit_id,event.service_refund_id,event.excess_return_id,event.tip_return_id,event.refund_transfer_adjustment_id,event.collection_failure_id,
     event.collection_failure_recredit_id,event.collection_failure_settlement_id,event.posted_expense_id,
     event.supplier_payable_id,event.supplier_payable_settlement_id,event.opening_cutover_id,event.business_transfer_leg_id,event.opening_transfer_settlement_id,event.money_account_fee_id))
    ||CASE WHEN event.template='P27' THEN jsonb_build_object('componentId',component.id,'componentKind',component.source_kind,
      'sourceId',component.source_id,'sourceItemId',component.source_item_id,'sourceVersion',component.basis->>'sourceVersion',
      'sourceSha256',component.basis->>'sourceSha256') ELSE '{}'::jsonb END AS source,
   refs.value AS source_references,
   sum(line.debit_cents::numeric-line.credit_cents::numeric) OVER(PARTITION BY line.account_id
    ORDER BY event.effective_on,CASE WHEN event.template='P27' THEN 0 ELSE 1 END,groups.commit_sequence,
     event.event_sequence,entry.entry_sequence,line.id ROWS UNBOUNDED PRECEDING)::text AS running_balance
  FROM crest.journal_lines line
  JOIN crest.journal_entries entry ON entry.business_id=line.business_id AND entry.id=line.entry_id
  JOIN crest.financial_events event ON event.business_id=entry.business_id AND event.id=entry.event_id
  JOIN crest.atomic_finance_groups groups ON groups.business_id=event.business_id AND groups.id=event.group_id
  JOIN crest.accounts account ON account.business_id=line.business_id AND account.id=line.account_id
  JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE v.business_id=account.business_id AND v.account_id=account.id
   ORDER BY v.version DESC LIMIT 1) version ON true
  LEFT JOIN crest.opening_posted_components component ON component.business_id=line.business_id AND component.id=line.opening_component_id
  LEFT JOIN crest.customer_fund_applications application ON application.business_id=event.business_id AND application.id=event.fund_application_id
  LEFT JOIN crest.receivable_items receivable ON receivable.business_id=line.business_id AND receivable.id=coalesce(line.receivable_id,application.receivable_id)
  LEFT JOIN crest.excess_receipt_returns returned ON returned.business_id=event.business_id AND returned.id=event.excess_return_id
  LEFT JOIN crest.refund_transfer_adjustments adjustment ON adjustment.business_id=event.business_id AND adjustment.id=event.refund_transfer_adjustment_id
  LEFT JOIN crest.customer_fund_lots lot ON lot.business_id=line.business_id AND lot.id=coalesce(line.fund_lot_id,application.fund_lot_id,returned.fund_lot_id,adjustment.fund_lot_id)
  LEFT JOIN crest.supplier_payable_settlements settlement ON settlement.business_id=event.business_id AND settlement.id=event.supplier_payable_settlement_id
  LEFT JOIN crest.supplier_payables payable ON payable.business_id=line.business_id AND payable.id=coalesce(line.supplier_payable_id,settlement.payable_id)
  LEFT JOIN crest.business_transfer_legs transfer_leg ON(transfer_leg.business_id,transfer_leg.id)=(event.business_id,event.business_transfer_leg_id)
  LEFT JOIN crest.opening_transfer_settlements opening_transfer ON(opening_transfer.business_id,opening_transfer.id)=(event.business_id,event.opening_transfer_settlement_id)
  LEFT JOIN crest.money_account_fees money_fee ON(money_fee.business_id,money_fee.id)=(event.business_id,event.money_account_fee_id)
  LEFT JOIN crest.unclassified_outflow_resolutions resolution ON(resolution.business_id,resolution.event_id)=(event.business_id,event.id)
  LEFT JOIN crest.capital_recognition_events recognition ON(recognition.business_id,recognition.event_id)=(event.business_id,event.id)
  LEFT JOIN crest.unclassified_outflow_resolutions capital_origin ON(capital_origin.business_id,capital_origin.id)=(recognition.business_id,recognition.origin_id)
  LEFT JOIN crest.money_movements report_movement ON(report_movement.business_id,report_movement.id)=(line.business_id,line.money_movement_id)
  LEFT JOIN crest.unclassified_transfer_dispatch_resolutions report_transfer ON(report_transfer.business_id,report_transfer.id)=(resolution.business_id,resolution.id)
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(jsonb_build_object('kind',r.kind,'id',r.id) ORDER BY r.kind COLLATE "C",r.id),'[]'::jsonb) AS value
   FROM(SELECT DISTINCT kind,id FROM(VALUES
    ('invoice',coalesce(event.invoice_id,receivable.invoice_id)),('invoice_item',line.invoice_item_id),('payment',event.payment_id),
    ('posted_expense',event.posted_expense_id),('receivable',receivable.id),('money_movement',line.money_movement_id),
    ('allocation',line.allocation_event_id),('unapplication',coalesce(line.unapplication_id,event.unapplication_id)),
    ('fund_lot',lot.id),('funding_origin',lot.origin_id),('funding_partition',lot.parent_partition_id),
    ('fund_application',coalesce(line.fund_application_id,event.fund_application_id)),('tip_realization',coalesce(line.tip_realization_id,event.tip_realization_id)),
    ('invoice_credit',event.invoice_credit_id),('service_refund',event.service_refund_id),('excess_return',event.excess_return_id),('tip_return',event.tip_return_id),
    ('collection_failure',event.collection_failure_id),('collection_failure_component',line.collection_failure_component_id),
    ('refund_transfer_adjustment',event.refund_transfer_adjustment_id),('collection_failure_recredit',event.collection_failure_recredit_id),
    ('prior_refund_event',adjustment.prior_event_id),('original_refund_event',adjustment.original_event_id),
    ('collection_failure_settlement',event.collection_failure_settlement_id),('collection_failure_settlement_component',line.collection_failure_settlement_component_id),
    ('supplier_bill',payable.bill_id),('supplier_payable',payable.id),('supplier_settlement',settlement.id),
    ('opening_cutover',event.opening_cutover_id),('opening_cutover',lot.opening_cutover_id),('opening_cutover',payable.opening_cutover_id),
    ('opening_component',component.id),('opening_source',component.source_id),('opening_item',component.source_item_id),
    ('opening_receivable_origin',receivable.opening_origin_id),('opening_funds_item',lot.opening_item_id),('opening_supplier_bill',payable.opening_bill_id),
    ('customer',coalesce(receivable.customer_id,lot.customer_id,component.customer_id)),
    ('business_transfer_leg',event.business_transfer_leg_id),('business_transfer',transfer_leg.transfer_id),
    ('opening_transfer_settlement',event.opening_transfer_settlement_id),('opening_component',opening_transfer.component_id),
    ('money_account_fee',event.money_account_fee_id),('fee_component',money_fee.fee_component_id),('owner_settlement',event.owner_settlement_id),('owner_funding_correction',event.owner_funding_correction_id),('owner_capital_return_reversal',event.owner_capital_return_reversal_id),('owner_actual_capital_return',event.owner_actual_capital_return_id),('custody_movement',line.custody_movement_id),('owner_opening_obligation',line.owner_opening_obligation_id),('unclassified_outflow',coalesce(event.unclassified_money_item_id,resolution.item_id,capital_origin.item_id)),('unclassified_resolution',coalesce(resolution.id,recognition.origin_id)),('capital_recognition',recognition.id),('external_money_event',report_movement.evidence_id),('business_transfer',report_transfer.transfer_id),('unclassified_bank_return',CASE WHEN resolution.cause IN('bank_error_return') THEN resolution.id END),('unclassified_capital',coalesce(CASE WHEN resolution.cause IN('fixed_asset','prepaid') THEN resolution.id END,recognition.origin_id)),('unclassified_expense',CASE WHEN resolution.cause IN('ordinary_expense') THEN resolution.id END),('unclassified_owner_distribution',CASE WHEN resolution.cause IN('owner_distribution') THEN resolution.id END),('unclassified_payable_resolution',CASE WHEN resolution.cause IN('payable_settlement') THEN resolution.id END),('unclassified_transfer_dispatch',CASE WHEN resolution.cause IN('transfer_dispatch') THEN resolution.id END)
   ) candidate(kind,id) WHERE id IS NOT NULL) r
  ) refs
  WHERE line.business_id=requested_business AND event.effective_on<=fictional_journal_body_v21.through_on
   AND (requested_account IS NULL OR line.account_id=requested_account)
 ), ordered AS MATERIALIZED (
  SELECT *,row_number() OVER(ORDER BY effective_on,opening_order,commit_sequence,event_sequence,entry_sequence,line_id) AS position
  FROM ledger
 ), snapshot AS (
  SELECT encode(sha256(convert_to(jsonb_build_array(requested_business,fictional_journal_body_v21.through_on,requested_account,
   coalesce(jsonb_agg(to_jsonb(ordered) ORDER BY position),'[]'::jsonb))::text,'UTF8')),'hex') AS sha FROM ordered
 ), page AS MATERIALIZED (
  SELECT * FROM ordered WHERE after_line IS NULL OR position>(SELECT position FROM ordered WHERE line_id=after_line)
  ORDER BY position LIMIT page_limit+1
 ), listed AS (
  SELECT * FROM page ORDER BY position LIMIT page_limit
 )
 SELECT jsonb_build_object('rows',(SELECT coalesce(jsonb_agg(jsonb_build_object(
  'lineId',line_id,'eventId',event_id,'entryId',entry_id,'effectiveOn',effective_on,'commitSequence',commit_sequence::text,
  'eventSequence',event_sequence::text,'entrySequence',entry_sequence::text,'template',template,'purpose',purpose,
  'accountId',account_id,'code',code,'name',name,'debitCents',debit_cents::text,'creditCents',credit_cents::text,
  'runningBalanceCents',running_balance,'operationId',operation_id,'source',source,'references',source_references) ORDER BY position),'[]'::jsonb) FROM listed),
  'hasMore',(SELECT count(*)>page_limit FROM page),'nextAfterLineId',CASE WHEN(SELECT count(*)>page_limit FROM page)
    THEN(SELECT line_id FROM listed ORDER BY position DESC LIMIT 1) END,'sourceSha256',snapshot.sha),
  after_line IS NULL OR EXISTS(SELECT FROM ordered WHERE line_id=after_line),snapshot.sha
 INTO body,found_cursor,source_sha FROM snapshot;
 IF NOT found_cursor THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF expected_source_sha256 IS NOT NULL AND expected_source_sha256<>source_sha
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='FINANCE_REPORT_SNAPSHOT_CHANGED'; END IF;
 RETURN body;
END $function$;
REVOKE ALL ON FUNCTION crest_private.fictional_journal_body_v21(uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_journal_body_v21(uuid,date,uuid,uuid,integer,text) TO crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_trial_balance_v16(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, through_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.unclassified_report_context176(requested_business,selected,zone)||
  crest_private.fictional_trial_balance_body(requested_business,selected) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_trial_balance_v16(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_trial_balance_v16(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date) TO crest_finance_preview;
CREATE FUNCTION crest_commands.read_fictional_recorded_income_statement_v7(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, from_on date, through_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE authority jsonb; zone text; result jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=authority->>'timezone';
 IF from_on IS NULL OR through_on IS NULL OR from_on<DATE '1900-01-01'
    OR through_on<from_on OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH context AS MATERIALIZED (
  SELECT crest_private.unclassified_report_context176(requested_business,through_on,zone) AS value
 ), movements AS (
  SELECT l.account_id,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
  FROM crest.financial_events e
  JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
  JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
  WHERE e.business_id=requested_business AND e.effective_on BETWEEN from_on AND through_on AND e.template<>'P27'
  GROUP BY l.account_id
 ), accounts AS (
  SELECT a.id,a.code,a.account_type,v.name,v.active,m.debit,m.credit
  FROM movements m JOIN crest.accounts a ON a.business_id=requested_business AND a.id=m.account_id
  JOIN LATERAL (
   SELECT name,active FROM crest.account_versions v
   WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY version DESC LIMIT 1
  ) v ON true
  WHERE a.account_type IN ('revenue','contra_revenue','expense')
 ), lines AS (
  SELECT *,credit-debit AS income,CASE
   WHEN account_type='revenue' AND code='4000' THEN 'service_revenue'
   WHEN account_type='revenue' AND code='4100' THEN 'tips_revenue'
   WHEN account_type='revenue' THEN 'other_income'
   WHEN account_type='contra_revenue' AND code='4900' THEN 'discounts'
   WHEN account_type='contra_revenue' AND code='4910' THEN 'returns'
   WHEN account_type='contra_revenue' THEN 'other_contra_revenue'
   ELSE 'expense'
  END AS section FROM accounts
 )
 SELECT jsonb_build_object(
  'schemaVersion',7,'businessId',requested_business,'currency','USD',
  'timeZone',zone,'observedAt',context.value->'observedAt',
  'fromOn',to_char(from_on,'YYYY-MM-DD'),'throughOn',context.value->'throughOn',
  'coverageStart',context.value->'coverageStart','coverage',context.value->'coverage',
  'controls',context.value->'controls','suspense',context.value->'suspense',
  'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'section',section,'accountId',id,'code',code,'name',name,'active',active,
   'debitCents',debit::text,'creditCents',credit::text,'incomeCents',income::text
  ) ORDER BY section COLLATE "C",code COLLATE "C",id) FROM lines),'[]'::jsonb),
  'netIncomeCents',(SELECT coalesce(sum(income),0)::text FROM lines)
 ) INTO result FROM context;
 IF jsonb_array_length(result->'rows')>5000 THEN
  RAISE EXCEPTION USING ERRCODE='54000', MESSAGE='FINANCE_REPORT_ACCOUNT_LIMIT';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v7(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v7(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date,date) TO crest_finance_preview;
CREATE FUNCTION crest_commands.read_fictional_journal_v21(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, through_on date, requested_account uuid, after_line uuid, page_limit integer, expected_source_sha256 text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.unclassified_report_context176(requested_business,selected,zone)||
  crest_private.fictional_journal_body_v21(requested_business,selected,requested_account,after_line,page_limit,expected_source_sha256)
  ||jsonb_build_object('schemaVersion',21) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_journal_v21(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_journal_v21(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,date,uuid,uuid,integer,text) TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
