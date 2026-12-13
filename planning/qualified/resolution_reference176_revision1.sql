RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $reference176_predecessor$
DECLARE count integer;digest text;
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"}]$history$::jsonb THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE175_REQUIRED';END IF;
 SELECT routine_count,sha256 INTO count,digest FROM (WITH routines AS (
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
 encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(routines) ORDER BY schema COLLATE "C",name COLLATE "C",arguments COLLATE "C"),'[]'::jsonb)::text,'UTF8')),'hex') AS sha256 FROM routines) AS observed;
 IF count<>2087 OR digest<>'25fdcf4a951768427007d0e90fe508606963fb11590eb6a615ed1f3cfc368fb0' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE175_REQUIRED';END IF;
END $reference176_predecessor$;
-- Held successor: retain only opaque IDs when a classification reply is lost.
-- Existing unique-operation retirement and typed financial source proof remain authoritative.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $reference_contract$
DECLARE definition text;needle text:='keys:=CASE kind';branches text:='';kind text;
BEGIN
 SELECT pg_get_functiondef('crest_private.original_operation_reference_valid(jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_BASE_REQUIRED';END IF;
 FOREACH kind IN ARRAY ARRAY['finance.unclassified_outflow.distribution','finance.unclassified_outflow.expense','finance.unclassified_outflow.capital','finance.unclassified_outflow.bank_return','finance.unclassified_outflow.payable','finance.unclassified_outflow.transfer'] LOOP
  branches:=branches||format(' WHEN %L THEN ARRAY[''itemId'',''resolutionId'']',kind);
 END LOOP;
 EXECUTE replace(definition,needle,needle||branches);
END $reference_contract$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
DO $financial_retirement$
DECLARE definition text;needle text:='financial:=original->>''commandType'' IN(';addition text:='''finance.unclassified_outflow.distribution'',''finance.unclassified_outflow.expense'',''finance.unclassified_outflow.capital'',''finance.unclassified_outflow.bank_return'',''finance.unclassified_outflow.payable'',''finance.unclassified_outflow.transfer'',';
BEGIN
 SELECT pg_get_functiondef('crest_commands.retire_original_operation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_RETIRE_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,needle||addition);
END $financial_retirement$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_original_operation_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.retire_original_operation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text) TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $read_originals$
DECLARE signature text;definition text;needle text:='PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,''finance.post'',true);';replacement text:='PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);';
BEGIN
 FOREACH signature IN ARRAY ARRAY[
 'crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_bank_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_payable_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_transfer_dispatch(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'] LOOP
  IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_LOOKUP_BASE_REQUIRED';END IF;
  SELECT pg_get_functiondef(signature::regprocedure) INTO definition;
  IF (length(definition)-length(replace(definition,needle,'')))<>2*length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_LOOKUP_BASE_REQUIRED';END IF;
  EXECUTE replace(definition,needle,replacement);
 END LOOP;
END $read_originals$;
CREATE FUNCTION crest_commands.lookup_unclassified_resolution_reference(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,family text,operation uuid,original_epoch uuid,item uuid,resolution uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE original jsonb;observed jsonb;saved crest_private.operations;body jsonb;
BEGIN
 IF family IS NULL OR family NOT IN('distribution','expense','capital','bank_return','payable','transfer') OR review_epoch IS NULL OR operation IS NULL OR original_epoch IS NULL OR item IS NULL OR resolution IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_REFERENCE_INPUT_REQUIRED';END IF;
 original:=jsonb_build_object('schemaVersion',1,'businessId',business,'commandType','finance.unclassified_outflow.'||family,'reference',jsonb_build_object('operationId',operation,'recoveryEpoch',original_epoch,'itemId',item,'resolutionId',resolution));
 observed:=crest_commands.lookup_original_operation_resolution($1,$2,$3,$4,$5,$6,$7,$8,original);
 IF observed->>'state'='retired' OR observed->>'state'='conflict' THEN RETURN observed;END IF;
 IF observed->>'state'='absent' THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 IF observed->>'state' IS DISTINCT FROM 'original_recorded' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RESOLUTION_REFERENCE_SOURCE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 body:=saved.result->'body';
 IF crest_private.valid_unclassified_resolution_attempt(family,body) IS NOT TRUE OR body->>'businessId' IS DISTINCT FROM business::text OR body->>'itemId' IS DISTINCT FROM item::text OR body->'reference'->>'operationId' IS DISTINCT FROM operation::text OR body->'reference'->>'recoveryEpoch' IS DISTINCT FROM original_epoch::text OR body->'reference'->>'resolutionId' IS DISTINCT FROM resolution::text THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN crest_commands.review_fictional_unclassified_resolution_attempt($1,$2,$3,$4,$5,$6,$7,$8,$9,family,body);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_unclassified_resolution_reference(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,family text,operation uuid,original_epoch uuid,item uuid,resolution uuid,reason text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;decision jsonb;
BEGIN
 IF family IS NULL OR family NOT IN('distribution','expense','capital','bank_return','payable','transfer') OR review_epoch IS NULL OR operation IS NULL OR original_epoch IS NULL OR item IS NULL OR resolution IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_REFERENCE_INPUT_REQUIRED';END IF;
 original:=jsonb_build_object('schemaVersion',1,'businessId',business,'commandType','finance.unclassified_outflow.'||family,'reference',jsonb_build_object('operationId',operation,'recoveryEpoch',original_epoch,'itemId',item,'resolutionId',resolution));
 decision:=crest_commands.retire_original_operation($1,$2,$3,$4,$5,$6,$7,$8,$9,original,reason);
 IF decision->>'state'='original_recorded' THEN RETURN crest_commands.lookup_unclassified_resolution_reference($1,$2,$3,$4,$5,$6,$7,$8,$9,family,operation,original_epoch,item,resolution);END IF;
 RETURN decision;
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_unclassified_resolution_period(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,item uuid,effective_on date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $period$
DECLARE auth jsonb;original crest.unclassified_money_items;period record;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 SELECT * INTO original FROM crest.unclassified_money_items i WHERE(i.business_id,i.id,i.kind)=(business,item,'outflow');
 IF original.id IS NULL OR effective_on IS NULL OR NOT isfinite(effective_on) OR effective_on<original.actual_on OR effective_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_PERIOD_INPUT_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,effective_on,auth->>'timezone');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'itemId',item,'effectiveOn',to_char(effective_on,'YYYY-MM-DD'),'periodId',period.period_id,'expectedGeneration',period.generation::text);
END $period$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_resolution_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_unclassified_resolution_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date) TO crest_finance_preview;
GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
SET LOCAL ROLE crest_auth_reader;
DO $bounded_history$
DECLARE definition text;needle text:='LIMIT 176';
BEGIN
 SELECT pg_get_functiondef('crest_commands.read_unclassified_outflow_runtime_history()'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_HISTORY_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'LIMIT 177');
END $bounded_history$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
