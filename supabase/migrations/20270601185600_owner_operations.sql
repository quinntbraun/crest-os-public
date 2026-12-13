RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $owner_predecessor$
DECLARE expected_count integer; fingerprint text;
BEGIN
  IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version)
        FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"}]$history$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_OPERATIONS_PREDECESSOR_REQUIRED'; END IF;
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
  IF expected_count<>2100 OR fingerprint<>'fbb9e1c3ca60a83374a1a73837ca18a267f6a0bd3fd2ab7b9ed7214e4dec47f9'
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_OPERATIONS_ROUTINES_REQUIRED'; END IF;
END $owner_predecessor$;

RESET ROLE;
 SET LOCAL search_path=pg_catalog;
 DO $inflow_predecessor$ DECLARE observed_count integer;observed_hash text;pin jsonb;routine_row pg_proc;BEGIN
 IF (SELECT count(*) FROM pg_roles WHERE rolname IN('crest_schema_owner','crest_finance_integrity_owner','crest_finance_account_owner') AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcanlogin AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication)<>3 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_ROLES_REQUIRED';END IF;
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"signature":"crest_private.verify_direct_receipt_rows()","owner":"crest_finance_integrity_owner","definer":true,"configuration":["search_path=pg_catalog, pg_temp","row_security=on"],"bodySha256":"2ba002c3a2ee7a55b8c702ae02de9b1ee15c99d8d92f13b9900d3a25c7aaef7f"},{"signature":"crest_private.verify_unclassified_outflow_item()","owner":"crest_finance_integrity_owner","definer":true,"configuration":["search_path=pg_catalog, pg_temp","row_security=on"],"bodySha256":"686e78aadba7d928ccda873cc8856bdceabe3a435da62d242e924b31c2ab5da6"},{"signature":"crest_private.verify_finance_event_posting(uuid,uuid)","owner":"crest_finance_integrity_owner","definer":true,"configuration":["search_path=pg_catalog, pg_temp","row_security=on"],"bodySha256":"079535fa10e7500ae9d59331d00b1a84282450d0d72b8c5133efb3dbe141ea39"},{"signature":"crest_private.unclassified_money_source_context(uuid,uuid,uuid,text,uuid,date,text)","owner":"crest_finance_account_owner","definer":false,"configuration":["search_path=pg_catalog, pg_temp","row_security=on","TimeZone=UTC","DateStyle=ISO, YMD"],"bodySha256":"ae1175cf105f04c212e5eb4da602770c44a513dd52d8a3aedbeac9a31d65fb04"}]'::jsonb) LOOP
 SELECT * INTO STRICT routine_row FROM pg_proc WHERE oid=to_regprocedure(pin->>'signature');
 IF routine_row.proowner<>(pin->>'owner')::regrole OR routine_row.prosecdef<>(pin->>'definer')::boolean OR encode(sha256(convert_to(routine_row.prosrc,'UTF8')),'hex')<>pin->>'bodySha256' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_TARGET_REQUIRED';END IF;
 END LOOP;
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"source":"crest.funding_origins","name":"funding_one_typed_origin","definitionSha256":"eff0a608668996aa5b654bc1eaacba96e02a6bb633b7b609777f83716a259424"},{"source":"crest.financial_events","name":"finance_event_typed_source","definitionSha256":"6e427e3f80efae6b40ea47dc431afc2d4a4f6c5683f084ce9a0d6f6662418d3f"},{"source":"crest.journal_lines","name":"finance_journal_line_typed_source","definitionSha256":"b70edf4c2e1d2924005380a11b9c263b79dcab3565ce3e321d1a44604f3b51a7"}]'::jsonb) LOOP
 IF (SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid=(pin->>'source')::regclass AND conname=pin->>'name') IS DISTINCT FROM pin->>'definitionSha256' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_CONSTRAINT_REQUIRED';END IF;
 END LOOP;
 END $inflow_predecessor$;
RESET ROLE;GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_inflow_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(body)='object' AND octet_length(body::text)<=131072 AND body ?& ARRAY['schemaVersion','businessId','reference','kind','actualOn','sourceSha256','channel','cents','externalEvidence','approval','resolutionTask','reason'] AND body-ARRAY['schemaVersion','businessId','reference','kind','actualOn','sourceSha256','channel','cents','externalEvidence','approval','resolutionTask','reason']='{}'::jsonb AND body->'schemaVersion'='1'::jsonb AND body->>'kind'='inflow'
 AND crest_private.unclassified_uuid(body->'businessId') AND jsonb_typeof(body->'actualOn')='string' AND body->>'actualOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND jsonb_typeof(body->'sourceSha256')='string' AND body->>'sourceSha256'~'^[a-f0-9]{64}$'
 AND CASE WHEN jsonb_typeof(body->'cents')='string' AND body->>'cents'~'^[1-9][0-9]{0,18}$' THEN (body->>'cents')::numeric<=9223372036854775807 ELSE false END AND crest_private.business_transfer_text(body->'reason',1000)
 AND jsonb_typeof(body->'reference')='object' AND body->'reference' ?& ARRAY['operationId','recoveryEpoch','itemId','fundingOriginId'] AND (body->'reference')-ARRAY['operationId','recoveryEpoch','itemId','fundingOriginId']='{}'::jsonb AND crest_private.unclassified_uuid(body->'reference'->'operationId') AND crest_private.unclassified_uuid(body->'reference'->'recoveryEpoch') AND crest_private.unclassified_uuid(body->'reference'->'itemId') AND crest_private.unclassified_uuid(body->'reference'->'fundingOriginId') AND body->'reference'->>'fundingOriginId' NOT IN(body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'reference'->>'itemId') AND body->'reference'->>'operationId'<>body->'reference'->>'recoveryEpoch' AND body->'reference'->>'operationId'<>body->'reference'->>'itemId' AND body->'reference'->>'recoveryEpoch'<>body->'reference'->>'itemId'
 AND jsonb_typeof(body->'channel')='object' AND body->'channel' ?& ARRAY['channelId','version'] AND (body->'channel')-ARRAY['channelId','version']='{}'::jsonb AND crest_private.unclassified_uuid(body->'channel'->'channelId') AND jsonb_typeof(body->'channel'->'version')='string' AND body->'channel'->>'version'~'^[1-9][0-9]{0,18}$'
 AND jsonb_typeof(body->'externalEvidence')='object' AND body->'externalEvidence' ?& ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence'] AND (body->'externalEvidence')-ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'externalEvidence'->'envelopeId') AND crest_private.business_transfer_text(body->'externalEvidence'->'rawReference',1000) AND body->'externalEvidence'->>'confirmedOn'=body->>'actualOn' AND body->'externalEvidence'->>'signedCents'=body->>'cents' AND body->'externalEvidence'->>'providerStatus'='confirmed' AND crest_private.unclassified_document(body->'externalEvidence'->'evidence')
 AND jsonb_typeof(body->'externalEvidence'->'identity')='object' AND body->'externalEvidence'->'identity' ?& ARRAY['namespace','id'] AND (body->'externalEvidence'->'identity')-ARRAY['namespace','id']='{}'::jsonb AND jsonb_typeof(body->'externalEvidence'->'identity'->'namespace')='string' AND body->'externalEvidence'->'identity'->>'namespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' AND crest_private.business_transfer_text(body->'externalEvidence'->'identity'->'id',200)
 AND jsonb_typeof(body->'approval')='object' AND body->'approval' ?& ARRAY['actorId','evidence'] AND (body->'approval')-ARRAY['actorId','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'approval'->'actorId') AND crest_private.unclassified_document(body->'approval'->'evidence')
 AND jsonb_typeof(body->'resolutionTask')='object' AND body->'resolutionTask' ?& ARRAY['taskId','assignedActorId','dueOn','reason'] AND (body->'resolutionTask')-ARRAY['taskId','assignedActorId','dueOn','reason']='{}'::jsonb AND crest_private.unclassified_uuid(body->'resolutionTask'->'taskId') AND crest_private.unclassified_uuid(body->'resolutionTask'->'assignedActorId') AND jsonb_typeof(body->'resolutionTask'->'dueOn')='string' AND body->'resolutionTask'->>'dueOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND crest_private.business_transfer_text(body->'resolutionTask'->'reason',1000),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_inflow_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_inflow_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_inflow_receipt(item crest.unclassified_money_items) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',item.business_id,'itemId',item.id,'fundingOriginId',item.funding_origin_id,'operationId',item.operation_id,'eventId',item.event_id,'moneyMovementId',item.money_movement_id,'body',item.request,'classificationResolved',false,'cleanCloseEligible',false);
$receipt$;
CREATE FUNCTION crest_private.verify_unclassified_inflow(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $proof$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;body jsonb;receipt jsonb;journal uuid;captured jsonb;fresh jsonb;identities jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,e.unclassified_money_item_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,i.operation_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,i.channel_version_id);SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,i.evidence_id);
 body:=i.request;receipt:=crest_private.unclassified_inflow_receipt(i);captured:=i.review_context;
 IF NOT crest_private.valid_unclassified_inflow_request(body) OR(i.kind,i.currency,i.funding_origin_id) IS DISTINCT FROM('inflow','USD',(body->'reference'->>'fundingOriginId')::uuid) OR(e.template,e.template_version,e.event_sequence,e.effective_on,i.event_id) IS DISTINCT FROM('P35',1,1,i.actual_on,e.id)
 OR(body->>'businessId',body->'reference'->>'itemId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'channel'->>'channelId',body->'channel'->>'version',body->>'actualOn',body->>'cents',body->'externalEvidence'->>'envelopeId',body->>'reason') IS DISTINCT FROM(business::text,i.id::text,i.operation_id::text,o.recovery_epoch::text,v.channel_id::text,v.version::text,to_char(i.actual_on,'YYYY-MM-DD'),i.cents::text,x.id::text,i.reason)
 OR(body->'approval'->>'actorId',body->'approval'->'evidence'->>'reference',body->'approval'->'evidence'->>'sha256',body->'resolutionTask'->>'taskId',body->'resolutionTask'->>'assignedActorId',body->'resolutionTask'->>'dueOn',body->'resolutionTask'->>'reason',body->'externalEvidence'->'evidence'->>'reference',body->'externalEvidence'->'evidence'->>'sha256') IS DISTINCT FROM(i.created_by::text,i.approval_reference,i.approval_sha256,i.resolution_task_id::text,i.created_by::text,to_char(i.resolution_due_on,'YYYY-MM-DD'),i.resolution_reason,i.evidence_reference,i.evidence_sha256)
 OR(x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',i.actual_on,i.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(i.operation_id,i.created_by,o.recovery_epoch) OR(o.command_type,o.actor_id,o.state,o.result_schema_version,o.result) IS DISTINCT FROM('finance.unclassified_inflow.record',i.created_by,'committed',1,receipt)
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.record',1,business,i.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR captured->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256'
 OR NOT EXISTS(SELECT FROM crest.money_movements mm WHERE(mm.business_id,mm.id,mm.event_id,mm.account_id,mm.evidence_id,mm.signed_cents,mm.unclassified_money_item_id)=(business,i.money_movement_id,event,v.account_id,x.id,i.cents,i.id)) OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1
 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=(business,i.operation_id,i.created_by,'unclassified_money_items',i.id,1,'record',i.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_SOURCE_REQUIRED';END IF;

 IF NOT EXISTS(SELECT FROM crest.funding_origins f WHERE(f.business_id,f.id,f.cents,f.currency)=(business,i.funding_origin_id,i.cents,'USD') AND f.payment_id IS NULL AND f.customer_id IS NULL AND f.opening_root_id IS NULL AND f.opening_cutover_id IS NULL)
 OR(SELECT count(*) FROM crest.funding_partitions p WHERE(p.business_id,p.origin_id)=(business,i.funding_origin_id))<>1
 OR NOT EXISTS(SELECT FROM crest.funding_partitions p WHERE(p.business_id,p.origin_id,p.position,p.first_cent,p.last_cent)=(business,i.funding_origin_id,1,1,i.cents))
 OR EXISTS(SELECT FROM crest.customer_fund_lots l WHERE(l.business_id,l.origin_id)=(business,i.funding_origin_id))
 OR EXISTS(SELECT FROM crest.allocation_events a JOIN crest.funding_partitions p ON(p.business_id,p.id)=(a.business_id,a.partition_id) WHERE(p.business_id,p.origin_id)=(business,i.funding_origin_id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_ORIGIN_REQUIRED';END IF;
 identities:=crest_private.unclassified_prior_economic_identities(business,g.commit_sequence);
 fresh:=crest_private.unclassified_money_source_context(business,i.created_by,o.recovery_epoch,'inflow',v.channel_id,i.actual_on,e.time_zone);
 fresh:=(fresh-'sourceSha256')||jsonb_build_object('externalEvidence',identities,'businessOn',captured->'businessOn');
 IF (captured-'sourceSha256'-'externalEvidenceCount') IS DISTINCT FROM(fresh-'externalEvidence') OR captured->'externalEvidenceCount' IS DISTINCT FROM to_jsonb(jsonb_array_length(identities)) OR captured->>'sourceSha256' IS DISTINCT FROM encode(sha256(convert_to(((captured-'sourceSha256'-'externalEvidenceCount')||jsonb_build_object('externalEvidence',identities))::text,'UTF8')),'hex') OR(captured->>'businessOn')::date<i.actual_on OR(captured->>'businessOn')::date>(g.created_at AT TIME ZONE e.time_zone)::date OR(e.period_id::text,e.period_generation::text,i.clearing_mapping_id::text,i.channel_version_id::text) IS DISTINCT FROM(captured->'period'->>'id',captured->'period'->>'generation',captured->'clearingMapping'->>'id',captured->'channel'->>'versionId')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_REVIEW_SOURCE_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id) AS(SELECT m.account_id,'unclassified_inflow_clearing'::text,0::bigint,i.cents,m.id,NULL::uuid,i.id UNION ALL SELECT v.account_id,'unclassified_inflow_money',i.cents,0,NULL,i.money_movement_id,i.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_JOURNAL_REQUIRED';END IF;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.unclassified_inflow_receipt(crest.unclassified_money_items),crest_private.verify_unclassified_inflow(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_inflow_receipt(crest.unclassified_money_items) TO crest_finance_account_owner;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
-- Held P35 support, assembled only after the exact predecessor guard.
-- No normal-runtime command grant or registration is added here.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $typed$ DECLARE expression text;other_ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.funding_origins'::regclass AND conname='funding_one_typed_origin';
 ALTER TABLE crest.funding_origins DROP CONSTRAINT funding_one_typed_origin;
 EXECUTE format('ALTER TABLE crest.funding_origins ADD CONSTRAINT funding_one_typed_origin CHECK((%s) OR(payment_id IS NULL AND customer_id IS NULL AND opening_root_id IS NULL AND opening_cutover_id IS NULL))',expression);
 -- The third branch must pass bidirectional deferred P35 verification below.
 -- No new column changes historical receipt/opening row fingerprints.
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO other_ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id','unclassified_money_item_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((%s) OR(unclassified_money_item_id IS NOT NULL AND template=''P35'' AND template_version=1 AND event_sequence=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0) IS TRUE)',expression,other_ids);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO other_ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','unclassified_money_item_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR(unclassified_money_item_id IS NOT NULL AND num_nonnulls(%s)=0 AND ((purpose=''unclassified_inflow_clearing'' AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL AND debit_cents=0 AND credit_cents>0) OR(purpose=''unclassified_inflow_money'' AND fixed_mapping_id IS NULL AND money_movement_id IS NOT NULL AND debit_cents>0 AND credit_cents=0))) IS TRUE)',expression,other_ids);
END $typed$;
GRANT SELECT,INSERT ON crest.funding_origins,crest.funding_partitions TO crest_finance_account_owner;
CREATE POLICY unclassified_inflow_origin_read ON crest.funding_origins FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY unclassified_inflow_partition_read ON crest.funding_partitions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_money_items','external_money_evidence','money_movements','atomic_finance_groups','financial_events','journal_entries','journal_lines','funding_origins','funding_partitions'] LOOP
 EXECUTE format('CREATE POLICY unclassified_inflow_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_inflow.record'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY unclassified_inflow_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_inflow.record' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_inflow_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_inflow.record' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_inflow.record' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_inflow_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_inflow.record');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE signature text;definition text;body text;changed text;prefix text;position integer;BEGIN
 FOREACH signature IN ARRAY ARRAY['crest_private.verify_finance_event_posting(uuid,uuid)','crest_private.verify_unclassified_outflow_item()','crest_private.verify_direct_receipt_rows()'] LOOP
 SELECT pg_get_functiondef(p.oid),p.prosrc INTO STRICT definition,body FROM pg_proc p WHERE p.oid=signature::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF signature='crest_private.verify_finance_event_posting(uuid,uuid)' THEN
  prefix:=' IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template=''P35'' AND unclassified_money_item_id IS NOT NULL) THEN PERFORM crest_private.verify_unclassified_inflow($1,$2);RETURN;END IF;';
 ELSIF signature='crest_private.verify_unclassified_outflow_item()' THEN
  prefix:=' IF NEW.kind=''inflow'' THEN PERFORM crest_private.verify_unclassified_inflow(NEW.business_id,NEW.event_id);RETURN NULL;END IF;';
 ELSE
  prefix:=$origin_dispatch$
 IF TG_TABLE_NAME='funding_origins' THEN
  IF NEW.payment_id IS NULL AND NEW.opening_root_id IS NULL AND NEW.opening_cutover_id IS NULL THEN
   SELECT i.event_id INTO source_event FROM crest.unclassified_money_items i WHERE(i.business_id,i.funding_origin_id,i.kind)=(NEW.business_id,NEW.id,'inflow');
   IF source_event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_ORIGIN_REQUIRED';END IF;
   PERFORM crest_private.verify_unclassified_inflow(NEW.business_id,source_event);RETURN NULL;
  END IF;
 ELSIF TG_TABLE_NAME='funding_partitions' THEN
  IF EXISTS(SELECT FROM crest.funding_origins f WHERE(f.business_id,f.id)=(NEW.business_id,NEW.origin_id) AND f.payment_id IS NULL AND f.opening_root_id IS NULL AND f.opening_cutover_id IS NULL) THEN
   SELECT i.event_id INTO source_event FROM crest.unclassified_money_items i WHERE(i.business_id,i.funding_origin_id,i.kind)=(NEW.business_id,NEW.origin_id,'inflow');
   IF source_event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_ORIGIN_REQUIRED';END IF;
   PERFORM crest_private.verify_unclassified_inflow(NEW.business_id,source_event);RETURN NULL;
  END IF;
 END IF;
$origin_dispatch$;
 END IF;
 position:=strpos(body,'BEGIN');IF position=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_DISPATCH_REQUIRED';END IF;
 changed:=substring(body FROM 1 FOR position+4)||prefix||substring(body FROM position+5);
 IF changed=body THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_DISPATCH_REQUIRED';END IF;
 EXECUTE replace(definition,body,changed);
 END LOOP;
END $dispatch$;
CREATE FUNCTION crest_private.verify_unclassified_inflow_operation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $operation$
DECLARE item crest.unclassified_money_items;BEGIN
 SELECT * INTO item FROM crest.unclassified_money_items WHERE(business_id,operation_id,created_by,kind)=(NEW.business_id,NEW.operation_id,NEW.actor_id,'inflow');
 IF item.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_OPERATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_unclassified_inflow(item.business_id,item.event_id);RETURN NULL;
END $operation$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_inflow_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_inflow_operation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_inflow_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_inflow.record' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_inflow_operation();
RESET ROLE;
RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_unclassified_inflow(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $record$
DECLARE auth jsonb;context jsonb;digest text;claim uuid;saved crest_private.operations;i crest.unclassified_money_items;g uuid;event uuid:=gen_random_uuid();movement uuid:=gen_random_uuid();journal uuid;evidence uuid;receipt jsonb;
BEGIN
 IF NOT crest_private.valid_unclassified_inflow_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'approval'->>'actorId',body->'resolutionTask'->>'assignedActorId') IS DISTINCT FROM(business::text,operation::text,epoch::text,actor::text,actor::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_inflow.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.unclassified_inflow.record' AND o.state='committed';IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 context:=crest_private.unclassified_money_source_context(business,actor,epoch,'inflow',(body->'channel'->>'channelId')::uuid,(body->>'actualOn')::date,auth->>'timezone');
 IF context->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256' OR context->'channel'->'channel'->>'version' IS DISTINCT FROM body->'channel'->>'version' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_INFLOW_SOURCE_CHANGED';END IF;
 evidence:=(body->'externalEvidence'->>'envelopeId')::uuid;
 INSERT INTO crest.external_money_evidence(id,business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(evidence,business,context->'channel'->'channel'->>'providerNamespace',(context->'channel'->'channel'->>'accountId')::uuid,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',(body->>'actualOn')::date,(body->>'cents')::bigint,'USD');
 INSERT INTO crest.unclassified_money_items(id,business_id,kind,actual_on,cents,currency,channel_version_id,clearing_mapping_id,evidence_id,event_id,money_movement_id,funding_origin_id,evidence_reference,evidence_sha256,approved_by,approval_reference,approval_sha256,resolution_task_id,resolution_assigned_actor_id,resolution_due_on,resolution_reason,reason,operation_id,created_by,request,review_context) VALUES((body->'reference'->>'itemId')::uuid,business,'inflow',(body->>'actualOn')::date,(body->>'cents')::bigint,'USD',(context->'channel'->>'versionId')::uuid,(context->'clearingMapping'->>'id')::uuid,evidence,event,movement,(body->'reference'->>'fundingOriginId')::uuid,body->'externalEvidence'->'evidence'->>'reference',body->'externalEvidence'->'evidence'->>'sha256',actor,body->'approval'->'evidence'->>'reference',body->'approval'->'evidence'->>'sha256',(body->'resolutionTask'->>'taskId')::uuid,actor,(body->'resolutionTask'->>'dueOn')::date,body->'resolutionTask'->>'reason',body->>'reason',operation,actor,body,(context-'externalEvidence')||jsonb_build_object('externalEvidenceCount',jsonb_array_length(context->'externalEvidence'))) RETURNING * INTO i;
 INSERT INTO crest.funding_origins(id,business_id,payment_id,customer_id,cents,currency) VALUES(i.funding_origin_id,business,NULL,NULL,i.cents,'USD');
 INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent) VALUES(business,i.funding_origin_id,1,1,i.cents);
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id INTO g;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,unclassified_money_item_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(event,business,g,1,i.id,(context->'period'->>'id')::uuid,(context->'period'->>'generation')::bigint,i.actual_on,auth->>'timezone','P35',1);
 INSERT INTO crest.money_movements(id,business_id,event_id,account_id,evidence_id,signed_cents,unclassified_money_item_id) VALUES(movement,business,event,(context->'channel'->'channel'->>'accountId')::uuid,evidence,i.cents,i.id);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,unclassified_money_item_id) VALUES(business,journal,(context->'clearingMapping'->>'accountId')::uuid,'unclassified_inflow_clearing',0,i.cents,i.clearing_mapping_id,i.id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,unclassified_money_item_id) VALUES(business,journal,(context->'channel'->'channel'->>'accountId')::uuid,'unclassified_inflow_money',i.cents,0,movement,i.id);
 receipt:=crest_private.unclassified_inflow_receipt(i);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'unclassified_money_items',i.id,1,'record',i.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
CREATE FUNCTION crest_commands.lookup_fictional_unclassified_inflow_original(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid,item uuid,origin uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;i crest.unclassified_money_items;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR item IS NULL OR origin IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.command_type='finance.unclassified_inflow.retire' THEN
  IF saved.result IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',saved.recovery_epoch,'itemId',item,'fundingOriginId',origin,'auditEventId',(saved.result->>'auditEventId')::uuid) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;

 SELECT * INTO i FROM crest.unclassified_money_items WHERE(business_id,id,operation_id,created_by)=(business,item,operation,actor);
 IF i.id IS NULL OR i.funding_origin_id IS DISTINCT FROM origin OR saved.command_type<>'finance.unclassified_inflow.record' OR saved.recovery_epoch<>original_epoch OR saved.result IS DISTINCT FROM crest_private.unclassified_inflow_receipt(i) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_inflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
-- Held P33 explicit original-attempt retirement. Never changes a posted item.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY unclassified_inflow_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_inflow.retire' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_inflow_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_inflow.retire' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_inflow.retire' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_inflow_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_inflow.retire');
CREATE POLICY unclassified_inflow_retire_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.entity_id) AND o.command_type='finance.unclassified_inflow.retire'));
CREATE POLICY unclassified_inflow_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.actor_id,audit_events.entity_id) AND o.command_type='finance.unclassified_inflow.retire' AND o.state='pending'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

CREATE FUNCTION crest_commands.retire_fictional_unclassified_inflow_original(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid,item uuid,origin uuid,reason text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claim uuid;event uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR item IS NULL OR origin IS NULL OR origin IN(operation,original_epoch,item) OR operation=original_epoch OR operation=item OR original_epoch=item OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETIRE_INPUT_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'itemId',item,'fundingOriginId',origin,'auditEventId',event);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_inflow.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN
  result:=crest_commands.lookup_fictional_unclassified_inflow_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(event,business,operation,actor,actor,'operations',claim,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_unclassified_inflow_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved crest_private.operations;decision jsonb;
BEGIN
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_inflow.retire' THEN RETURN NULL;END IF;decision:=saved.result;
 IF(saved.state,saved.schema_version,saved.result_schema_version) IS DISTINCT FROM('committed',1,1)
 OR decision->>'fundingOriginId' IS NULL OR decision->>'originalEpoch' IS NULL OR decision->>'itemId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'itemId',(decision->>'itemId')::uuid,'fundingOriginId',(decision->>'fundingOriginId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.unclassified_money_items i WHERE(i.business_id,i.operation_id)=(saved.business_id,saved.operation_id)) OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id,a.id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id,(decision->>'auditEventId')::uuid) AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND crest_private.business_transfer_text(to_jsonb(a.reason),1000) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision) AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_unclassified_inflow_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_inflow_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_inflow_retire_operation AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_inflow.retire') EXECUTE FUNCTION crest_private.check_unclassified_inflow_retirement();
CREATE CONSTRAINT TRIGGER unclassified_inflow_retire_audit AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='operations' AND NEW.action='retire') EXECUTE FUNCTION crest_private.check_unclassified_inflow_retirement();
RESET ROLE;

-- Held P35 range arithmetic only. This does not authorize any posting.
-- Half-open numeric ranges preserve the complete signed-bigint cent domain.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_inflow_ranges(root_cents bigint,slices jsonb)
RETURNS nummultirange LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $ranges$
DECLARE part jsonb;first_cent numeric;part_cents numeric;through_cent numeric;previous_end numeric:=0;
BEGIN
 IF root_cents IS NULL OR root_cents<=0 OR slices IS NULL OR jsonb_typeof(slices)<>'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
 IF jsonb_array_length(slices)>10000 OR octet_length(slices::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
 FOR part IN SELECT value FROM jsonb_array_elements(slices) LOOP
  IF jsonb_typeof(part)<>'object' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
  IF NOT part?&ARRAY['offsetCents','cents'] OR part-ARRAY['offsetCents','cents']<>'{}'::jsonb OR jsonb_typeof(part->'offsetCents')<>'string' OR jsonb_typeof(part->'cents')<>'string' OR(part->>'offsetCents')!~'^(0|[1-9][0-9]{0,18})$' OR(part->>'cents')!~'^[1-9][0-9]{0,18}$' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
  first_cent:=(part->>'offsetCents')::numeric;part_cents:=(part->>'cents')::numeric;through_cent:=first_cent+part_cents;
  IF first_cent<previous_end OR first_cent>9223372036854775807 OR part_cents>9223372036854775807 OR through_cent>root_cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RANGES_REQUIRED';END IF;
  previous_end:=through_cent;
 END LOOP;
 RETURN (SELECT coalesce(range_agg(numrange((value->>'offsetCents')::numeric,(value->>'offsetCents')::numeric+(value->>'cents')::numeric,'[)')),'{}'::nummultirange) FROM jsonb_array_elements(slices));
END $ranges$;
REVOKE ALL ON FUNCTION crest_private.unclassified_inflow_ranges(bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_inflow_ranges(bigint,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- Held P35 returns. Assemble after the exact initial-posting and range proposals.
-- The existing P35 source field remains the immutable parent association;
-- each additional event must have its own unique, independently verified return.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $parent$ DECLARE name text;BEGIN
 SELECT conname INTO STRICT name FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND contype='u' AND pg_get_constraintdef(oid,false)='UNIQUE (business_id, unclassified_money_item_id)';
 EXECUTE format('ALTER TABLE crest.financial_events DROP CONSTRAINT %I',name);
END $parent$;
CREATE UNIQUE INDEX unclassified_outflow_event_single_source ON crest.financial_events(business_id,unclassified_money_item_id) WHERE unclassified_money_item_id IS NOT NULL AND template<>'P35';
CREATE TABLE crest.unclassified_inflow_returns(
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),item_id uuid NOT NULL,funding_origin_id uuid NOT NULL,
 action text NOT NULL CHECK(action IN('return','bank_recredit')),cents bigint NOT NULL CHECK(cents>0),effective_on date NOT NULL CHECK(effective_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 ranges jsonb NOT NULL CHECK(jsonb_typeof(ranges)='array' AND jsonb_array_length(ranges)>0 AND jsonb_array_length(ranges)<=10000 AND octet_length(ranges::text)<=1048576),
 event_id uuid NOT NULL,money_movement_id uuid NOT NULL,evidence_id uuid NOT NULL,channel_version_id uuid NOT NULL,clearing_mapping_id uuid NOT NULL,
 reverses_id uuid,original_source_sha256 text,revision bigint NOT NULL CHECK(revision>0),unidentified_after bigint NOT NULL CHECK(unidentified_after>=0),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),source_version smallint NOT NULL DEFAULT 1 CHECK(source_version=1),source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),review_context jsonb NOT NULL CHECK(jsonb_typeof(review_context)='object' AND octet_length(review_context::text)<=16777216),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id),UNIQUE(business_id,money_movement_id),UNIQUE(business_id,evidence_id),UNIQUE(business_id,operation_id),UNIQUE(business_id,item_id,revision),
 CHECK((action='return' AND reverses_id IS NULL AND original_source_sha256 IS NULL) OR(action='bank_recredit' AND reverses_id IS NOT NULL AND reverses_id<>id AND original_source_sha256~'^[a-f0-9]{64}$')),
 FOREIGN KEY(business_id,item_id) REFERENCES crest.unclassified_money_items(business_id,id),
 FOREIGN KEY(business_id,funding_origin_id) REFERENCES crest.funding_origins(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,money_movement_id) REFERENCES crest.money_movements(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,evidence_id) REFERENCES crest.external_money_evidence(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,clearing_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,reverses_id) REFERENCES crest.unclassified_inflow_returns(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX unclassified_inflow_returns_parent ON crest.unclassified_inflow_returns(business_id,reverses_id);
ALTER TABLE crest.unclassified_inflow_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_inflow_returns FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_inflow_returns FROM PUBLIC;
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_inflow_returns FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_inflow_returns FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_inflow_returns FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.unclassified_inflow_returns TO crest_finance_account_owner;
GRANT SELECT ON crest.unclassified_inflow_returns TO crest_finance_integrity_owner;
CREATE POLICY inflow_return_read ON crest.unclassified_inflow_returns FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY inflow_return_integrity ON crest.unclassified_inflow_returns FOR SELECT TO crest_finance_integrity_owner USING(true);
DO $append$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_inflow_returns','external_money_evidence','money_movements','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY inflow_return_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_inflow.return'' AND o.state=''pending''))',source);
 END LOOP;
END $append$;
CREATE POLICY inflow_return_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_inflow.return' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY inflow_return_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_inflow.return' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_inflow.return' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY inflow_return_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_inflow.return');
CREATE POLICY inflow_return_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='unclassified_inflow_returns');
CREATE POLICY inflow_return_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='unclassified_inflow_returns' AND entity_version=1 AND action='record' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
DO $journal$ DECLARE expression text;others text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','unclassified_money_item_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR(unclassified_money_item_id IS NOT NULL AND num_nonnulls(%s)=0 AND ((purpose=''unclassified_inflow_return_clearing'' AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL) OR(purpose=''unclassified_inflow_return_money'' AND fixed_mapping_id IS NULL AND money_movement_id IS NOT NULL)) AND ((debit_cents>0 AND credit_cents=0) OR(debit_cents=0 AND credit_cents>0))) IS TRUE)',expression,others);
END $journal$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_inflow_return_request(body jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
DECLARE r jsonb;x jsonb;day date;BEGIN
 IF body IS NULL OR jsonb_typeof(body)<>'object' THEN RETURN false;END IF;
 IF octet_length(body::text)>131072 OR NOT body?&ARRAY['schemaVersion','businessId','reference','itemId','fundingOriginId','action','cents','effectiveOn','channel','expectedRevision','sourceSha256','rangeSelectionSha256','reversesId','originalSourceSha256','externalEvidence','confirmation','approval','reason'] OR body-ARRAY['schemaVersion','businessId','reference','itemId','fundingOriginId','action','cents','effectiveOn','channel','expectedRevision','sourceSha256','rangeSelectionSha256','reversesId','originalSourceSha256','externalEvidence','confirmation','approval','reason']<>'{}'::jsonb THEN RETURN false;END IF;
 r:=body->'reference';x:=body->'externalEvidence';
 IF coalesce(body->'schemaVersion'='1'::jsonb AND crest_private.unclassified_uuid(body->'businessId') AND crest_private.unclassified_uuid(body->'itemId') AND crest_private.unclassified_uuid(body->'fundingOriginId') AND body->>'action' IN('return','bank_recredit') AND jsonb_typeof(body->'cents')='string' AND body->>'cents'~'^[1-9][0-9]{0,18}$' AND jsonb_typeof(body->'expectedRevision')='string' AND body->>'expectedRevision'~'^(0|[1-9][0-9]{0,18})$' AND jsonb_typeof(body->'effectiveOn')='string' AND body->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND jsonb_typeof(body->'sourceSha256')='string' AND body->>'sourceSha256'~'^[a-f0-9]{64}$' AND jsonb_typeof(body->'rangeSelectionSha256')='string' AND body->>'rangeSelectionSha256'~'^[a-f0-9]{64}$' AND crest_private.business_transfer_text(body->'reason',1000),false) IS NOT TRUE THEN RETURN false;END IF;
 BEGIN day:=(body->>'effectiveOn')::date;IF day<DATE '1900-01-01' OR day>DATE '9999-12-31' OR(body->>'cents')::numeric>9223372036854775807 OR(body->>'expectedRevision')::numeric>=9223372036854775807 THEN RETURN false;END IF;EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format OR numeric_value_out_of_range THEN RETURN false;END;
 IF coalesce(jsonb_typeof(r)='object' AND r?&ARRAY['operationId','recoveryEpoch','returnId','moneyMovementId'] AND r-ARRAY['operationId','recoveryEpoch','returnId','moneyMovementId']='{}'::jsonb AND crest_private.unclassified_uuid(r->'operationId') AND crest_private.unclassified_uuid(r->'recoveryEpoch') AND crest_private.unclassified_uuid(r->'returnId') AND crest_private.unclassified_uuid(r->'moneyMovementId'),false) IS NOT TRUE THEN RETURN false;END IF;
 IF(SELECT count(DISTINCT value) FROM jsonb_each(r))<>4 THEN RETURN false;END IF;
 IF coalesce(jsonb_typeof(body->'channel')='object' AND body->'channel'?&ARRAY['channelId','version'] AND(body->'channel')-ARRAY['channelId','version']='{}'::jsonb AND crest_private.unclassified_uuid(body->'channel'->'channelId') AND jsonb_typeof(body->'channel'->'version')='string' AND body->'channel'->>'version'~'^[1-9][0-9]{0,18}$',false) IS NOT TRUE THEN RETURN false;END IF;
 IF(body->'channel'->>'version')::numeric>9223372036854775807 THEN RETURN false;END IF;
 IF body->>'action'='return' THEN IF body->'reversesId'<>'null'::jsonb OR body->'originalSourceSha256'<>'null'::jsonb THEN RETURN false;END IF;ELSE IF NOT crest_private.unclassified_uuid(body->'reversesId') OR body->'reversesId'=r->'returnId' OR jsonb_typeof(body->'originalSourceSha256')<>'string' OR(body->>'originalSourceSha256')!~'^[a-f0-9]{64}$' THEN RETURN false;END IF;END IF;
 RETURN coalesce(jsonb_typeof(x)='object' AND x?&ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence'] AND x-ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(x->'envelopeId') AND crest_private.business_transfer_text(x->'rawReference',1000) AND x->>'confirmedOn'=body->>'effectiveOn' AND x->>'signedCents'=CASE WHEN body->>'action'='return' THEN '-'||(body->>'cents') ELSE body->>'cents' END AND x->>'providerStatus'='confirmed' AND crest_private.unclassified_document(x->'evidence')
 AND jsonb_typeof(x->'identity')='object' AND x->'identity'?&ARRAY['namespace','id'] AND(x->'identity')-ARRAY['namespace','id']='{}'::jsonb AND jsonb_typeof(x->'identity'->'namespace')='string' AND x->'identity'->>'namespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' AND crest_private.business_transfer_text(x->'identity'->'id',200)
 AND jsonb_typeof(body->'confirmation')='object' AND body->'confirmation'?&ARRAY['kind','confirmed','evidence'] AND(body->'confirmation')-ARRAY['kind','confirmed','evidence']='{}'::jsonb AND body->'confirmation'->>'kind'=CASE WHEN body->>'action'='return' THEN 'mistaken_incoming' ELSE 'linked_bank_recredit' END AND body->'confirmation'->'confirmed'='true'::jsonb AND crest_private.unclassified_document(body->'confirmation'->'evidence')
 AND jsonb_typeof(body->'approval')='object' AND body->'approval'?&ARRAY['actorId','evidence'] AND(body->'approval')-ARRAY['actorId','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'approval'->'actorId') AND crest_private.unclassified_document(body->'approval'->'evidence'),false);
END $valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_inflow_return_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_inflow_return_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_inflow_return_context(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,item uuid,channel uuid,on_date date,action_kind text,requested_cents bigint,parent_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;context jsonb;BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 context:=crest_private.unclassified_inflow_return_context(business,actor,epoch,item,channel,on_date,action_kind,requested_cents,parent_id,auth->>'timezone');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 RETURN context;
END $read$;
CREATE FUNCTION crest_commands.record_fictional_unclassified_inflow_return(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $record$
DECLARE auth jsonb;context jsonb;banking jsonb;digest text;claim uuid;saved crest_private.operations;r crest.unclassified_inflow_returns;g uuid;journal uuid;receipt jsonb;sign integer;
BEGIN
 IF NOT crest_private.valid_unclassified_inflow_return_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'approval'->>'actorId') IS DISTINCT FROM(business::text,operation::text,epoch::text,actor::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.return',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_inflow.return',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN
  SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.unclassified_inflow.return' AND o.state='committed';
  IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 -- A competing committed return invalidates review before capacity is evaluated.
 IF(body->>'expectedRevision')::bigint<>(SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,(body->>'itemId')::uuid)) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SOURCE_CHANGED';END IF;
 context:=crest_private.unclassified_inflow_return_context(business,actor,epoch,(body->>'itemId')::uuid,(body->'channel'->>'channelId')::uuid,(body->>'effectiveOn')::date,body->>'action',(body->>'cents')::bigint,(body->>'reversesId')::uuid,auth->>'timezone');banking:=context->'banking';
 IF body->>'sourceSha256' IS DISTINCT FROM context->>'sourceSha256' OR body->>'rangeSelectionSha256' IS DISTINCT FROM context->'selection'->>'sha256' OR body->>'expectedRevision' IS DISTINCT FROM context->>'revision' OR body->>'fundingOriginId' IS DISTINCT FROM context->'root'->>'fundingOriginId' OR body->'channel'->>'version' IS DISTINCT FROM banking->'channel'->'channel'->>'version' OR(body->>'action'='bank_recredit' AND body->>'originalSourceSha256' IS DISTINCT FROM context->'parent'->>'sourceSha256') THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SOURCE_CHANGED';END IF;
 r.id:=(body->'reference'->>'returnId')::uuid;r.business_id:=business;r.item_id:=(body->>'itemId')::uuid;r.funding_origin_id:=(body->>'fundingOriginId')::uuid;r.action:=body->>'action';r.cents:=(body->>'cents')::bigint;r.effective_on:=(body->>'effectiveOn')::date;r.ranges:=context->'selection'->'ranges';r.event_id:=gen_random_uuid();r.money_movement_id:=(body->'reference'->>'moneyMovementId')::uuid;r.evidence_id:=(body->'externalEvidence'->>'envelopeId')::uuid;r.channel_version_id:=(banking->'channel'->>'versionId')::uuid;r.clearing_mapping_id:=(banking->'clearingMapping'->>'id')::uuid;r.reverses_id:=(body->>'reversesId')::uuid;r.original_source_sha256:=body->>'originalSourceSha256';r.revision:=(context->>'revision')::bigint+1;sign:=CASE WHEN r.action='return' THEN -1 ELSE 1 END;r.unidentified_after:=(context->>'unidentifiedCents')::bigint+sign*r.cents;r.operation_id:=operation;r.created_by:=actor;r.created_at:=clock_timestamp();r.source_version:=1;r.request:=body;r.review_context:=crest_private.compact_unclassified_inflow_return_context(context);r.source_sha256:=crest_private.unclassified_inflow_return_digest(r);
 INSERT INTO crest.external_money_evidence(id,business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(r.evidence_id,business,banking->'channel'->'channel'->>'providerNamespace',(banking->'channel'->'channel'->>'accountId')::uuid,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',r.effective_on,sign*r.cents,'USD');
 INSERT INTO crest.unclassified_inflow_returns SELECT r.*;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id INTO g;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,unclassified_money_item_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(r.event_id,business,g,1,r.item_id,(banking->'period'->>'id')::uuid,(banking->'period'->>'generation')::bigint,r.effective_on,auth->>'timezone','P35',1);
 INSERT INTO crest.money_movements(id,business_id,event_id,account_id,evidence_id,signed_cents,unclassified_money_item_id) VALUES(r.money_movement_id,business,r.event_id,(banking->'channel'->'channel'->>'accountId')::uuid,r.evidence_id,sign*r.cents,r.item_id);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,r.event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,unclassified_money_item_id) VALUES(business,journal,(banking->'clearingMapping'->>'accountId')::uuid,'unclassified_inflow_return_clearing',CASE WHEN sign=-1 THEN r.cents ELSE 0 END,CASE WHEN sign=1 THEN r.cents ELSE 0 END,r.clearing_mapping_id,r.item_id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,unclassified_money_item_id) VALUES(business,journal,(banking->'channel'->'channel'->>'accountId')::uuid,'unclassified_inflow_return_money',CASE WHEN sign=1 THEN r.cents ELSE 0 END,CASE WHEN sign=-1 THEN r.cents ELSE 0 END,r.money_movement_id,r.item_id);
 receipt:=crest_private.unclassified_inflow_return_receipt(r);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'unclassified_inflow_returns',r.id,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
CREATE FUNCTION crest_commands.lookup_fictional_unclassified_inflow_return(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r crest.unclassified_inflow_returns;BEGIN
 IF NOT crest_private.valid_unclassified_inflow_return_request(body) OR(body->>'businessId',body->'approval'->>'actorId') IS DISTINCT FROM(business::text,actor::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',body->'reference'->>'operationId',true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,(body->'reference'->>'operationId')::uuid,actor) AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN body->'reference'->>'recoveryEpoch'=review_epoch::text THEN 'absent' ELSE 'review_required' END);END IF;
 SELECT * INTO r FROM crest.unclassified_inflow_returns WHERE(business_id,id,operation_id,created_by)=(business,(body->'reference'->>'returnId')::uuid,saved.operation_id,actor);
 IF r.id IS NULL OR saved.command_type<>'finance.unclassified_inflow.return' OR saved.recovery_epoch::text IS DISTINCT FROM body->'reference'->>'recoveryEpoch' OR r.request IS DISTINCT FROM body OR saved.result IS DISTINCT FROM crest_private.unclassified_inflow_return_receipt(r) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_inflow_return_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,date,text,bigint,uuid),crest_commands.record_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_unclassified_inflow_return(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $proof$
DECLARE r crest.unclassified_inflow_returns;i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;x crest.external_money_evidence;v crest.money_channel_versions;m crest.account_mapping_versions;context jsonb;receipt jsonb;journal uuid;sign integer;
BEGIN
 SELECT * INTO STRICT r FROM crest.unclassified_inflow_returns WHERE(business_id,event_id)=(business,event);
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,r.item_id);
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,r.operation_id);
 SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,r.evidence_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,r.channel_version_id);
 SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,r.clearing_mapping_id);
 IF NOT crest_private.valid_unclassified_inflow_return_request(r.request) OR r.source_version<>1 OR r.source_sha256<>crest_private.unclassified_inflow_return_digest(r) OR(i.kind,i.funding_origin_id,i.currency) IS DISTINCT FROM('inflow',r.funding_origin_id,'USD') OR r.effective_on<i.actual_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SOURCE_REQUIRED';END IF;
 context:=crest_private.unclassified_inflow_return_context(business,r.created_by,o.recovery_epoch,r.item_id,v.channel_id,r.effective_on,r.action,r.cents,r.reverses_id,e.time_zone,g.commit_sequence,(r.review_context->>'businessOn')::date);
 IF r.review_context IS DISTINCT FROM crest_private.compact_unclassified_inflow_return_context(context) OR r.request->>'sourceSha256' IS DISTINCT FROM context->>'sourceSha256' OR r.request->>'rangeSelectionSha256' IS DISTINCT FROM context->'selection'->>'sha256' OR r.ranges IS DISTINCT FROM context->'selection'->'ranges' OR r.revision<>(context->>'revision')::bigint+1 OR r.unidentified_after IS DISTINCT FROM ((context->>'unidentifiedCents')::bigint+CASE WHEN r.action='return' THEN -r.cents ELSE r.cents END) OR(r.review_context->>'businessOn')::date<r.effective_on OR(r.review_context->>'businessOn')::date>(g.created_at AT TIME ZONE e.time_zone)::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_REVIEW_REQUIRED';END IF;
 IF(r.request->>'businessId',r.request->'reference'->>'operationId',r.request->'reference'->>'recoveryEpoch',r.request->'reference'->>'returnId',r.request->'reference'->>'moneyMovementId',r.request->>'itemId',r.request->>'fundingOriginId',r.request->>'action',r.request->>'cents',r.request->>'effectiveOn',r.request->'channel'->>'channelId',r.request->'channel'->>'version',r.request->>'expectedRevision',r.request->>'reversesId',r.request->>'originalSourceSha256',r.request->'approval'->>'actorId') IS DISTINCT FROM(business::text,r.operation_id::text,o.recovery_epoch::text,r.id::text,r.money_movement_id::text,r.item_id::text,r.funding_origin_id::text,r.action,r.cents::text,to_char(r.effective_on,'YYYY-MM-DD'),v.channel_id::text,v.version::text,(r.revision-1)::text,r.reverses_id::text,r.original_source_sha256,r.created_by::text) OR(r.action='bank_recredit' AND r.original_source_sha256 IS DISTINCT FROM context->'parent'->>'sourceSha256') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_BODY_REQUIRED';END IF;
 receipt:=crest_private.unclassified_inflow_return_receipt(r);sign:=CASE WHEN r.action='return' THEN -1 ELSE 1 END;
 IF(e.template,e.template_version,e.event_sequence,e.effective_on,e.unclassified_money_item_id,e.period_id::text,e.period_generation::text) IS DISTINCT FROM('P35',1,1,r.effective_on,r.item_id,context->'banking'->'period'->>'id',context->'banking'->'period'->>'generation') OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(r.operation_id,r.created_by,o.recovery_epoch) OR(o.command_type,o.actor_id,o.state,o.result_schema_version,o.result) IS DISTINCT FROM('finance.unclassified_inflow.return',r.created_by,'committed',1,receipt) OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.return',1,business,r.created_by,o.recovery_epoch,r.request)::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_OPERATION_REQUIRED';END IF;
 IF(r.channel_version_id::text,r.clearing_mapping_id::text) IS DISTINCT FROM(context->'banking'->'channel'->>'versionId',context->'banking'->'clearingMapping'->>'id') OR(x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,r.request->'externalEvidence'->'identity'->>'namespace',r.request->'externalEvidence'->'identity'->>'id',r.request->'externalEvidence'->>'rawReference','exact_case_v1',r.effective_on,sign*r.cents,'USD') OR r.evidence_id::text IS DISTINCT FROM r.request->'externalEvidence'->>'envelopeId' OR NOT EXISTS(SELECT FROM crest.money_movements z WHERE(z.business_id,z.id,z.event_id,z.account_id,z.evidence_id,z.signed_cents,z.unclassified_money_item_id)=(business,r.money_movement_id,event,v.account_id,r.evidence_id,sign*r.cents,r.item_id)) OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_MONEY_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id) AS(SELECT m.account_id,'unclassified_inflow_return_clearing'::text,CASE WHEN sign=-1 THEN r.cents ELSE 0 END,CASE WHEN sign=1 THEN r.cents ELSE 0 END,m.id,NULL::uuid,r.item_id UNION ALL SELECT v.account_id,'unclassified_inflow_return_money',CASE WHEN sign=1 THEN r.cents ELSE 0 END,CASE WHEN sign=-1 THEN r.cents ELSE 0 END,NULL,r.money_movement_id,r.item_id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_JOURNAL_REQUIRED';END IF;
 IF(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=(business,r.operation_id,r.created_by,r.created_by,'unclassified_inflow_returns',r.id,1,'record',r.request->>'reason') AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt) AND a.origin='manual' AND a.import_row_id IS NULL)<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_AUDIT_REQUIRED';END IF;
END $proof$;
CREATE FUNCTION crest_private.check_unclassified_inflow_return() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $check$
DECLARE target_event uuid;BEGIN
 IF TG_TABLE_NAME='unclassified_inflow_returns' THEN target_event:=NEW.event_id;
 ELSE SELECT r.event_id INTO target_event FROM crest.unclassified_inflow_returns r WHERE(r.business_id,r.operation_id,r.created_by)=(NEW.business_id,NEW.operation_id,NEW.actor_id);END IF;
 IF target_event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_unclassified_inflow_return(NEW.business_id,target_event);RETURN NULL;
END $check$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_inflow_return(uuid,uuid),crest_private.check_unclassified_inflow_return() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_inflow_return() TO crest_schema_owner;
DO $dispatch$ DECLARE definition text;body text;changed text;at integer;BEGIN
 SELECT pg_get_functiondef(p.oid),p.prosrc INTO STRICT definition,body FROM pg_proc p WHERE p.oid='crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 at:=strpos(body,'BEGIN');IF at=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_DISPATCH_REQUIRED';END IF;
 changed:=substring(body FROM 1 FOR at+4)||' IF EXISTS(SELECT FROM crest.unclassified_inflow_returns WHERE business_id=$1 AND event_id=$2) THEN PERFORM crest_private.verify_unclassified_inflow_return($1,$2);RETURN;END IF;'||substring(body FROM at+5);
 EXECUTE replace(definition,body,changed);
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER inflow_return_posted AFTER INSERT ON crest.unclassified_inflow_returns DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_unclassified_inflow_return();
CREATE CONSTRAINT TRIGGER inflow_return_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_inflow.return' AND NEW.state='committed') EXECUTE FUNCTION crest_private.check_unclassified_inflow_return();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_inflow_return_digest(r crest.unclassified_inflow_returns) RETURNS text LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO,YMD' AS $digest$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-inflow-return-source.v1',r.source_version,r.business_id,r.id,r.item_id,r.funding_origin_id,r.action,r.cents::text,r.effective_on,r.ranges,r.event_id,r.money_movement_id,r.evidence_id,r.channel_version_id,r.clearing_mapping_id,r.reverses_id,r.original_source_sha256,r.revision::text,r.unidentified_after::text,r.operation_id,r.created_by,r.created_at,r.request,r.review_context)::text,'UTF8')),'hex');
$digest$;
CREATE FUNCTION crest_private.unclassified_inflow_return_receipt(r crest.unclassified_inflow_returns) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'returnId',r.id,'itemId',r.item_id,'fundingOriginId',r.funding_origin_id,'operationId',r.operation_id,'eventId',r.event_id,'moneyMovementId',r.money_movement_id,'externalEvidenceId',r.evidence_id,'body',r.request,'ranges',r.ranges,'revision',r.revision::text,'unidentifiedCents',r.unidentified_after::text,'sourceSha256',r.source_sha256);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.unclassified_inflow_return_digest(crest.unclassified_inflow_returns),crest_private.unclassified_inflow_return_receipt(crest.unclassified_inflow_returns) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_inflow_return_digest(crest.unclassified_inflow_returns),crest_private.unclassified_inflow_return_receipt(crest.unclassified_inflow_returns) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.unclassified_inflow_return_context(business uuid,actor uuid,epoch uuid,item uuid,channel uuid,on_date date,action_kind text,requested_cents bigint,parent_id uuid,zone text,before_sequence bigint DEFAULT NULL,captured_on date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $context$
DECLARE i crest.unclassified_money_items;parent crest.unclassified_inflow_returns;banking jsonb;history jsonb;material jsonb;selection jsonb:='[]';available_json jsonb;initial_sequence bigint;used nummultirange;available nummultirange;eligible nummultirange;parent_live nummultirange;later_restored nummultirange;part numrange;from_cent numeric;take_cents numeric;left_cents numeric;unidentified numeric;active_sum numeric;union_sum numeric;revision bigint;
BEGIN
 IF business IS NULL OR actor IS NULL OR epoch IS NULL OR item IS NULL OR channel IS NULL OR on_date IS NULL OR requested_cents IS NULL OR requested_cents<=0 OR action_kind IS NULL OR zone IS NULL OR action_kind NOT IN('return','bank_recredit') OR(action_kind='return')<>(parent_id IS NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id,kind)=(business,item,'inflow');
 SELECT g.commit_sequence INTO STRICT initial_sequence FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(e.business_id,e.id)=(business,i.event_id);
 IF on_date<i.actual_on OR i.funding_origin_id IS NULL OR i.currency<>'USD' OR EXISTS(SELECT FROM crest.customer_fund_lots f WHERE(f.business_id,f.origin_id)=(business,i.funding_origin_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_ROOT_REQUIRED';END IF;
 IF(SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,item))>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_HISTORY_CAPACITY_REQUIRED';END IF;
 IF EXISTS(WITH prior AS(SELECT r.source_version,r.source_sha256,r.revision,crest_private.unclassified_inflow_return_digest(r) AS computed_sha,row_number() OVER(ORDER BY g.commit_sequence,e.event_sequence,r.id) AS ordinal FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence)) SELECT FROM prior r WHERE r.source_version<>1 OR r.source_sha256<>r.computed_sha OR r.revision<>r.ordinal) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_HISTORY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'businessId',r.business_id,'itemId',r.item_id,'fundingOriginId',r.funding_origin_id,'operationId',r.operation_id,'eventId',r.event_id,'groupSequence',g.commit_sequence::text,'eventSequence',e.event_sequence,'componentSequence',1,'action',CASE WHEN r.action='return' THEN 'classify' ELSE 'reverse' END,'cause','mistaken_return','cents',r.cents::text,'effectiveOn',r.effective_on,'ranges',r.ranges,'reversesId',r.reverses_id,'originalSourceSha256',r.original_source_sha256,'sourceSha256',r.source_sha256) ORDER BY g.commit_sequence,e.event_sequence,r.id),'[]') INTO history
 FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
 revision:=jsonb_array_length(history);
 WITH prior AS(SELECT r.* FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence)),
 recredits AS(SELECT reverses_id,range_agg(crest_private.unclassified_inflow_ranges(i.cents,ranges)) AS restored FROM prior WHERE action='bank_recredit' GROUP BY reverses_id),
 active AS(SELECT p.id,crest_private.unclassified_inflow_ranges(i.cents,p.ranges)-coalesce(c.restored,'{}'::nummultirange) AS portions FROM prior p LEFT JOIN recredits c ON c.reverses_id=p.id WHERE p.action='return')
 SELECT coalesce(range_agg(portions),'{}'::nummultirange),coalesce(sum((SELECT coalesce(sum(upper(s)-lower(s)),0) FROM unnest(portions) s)),0) INTO used,active_sum FROM active;
 SELECT coalesce(sum(upper(s)-lower(s)),0) INTO union_sum FROM unnest(used) s;
 IF active_sum<>union_sum OR union_sum>i.cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_OVERLAP_REQUIRED';END IF;
 available:=nummultirange(numrange(0,i.cents::numeric,'[)'))-used;unidentified:=i.cents::numeric-union_sum;
 IF action_kind='return' THEN
  SELECT coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,r.ranges)),'{}'::nummultirange) INTO later_restored FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id,r.action)=(business,item,'bank_recredit') AND r.effective_on>on_date AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
  eligible:=available-later_restored;
 ELSE
  SELECT r.* INTO STRICT parent FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.id,r.item_id,r.action)=(business,parent_id,item,'return') AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
  IF parent.funding_origin_id<>i.funding_origin_id OR parent.effective_on>on_date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_PARENT_REQUIRED';END IF;
  SELECT crest_private.unclassified_inflow_ranges(i.cents,parent.ranges)-coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,r.ranges)),'{}'::nummultirange) INTO parent_live FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.reverses_id,r.action)=(business,parent_id,'bank_recredit') AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
  eligible:=parent_live;
 END IF;
 left_cents:=requested_cents;
 FOR part IN SELECT s FROM unnest(eligible) s ORDER BY lower(s) LOOP
  EXIT WHEN left_cents=0;from_cent:=lower(part);take_cents:=least(left_cents,upper(part)-from_cent);
  selection:=selection||jsonb_build_array(jsonb_build_object('offsetCents',from_cent::text,'cents',take_cents::text));left_cents:=left_cents-take_cents;
 END LOOP;
 IF left_cents<>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CAPACITY_REQUIRED';END IF;
 banking:=crest_private.unclassified_money_source_context(business,actor,epoch,'inflow',channel,on_date,zone);
 IF before_sequence IS NOT NULL THEN
  IF captured_on IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CAPTURE_REQUIRED';END IF;
  banking:=(banking-'sourceSha256')||jsonb_build_object('externalEvidence',crest_private.unclassified_prior_economic_identities(business,before_sequence),'businessOn',captured_on);
  banking:=banking||jsonb_build_object('sourceSha256',encode(sha256(convert_to(banking::text,'UTF8')),'hex'));
 END IF;
 IF(banking->'clearingMapping'->>'accountId')::uuid IS DISTINCT FROM(SELECT account_id FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CONTROL_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('offsetCents',lower(s)::text,'cents',(upper(s)-lower(s))::text) ORDER BY lower(s)),'[]') INTO available_json FROM unnest(available) s;
 material:=jsonb_build_object('profile','crest.unclassified-inflow-return-context.v1','businessId',business,'ownerActorId',actor,'recoveryEpoch',epoch,'businessOn',banking->'businessOn','root',jsonb_build_object('itemId',i.id,'fundingOriginId',i.funding_origin_id,'originalCents',i.cents::text,'actualOn',i.actual_on,'initialEventId',i.event_id,'groupSequence',initial_sequence::text,'originalEvidenceSha256',i.evidence_sha256),'action',action_kind,'cents',requested_cents::text,'effectiveOn',on_date,'banking',banking,'history',history,'revision',revision::text,'unidentifiedCents',unidentified::text,'availableRanges',available_json,'parent',CASE WHEN parent_id IS NULL THEN 'null'::jsonb ELSE jsonb_build_object('returnId',parent.id,'effectiveOn',parent.effective_on,'sourceSha256',parent.source_sha256) END,'selection',jsonb_build_object('cents',requested_cents::text,'ranges',selection,'sha256',encode(sha256(convert_to(selection::text,'UTF8')),'hex')));
 IF octet_length(material::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CONTEXT_CAPACITY_REQUIRED';END IF;
 RETURN material||jsonb_build_object('sourceSha256',encode(sha256(convert_to(material::text,'UTF8')),'hex'));
END $context$;
REVOKE ALL ON FUNCTION crest_private.unclassified_inflow_return_context(uuid,uuid,uuid,uuid,uuid,date,text,bigint,uuid,text,bigint,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_inflow_return_context(uuid,uuid,uuid,uuid,uuid,date,text,bigint,uuid,text,bigint,date) TO crest_finance_integrity_owner;
CREATE FUNCTION crest_private.compact_unclassified_inflow_return_context(context jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $compact$
 SELECT(context-ARRAY['history','availableRanges','banking','selection'])||jsonb_build_object('historyCount',jsonb_array_length(context->'history'),'externalEvidenceCount',jsonb_array_length(context->'banking'->'externalEvidence'),'banking',(context->'banking')-'externalEvidence','selection',(context->'selection')-'ranges');
$compact$;
REVOKE ALL ON FUNCTION crest_private.compact_unclassified_inflow_return_context(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.compact_unclassified_inflow_return_context(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;

-- Held interrupted-return review/retirement. No posted source is changed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY inflow_return_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_inflow.return.retire' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY inflow_return_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_inflow.return.retire' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_inflow.return.retire' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY inflow_return_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_inflow.return.retire');
CREATE POLICY inflow_return_retire_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.entity_id) AND o.command_type='finance.unclassified_inflow.return.retire'));
CREATE POLICY inflow_return_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.actor_id,audit_events.entity_id) AND o.command_type='finance.unclassified_inflow.return.retire' AND o.state='pending'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_inflow_return_attempt(attempt jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
BEGIN
 IF attempt IS NULL OR jsonb_typeof(attempt)<>'object' OR octet_length(attempt::text)>1024 THEN RETURN false;END IF;
 RETURN coalesce(attempt?&ARRAY['operationId','recoveryEpoch','returnId','moneyMovementId','itemId','fundingOriginId'] AND attempt-ARRAY['operationId','recoveryEpoch','returnId','moneyMovementId','itemId','fundingOriginId']='{}'::jsonb AND crest_private.unclassified_uuid(attempt->'operationId') AND crest_private.unclassified_uuid(attempt->'recoveryEpoch') AND crest_private.unclassified_uuid(attempt->'returnId') AND crest_private.unclassified_uuid(attempt->'moneyMovementId') AND crest_private.unclassified_uuid(attempt->'itemId') AND crest_private.unclassified_uuid(attempt->'fundingOriginId') AND attempt->'itemId'<>attempt->'fundingOriginId' AND(SELECT count(DISTINCT value) FROM jsonb_each(attempt-ARRAY['itemId','fundingOriginId']))=4,false);
END
$valid$;
CREATE FUNCTION crest_private.unclassified_inflow_return_attempt_outcome(business uuid,actor uuid,review_epoch uuid,attempt jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $outcome$
DECLARE saved crest_private.operations;r crest.unclassified_inflow_returns;decision jsonb;
BEGIN
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,(attempt->>'operationId')::uuid,actor);
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN attempt->>'recoveryEpoch'=review_epoch::text THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.state<>'committed' THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 IF saved.command_type='finance.unclassified_inflow.return.retire' THEN
  IF NOT crest_private.unclassified_uuid(saved.result->'auditEventId') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,'operationId',saved.operation_id,'originalEpoch',(attempt->>'recoveryEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'returnId',(attempt->>'returnId')::uuid,'moneyMovementId',(attempt->>'moneyMovementId')::uuid,'itemId',(attempt->>'itemId')::uuid,'fundingOriginId',(attempt->>'fundingOriginId')::uuid,'auditEventId',(saved.result->>'auditEventId')::uuid);
  IF saved.result IS DISTINCT FROM decision THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','retired','receipt',decision);
 END IF;
 IF saved.command_type<>'finance.unclassified_inflow.return' OR saved.recovery_epoch::text IS DISTINCT FROM attempt->>'recoveryEpoch' THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 SELECT * INTO r FROM crest.unclassified_inflow_returns WHERE(business_id,operation_id,created_by)=(business,saved.operation_id,actor);
 IF r.id IS NULL OR(r.id::text,r.money_movement_id::text,r.item_id::text,r.funding_origin_id::text) IS DISTINCT FROM(attempt->>'returnId',attempt->>'moneyMovementId',attempt->>'itemId',attempt->>'fundingOriginId') OR saved.result IS DISTINCT FROM crest_private.unclassified_inflow_return_receipt(r) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $outcome$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_inflow_return_attempt(jsonb),crest_private.unclassified_inflow_return_attempt_outcome(uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_inflow_return_attempt(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_inflow_return_attempt(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,attempt jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE review_epoch uuid;outcome jsonb;
BEGIN
 IF NOT crest_private.valid_unclassified_inflow_return_attempt(attempt) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_ATTEMPT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',attempt->>'operationId',true);
 SELECT active_epoch INTO STRICT review_epoch FROM crest_private.business_recovery_authorities WHERE business_id=business;
 outcome:=crest_private.unclassified_inflow_return_attempt_outcome(business,actor,review_epoch,attempt);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'purpose','unclassified_inflow_return.original.read','businessId',business,'attempt',attempt,'reviewEpoch',review_epoch,'outcome',outcome);
END $read$;
CREATE FUNCTION crest_commands.retire_fictional_unclassified_inflow_return_attempt(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,attempt jsonb,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claim uuid;event uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF NOT crest_private.valid_unclassified_inflow_return_attempt(attempt) OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_RETIRE_INPUT_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',attempt->>'operationId',true);
 IF NOT EXISTS(SELECT FROM crest.unclassified_money_items WHERE(business_id,id,funding_origin_id,kind)=(business,(attempt->>'itemId')::uuid,(attempt->>'fundingOriginId')::uuid,'inflow')) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,'operationId',(attempt->>'operationId')::uuid,'originalEpoch',(attempt->>'recoveryEpoch')::uuid,'reviewEpoch',review_epoch,'returnId',(attempt->>'returnId')::uuid,'moneyMovementId',(attempt->>'moneyMovementId')::uuid,'itemId',(attempt->>'itemId')::uuid,'fundingOriginId',(attempt->>'fundingOriginId')::uuid,'auditEventId',event);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.return.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,(attempt->>'operationId')::uuid,actor,'finance.unclassified_inflow.return.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN result:=crest_private.unclassified_inflow_return_attempt_outcome(business,actor,review_epoch,attempt);IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(event,business,(attempt->>'operationId')::uuid,actor,actor,'operations',claim,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,(attempt->>'operationId')::uuid);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,(attempt->>'operationId')::uuid);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_inflow_return_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb),crest_commands.retire_fictional_unclassified_inflow_return_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_unclassified_inflow_return_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved crest_private.operations;decision jsonb;attempt jsonb;
BEGIN
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_inflow.return.retire' THEN RETURN NULL;END IF;decision:=saved.result;
 attempt:=jsonb_build_object('operationId',saved.operation_id,'recoveryEpoch',decision->'originalEpoch','returnId',decision->'returnId','moneyMovementId',decision->'moneyMovementId','itemId',decision->'itemId','fundingOriginId',decision->'fundingOriginId');
 IF(saved.state,saved.schema_version,saved.result_schema_version) IS DISTINCT FROM('committed',1,1) OR NOT crest_private.valid_unclassified_inflow_return_attempt(attempt) OR NOT crest_private.unclassified_uuid(decision->'auditEventId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_RETIREMENT_REQUIRED';END IF;
 IF decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'actorId',saved.actor_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'returnId',(decision->>'returnId')::uuid,'moneyMovementId',(decision->>'moneyMovementId')::uuid,'itemId',(decision->>'itemId')::uuid,'fundingOriginId',(decision->>'fundingOriginId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR NOT EXISTS(SELECT FROM crest.unclassified_money_items WHERE(business_id,id,funding_origin_id,kind)=(saved.business_id,(decision->>'itemId')::uuid,(decision->>'fundingOriginId')::uuid,'inflow'))
 OR EXISTS(SELECT FROM crest.unclassified_inflow_returns WHERE(business_id,operation_id)=(saved.business_id,saved.operation_id)) OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE(business_id,operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events WHERE(business_id,operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_id,a.id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.actor_id,saved.id,(decision->>'auditEventId')::uuid) AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.origin='manual' AND a.import_row_id IS NULL AND crest_private.business_transfer_text(to_jsonb(a.reason),1000) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision) AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_inflow.return.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_RETIREMENT_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_unclassified_inflow_return_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_inflow_return_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER inflow_return_retire_operation AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_inflow.return.retire') EXECUTE FUNCTION crest_private.check_unclassified_inflow_return_retirement();
CREATE CONSTRAINT TRIGGER inflow_return_retire_audit AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='operations' AND NEW.action='retire') EXECUTE FUNCTION crest_private.check_unclassified_inflow_return_retirement();
RESET ROLE;

RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION
  crest_commands.record_fictional_unclassified_inflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),
  crest_commands.lookup_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid),
  crest_commands.retire_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text),
  crest_commands.read_fictional_unclassified_inflow_return_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,date,text,bigint,uuid),
  crest_commands.record_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),
  crest_commands.lookup_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb),
  crest_commands.read_fictional_unclassified_inflow_return_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb),
  crest_commands.retire_fictional_unclassified_inflow_return_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text)
  TO crest_finance_preview;
RESET ROLE;

-- P16 unconditional supplier claims, P34 liability settlements and P35
-- identifications. A decision never records another bank movement.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.clearing_decisions (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES crest.businesses(id),
  event_id uuid NOT NULL,
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
  kind text NOT NULL CHECK(kind IN ('outflow','inflow','claim')),
  action text NOT NULL CHECK(action IN ('classify','reverse')),
  cause text NOT NULL,
  item_id uuid,
  target_id uuid,
  cents bigint NOT NULL CHECK(cents>0),
  effective_on date NOT NULL CHECK(effective_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
  holding_mapping_id uuid NOT NULL,
  target_mapping_id uuid,
  jurisdiction_mapping_id uuid,
  reverses_id uuid,
  revision bigint NOT NULL CHECK(revision BETWEEN 1 AND 10000),
  ranges jsonb NOT NULL,
  lot_ranges jsonb NOT NULL,
  review jsonb NOT NULL CHECK(jsonb_typeof(review)='object' AND octet_length(review::text)<=8388608),
  request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=32768),
  source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
  UNIQUE(business_id,id), UNIQUE(business_id,event_id), UNIQUE(business_id,operation_id),
  UNIQUE(business_id,item_id,revision),
  CHECK((action='reverse')=(reverses_id IS NOT NULL) AND reverses_id IS DISTINCT FROM id),
  CHECK((kind='claim')=(item_id IS NULL)),
  CHECK((kind='outflow' AND cause IN ('debt_principal','tax_payable_settlement'))
     OR (kind='claim' AND cause='supplier_refund_cost')
     OR (kind='inflow' AND cause IN ('customer_payment','owner_contribution','borrowing','transfer_arrival',
                                     'supplier_refund_claim','supplier_refund_cost','other_income'))),
  CHECK((cause IN ('borrowing','other_income'))=(target_id IS NULL)),
  CHECK((cause='tax_payable_settlement')=(jurisdiction_mapping_id IS NOT NULL)
    AND (target_mapping_id IS NULL)=(jurisdiction_mapping_id IS NOT NULL)),
  CHECK(jsonb_typeof(ranges)='array' AND jsonb_array_length(ranges)<=10000
    AND (kind='inflow')=(jsonb_array_length(ranges)>0) AND octet_length(ranges::text)<=1048576),
  CHECK(jsonb_typeof(lot_ranges)='array' AND jsonb_array_length(lot_ranges)<=10000
    AND (cause IN ('customer_payment','owner_contribution') AND action='reverse')=(jsonb_array_length(lot_ranges)>0)
    AND octet_length(lot_ranges::text)<=1048576),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
  FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY(business_id,item_id) REFERENCES crest.unclassified_money_items(business_id,id),
  FOREIGN KEY(business_id,reverses_id) REFERENCES crest.clearing_decisions(business_id,id),
  FOREIGN KEY(business_id,holding_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
  FOREIGN KEY(business_id,target_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
  FOREIGN KEY(business_id,jurisdiction_mapping_id) REFERENCES crest.tax_payable_mapping_versions(business_id,id)
);
CREATE INDEX clearing_decision_target ON crest.clearing_decisions(business_id,cause,target_id,effective_on);
CREATE INDEX clearing_decision_corrections ON crest.clearing_decisions(business_id,reverses_id) WHERE reverses_id IS NOT NULL;
CREATE INDEX clearing_decision_history ON crest.clearing_decisions(business_id,effective_on,id);
ALTER TABLE crest.clearing_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.clearing_decisions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.clearing_decisions FROM PUBLIC;
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.clearing_decisions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.clearing_decisions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.clearing_decisions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.clearing_decisions TO crest_finance_account_owner;
GRANT SELECT ON crest.clearing_decisions TO crest_finance_integrity_owner;
CREATE POLICY decision_read ON crest.clearing_decisions FOR SELECT TO crest_finance_account_owner
  USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY decision_integrity ON crest.clearing_decisions FOR SELECT TO crest_finance_integrity_owner USING(true);

-- The original typed predicates remain intact. Every new source must be
-- the sole origin of its row. Parent and child are always in the same tenant.
ALTER TABLE crest.customer_fund_lots ADD COLUMN clearing_decision_id uuid,
  ADD FOREIGN KEY(business_id,clearing_decision_id) REFERENCES crest.clearing_decisions(business_id,id),
  ADD UNIQUE(business_id,clearing_decision_id);
ALTER TABLE crest.fund_lot_range_consumptions ADD COLUMN clearing_decision_id uuid,
  ADD FOREIGN KEY(business_id,clearing_decision_id) REFERENCES crest.clearing_decisions(business_id,id);
CREATE INDEX fund_identification_corrections ON crest.fund_lot_range_consumptions(business_id,clearing_decision_id)
  WHERE clearing_decision_id IS NOT NULL;
ALTER TABLE crest.owner_contribution_lots ADD COLUMN clearing_decision_id uuid,
  ADD FOREIGN KEY(business_id,clearing_decision_id) REFERENCES crest.clearing_decisions(business_id,id),
  ADD UNIQUE(business_id,clearing_decision_id),
  DROP CONSTRAINT owner_contribution_lots_check,
  ADD CONSTRAINT owner_contribution_lots_check
    CHECK(num_nonnulls(source_funding_split_id,source_correction_id,source_actual_return_id,clearing_decision_id)=1);
ALTER TABLE crest.owner_contribution_movements ADD COLUMN clearing_decision_id uuid,
  ADD FOREIGN KEY(business_id,clearing_decision_id) REFERENCES crest.clearing_decisions(business_id,id);
CREATE INDEX contribution_identification_corrections ON crest.owner_contribution_movements(business_id,clearing_decision_id)
  WHERE clearing_decision_id IS NOT NULL;
ALTER TABLE crest.journal_lines ADD COLUMN clearing_decision_id uuid,
  ADD FOREIGN KEY(business_id,clearing_decision_id) REFERENCES crest.clearing_decisions(business_id,id);
CREATE INDEX journal_decisions ON crest.journal_lines(business_id,clearing_decision_id)
  WHERE clearing_decision_id IS NOT NULL;
ALTER TABLE crest.fund_lot_range_consumptions DROP CONSTRAINT fund_lot_range_consumption_kind,
  ADD CONSTRAINT fund_lot_range_consumption_kind CHECK(num_nonnulls(fund_application_id,tip_realization_id,
    service_refund_id,excess_return_id,collection_failure_component_id,clearing_decision_id)=1);

DO $exclusive$
DECLARE predecessor text; others text;
BEGIN
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
   WHERE conrelid='crest.customer_fund_lots'::regclass AND conname='fund_lot_one_source';
  ALTER TABLE crest.customer_fund_lots DROP CONSTRAINT fund_lot_one_source;
  EXECUTE format('ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT fund_lot_one_source CHECK(
    ((clearing_decision_id IS NULL AND (%s)) OR (clearing_decision_id IS NOT NULL AND id=clearing_decision_id
      AND num_nonnulls(opening_cutover_id,opening_item_id,opening_refundable_cents,opening_refund_evidence,
        unapplication_id,receipt_event_id,receipt_tip_event_id,collection_failure_recredit_event_id,
        collection_failure_settlement_component_id)=0)) IS TRUE)',predecessor);
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
   WHERE conrelid='crest.owner_contribution_movements'::regclass AND conname='owner_contribution_movements_check1';
  ALTER TABLE crest.owner_contribution_movements DROP CONSTRAINT owner_contribution_movements_check1;
  EXECUTE format('ALTER TABLE crest.owner_contribution_movements ADD CONSTRAINT owner_contribution_movements_check1 CHECK(
    ((clearing_decision_id IS NULL AND (%s)) OR (clearing_decision_id IS NOT NULL AND kind=''identification_reverse''
      AND num_nonnulls(source_consumption_id,source_correction_id,obligation_offset_cents,restoration_of_id,
        source_correction_consumption_id,source_return_reversal_id)=0)) IS TRUE)',predecessor);

  -- P16 has its own typed supplier claim and never a receipt or movement.
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
   WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
  SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
   WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped
    AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id');
  ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
  EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK(
    ((%s) OR (template=''P16'' AND template_version=1 AND num_nonnulls(%s)=0 AND zero_effect_reason IS NULL))
    IS TRUE)',predecessor,others);
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
   WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
  SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
   WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped
    AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN(
      'business_id','entry_id','account_id','fixed_mapping_id','fund_lot_id','clearing_decision_id','unclassified_money_item_id');
  ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
  EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(
    ((clearing_decision_id IS NULL AND (%s)) OR (clearing_decision_id IS NOT NULL AND num_nonnulls(%s)=0
     AND ((purpose=''clearing_holding'' AND fixed_mapping_id IS NOT NULL AND fund_lot_id IS NULL)
        OR (purpose=''clearing_target'' AND (fund_lot_id IS NULL OR fixed_mapping_id IS NOT NULL)))
     AND ((debit_cents>0 AND credit_cents=0) OR (credit_cents>0 AND debit_cents=0)))) IS TRUE)',predecessor,others);
END $exclusive$;
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
GRANT INSERT ON crest.fund_lot_range_consumptions TO crest_finance_account_owner;
DO $append$
DECLARE source text;
BEGIN
  FOREACH source IN ARRAY ARRAY['clearing_decisions','customer_fund_lots','fund_lot_range_consumptions',
    'owner_contribution_lots','owner_contribution_movements','unclassified_outflow_resolutions',
    'atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
    EXECUTE format($policy$CREATE POLICY clearing_append ON crest.%I FOR INSERT TO crest_finance_account_owner
      WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
        SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting('crest.business_id',true),'')::uuid
          AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
          AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
          AND o.command_type='finance.clearing.resolve' AND o.state='pending'))$policy$,source);
  END LOOP;
END $append$;
CREATE POLICY clearing_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(
  command_type IN ('finance.clearing.resolve','finance.clearing.retire') AND schema_version=1 AND state='pending'
  AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY clearing_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(
  command_type IN ('finance.clearing.resolve','finance.clearing.retire') AND state='pending'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid)
  WITH CHECK(command_type IN ('finance.clearing.resolve','finance.clearing.retire') AND state='committed'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY clearing_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(
  command_type IN ('finance.clearing.resolve','finance.clearing.retire')
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
-- A resolved or retired reference is single use even when a different
-- operation ID is supplied. This also protects two concurrent retirements.
CREATE UNIQUE INDEX clearing_reference177 ON crest_private.operations(business_id,(result->>'id'))
  WHERE command_type IN ('finance.clearing.resolve','finance.clearing.retire') AND state='committed';
CREATE POLICY clearing_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner
  USING(command_type IN ('finance.clearing.resolve','finance.clearing.retire'));
CREATE POLICY clearing_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
  USING(entity_kind='clearing_decisions');
CREATE POLICY clearing_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(
  entity_kind='clearing_decisions' AND entity_version=1 AND action IN ('classify','reverse','retire')
  AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;

-- A single allocation history covers dispositions and actual bank returns.
-- Internal ranges are zero-based half-open numeric intervals. A full bigint
-- deposit therefore never needs an overflowing (last_cent + 1)::bigint.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_hash177(value jsonb) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT encode(sha256(convert_to(value::text,'UTF8')),'hex')
$sql$;

CREATE FUNCTION crest_private.clearing_digest177(d crest.clearing_decisions) RETURNS text
LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
  SELECT crest_private.clearing_hash177(jsonb_build_array('crest.clearing.v1',to_jsonb(d)-'source_sha256'-'created_at'))
$sql$;

CREATE FUNCTION crest_private.clearing_size177(portions nummultirange) RETURNS numeric
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
  SELECT coalesce(sum(upper(p)-lower(p)),0) FROM unnest(portions) p
$sql$;

CREATE FUNCTION crest_private.clearing_slices177(portions nummultirange, amount bigint) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE result jsonb;
BEGIN
  IF amount<1 OR crest_private.clearing_size177(portions)<amount THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_RANGE_CAPACITY_REQUIRED';
  END IF;
  WITH ordered AS (
    SELECT lower(p) AS start_at,upper(p)-lower(p) AS length,
      coalesce(sum(upper(p)-lower(p)) OVER(ORDER BY lower(p) ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS used
    FROM unnest(portions) p
  )
  SELECT jsonb_agg(jsonb_build_object('offsetCents',start_at::text,'cents',least(length,amount-used)::text)
    ORDER BY start_at) INTO result FROM ordered WHERE used<amount;
  IF jsonb_array_length(result)>10000 THEN
    RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLEARING_RANGE_LIMIT';
  END IF;
  RETURN result;
END $sql$;

-- Recover exact original deposit portions from contiguous customer or owner
-- lot coordinates. Both sets are ordered and consumed in one pass.
CREATE FUNCTION crest_private.clearing_map177(portions jsonb, chosen jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE
  item jsonb; part jsonb; position integer:=0; base numeric:=0;
  first_at numeric; last_at numeric; next_at numeric; root_at numeric;
  selected numrange[]:='{}';
BEGIN
  FOR item IN SELECT value FROM jsonb_array_elements(chosen) LOOP
    first_at:=(item->>'offsetCents')::numeric;
    last_at:=first_at+(item->>'cents')::numeric;
    WHILE first_at<last_at LOOP
      part:=portions->position;
      IF part IS NULL OR first_at<base THEN
        RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_LOT_BOUNDS_REQUIRED';
      END IF;
      next_at:=base+(part->>'cents')::numeric;
      IF first_at>=next_at THEN
        position:=position+1;
        base:=next_at;
      ELSE
        root_at:=(part->>'offsetCents')::numeric+first_at-base;
        selected:=array_append(selected,numrange(root_at,root_at+least(last_at,next_at)-first_at,'[)'));
        first_at:=least(last_at,next_at);
      END IF;
    END LOOP;
  END LOOP;
  RETURN (SELECT jsonb_agg(jsonb_build_object('offsetCents',lower(p)::text,'cents',(upper(p)-lower(p))::text)
            ORDER BY lower(p)) FROM unnest(nummultirange(VARIADIC selected)) p);
END $sql$;

CREATE FUNCTION crest_private.clearing_inflow177(
  i crest.unclassified_money_items, on_date date, before_sequence bigint,
  OUT history jsonb,OUT available nummultirange,OUT eligible nummultirange,OUT unidentified numeric)
RETURNS record LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE used nummultirange; later nummultirange; active_sum numeric; valid boolean;
BEGIN
  IF i.kind IS DISTINCT FROM 'inflow' OR i.funding_origin_id IS NULL OR i.actual_on>on_date THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_INFLOW_ROOT_REQUIRED';
  END IF;
  IF (SELECT count(*) FROM crest.unclassified_inflow_returns r WHERE (r.business_id,r.item_id)=(i.business_id,i.id))
    +(SELECT count(*) FROM crest.clearing_decisions d WHERE (d.business_id,d.item_id)=(i.business_id,i.id))>10000 THEN
    RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLEARING_INFLOW_HISTORY_LIMIT';
  END IF;
  WITH changes AS (
    SELECT r.id,r.operation_id,r.event_id,r.revision,r.cents,r.effective_on,r.ranges,r.reverses_id,
      r.source_sha256,r.original_source_sha256,'mistaken_return'::text AS cause,
      CASE r.action WHEN 'return' THEN 'classify' ELSE 'reverse' END AS action,
      r.source_version=1 AND r.source_sha256=crest_private.unclassified_inflow_return_digest(r) AS valid_source
    FROM crest.unclassified_inflow_returns r WHERE (r.business_id,r.item_id)=(i.business_id,i.id)
    UNION ALL
    SELECT d.id,d.operation_id,d.event_id,d.revision,d.cents,d.effective_on,d.ranges,d.reverses_id,
      d.source_sha256,d.review->>'originalSourceSha256',d.cause,d.action,
      d.kind='inflow' AND d.source_sha256=crest_private.clearing_digest177(d)
    FROM crest.clearing_decisions d WHERE (d.business_id,d.item_id)=(i.business_id,i.id)
  ), prior AS MATERIALIZED (
    SELECT c.*,g.commit_sequence,e.event_sequence,
      row_number() OVER(ORDER BY g.commit_sequence,e.event_sequence,c.id) AS ordinal,
      crest_private.unclassified_inflow_ranges(i.cents,c.ranges) AS portions
    FROM changes c JOIN crest.financial_events e ON (e.business_id,e.id)=(i.business_id,c.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE before_sequence IS NULL OR g.commit_sequence<before_sequence
  ), corrections AS (
    SELECT reverses_id,range_agg(portions) AS restored,sum(cents::numeric) AS amount
    FROM prior WHERE action='reverse' GROUP BY reverses_id
  ), checked AS (
    SELECT p.*,p.portions-coalesce(c.restored,'{}'::nummultirange) AS remaining,
      p.valid_source AND p.revision=p.ordinal AND crest_private.clearing_size177(p.portions)=p.cents
        AND (p.action<>'reverse' OR (parent.id IS NOT NULL AND parent.action='classify' AND parent.revision<p.revision
          AND parent.source_sha256=p.original_source_sha256 AND parent.effective_on<=p.effective_on AND parent.cause=p.cause))
        AND (c.restored IS NULL OR (p.action='classify' AND p.portions @> c.restored
          AND crest_private.clearing_size177(c.restored)=c.amount)) AS row_valid
    FROM prior p LEFT JOIN prior parent ON parent.id=p.reverses_id LEFT JOIN corrections c ON c.reverses_id=p.id
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'businessId',i.business_id,'itemId',i.id,
    'fundingOriginId',i.funding_origin_id,'operationId',operation_id,'eventId',event_id,
    'groupSequence',commit_sequence::text,'eventSequence',event_sequence,'componentSequence',1,
    'action',action,'cause',cause,'cents',cents::text,'effectiveOn',effective_on,'ranges',ranges,
    'reversesId',reverses_id,'originalSourceSha256',original_source_sha256,'sourceSha256',source_sha256)
    ORDER BY ordinal),'[]'),coalesce(range_agg(remaining) FILTER(WHERE action='classify'),'{}'::nummultirange),
    coalesce(sum(crest_private.clearing_size177(remaining)) FILTER(WHERE action='classify'),0),
    coalesce(range_agg(portions) FILTER(WHERE action='reverse' AND effective_on>on_date),'{}'::nummultirange),
    coalesce(bool_and(row_valid IS TRUE),true) AND count(DISTINCT id)=count(*)
  INTO history,used,active_sum,later,valid FROM checked;
  IF NOT valid OR active_sum<>crest_private.clearing_size177(used) OR active_sum>i.cents THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_INFLOW_HISTORY_REQUIRED';
  END IF;
  available:=nummultirange(numrange(0,i.cents::numeric,'[)'))-used;
  eligible:=available-later;
  unidentified:=i.cents::numeric-active_sum;
END $sql$;

REVOKE ALL ON FUNCTION crest_private.clearing_hash177(jsonb),crest_private.clearing_digest177(crest.clearing_decisions),
  crest_private.clearing_size177(nummultirange),crest_private.clearing_slices177(nummultirange,bigint),
  crest_private.clearing_map177(jsonb,jsonb),crest_private.clearing_inflow177(crest.unclassified_money_items,date,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_hash177(jsonb),crest_private.clearing_digest177(crest.clearing_decisions),
  crest_private.clearing_size177(nummultirange),crest_private.clearing_slices177(nummultirange,bigint),
  crest_private.clearing_map177(jsonb,jsonb),crest_private.clearing_inflow177(crest.unclassified_money_items,date,bigint)
  TO crest_finance_integrity_owner,crest_finance_account_owner;
RESET ROLE;

-- Reconstruct obligations from posted source schedules. Tax is scoped to
-- the jurisdiction and control account, even where several jurisdictions
-- share 2100. Never infer capacity from an aggregate account balance.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_tax177(tenant uuid)
RETURNS TABLE(event_id uuid,account_id uuid,jurisdiction text,cents numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT o.event_id,c.account_id,c.basis#>>'{source,detail,jurisdiction}',c.credit_cents::numeric-c.debit_cents
  FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON (o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE c.business_id=tenant AND c.source_kind='tax_liability'
  UNION ALL
  SELECT m.event_id,m.account_id,m.jurisdiction,m.cents::numeric
  FROM crest.invoice_tax_payable_movements m WHERE m.business_id=tenant
  UNION ALL
  SELECT p.event_id,t.tax_account_id,t.jurisdiction,t.tax_cents::numeric
  FROM crest.tip_realizations t CROSS JOIN LATERAL crest_private.tip_generation_posting(t) p
  WHERE t.business_id=tenant AND t.tax_cents>0
  UNION ALL
  SELECT e.id,t.tax_account_id,t.jurisdiction,-r.tax_cents::numeric
  FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
  JOIN crest.financial_events e ON (e.business_id,e.tip_return_id)=(r.business_id,r.id) AND e.template='P10'
  WHERE r.business_id=tenant AND r.tax_cents>0
  UNION ALL
  SELECT e.id,t.tax_account_id,t.jurisdiction,-c.tax_cents::numeric
  FROM crest.collection_failure_components c JOIN crest.tip_realizations t ON (t.business_id,t.id)=(c.business_id,c.tip_realization_id)
  JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(c.business_id,c.collection_failure_id)
  WHERE c.business_id=tenant AND c.tax_cents>0
  UNION ALL
  SELECT e.id,c.tax_account_id,m.jurisdiction,-c.tax_cents::numeric
  FROM crest.invoice_credits c JOIN crest.financial_events e ON (e.business_id,e.invoice_credit_id)=(c.business_id,c.id)
  JOIN crest.invoice_tax_payable_movements m ON (m.business_id,m.id)=(c.business_id,c.original_tax_movement_id)
  WHERE c.business_id=tenant AND c.tax_cents>0
  UNION ALL
  SELECT d.event_id,m.account_id,m.jurisdiction,CASE d.action WHEN 'classify' THEN -d.cents::numeric ELSE d.cents END
  FROM crest.clearing_decisions d JOIN crest.tax_payable_mapping_versions m
    ON (m.business_id,m.id)=(d.business_id,d.jurisdiction_mapping_id)
  WHERE d.business_id=tenant AND d.cause='tax_payable_settlement'
$sql$;

CREATE FUNCTION crest_private.clearing_debt177(tenant uuid)
RETURNS TABLE(source_id uuid,event_id uuid,account_id uuid,cents numeric,label text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT c.id,o.event_id,c.account_id,c.credit_cents::numeric-c.debit_cents,
    (c.basis#>>'{source,detail,lender}')||' · '||(c.basis#>>'{source,detail,agreementReference}')
  FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON (o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE c.business_id=tenant AND c.source_kind='debt'
  UNION ALL
  SELECT CASE d.cause WHEN 'borrowing' THEN coalesce(d.reverses_id,d.id) ELSE d.target_id END,
    d.event_id,m.account_id,CASE WHEN (d.cause='borrowing')=(d.action='classify') THEN d.cents::numeric ELSE -d.cents::numeric END,
    CASE WHEN d.cause='borrowing' AND d.action='classify' THEN
      (d.request#>>'{input,detail,lender}')||' · '||(d.request#>>'{input,detail,agreementReference}') END
  FROM crest.clearing_decisions d JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,d.target_mapping_id)
  WHERE d.business_id=tenant AND d.cause IN ('debt_principal','borrowing')
$sql$;

-- A schedule row is a signed change in a specific outstanding obligation,
-- in-transit lot, supplier entitlement or unreturned cost component.
CREATE FUNCTION crest_private.clearing_changes177(tenant uuid,selected date,which text)
RETURNS TABLE(cause text,source_id uuid,event_id uuid,label text,account_id uuid,mapping_id uuid,channel_id uuid,cents numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT 'debt_principal',d.source_id,d.event_id,d.label,d.account_id,NULL::uuid,NULL::uuid,d.cents
  FROM crest_private.clearing_debt177(tenant) d WHERE which='debt_principal'
  UNION ALL
  SELECT 'tax_payable_settlement',m.id,t.event_id,m.jurisdiction,t.account_id,NULL,NULL,t.cents
  FROM crest_private.clearing_tax177(tenant) t JOIN LATERAL(
    SELECT v.* FROM crest.tax_payable_mapping_versions v
    WHERE v.business_id=tenant AND v.jurisdiction=t.jurisdiction AND v.effective_from<=selected
    ORDER BY v.version DESC LIMIT 1
  ) m ON m.account_id=t.account_id WHERE which='tax_payable_settlement'
  UNION ALL
  SELECT 'transfer_arrival',t.id,e.id,
    CASE l.kind WHEN 'dispatch' THEN 'Dispatched '||to_char(l.actual_on,'YYYY-MM-DD')||' · '||v.label END,
    m.account_id,l.transit_mapping_id,t.destination_channel_id,
    CASE l.kind WHEN 'dispatch' THEN l.gross_cents::numeric ELSE -l.gross_cents::numeric END
  FROM crest.business_money_transfers t JOIN crest.business_transfer_legs l ON (l.business_id,l.transfer_id)=(t.business_id,t.id)
  JOIN crest.financial_events e ON (e.business_id,e.business_transfer_leg_id)=(l.business_id,l.id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(l.business_id,l.transit_mapping_id)
  LEFT JOIN crest.money_channel_versions v ON (v.business_id,v.id)=(l.business_id,l.origin_version_id)
  WHERE t.business_id=tenant AND which='transfer_arrival' AND l.kind IN ('dispatch','arrival','return')
    AND l.unclassified_dispatch_resolution_id IS NULL
  UNION ALL
  SELECT 'transfer_arrival',t.id,r.event_id,
    CASE r.action WHEN 'classify' THEN 'Dispatched '||to_char(r.economic_on,'YYYY-MM-DD')||' · '||v.label END,
    m.account_id,d.transit_mapping_id,t.destination_channel_id,
    CASE r.action WHEN 'classify' THEN r.cents::numeric ELSE -r.cents::numeric END
  FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions r
    ON (r.business_id,r.id)=(d.business_id,d.id)
  JOIN crest.business_money_transfers t ON (t.business_id,t.id)=(d.business_id,d.transfer_id)
  JOIN crest.unclassified_money_items i ON (i.business_id,i.id)=(r.business_id,r.item_id)
  JOIN crest.money_channel_versions v ON (v.business_id,v.id)=(i.business_id,i.channel_version_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,d.transit_mapping_id)
  WHERE d.business_id=tenant AND which='transfer_arrival'
  UNION ALL
  SELECT 'supplier_refund_cost',l.id,e.id,
    a.code||' · '||to_char(e.effective_on,'YYYY-MM-DD')||' · '||coalesce(x.vendor,
      p.review->>'vendorName',er.payload->>'vendor','Posted purchase'),
    l.account_id,l.fixed_mapping_id,NULL,l.debit_cents::numeric
  FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
  JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
  LEFT JOIN crest.unclassified_outflow_resolutions r ON (r.business_id,r.event_id)=(e.business_id,e.id)
  LEFT JOIN crest.unclassified_expense_resolutions x ON (x.business_id,x.id)=(r.business_id,r.id)
  LEFT JOIN crest.supplier_payables p ON (p.business_id,p.id)=(l.business_id,l.supplier_payable_id)
  LEFT JOIN crest.posted_expenses pe ON (pe.business_id,pe.id)=(e.business_id,e.posted_expense_id)
  LEFT JOIN crest.expense_revisions er ON (er.business_id,er.expense_id,er.revision)=(pe.business_id,pe.expense_id,pe.expense_revision)
  WHERE l.business_id=tenant AND which='supplier_refund_cost' AND l.debit_cents>0
    AND l.purpose IN ('expense_cost','supplier_bill_cost','unclassified_expense_target')
    AND a.account_type='expense' AND a.control_kind IS NULL AND l.fixed_mapping_id IS NOT NULL
  UNION ALL
  SELECT 'supplier_refund_cost',l.id,b.event_id,NULL,l.account_id,l.fixed_mapping_id,NULL,-b.cents::numeric
  FROM crest.unclassified_outflow_resolutions b JOIN crest.unclassified_outflow_resolutions p
    ON (p.business_id,p.id)=(b.business_id,b.reverses_id)
  JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(p.business_id,p.event_id)
  JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id) AND l.purpose='unclassified_expense_target'
  WHERE b.business_id=tenant AND b.cause='ordinary_expense' AND b.action='reverse' AND which='supplier_refund_cost'
  UNION ALL
  SELECT 'supplier_refund_claim',coalesce(d.reverses_id,d.id),d.event_id,
    CASE d.action WHEN 'classify' THEN d.request#>>'{input,evidence,reference}' END,
    m.account_id,d.holding_mapping_id,NULL,CASE d.action WHEN 'classify' THEN d.cents::numeric ELSE -d.cents::numeric END
  FROM crest.clearing_decisions d JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,d.holding_mapping_id)
  WHERE d.business_id=tenant AND d.kind='claim' AND which='supplier_refund_claim'
  UNION ALL
  SELECT d.cause,d.target_id,d.event_id,NULL,m.account_id,d.target_mapping_id,NULL,
    CASE d.action WHEN 'classify' THEN -d.cents::numeric ELSE d.cents::numeric END
  FROM crest.clearing_decisions d JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,d.target_mapping_id)
  WHERE d.business_id=tenant AND d.cause=which AND d.cause IN ('transfer_arrival','supplier_refund_cost','supplier_refund_claim')
$sql$;

-- A backdated settlement can use only the amount still available at every
-- later boundary. Times are local accounting dates, never the browser date.
CREATE FUNCTION crest_private.clearing_capacity177(
  tenant uuid,selected date,which text,focus uuid DEFAULT NULL,before_sequence bigint DEFAULT NULL)
RETURNS TABLE(source_id uuid,label text,account_id uuid,mapping_id uuid,channel_id uuid,started date,
  available numeric,remaining numeric,fingerprint text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
  WITH changes AS MATERIALIZED (
    SELECT x.*,e.effective_on,g.commit_sequence,e.event_sequence
    FROM crest_private.clearing_changes177(tenant,selected,which) x
    JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,x.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE (focus IS NULL OR x.source_id=focus) AND (before_sequence IS NULL OR g.commit_sequence<before_sequence)
  ), totals AS (
    SELECT x.source_id,max(x.label) AS label,x.account_id,
      (array_agg(x.mapping_id ORDER BY x.commit_sequence,x.event_sequence) FILTER(WHERE x.mapping_id IS NOT NULL))[1] AS mapping_id,
      (array_agg(x.channel_id) FILTER(WHERE x.channel_id IS NOT NULL))[1] AS channel_id,
      min(x.effective_on) AS started,sum(x.cents) AS remaining,
      crest_private.clearing_hash177(jsonb_agg(jsonb_build_array(x.event_id,x.effective_on,x.cents::text,x.mapping_id)
        ORDER BY x.commit_sequence,x.event_sequence,x.cents,x.mapping_id)) AS fingerprint
    FROM changes x GROUP BY x.source_id,x.account_id
  ), dated AS (
    SELECT x.source_id,x.account_id,greatest(x.effective_on,selected) AS on_date,sum(x.cents) AS cents
    FROM changes x GROUP BY x.source_id,x.account_id,greatest(x.effective_on,selected)
  ), boundaries AS (
    SELECT x.source_id,x.account_id,sum(x.cents) OVER(PARTITION BY x.source_id,x.account_id ORDER BY x.on_date) AS balance
    FROM dated x
  )
  SELECT t.source_id,t.label,t.account_id,t.mapping_id,t.channel_id,t.started,
    CASE WHEN t.started>selected THEN least(0,b.available) ELSE b.available END,t.remaining,t.fingerprint
  FROM totals t JOIN (SELECT source_id,account_id,min(balance) AS available FROM boundaries GROUP BY source_id,account_id) b
    ON (b.source_id,b.account_id)=(t.source_id,t.account_id)
$sql$;

CREATE FUNCTION crest_private.clearing_fixed177(tenant uuid,purpose_key text,selected date)
RETURNS crest.account_mapping_versions LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE m crest.account_mapping_versions;
BEGIN
  SELECT * INTO m FROM crest.account_mapping_versions a
  WHERE (a.business_id,a.purpose)=(tenant,purpose_key) AND a.effective_from<=selected
  ORDER BY a.version DESC LIMIT 1;
  IF m.account_id IS NULL OR NOT EXISTS(SELECT FROM crest.accounts a
    WHERE (a.business_id,a.id)=(tenant,m.account_id) AND crest_private.fixed_finance_mapping_matches(purpose_key,a))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_MAPPING_REQUIRED',DETAIL=purpose_key; END IF;
  RETURN m;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_tax177(uuid),crest_private.clearing_debt177(uuid),
  crest_private.clearing_changes177(uuid,date,text),crest_private.clearing_capacity177(uuid,date,text,uuid,bigint),
  crest_private.clearing_fixed177(uuid,text,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_tax177(uuid),crest_private.clearing_debt177(uuid),
  crest_private.clearing_changes177(uuid,date,text),crest_private.clearing_capacity177(uuid,date,text,uuid,bigint),
  crest_private.clearing_fixed177(uuid,text,date) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- Prepare and post use the same source calculation. The caller supplies a
-- cause and evidence, never account numbers, arbitrary journal lines or tax.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.clearing_owner_slices177(tenant uuid,lot uuid,selected date)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT crest_private.owner_money_available(tenant,'contribution',lot,selected)->'slices'
  FROM crest.owner_contribution_lots l
  WHERE tenant=nullif(current_setting('crest.business_id',true),'')::uuid
    AND (l.business_id,l.id,l.clearing_decision_id)=(tenant,lot,lot)
$sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_owner_slices177(uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_owner_slices177(uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_valid177(input jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE
  keys constant text[]:=ARRAY['kind','action','cause','itemId','targetId','reversesId','cents','effectiveOn','detail','evidence','reason'];
  detail jsonb:=input->'detail'; reason_key text:=input->>'cause';
BEGIN
  IF input IS NULL OR jsonb_typeof(input)<>'object' OR octet_length(input::text)>16384 THEN RETURN false; END IF;
  IF (input?&keys AND input-keys='{}'::jsonb AND input->>'action' IN ('classify','reverse')
    AND ((input->>'kind'='outflow' AND reason_key IN ('debt_principal','tax_payable_settlement'))
      OR (input->>'kind'='claim' AND reason_key='supplier_refund_cost')
      OR (input->>'kind'='inflow' AND reason_key IN ('customer_payment','owner_contribution','borrowing',
        'transfer_arrival','supplier_refund_claim','supplier_refund_cost','other_income')))
    AND CASE WHEN input->>'kind'='claim' THEN input->'itemId'='null' ELSE crest_private.unclassified_uuid(input->'itemId') END
    AND CASE WHEN reason_key IN ('borrowing','other_income') THEN input->'targetId'='null'
      ELSE crest_private.unclassified_uuid(input->'targetId') END
    AND CASE WHEN input->>'action'='reverse' THEN crest_private.unclassified_uuid(input->'reversesId')
      ELSE input->'reversesId'='null' END
    AND jsonb_typeof(input->'cents')='string' AND input->>'cents'~'^[1-9][0-9]{0,18}$'
    AND jsonb_typeof(input->'effectiveOn')='string' AND input->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    AND crest_private.unclassified_document(input->'evidence')
    AND crest_private.business_transfer_text(input->'reason',1000)) IS NOT TRUE THEN RETURN false; END IF;
  IF (input->>'cents')::numeric>9223372036854775807 OR
    (input->>'effectiveOn')::date NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31' THEN RETURN false; END IF;
  IF input->>'action'='reverse' THEN RETURN detail='null'; END IF;
  IF reason_key='borrowing' THEN
    RETURN coalesce(jsonb_typeof(detail)='object' AND detail-ARRAY['lender','agreementReference']='{}'::jsonb
      AND crest_private.business_transfer_text(detail->'lender',200)
      AND crest_private.business_transfer_text(detail->'agreementReference',200),false);
  ELSIF reason_key='other_income' THEN
    RETURN coalesce(detail IN ('"bank_interest"'::jsonb,'"documented_non_service"'::jsonb),false);
  ELSIF input->>'kind'='claim' THEN
    RETURN coalesce(jsonb_typeof(detail)='object' AND detail-ARRAY['supplier','claimReference','unconditional']='{}'::jsonb
      AND crest_private.business_transfer_text(detail->'supplier',200)
      AND crest_private.business_transfer_text(detail->'claimReference',200)
      AND detail->'unconditional'='true'::jsonb,false);
  END IF;
  RETURN detail='null';
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RETURN false;
END $sql$;

-- Reversals relinquish exactly the same still-held portions. No reversal
-- can steal a customer's application, tip, refund, or an owner's conversion.
CREATE FUNCTION crest_private.clearing_reverse177(
  parent crest.clearing_decisions, i crest.unclassified_money_items, selected date, amount bigint,
  OUT portions jsonb,OUT local_parts jsonb,OUT remaining numeric)
RETURNS record LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE retired nummultirange; active nummultirange; consumed nummultirange; free nummultirange;
BEGIN
  IF parent.action IS DISTINCT FROM 'classify' OR parent.effective_on>selected
    OR parent.source_sha256 IS DISTINCT FROM crest_private.clearing_digest177(parent)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PARENT_REQUIRED'; END IF;
  SELECT parent.cents::numeric-coalesce(sum(r.cents::numeric),0),
    coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,r.ranges)) FILTER (WHERE r.kind='inflow'),'{}'::nummultirange)
  INTO remaining,retired FROM crest.clearing_decisions r WHERE (r.business_id,r.reverses_id)=(parent.business_id,parent.id);
  IF amount>remaining THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_CAPACITY_REQUIRED'; END IF;
  portions:='[]';local_parts:='[]';
  IF parent.kind<>'inflow' THEN RETURN; END IF;
  active:=crest_private.unclassified_inflow_ranges(i.cents,parent.ranges)-retired;
  IF parent.cause='customer_payment' THEN
    SELECT coalesce(range_agg(numrange(c.first_cent::numeric-1,c.last_cent::numeric,'[)')),'{}'::nummultirange)
    INTO consumed FROM crest.fund_lot_range_consumptions c
    WHERE (c.business_id,c.fund_lot_id)=(parent.business_id,parent.id);
    free:=nummultirange(numrange(0,parent.cents::numeric,'[)'))-consumed;
  ELSIF parent.cause='owner_contribution' THEN
    IF EXISTS(SELECT FROM crest.owner_contribution_movements m JOIN crest.financial_events e
      ON (e.business_id,e.id)=(m.business_id,m.event_id)
      WHERE (m.business_id,m.contribution_lot_id)=(parent.business_id,parent.id) AND e.effective_on>selected)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CONTRIBUTION_LATER_MOVEMENT'; END IF;
    free:=crest_private.unclassified_inflow_ranges(parent.cents,
      crest_private.clearing_owner_slices177(parent.business_id,parent.id,selected));
  ELSE
    portions:=crest_private.clearing_slices177(active,amount);
    RETURN;
  END IF;
  local_parts:=crest_private.clearing_slices177(free,amount);
  portions:=crest_private.clearing_map177(parent.ranges,local_parts);
  IF NOT active @> crest_private.unclassified_inflow_ranges(i.cents,portions)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_CAPACITY_REQUIRED'; END IF;
END $sql$;

CREATE FUNCTION crest_private.clearing_prepare177(tenant uuid,actor uuid,epoch uuid,zone text,input jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  kind_key text:=input->>'kind'; reason_key text:=input->>'cause'; correcting boolean:=input->>'action'='reverse';
  today date:=(statement_timestamp() AT TIME ZONE zone)::date; selected date; amount bigint; focus uuid; target uuid;
  i crest.unclassified_money_items; parent crest.clearing_decisions; holding crest.account_mapping_versions;
  mapping crest.account_mapping_versions; account crest.accounts; tax_mapping crest.tax_payable_mapping_versions;
  period_row record; history jsonb; summary record; capacity record; restoring record;
  reviewed jsonb; revision bigint:=0; prior numeric; initial numeric; label text; root_sha text;
  target_sha text; target_cents numeric; pieces jsonb:='[]'; local_parts jsonb:='[]';
  account_code text; holding_code text; holding_version bigint; target_version bigint; target_title text; holding_title text;
  eligibility date; destination uuid; evidence_label text;
BEGIN
  IF tenant IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR epoch IS NULL OR actor IS NULL
    OR NOT crest_private.clearing_valid177(input) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_INPUT_REQUIRED'; END IF;
  selected:=(input->>'effectiveOn')::date; amount:=(input->>'cents')::bigint;
  focus:=(input->>'itemId')::uuid; target:=(input->>'targetId')::uuid;
  IF selected>today THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_DATE_REQUIRED'; END IF;
  SELECT p.id,coalesce(l.generation,0) AS generation INTO period_row FROM crest.accounting_periods p
  LEFT JOIN LATERAL(SELECT h.state,h.generation FROM crest.accounting_period_locks h
    WHERE(h.business_id,h.period_id)=(p.business_id,p.id) ORDER BY h.generation DESC LIMIT 1)l ON true
  WHERE p.business_id=tenant AND p.time_zone=zone AND selected BETWEEN p.starts_on AND p.through_on AND l.state IS DISTINCT FROM 'locked';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_OPEN_PERIOD_REQUIRED'; END IF;

  IF kind_key='claim' THEN
    holding:=crest_private.clearing_fixed177(tenant,'other_receivable',selected);
    IF NOT correcting AND EXISTS(
      SELECT FROM crest.clearing_decisions d WHERE d.business_id=tenant AND d.kind='claim' AND d.action='classify'
        AND d.target_id=target AND lower(d.request#>>'{input,detail,supplier}')=lower(input#>>'{detail,supplier}')
        AND lower(d.request#>>'{input,detail,claimReference}')=lower(input#>>'{detail,claimReference}')
        AND d.cents>(SELECT coalesce(sum(r.cents::numeric),0) FROM crest.clearing_decisions r
                    WHERE (r.business_id,r.reverses_id)=(tenant,d.id)))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CLAIM_DUPLICATE'; END IF;
  ELSE
    SELECT * INTO i FROM crest.unclassified_money_items x WHERE (x.business_id,x.id,x.kind)=(tenant,focus,kind_key);
    IF i.id IS NULL OR i.actual_on>selected OR i.currency<>'USD'
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_DATED_ITEM_REQUIRED'; END IF;
    SELECT * INTO STRICT holding FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,i.clearing_mapping_id);
    SELECT channel_id INTO STRICT destination FROM crest.money_channel_versions WHERE (business_id,id)=(tenant,i.channel_version_id);
    initial:=i.cents;evidence_label:=i.evidence_reference;
    IF kind_key='outflow' THEN
      history:=crest_private.unclassified_resolution_history_v7(tenant,focus,epoch,today);
      prior:=(history->>'unresolvedCents')::numeric;
      revision:=(history->>'revision')::bigint; root_sha:=history->>'historySha256';
    ELSE
      SELECT * INTO STRICT summary FROM crest_private.clearing_inflow177(i,selected,NULL);
      prior:=summary.unidentified;revision:=jsonb_array_length(summary.history);
      root_sha:=crest_private.clearing_hash177(jsonb_build_array(i.id,i.evidence_sha256,i.cents::text,i.funding_origin_id,summary.history));
      IF NOT correcting THEN pieces:=crest_private.clearing_slices177(summary.eligible,amount); END IF;
    END IF;
    IF revision>=10000 OR (NOT correcting AND prior<amount) OR (correcting AND prior+amount>initial) THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_ITEM_CAPACITY_REQUIRED';
    END IF;
  END IF;

  IF correcting THEN
    SELECT * INTO parent FROM crest.clearing_decisions d WHERE (d.business_id,d.id)=(tenant,(input->>'reversesId')::uuid);
    IF parent.id IS NULL OR (parent.item_id,parent.kind,parent.cause,parent.target_id)
       IS DISTINCT FROM (focus,kind_key,reason_key,target)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PARENT_REQUIRED'; END IF;
    SELECT * INTO STRICT restoring FROM crest_private.clearing_reverse177(parent,i,selected,amount);
    pieces:=restoring.portions; local_parts:=restoring.local_parts;
    label:=parent.review->>'targetLabel';target_cents:=restoring.remaining;
    SELECT * INTO STRICT holding FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,parent.holding_mapping_id);
    IF parent.target_mapping_id IS NOT NULL THEN
      SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,parent.target_mapping_id);
    ELSE
      SELECT * INTO STRICT tax_mapping FROM crest.tax_payable_mapping_versions WHERE (business_id,id)=(tenant,parent.jurisdiction_mapping_id);
    END IF;
    IF reason_key='borrowing' OR kind_key='claim' THEN
      SELECT * INTO capacity FROM crest_private.clearing_capacity177(tenant,selected,
        CASE kind_key WHEN 'claim' THEN 'supplier_refund_claim' ELSE 'debt_principal' END,parent.id);
      IF capacity.available IS NULL OR capacity.available<amount THEN
        RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SETTLED_PORTION_REQUIRED';
      END IF;
      target_sha:=capacity.fingerprint;target_cents:=least(target_cents,capacity.available);
    END IF;
  ELSIF reason_key IN ('customer_payment','owner_contribution','borrowing','other_income') THEN
    mapping:=crest_private.clearing_fixed177(tenant,CASE reason_key WHEN 'customer_payment' THEN 'customer_funds'
      WHEN 'borrowing' THEN 'debt' ELSE reason_key END,selected);
    IF reason_key='customer_payment' THEN
      SELECT c.display_name INTO label FROM crest.customers c WHERE (c.business_id,c.id)=(tenant,target) AND c.archived_at IS NULL;
    ELSIF reason_key='owner_contribution' AND target=actor THEN label:='Owner contribution';
    ELSIF reason_key='borrowing' THEN label:=(input#>>'{detail,lender}')||' · '||(input#>>'{detail,agreementReference}');
    ELSIF reason_key='other_income' THEN label:=CASE input->>'detail' WHEN 'bank_interest' THEN 'Bank interest' ELSE 'Other documented income' END;
    END IF;
  ELSE
    eligibility:=coalesce(i.actual_on,selected);
    SELECT * INTO capacity FROM crest_private.clearing_capacity177(tenant,eligibility,reason_key,target);
    IF capacity.available IS NULL OR capacity.available<amount OR
      (reason_key='transfer_arrival' AND destination IS DISTINCT FROM capacity.channel_id) THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_TARGET_CAPACITY_REQUIRED';
    END IF;
    label:=capacity.label;target_sha:=capacity.fingerprint;target_cents:=capacity.available;
    IF reason_key='tax_payable_settlement' THEN
      SELECT * INTO STRICT tax_mapping FROM crest.tax_payable_mapping_versions WHERE (business_id,id)=(tenant,target);
    ELSIF reason_key='debt_principal' THEN
      mapping:=crest_private.clearing_fixed177(tenant,'debt',selected);
    ELSE
      SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,capacity.mapping_id);
    END IF;
    IF coalesce(tax_mapping.account_id,mapping.account_id) IS DISTINCT FROM capacity.account_id THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_TARGET_ACCOUNT_REQUIRED';
    END IF;
  END IF;

  SELECT * INTO account FROM crest.accounts WHERE (business_id,id)=(tenant,coalesce(mapping.account_id,tax_mapping.account_id));
  IF (label IS NOT NULL AND account.id<>holding.account_id AND
      CASE reason_key WHEN 'tax_payable_settlement' THEN crest_private.invoice_tax_payable_account_matches(account)
        WHEN 'supplier_refund_cost' THEN account.account_type='expense' AND account.control_kind IS NULL
          AND crest_private.expense_category_mapping_purpose(mapping.purpose)
        ELSE crest_private.fixed_finance_mapping_matches(CASE reason_key
          WHEN 'customer_payment' THEN 'customer_funds' WHEN 'borrowing' THEN 'debt' WHEN 'debt_principal' THEN 'debt'
          WHEN 'transfer_arrival' THEN 'transfer_transit' WHEN 'supplier_refund_claim' THEN 'other_receivable'
          ELSE reason_key END,account) END) IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_NAMED_TARGET_REQUIRED'; END IF;
  SELECT a.code,v.version,v.name INTO holding_code,holding_version,holding_title
  FROM crest.accounts a JOIN LATERAL(SELECT * FROM crest.account_versions v
    WHERE (v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON v.active
  WHERE (a.business_id,a.id)=(tenant,holding.account_id) AND crest_private.fixed_finance_mapping_matches(
    CASE kind_key WHEN 'outflow' THEN 'suspense_outflow' WHEN 'claim' THEN 'other_receivable' ELSE 'unidentified_inflow' END,a);
  SELECT v.version,v.name INTO target_version,target_title FROM (SELECT * FROM crest.account_versions v
    WHERE (v.business_id,v.account_id)=(tenant,account.id) ORDER BY v.version DESC LIMIT 1)v WHERE v.active;
  IF holding_version IS NULL OR target_version IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_ACTIVE_ACCOUNTS_REQUIRED'; END IF;
  reviewed:=jsonb_build_object('schemaVersion',1,'businessId',tenant,'actorId',actor,'recoveryEpoch',epoch,
    'businessOn',today,'timeZone',zone,'periodId',period_row.id,'generation',period_row.generation::text,
    'inputSha256',crest_private.clearing_hash177(input),'itemRevision',revision::text,'historySha256',root_sha,
    'actualOn',i.actual_on,'fundingOriginId',i.funding_origin_id,'sourceLabel',evidence_label,'unresolvedCents',prior::text,
    'remainingCents',(prior+CASE WHEN correcting THEN amount::numeric ELSE -amount::numeric END)::text,
    'originalSourceSha256',parent.source_sha256,'targetSha256',target_sha,'targetLabel',label,
    'capacityCents',target_cents::text,'ranges',pieces,'lotRanges',local_parts,
    'holding',jsonb_build_object('id',holding.account_id,'mappingId',holding.id,'version',holding_version::text,'code',holding_code,'name',holding_title),
    'target',jsonb_build_object('id',account.id,'mappingId',coalesce(mapping.id,tax_mapping.id),'version',target_version::text,'code',account.code,'name',target_title));
  RETURN reviewed||jsonb_build_object('sha256',crest_private.clearing_hash177(reviewed));
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_valid177(jsonb),
  crest_private.clearing_reverse177(crest.clearing_decisions,crest.unclassified_money_items,date,bigint),
  crest_private.clearing_prepare177(uuid,uuid,uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_valid177(jsonb),
  crest_private.clearing_reverse177(crest.clearing_decisions,crest.unclassified_money_items,date,bigint),
  crest_private.clearing_prepare177(uuid,uuid,uuid,text,jsonb) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

-- Write a decision under the finance lock and commit its audit and receipt
-- in the same transaction. A retired operation cannot reappear after a retry.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_receipt177(d crest.clearing_decisions)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $sql$
  SELECT jsonb_build_object('schemaVersion',1,'state','posted','businessId',d.business_id,
    'actorId',d.created_by,'recoveryEpoch',d.review->'recoveryEpoch','operationId',d.operation_id,
    'id',d.id,'eventId',d.event_id,'kind',d.kind,'action',d.action,'cause',d.cause,
    'itemId',d.item_id,'targetId',d.target_id,'reversesId',d.reverses_id,'cents',d.cents::text,
    'effectiveOn',d.effective_on,'remainingCents',d.review->'remainingCents','sourceSha256',d.source_sha256)
$sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_receipt177(crest.clearing_decisions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_receipt177(crest.clearing_decisions)
  TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

CREATE FUNCTION crest_private.clearing_outflow177(d crest.clearing_decisions,group_sequence bigint)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE prior text:=d.review->>'historySha256'; entry jsonb;
BEGIN
  entry:=jsonb_build_object('id',d.id,'businessId',d.business_id,'itemId',d.item_id,'operationId',d.operation_id,
    'eventId',d.event_id,'groupSequence',group_sequence::text,'eventSequence',1,'componentSequence',1,
    'action',d.action,'cause',d.cause,'cents',d.cents::text,'effectiveOn',d.effective_on,'economicOn',d.review->'actualOn',
    'reversesId',d.reverses_id,'originalSourceSha256',d.review->'originalSourceSha256','sourceSha256',d.source_sha256,
    'moneyEvidence',NULL);
  INSERT INTO crest.unclassified_outflow_resolutions(id,business_id,item_id,event_id,component_sequence,action,cause,
    cents,economic_on,reverses_id,original_source_sha256,source_sha256,operation_id,created_by,revision,unresolved_after,
    previous_history_sha256,history_sha256) VALUES(d.id,d.business_id,d.item_id,d.event_id,1,d.action,d.cause,
    d.cents,(d.review->>'actualOn')::date,d.reverses_id,d.review->>'originalSourceSha256',d.source_sha256,
    d.operation_id,d.created_by,d.revision,(d.review->>'remainingCents')::bigint,prior,
    crest_private.unclassified_resolution_extend_sha(prior,entry));
  PERFORM crest_private.unclassified_outflow_resolution_capacity(d.business_id,d.item_id);
END $sql$;

CREATE FUNCTION crest_private.clearing_lots177(d crest.clearing_decisions)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE account uuid:=(d.review#>>'{target,id}')::uuid; origin uuid:=(d.review->>'fundingOriginId')::uuid;
BEGIN
  IF d.cause='customer_payment' AND d.action='classify' THEN
    INSERT INTO crest.customer_fund_lots(id,business_id,clearing_decision_id,origin_id,parent_partition_id,
      customer_id,account_id,mapping_id,original_cents)
    VALUES(d.id,d.business_id,d.id,origin,(SELECT p.id FROM crest.funding_partitions p
      WHERE (p.business_id,p.origin_id,p.position)=(d.business_id,origin,1)),d.target_id,account,d.target_mapping_id,d.cents);
  ELSIF d.cause='customer_payment' THEN
    INSERT INTO crest.fund_lot_range_consumptions(business_id,fund_lot_id,first_cent,last_cent,clearing_decision_id)
    SELECT d.business_id,d.reverses_id,(value->>'offsetCents')::bigint+1,
      (value->>'offsetCents')::bigint+(value->>'cents')::bigint,d.id FROM jsonb_array_elements(d.lot_ranges);
  ELSIF d.cause='owner_contribution' AND d.action='classify' THEN
    INSERT INTO crest.owner_contribution_lots(id,business_id,event_id,owner_actor_id,account_id,cents,clearing_decision_id)
    VALUES(d.id,d.business_id,d.event_id,d.target_id,account,d.cents,d.id);
  ELSIF d.cause='owner_contribution' THEN
    INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,
      account_id,kind,offset_cents,cents,clearing_decision_id)
    SELECT d.business_id,d.reverses_id,d.event_id,d.target_id,account,'identification_reverse',
      (value->>'offsetCents')::bigint,(value->>'cents')::bigint,d.id FROM jsonb_array_elements(d.lot_ranges);
  END IF;
END $sql$;

CREATE FUNCTION crest_private.clearing_post177(
  tenant uuid,actor uuid,epoch uuid,operation uuid,zone text,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  input jsonb:=body->'input'; review jsonb; d crest.clearing_decisions;
  locked record; bundle uuid; ordinal bigint; journal uuid; holding_debit boolean;
BEGIN
  SELECT * INTO STRICT locked FROM crest_private.require_open_accounting_period(tenant,(input->>'effectiveOn')::date,zone);
  review:=crest_private.clearing_prepare177(tenant,actor,epoch,zone,input);
  IF (body->>'reviewSha256',locked.period_id::text,locked.generation::text)
     IS DISTINCT FROM (review->>'sha256',review->>'periodId',review->>'generation')
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLEARING_REVIEW_CHANGED'; END IF;
  d.business_id:=tenant;d.id:=(body->>'id')::uuid;d.operation_id:=operation;d.created_by:=actor;
  d.event_id:=gen_random_uuid();d.kind:=input->>'kind';d.cause:=input->>'cause';d.action:=input->>'action';
  d.item_id:=(input->>'itemId')::uuid;d.target_id:=(input->>'targetId')::uuid;
  d.cents:=(input->>'cents')::bigint;d.effective_on:=(input->>'effectiveOn')::date;
  d.holding_mapping_id:=(review#>>'{holding,mappingId}')::uuid;
  IF d.cause='tax_payable_settlement' THEN d.jurisdiction_mapping_id:=(review#>>'{target,mappingId}')::uuid;
  ELSE d.target_mapping_id:=(review#>>'{target,mappingId}')::uuid; END IF;
  d.reverses_id:=(input->>'reversesId')::uuid;d.revision:=(review->>'itemRevision')::bigint+1;
  d.ranges:=review->'ranges';d.lot_ranges:=review->'lotRanges';d.review:=review;d.request:=body;
  d.created_at:=clock_timestamp();d.source_sha256:=crest_private.clearing_digest177(d);
  INSERT INTO crest.clearing_decisions SELECT d.*;
  INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
    SELECT tenant,coalesce(max(commit_sequence),0)+1,epoch,actor,operation
    FROM crest.atomic_finance_groups WHERE business_id=tenant RETURNING id,commit_sequence INTO bundle,ordinal;
  INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,
    effective_on,time_zone,template,template_version,unclassified_money_item_id)
  VALUES(d.event_id,tenant,bundle,1,locked.period_id,locked.generation,d.effective_on,zone,
    CASE d.kind WHEN 'inflow' THEN 'P35' WHEN 'claim' THEN 'P16' ELSE 'P34' END,1,
    CASE WHEN d.kind='inflow' THEN d.item_id END);
  IF d.kind='outflow' THEN PERFORM crest_private.clearing_outflow177(d,ordinal);
  ELSIF d.cause IN ('customer_payment','owner_contribution') THEN PERFORM crest_private.clearing_lots177(d); END IF;

  holding_debit:=(d.kind<>'outflow')=(d.action='classify');
  INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(tenant,d.event_id,1) RETURNING id INTO journal;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,
    fixed_mapping_id,clearing_decision_id,unclassified_money_item_id,fund_lot_id)
  VALUES(tenant,journal,(review#>>'{holding,id}')::uuid,'clearing_holding',
    CASE WHEN holding_debit THEN d.cents ELSE 0 END,CASE WHEN holding_debit THEN 0 ELSE d.cents END,
    d.holding_mapping_id,d.id,CASE WHEN d.kind='inflow' THEN d.item_id END,NULL),
    (tenant,journal,(review#>>'{target,id}')::uuid,'clearing_target',
    CASE WHEN holding_debit THEN 0 ELSE d.cents END,CASE WHEN holding_debit THEN d.cents ELSE 0 END,
    d.target_mapping_id,d.id,CASE WHEN d.kind='inflow' THEN d.item_id END,
    CASE WHEN d.cause='customer_payment' THEN coalesce(d.reverses_id,d.id) END);
  RETURN crest_private.clearing_receipt177(d);
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_outflow177(crest.clearing_decisions,bigint),
  crest_private.clearing_lots177(crest.clearing_decisions),
  crest_private.clearing_post177(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.save_clearing177(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  retiring boolean:=body->>'mode'='retire';
  command_name text:=CASE WHEN retiring THEN 'finance.clearing.retire' ELSE 'finance.clearing.resolve' END;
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
      OR body->>'mode' IS DISTINCT FROM 'post' OR NOT crest_private.clearing_valid177(body->'input')
      OR (jsonb_typeof(body->'reviewSha256')='string' AND body->>'reviewSha256'~'^[a-f0-9]{64}$') IS NOT TRUE
    END)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_INPUT_REQUIRED'; END IF;
  id_key:=(body->>'id')::uuid;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
    set_config('crest.operation_id',operation::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLEARING_OWNER_REQUIRED'; END IF;
  digest:=crest_private.clearing_hash177(jsonb_build_array(command_name,1,business,actor,epoch,body));
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
  ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
    SELECT * INTO saved FROM crest_private.operations o WHERE (o.business_id,o.operation_id,o.actor_id)=(business,operation,actor)
      AND o.command_type IN ('finance.clearing.resolve','finance.clearing.retire') AND o.state='committed';
    IF NOT FOUND OR (saved.result->>'recoveryEpoch',saved.result->>'id') IS DISTINCT FROM
      (CASE WHEN retiring THEN body->>'originalEpoch' ELSE epoch::text END,id_key::text)
      OR (NOT retiring AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
  IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business
      AND o.command_type IN ('finance.clearing.resolve','finance.clearing.retire') AND o.state='committed'
      AND o.result->>'id'=id_key::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_REFERENCE_ALREADY_REVIEWED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  IF retiring THEN
    reason_key:=body->>'reason';
    receipt:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,
      'operationId',operation,'id',id_key,'recoveryEpoch',body->'originalEpoch','reviewEpoch',epoch);
  ELSE
    reason_key:=body#>>'{input,reason}';
    receipt:=crest_private.clearing_post177(business,actor,epoch,operation,auth->>'timezone',body);
  END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
    entity_version,action,reason,delta,origin)
  VALUES(business,operation,actor,actor,'clearing_decisions',id_key,1,
    CASE WHEN retiring THEN 'retire' ELSE body#>>'{input,action}' END,
    reason_key,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
    WHERE (business_id,operation_id)=(business,operation);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_COMMIT_REQUIRED'; END IF;
  RETURN jsonb_build_object('state','committed','receipt',receipt);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.save_clearing177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_clearing177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.clearing_directory177(
  tenant uuid,subject_kind text,item uuid,which text,section text,search_term text,skip integer,today date)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  active_item crest.unclassified_money_items; result jsonb; selected date:=today; destination uuid;
BEGIN
  IF subject_kind NOT IN ('inflow','outflow','claim') OR section NOT IN ('directory','choices','history')
    OR (section='choices')<>(which IS NOT NULL)
    OR (item IS NULL)<>(section='directory' OR subject_kind='claim')
    OR (section='directory' AND subject_kind='claim') OR skip NOT BETWEEN 0 AND 1000000 OR skip%25<>0
    OR char_length(search_term)>160 OR search_term~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_FILTER_REQUIRED'; END IF;
  IF item IS NOT NULL THEN
    SELECT * INTO active_item FROM crest.unclassified_money_items i WHERE (i.business_id,i.id,i.kind)=(tenant,item,subject_kind);
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLEARING_SOURCE_REQUIRED'; END IF;
    selected:=active_item.actual_on;
    SELECT v.channel_id INTO STRICT destination FROM crest.money_channel_versions v WHERE (v.business_id,v.id)=(tenant,active_item.channel_version_id);
  END IF;
  IF section='directory' THEN
    WITH decisions AS (
      SELECT d.item_id,sum(CASE d.action WHEN 'classify' THEN d.cents::numeric ELSE -d.cents::numeric END) AS used
      FROM crest.clearing_decisions d WHERE d.business_id=tenant AND subject_kind='inflow' AND d.kind='inflow' GROUP BY d.item_id
      UNION ALL SELECT b.item_id,sum(CASE b.action WHEN 'return' THEN b.cents::numeric ELSE -b.cents::numeric END)
      FROM crest.unclassified_inflow_returns b WHERE b.business_id=tenant AND subject_kind='inflow' GROUP BY b.item_id
      UNION ALL SELECT r.item_id,sum(CASE r.action WHEN 'classify' THEN r.cents::numeric ELSE -r.cents::numeric END)
      FROM crest.unclassified_outflow_resolutions r WHERE r.business_id=tenant AND subject_kind='outflow' GROUP BY r.item_id
    ), matched AS (
      SELECT i.id,i.actual_on,i.cents,i.funding_origin_id,i.evidence_reference,i.event_id,v.label,v.channel_id,
        i.cents::numeric-coalesce(t.used,0) AS remaining,i.resolution_due_on
      FROM crest.unclassified_money_items i JOIN crest.money_channel_versions v ON (v.business_id,v.id)=(i.business_id,i.channel_version_id)
      LEFT JOIN (SELECT item_id,sum(used) AS used FROM decisions GROUP BY item_id) t ON t.item_id=i.id
      WHERE i.business_id=tenant AND i.kind=subject_kind
        AND strpos(lower(i.evidence_reference||' '||v.label||' '||i.id::text),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY (remaining>0) DESC,actual_on DESC,id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'eventId',p.event_id,'effectiveOn',p.actual_on,'dueOn',p.resolution_due_on,'cents',p.cents::text,
        'label',p.evidence_reference,'channel',p.label,'channelId',p.channel_id,'remainingCents',p.remaining::text,
        'fundingOriginId',p.funding_origin_id) ORDER BY (p.remaining>0) DESC,p.actual_on DESC,p.id),'[]')) INTO result FROM page p;
  ELSIF section='choices' THEN
    IF (subject_kind='outflow' AND which NOT IN ('debt_principal','tax_payable_settlement'))
      OR (subject_kind='inflow' AND which NOT IN ('customer_payment','transfer_arrival','supplier_refund_cost','supplier_refund_claim'))
      OR (subject_kind='claim' AND which<>'supplier_refund_cost') THEN
      RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_CHOICE_REQUIRED';
    END IF;
    WITH choices AS (
      SELECT c.id,c.display_name AS label,NULL::date AS started,NULL::numeric AS available
      FROM crest.customers c WHERE which='customer_payment' AND c.business_id=tenant AND c.archived_at IS NULL
      UNION ALL
      SELECT x.source_id,x.label,x.started,x.available FROM crest_private.clearing_capacity177(tenant,selected,which) x
      WHERE which<>'customer_payment' AND x.started<=selected AND x.available>0 AND x.label IS NOT NULL
        AND (which<>'transfer_arrival' OR x.channel_id=destination)
    ), matched AS (
      SELECT * FROM choices c WHERE strpos(lower(c.label||' '||c.id::text),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY started DESC,lower(label),id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'label',p.label,'effectiveOn',p.started,'capacityCents',p.available::text)
      ORDER BY p.started DESC,lower(p.label),p.id),'[]')) INTO result FROM page p;
  ELSE
    WITH entries AS (
      SELECT d.id,d.event_id,d.effective_on,d.action,d.cause,d.target_id,d.reverses_id,d.cents,d.source_sha256,
        d.review->>'targetLabel' AS label,d.request#>>'{input,evidence,reference}' AS evidence,
        d.request#>>'{input,reason}' AS reason,d.created_at,
        CASE d.action WHEN 'classify' THEN d.cents-(SELECT coalesce(sum(r.cents::numeric),0)
          FROM crest.clearing_decisions r WHERE (r.business_id,r.reverses_id)=(tenant,d.id)) ELSE 0 END AS remaining
      FROM crest.clearing_decisions d WHERE d.business_id=tenant AND d.kind=subject_kind AND d.item_id IS NOT DISTINCT FROM item
      UNION ALL
      SELECT b.id,b.event_id,b.effective_on,b.action,'mistaken_return',NULL,b.reverses_id,b.cents,b.source_sha256,
        v.label,b.request#>>'{externalEvidence,rawReference}',b.request->>'reason',b.created_at,
        CASE b.action WHEN 'return' THEN b.cents-(SELECT coalesce(sum(r.cents::numeric),0)
          FROM crest.unclassified_inflow_returns r WHERE (r.business_id,r.reverses_id)=(tenant,b.id)) ELSE 0 END
      FROM crest.unclassified_inflow_returns b JOIN crest.money_channel_versions v ON (v.business_id,v.id)=(b.business_id,b.channel_version_id)
      WHERE (b.business_id,b.item_id)=(tenant,item) AND subject_kind='inflow'
    ), matched AS (
      SELECT * FROM entries x WHERE strpos(lower(x.label||' '||x.evidence||' '||x.reason||' '||x.id::text),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY created_at DESC,id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'eventId',p.event_id,'effectiveOn',p.effective_on,'action',p.action,'cause',p.cause,
        'targetId',p.target_id,'reversesId',p.reverses_id,'cents',p.cents::text,'sourceSha256',p.source_sha256,
        'label',p.label,'evidence',p.evidence,'reason',p.reason,'remainingCents',p.remaining::text)
      ORDER BY p.created_at DESC,p.id),'[]')) INTO result FROM page p;
  END IF;
  RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_directory177(uuid,text,uuid,text,text,text,integer,date) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_clearing177(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  auth jsonb; section text:=request->>'section'; page jsonb; today date; saved crest_private.operations;
  keys constant text[]:=ARRAY['section','itemId','kind','cause','filter','offset'];
BEGIN
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLEARING_OWNER_REQUIRED'; END IF;
  IF request IS NULL OR jsonb_typeof(request)<>'object' OR octet_length(request::text)>32768 OR section IS NULL
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_QUERY_REQUIRED'; END IF;
  today:=(statement_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
  IF section='preview' AND request-ARRAY['section','input']='{}'::jsonb THEN
    RETURN crest_private.clearing_prepare177(business,actor,epoch,auth->>'timezone',request->'input');
  ELSIF section='lookup' AND request-ARRAY['section','operationId','id','recoveryEpoch']='{}'::jsonb
    AND crest_private.unclassified_uuid(request->'operationId') AND crest_private.unclassified_uuid(request->'id')
    AND crest_private.unclassified_uuid(request->'recoveryEpoch') THEN
    SELECT * INTO saved FROM crest_private.operations o
      WHERE (o.business_id,o.operation_id,o.actor_id)=(business,(request->>'operationId')::uuid,actor);
    IF NOT FOUND THEN
      RETURN jsonb_build_object('state',CASE WHEN request->>'recoveryEpoch'=epoch::text THEN 'absent' ELSE 'restored' END);
    END IF;
    IF saved.command_type NOT IN ('finance.clearing.resolve','finance.clearing.retire') OR saved.state<>'committed'
      OR (saved.result->>'id',saved.result->>'recoveryEpoch') IS DISTINCT FROM (request->>'id',request->>'recoveryEpoch')
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  IF (request?&keys AND request-keys='{}'::jsonb AND jsonb_typeof(request->'kind')='string'
    AND jsonb_typeof(request->'filter')='string' AND (request->'itemId'='null' OR crest_private.unclassified_uuid(request->'itemId'))
    AND jsonb_typeof(request->'cause') IN ('string','null') AND jsonb_typeof(request->'offset')='number'
    AND request->>'offset'~'^(0|[1-9][0-9]{0,6})$') IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_QUERY_REQUIRED'; END IF;
  page:=crest_private.clearing_directory177(business,request->>'kind',(request->>'itemId')::uuid,request->>'cause',
    section,lower(request->>'filter'),(request->>'offset')::integer,today);
  RETURN page||jsonb_build_object('businessId',business,'businessOn',today,'recoveryEpoch',epoch,'request',request);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.read_clearing177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_clearing177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;

-- Deferred proof of the typed decision, period, control mappings, exact
-- pair of ledger legs and retained application/owner attribution. Recheck
-- immutable historical facts at their commit sequence, never with a later
-- mutable customer name or a subsequently closed period.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;

CREATE FUNCTION crest_private.verify_clearing_lots177(d crest.clearing_decisions,i crest.unclassified_money_items)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE customer_lot crest.customer_fund_lots; owner_lot crest.owner_contribution_lots;
  target_account uuid:=(d.review#>>'{target,id}')::uuid; selected jsonb; original jsonb;
BEGIN
  SELECT * INTO customer_lot FROM crest.customer_fund_lots x WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id);
  SELECT * INTO owner_lot FROM crest.owner_contribution_lots x WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id);
  IF (customer_lot.id IS NOT NULL)<>(d.cause='customer_payment' AND d.action='classify')
    OR (owner_lot.id IS NOT NULL)<>(d.cause='owner_contribution' AND d.action='classify')
    OR (d.cause='customer_payment' AND d.action='reverse')<>EXISTS(SELECT FROM crest.fund_lot_range_consumptions x
      WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id))
    OR (d.cause='owner_contribution' AND d.action='reverse')<>EXISTS(SELECT FROM crest.owner_contribution_movements x
      WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_LOT_SOURCE_REQUIRED'; END IF;
  IF customer_lot.id IS NOT NULL THEN
    IF (customer_lot.id,customer_lot.customer_id,customer_lot.account_id,customer_lot.mapping_id,
        customer_lot.original_cents,customer_lot.origin_id) IS DISTINCT FROM
       (d.id,d.target_id,target_account,d.target_mapping_id,d.cents,i.funding_origin_id)
      OR NOT EXISTS(SELECT FROM crest.funding_partitions p WHERE
        (p.business_id,p.id,p.origin_id,p.first_cent,p.last_cent)=(d.business_id,customer_lot.parent_partition_id,i.funding_origin_id,1,i.cents))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CUSTOMER_LOT_REQUIRED'; END IF;
  ELSIF owner_lot.id IS NOT NULL THEN
    IF (owner_lot.id,owner_lot.event_id,owner_lot.owner_actor_id,owner_lot.account_id,owner_lot.cents)
      IS DISTINCT FROM (d.id,d.event_id,d.created_by,target_account,d.cents) OR d.target_id<>d.created_by
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CONTRIBUTION_LOT_REQUIRED'; END IF;
  ELSIF d.cause IN ('owner_contribution','customer_payment') THEN
    SELECT p.ranges INTO STRICT original FROM crest.clearing_decisions p WHERE (p.business_id,p.id)=(d.business_id,d.reverses_id);
    IF d.cause='customer_payment' THEN
      SELECT jsonb_agg(jsonb_build_object('offsetCents',(x.first_cent-1)::text,'cents',(x.last_cent-x.first_cent+1)::text)
        ORDER BY x.first_cent) INTO selected
      FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id)
      HAVING bool_and(x.fund_lot_id=d.reverses_id);
    ELSE
      SELECT jsonb_agg(jsonb_build_object('offsetCents',x.offset_cents::text,'cents',x.cents::text) ORDER BY x.offset_cents)
      INTO selected FROM crest.owner_contribution_movements x WHERE (x.business_id,x.clearing_decision_id)=(d.business_id,d.id)
      HAVING bool_and((x.event_id,x.contribution_lot_id,x.account_id,x.owner_actor_id,x.kind)=
        (d.event_id,d.reverses_id,target_account,d.target_id,'identification_reverse'));
    END IF;
    IF selected IS DISTINCT FROM d.lot_ranges OR crest_private.clearing_map177(original,selected) IS DISTINCT FROM d.ranges
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_LOT_CORRECTION_REQUIRED'; END IF;
  END IF;
END $sql$;

CREATE FUNCTION crest_private.verify_clearing_root177(d crest.clearing_decisions,ordinal bigint)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  i crest.unclassified_money_items; parent crest.clearing_decisions; r crest.unclassified_outflow_resolutions;
  prior_sha text; balance numeric; snapshot record; selection nummultirange; prior_correction nummultirange;
  capacity record; selected date; target_account uuid:=(d.review#>>'{target,id}')::uuid;
BEGIN
  IF d.kind<>'claim' THEN
    SELECT * INTO STRICT i FROM crest.unclassified_money_items x WHERE (x.business_id,x.id)=(d.business_id,d.item_id);
    IF (i.kind,i.clearing_mapping_id,i.actual_on::text,i.funding_origin_id::text,i.evidence_reference)
        IS DISTINCT FROM (d.kind,d.holding_mapping_id,d.review->>'actualOn',d.review->>'fundingOriginId',d.review->>'sourceLabel')
      OR i.actual_on>d.effective_on OR NOT EXISTS(SELECT FROM crest.financial_events e JOIN crest.atomic_finance_groups g
        ON (g.business_id,g.id)=(e.business_id,e.group_id)
        WHERE (e.business_id,e.id)=(d.business_id,i.event_id) AND g.commit_sequence<ordinal)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_DATED_ITEM_REQUIRED'; END IF;
  END IF;
  IF d.action='reverse' THEN
    SELECT * INTO STRICT parent FROM crest.clearing_decisions x WHERE (x.business_id,x.id)=(d.business_id,d.reverses_id);
    IF (parent.action,parent.item_id,parent.kind,parent.cause,parent.target_id,parent.target_mapping_id,
        parent.holding_mapping_id,parent.jurisdiction_mapping_id,parent.source_sha256)
       IS DISTINCT FROM ('classify',d.item_id,d.kind,d.cause,d.target_id,d.target_mapping_id,
        d.holding_mapping_id,d.jurisdiction_mapping_id,d.review->>'originalSourceSha256')
      OR parent.effective_on>d.effective_on OR parent.source_sha256<>crest_private.clearing_digest177(parent)
      OR NOT EXISTS(SELECT FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
        WHERE (e.business_id,e.id)=(d.business_id,parent.event_id) AND g.commit_sequence<ordinal)
      OR (SELECT sum(x.cents::numeric) FROM crest.clearing_decisions x
        WHERE (x.business_id,x.reverses_id)=(d.business_id,parent.id))>parent.cents
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PROOF_REQUIRED'; END IF;
  ELSIF d.review->>'originalSourceSha256' IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PARENT_REQUIRED';
  END IF;
  IF d.kind='inflow' THEN
    SELECT * INTO STRICT snapshot FROM crest_private.clearing_inflow177(i,d.effective_on,ordinal);
    prior_sha:=crest_private.clearing_hash177(jsonb_build_array(i.id,i.evidence_sha256,i.cents::text,i.funding_origin_id,snapshot.history));
    balance:=snapshot.unidentified;
    selection:=crest_private.unclassified_inflow_ranges(i.cents,d.ranges);
    IF jsonb_array_length(snapshot.history)+1<>d.revision OR crest_private.clearing_size177(selection)<>d.cents
      OR (d.action='classify' AND d.ranges<>crest_private.clearing_slices177(snapshot.eligible,d.cents))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_ROOT_PORTIONS_REQUIRED'; END IF;
    IF d.action='reverse' THEN
      SELECT coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,x.ranges)),'{}'::nummultirange)
      INTO prior_correction FROM crest.clearing_decisions x WHERE (x.business_id,x.reverses_id)=(d.business_id,parent.id) AND x.revision<d.revision;
      IF NOT (crest_private.unclassified_inflow_ranges(i.cents,parent.ranges)-prior_correction) @> selection
      THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_CORRECTION_PORTIONS_REQUIRED'; END IF;
    END IF;
  ELSIF d.kind='outflow' THEN
    SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions x WHERE (x.business_id,x.id)=(d.business_id,d.id);
    IF d.revision=1 THEN prior_sha:=crest_private.unclassified_resolution_root_sha(d.business_id,i.id);balance:=i.cents;
    ELSE
      SELECT p.history_sha256,p.unresolved_after INTO STRICT prior_sha,balance
      FROM crest.unclassified_outflow_resolutions p JOIN crest.financial_events e ON (e.business_id,e.id)=(p.business_id,p.event_id)
      JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
      WHERE (p.business_id,p.item_id,p.revision)=(d.business_id,i.id,d.revision-1) AND g.commit_sequence<ordinal;
    END IF;
    IF (r.operation_id,r.created_by,r.event_id,r.component_sequence,r.revision,r.item_id,r.cause,r.action,r.cents,r.economic_on,
        r.reverses_id,r.original_source_sha256,r.source_sha256,r.previous_history_sha256,r.history_sha256,r.unresolved_after::text)
        IS DISTINCT FROM (d.operation_id,d.created_by,d.event_id,1,d.revision,d.item_id,d.cause,d.action,d.cents,i.actual_on,
        d.reverses_id,parent.source_sha256,d.source_sha256,prior_sha,
        crest_private.unclassified_resolution_extend_sha(prior_sha,crest_private.unclassified_resolution_entry(r)),d.review->>'remainingCents')
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_OUTFLOW_CHAIN_REQUIRED'; END IF;
  END IF;
  IF (d.review->>'historySha256',d.review->>'unresolvedCents',d.review->>'remainingCents')
    IS DISTINCT FROM (prior_sha,balance::text,(balance+CASE d.action WHEN 'reverse' THEN d.cents::numeric ELSE -d.cents::numeric END)::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_BALANCE_REQUIRED'; END IF;
  IF d.action='classify' AND d.cause IN ('supplier_refund_claim','supplier_refund_cost','transfer_arrival','debt_principal','tax_payable_settlement') THEN
    selected:=coalesce(i.actual_on,d.effective_on);
    SELECT * INTO STRICT capacity FROM crest_private.clearing_capacity177(d.business_id,selected,d.cause,d.target_id,ordinal);
    IF (capacity.fingerprint,capacity.account_id,capacity.available::text,capacity.label) IS DISTINCT FROM
        (d.review->>'targetSha256',target_account,d.review->>'capacityCents',d.review->>'targetLabel')
      OR capacity.available<d.cents OR (d.cause='transfer_arrival' AND NOT EXISTS(SELECT FROM crest.money_channel_versions v
        WHERE (v.business_id,v.id,v.channel_id)=(d.business_id,i.channel_version_id,capacity.channel_id)))
      OR (d.cause='tax_payable_settlement' AND d.target_id<>d.jurisdiction_mapping_id)
      OR (capacity.mapping_id IS NOT NULL AND capacity.mapping_id IS DISTINCT FROM d.target_mapping_id)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SCHEDULE_REQUIRED'; END IF;
  ELSIF d.action='reverse' AND (d.kind='claim' OR d.cause='borrowing') THEN
    SELECT * INTO STRICT capacity FROM crest_private.clearing_capacity177(d.business_id,d.effective_on,
        CASE d.kind WHEN 'claim' THEN 'supplier_refund_claim' ELSE 'debt_principal' END,d.reverses_id,ordinal);
    IF capacity.available<d.cents OR capacity.fingerprint IS DISTINCT FROM d.review->>'targetSha256'
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SETTLED_PORTION_REQUIRED'; END IF;
  END IF;
  PERFORM crest_private.verify_clearing_lots177(d,i);
END $sql$;

CREATE FUNCTION crest_private.verify_clearing177(tenant uuid,event uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d crest.clearing_decisions; e crest.financial_events; g crest.atomic_finance_groups; o crest_private.operations;
  input jsonb; review jsonb; receipt jsonb; mapping crest.account_mapping_versions; holding crest.account_mapping_versions;
  target crest.accounts; suspense crest.accounts; tax crest.tax_payable_mapping_versions;
  journal uuid; holding_debit boolean; purpose_key text;
BEGIN
  SELECT * INTO d FROM crest.clearing_decisions x WHERE (x.business_id,x.event_id)=(tenant,event);
  IF d.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SOURCE_REQUIRED'; END IF;
  SELECT * INTO STRICT e FROM crest.financial_events x WHERE (x.business_id,x.id)=(tenant,event);
  SELECT * INTO STRICT g FROM crest.atomic_finance_groups x WHERE (x.business_id,x.id)=(tenant,e.group_id);
  SELECT * INTO STRICT o FROM crest_private.operations x WHERE (x.business_id,x.operation_id)=(tenant,d.operation_id);
  input:=d.request->'input';review:=d.review;receipt:=crest_private.clearing_receipt177(d);
  IF NOT crest_private.clearing_valid177(input) OR d.source_sha256<>crest_private.clearing_digest177(d)
    OR d.request IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',tenant,'id',d.id,
      'mode','post','input',input,'approvedBy',d.created_by,'reviewSha256',crest_private.clearing_hash177(review-'sha256'))
    OR (d.kind,d.action,d.cause,d.item_id::text,d.target_id::text,d.reverses_id::text,d.cents::text,d.effective_on::text)
       IS DISTINCT FROM (input->>'kind',input->>'action',input->>'cause',input->>'itemId',input->>'targetId',
         input->>'reversesId',input->>'cents',input->>'effectiveOn')
    OR (review->>'businessId',review->>'actorId',review->>'recoveryEpoch',review->>'inputSha256',review->>'sha256',
        review->>'itemRevision',review->'ranges',review->'lotRanges',review->>'periodId',review->>'generation',review->>'timeZone')
       IS DISTINCT FROM (tenant::text,d.created_by::text,o.recovery_epoch::text,crest_private.clearing_hash177(input),
         d.request->>'reviewSha256',(d.revision-1)::text,d.ranges,d.lot_ranges,e.period_id::text,e.period_generation::text,e.time_zone)
    OR (e.event_sequence,e.template,e.template_version,e.effective_on,e.unclassified_money_item_id)
       IS DISTINCT FROM (1,CASE d.kind WHEN 'inflow' THEN 'P35' WHEN 'claim' THEN 'P16' ELSE 'P34' END,1,d.effective_on,
        CASE WHEN d.kind='inflow' THEN d.item_id END)
    OR (g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM (d.operation_id,d.created_by,o.recovery_epoch)
    OR (o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.result,o.payload_hash)
       IS DISTINCT FROM ('finance.clearing.resolve','committed',1,1,d.created_by,receipt,
         crest_private.clearing_hash177(jsonb_build_array('finance.clearing.resolve',1,tenant,d.created_by,o.recovery_epoch,d.request)))
    OR (SELECT count(*) FROM crest.financial_events x WHERE (x.business_id,x.group_id)=(tenant,g.id))<>1
    OR EXISTS(SELECT FROM crest.money_movements x WHERE (x.business_id,x.event_id)=(tenant,event))
    OR (SELECT count(*) FROM crest_private.audit_events a WHERE
      (a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)
      =(tenant,d.operation_id,d.created_by,d.created_by,'clearing_decisions',d.id,1,d.action,input->>'reason')
      AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_REVIEW_PROOF_REQUIRED'; END IF;

  IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE (p.business_id,p.id,p.time_zone)=(tenant,e.period_id,e.time_zone)
    AND p.created_at<=g.created_at AND e.effective_on BETWEEN p.starts_on AND p.through_on
    AND (review->>'businessOn')::date BETWEEN e.effective_on AND (g.created_at AT TIME ZONE e.time_zone)::date
    AND e.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
        WHERE (l.business_id,l.period_id)=(tenant,p.id) AND l.created_at<=g.created_at),0))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_PERIOD_PROOF_REQUIRED'; END IF;
  SELECT * INTO STRICT holding FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,d.holding_mapping_id);
  SELECT * INTO STRICT suspense FROM crest.accounts WHERE (business_id,id)=(tenant,holding.account_id);
  SELECT * INTO STRICT target FROM crest.accounts WHERE (business_id,id)=(tenant,(review#>>'{target,id}')::uuid);
  IF d.cause='tax_payable_settlement' THEN
    SELECT * INTO STRICT tax FROM crest.tax_payable_mapping_versions WHERE (business_id,id)=(tenant,d.jurisdiction_mapping_id);
    IF tax.account_id<>target.id OR tax.created_at>g.created_at OR tax.effective_from>d.effective_on
       OR NOT crest_private.invoice_tax_payable_account_matches(target)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_TAX_MAPPING_REQUIRED'; END IF;
  ELSE
    SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE (business_id,id)=(tenant,d.target_mapping_id);
    purpose_key:=CASE d.cause WHEN 'customer_payment' THEN 'customer_funds' WHEN 'borrowing' THEN 'debt'
      WHEN 'debt_principal' THEN 'debt' WHEN 'transfer_arrival' THEN 'transfer_transit'
      WHEN 'supplier_refund_claim' THEN 'other_receivable' WHEN 'supplier_refund_cost' THEN mapping.purpose ELSE d.cause END;
    IF mapping.account_id<>target.id OR mapping.purpose<>purpose_key OR mapping.created_at>g.created_at
      OR mapping.effective_from>d.effective_on OR NOT crest_private.fixed_finance_mapping_matches(purpose_key,target)
      OR (d.cause='supplier_refund_cost' AND (target.account_type<>'expense' OR NOT crest_private.expense_category_mapping_purpose(purpose_key)))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_TARGET_MAPPING_REQUIRED'; END IF;
  END IF;
  IF holding.purpose<>(CASE d.kind WHEN 'outflow' THEN 'suspense_outflow' WHEN 'claim' THEN 'other_receivable' ELSE 'unidentified_inflow' END)
    OR NOT crest_private.fixed_finance_mapping_matches(holding.purpose,suspense) OR holding.account_id=target.id
    OR holding.created_at>g.created_at OR holding.effective_from>d.effective_on
    OR EXISTS(SELECT FROM (VALUES(suspense.id,holding.id,review->'holding'),
        (target.id,coalesce(mapping.id,tax.id),review->'target')) expected(account_id,mapping_id,snapshot)
      LEFT JOIN LATERAL(SELECT v.* FROM crest.account_versions v
        WHERE (v.business_id,v.account_id)=(tenant,expected.account_id) AND v.created_at<=g.created_at
        ORDER BY v.version DESC LIMIT 1) active ON true
      JOIN crest.accounts a ON (a.business_id,a.id)=(tenant,expected.account_id)
      WHERE active.active IS DISTINCT FROM true OR expected.snapshot IS DISTINCT FROM
        jsonb_build_object('id',a.id,'mappingId',expected.mapping_id,'version',active.version::text,'code',a.code,'name',active.name))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_ACCOUNT_REQUIRED'; END IF;

  SELECT j.id INTO STRICT journal FROM crest.journal_entries j WHERE (j.business_id,j.event_id)=(tenant,event);
  holding_debit:=(d.kind<>'outflow')=(d.action='classify');
  IF (SELECT count(*) FROM crest.journal_lines l WHERE (l.business_id,l.entry_id)=(tenant,journal))<>2
     OR (SELECT count(*) FROM crest.journal_lines l WHERE (l.business_id,l.clearing_decision_id)=(tenant,d.id))<>2
     OR EXISTS(
       SELECT FROM (VALUES
         ('clearing_holding',suspense.id,holding.id,holding_debit,NULL::uuid),
         ('clearing_target',target.id,mapping.id,NOT holding_debit,
          CASE WHEN d.cause='customer_payment' THEN coalesce(d.reverses_id,d.id) END)
       ) expected(purpose,account_id,mapping_id,debit,lot)
       WHERE NOT EXISTS(SELECT FROM crest.journal_lines l WHERE (l.business_id,l.entry_id,l.clearing_decision_id)=(tenant,journal,d.id)
         AND (l.purpose,l.account_id,l.fixed_mapping_id,l.fund_lot_id,l.debit_cents,l.credit_cents,l.unclassified_money_item_id)
           IS NOT DISTINCT FROM (expected.purpose,expected.account_id,expected.mapping_id,expected.lot,
             CASE WHEN expected.debit THEN d.cents ELSE 0 END,CASE WHEN expected.debit THEN 0 ELSE d.cents END,
             e.unclassified_money_item_id)))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_JOURNAL_REQUIRED'; END IF;
  PERFORM crest_private.verify_clearing_root177(d,g.commit_sequence);
END $sql$;

CREATE FUNCTION crest_private.check_clearing177() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE key_id uuid; event uuid;
BEGIN
  IF TG_TABLE_NAME='clearing_decisions' THEN key_id:=NEW.id;
  ELSE key_id:=NEW.clearing_decision_id; END IF;
  SELECT d.event_id INTO STRICT event FROM crest.clearing_decisions d WHERE (d.business_id,d.id)=(NEW.business_id,key_id);
  PERFORM crest_private.verify_clearing177(NEW.business_id,event);
  RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.verify_clearing_lots177(crest.clearing_decisions,crest.unclassified_money_items),
  crest_private.verify_clearing_root177(crest.clearing_decisions,bigint),crest_private.verify_clearing177(uuid,uuid),
  crest_private.check_clearing177() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_clearing177() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER clearing_proof AFTER INSERT ON crest.clearing_decisions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_clearing177();
CREATE CONSTRAINT TRIGGER clearing_customer_proof AFTER INSERT ON crest.fund_lot_range_consumptions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.clearing_decision_id IS NOT NULL)
  EXECUTE FUNCTION crest_private.check_clearing177();
CREATE CONSTRAINT TRIGGER clearing_owner_proof AFTER INSERT ON crest.owner_contribution_movements
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.clearing_decision_id IS NOT NULL)
  EXECUTE FUNCTION crest_private.check_clearing177();
RESET ROLE;

-- Existing deposits received against dispatched transfers reduce the
-- in-transit amount once. The original dispatch principal never changes.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_arrivals177(tenant uuid,transfer uuid,as_of bigint) RETURNS numeric
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT coalesce(sum(CASE d.action WHEN 'classify' THEN d.cents::numeric ELSE -d.cents::numeric END),0)
  FROM crest.clearing_decisions d JOIN crest.financial_events e ON (e.business_id,e.id)=(d.business_id,d.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE (d.business_id,d.cause,d.target_id)=(tenant,'transfer_arrival',transfer)
    AND (as_of IS NULL OR g.commit_sequence<=as_of)
$sql$;
CREATE FUNCTION crest_private.clearing_arrival_rows177(tenant uuid,transfer uuid)
RETURNS TABLE(sequence bigint,entry jsonb) LANGUAGE sql STABLE
SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
  SELECT g.commit_sequence,jsonb_build_object('id',d.id,'businessId',tenant,'transferId',transfer,
    'operationId',d.operation_id,'eventId',d.event_id,'groupSequence',g.commit_sequence::text,
    'kind',CASE d.action WHEN 'classify' THEN 'inflow_arrival' ELSE 'inflow_release' END,
    'effectiveOn',d.effective_on,'grossCents',d.cents::text,'netCents',NULL,'feeState',NULL,'feeCents',NULL,
    'originalSourceSha256',d.review->>'originalSourceSha256','sourceSha256',d.source_sha256,'moneyEvidence',NULL)
  FROM crest.clearing_decisions d JOIN crest.financial_events e ON (e.business_id,e.id)=(d.business_id,d.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE (d.business_id,d.cause,d.target_id)=(tenant,'transfer_arrival',transfer)
$sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_arrivals177(uuid,uuid,bigint),crest_private.clearing_arrival_rows177(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_arrivals177(uuid,uuid,bigint),crest_private.clearing_arrival_rows177(uuid,uuid)
  TO crest_finance_integrity_owner,crest_finance_account_owner;
RESET ROLE;

-- The old purchase and dispatch correction paths must also see subsequent
-- identifications. Check every effective-date boundary, including a later
-- reversal whose released capacity is not yet eligible at the selected date.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.guard_clearing_schedule177() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE cause_key text; target uuid; tenant uuid:=NEW.business_id;
BEGIN
  IF TG_TABLE_NAME='business_transfer_legs' THEN
    cause_key:='transfer_arrival';target:=NEW.transfer_id;
  ELSIF NEW.cause='transfer_dispatch' THEN
    cause_key:='transfer_arrival';
    SELECT d.transfer_id INTO STRICT target FROM crest.unclassified_transfer_dispatch_resolutions d
    WHERE (d.business_id,d.id)=(tenant,NEW.id);
  ELSE
    cause_key:='supplier_refund_cost';
    SELECT l.id INTO STRICT target FROM crest.unclassified_outflow_resolutions p
    JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(p.business_id,p.event_id)
    JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id) AND l.purpose='unclassified_expense_target'
    WHERE (p.business_id,p.id)=(tenant,NEW.reverses_id);
  END IF;
  IF EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.cause,d.target_id)=(tenant,cause_key,target))
    AND EXISTS(SELECT FROM crest_private.clearing_capacity177(tenant,DATE '1900-01-01',cause_key,target) x WHERE x.available<0)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SETTLED_PORTION_REQUIRED'; END IF;
  RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.guard_clearing_schedule177() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.guard_clearing_schedule177() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER clearing_dispatch_controls AFTER INSERT ON crest.business_transfer_legs
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.kind IN ('arrival','return'))
  EXECUTE FUNCTION crest_private.guard_clearing_schedule177();
CREATE CONSTRAINT TRIGGER clearing_cost_controls AFTER INSERT ON crest.unclassified_outflow_resolutions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.action='reverse' AND NEW.cause IN ('ordinary_expense','transfer_dispatch'))
  EXECUTE FUNCTION crest_private.guard_clearing_schedule177();
RESET ROLE;

-- P05 can release either an original P03 allocation or a later P04 application.
-- A P04 stays a movement of existing funds. It never gets a synthetic P03,
-- payment or second reduction of receivables.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.allocation_unapplications
  ALTER COLUMN allocation_id DROP NOT NULL,
  ADD COLUMN fund_application_id uuid,
  ADD CONSTRAINT release_one_application CHECK(num_nonnulls(allocation_id,fund_application_id)=1),
  ADD CONSTRAINT release_fund_application FOREIGN KEY(business_id,fund_application_id)
    REFERENCES crest.customer_fund_applications(business_id,id),
  ADD CONSTRAINT release_once_per_application EXCLUDE USING gist(
    business_id extensions.gist_uuid_ops WITH =,fund_application_id extensions.gist_uuid_ops WITH =,
    numrange(first_cent::numeric,last_cent::numeric,'[]') WITH &&) WHERE(fund_application_id IS NOT NULL);
CREATE INDEX release_application_lookup ON crest.allocation_unapplications(business_id,fund_application_id)
 WHERE fund_application_id IS NOT NULL;

-- Follow only the explicit, earlier P04/P05 chain. Several customers can own
-- disjoint parts of the same deposit, so a common root alone is insufficient.
CREATE FUNCTION crest_private.identified_ancestor177(l crest.customer_fund_lots)
RETURNS uuid LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 WITH RECURSIVE chain AS (
   SELECT l.id,l.unapplication_id,l.clearing_decision_id,l.original_cents,NULL::bigint AS before_sequence
   UNION ALL
   SELECT parent.id,parent.unapplication_id,parent.clearing_decision_id,parent.original_cents,prior.commit_sequence
   FROM chain c
   JOIN crest.allocation_unapplications u ON (u.business_id,u.id)=(l.business_id,c.unapplication_id)
   JOIN crest.financial_events released ON (released.business_id,released.unapplication_id,released.template)=(u.business_id,u.id,'P05')
   JOIN crest.atomic_finance_groups later ON (later.business_id,later.id)=(released.business_id,released.group_id)
   JOIN crest.customer_fund_applications a ON (a.business_id,a.id)=(u.business_id,u.fund_application_id)
   JOIN crest.financial_events applied ON (applied.business_id,applied.fund_application_id,applied.template)=(a.business_id,a.id,'P04')
   JOIN crest.atomic_finance_groups prior ON (prior.business_id,prior.id)=(applied.business_id,applied.group_id)
   JOIN crest.customer_fund_lots parent ON (parent.business_id,parent.id)=(a.business_id,a.fund_lot_id)
   WHERE (parent.origin_id,parent.parent_partition_id,parent.customer_id)=(l.origin_id,l.parent_partition_id,l.customer_id)
    AND (c.before_sequence IS NULL OR later.commit_sequence<c.before_sequence)
    AND prior.commit_sequence<later.commit_sequence AND applied.effective_on<=released.effective_on
    AND u.first_cent>=a.first_cent AND u.last_cent<=a.last_cent AND c.original_cents=u.last_cent-u.first_cent+1
 )
 SELECT d.id FROM chain c
 JOIN crest.clearing_decisions d ON (d.business_id,d.id,d.target_id,d.cents,d.action,d.cause)=
   (l.business_id,c.clearing_decision_id,l.customer_id,c.original_cents,'classify','customer_payment')
 JOIN crest.unclassified_money_items i ON (i.business_id,i.id,i.funding_origin_id,i.kind)=(d.business_id,d.item_id,l.origin_id,'inflow')
 JOIN crest.financial_events e ON (e.business_id,e.id,e.template)=(d.business_id,d.event_id,'P35')
 JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE c.id=d.id AND (c.before_sequence IS NULL OR g.commit_sequence<c.before_sequence)
$sql$;

-- One projection for the owner directory, review, paired credit, standalone
-- release and deferred posting checks. Bounds are application-local, never
-- the entire parent partition when the owner applied a smaller portion.
CREATE FUNCTION crest_private.applied_funds177(tenant uuid, requested uuid, receivable uuid)
RETURNS TABLE(business_id uuid,id uuid,event_id uuid,partition_id uuid,receivable_id uuid,cents bigint,
 first_cent bigint,last_cent bigint,customer_id uuid,payment_id uuid,origin_id uuid,source_kind text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT a.business_id,a.id,a.event_id,p.id,a.receivable_id,a.cents,p.first_cent,p.last_cent,
   f.customer_id,f.payment_id,f.id,'allocation'
 FROM crest.allocation_events a
 JOIN crest.funding_partitions p ON (p.business_id,p.id)=(a.business_id,a.partition_id)
 JOIN crest.funding_origins f ON (f.business_id,f.id)=(p.business_id,p.origin_id)
 JOIN crest.financial_events e ON (e.business_id,e.id,e.template,e.payment_id)=(a.business_id,a.event_id,'P03',f.payment_id)
 WHERE a.business_id=tenant AND (requested IS NULL OR a.id=requested)
  AND (receivable IS NULL OR a.receivable_id=receivable)
  AND NOT EXISTS(SELECT FROM crest.customer_fund_applications other WHERE (other.business_id,other.id)=(a.business_id,a.id))
 UNION ALL
 SELECT a.business_id,a.id,e.id,p.id,a.receivable_id,a.last_cent-a.first_cent+1,a.first_cent,a.last_cent,
   l.customer_id,f.payment_id,f.id,'application'
 FROM crest.customer_fund_applications a
 JOIN crest.customer_fund_lots l ON (l.business_id,l.id)=(a.business_id,a.fund_lot_id)
 JOIN crest.funding_partitions p ON (p.business_id,p.id,p.origin_id)=(l.business_id,l.parent_partition_id,l.origin_id)
 JOIN crest.funding_origins f ON (f.business_id,f.id)=(p.business_id,p.origin_id)
 JOIN crest.financial_events e ON (e.business_id,e.fund_application_id,e.template)=(a.business_id,a.id,'P04')
 WHERE a.business_id=tenant AND (requested IS NULL OR a.id=requested)
  AND (receivable IS NULL OR a.receivable_id=receivable)
  AND NOT EXISTS(SELECT FROM crest.allocation_events other WHERE (other.business_id,other.id)=(a.business_id,a.id))
  AND CASE WHEN f.payment_id IS NULL AND f.opening_root_id IS NULL
    THEN crest_private.identified_ancestor177(l) IS NOT NULL
    WHEN f.opening_root_id IS NOT NULL THEN EXISTS(
      SELECT FROM crest.customer_fund_lots original
       WHERE (original.business_id,original.origin_id,original.parent_partition_id,original.customer_id,original.opening_cutover_id)
         =(l.business_id,l.origin_id,p.id,l.customer_id,f.opening_cutover_id) AND original.opening_item_id IS NOT NULL)
    ELSE f.customer_id=l.customer_id END
$sql$;

-- A failure and an unapplication both remove the selected portion. Once
-- removed it cannot be spent again, even if a later recovery creates a lot.
CREATE FUNCTION crest_private.available_application177(tenant uuid, applied uuid, kind text, first_cent bigint,last_cent bigint)
RETURNS nummultirange LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT nummultirange(numrange($4::numeric,$5::numeric+1,'[)'))-
   coalesce(range_agg(numrange(x.first_cent::numeric,x.last_cent::numeric+1,'[)')),'{}'::nummultirange)
 FROM (
   SELECT u.first_cent,u.last_cent FROM crest.allocation_unapplications u
    WHERE u.business_id=tenant AND ((kind='allocation' AND u.allocation_id=applied) OR (kind='application' AND u.fund_application_id=applied))
   UNION ALL
   SELECT c.first_cent,c.last_cent FROM crest.collection_failure_components c
    WHERE c.business_id=tenant AND ((kind='allocation' AND c.allocation_id=applied) OR (kind='application' AND c.fund_application_id=applied))
 ) x
$sql$;

REVOKE ALL ON FUNCTION crest_private.identified_ancestor177(crest.customer_fund_lots),
 crest_private.applied_funds177(uuid,uuid,uuid),crest_private.available_application177(uuid,uuid,text,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.identified_ancestor177(crest.customer_fund_lots),
 crest_private.applied_funds177(uuid,uuid,uuid),crest_private.available_application177(uuid,uuid,text,bigint,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$to_jsonb(l)-'custody_movement_id'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$to_jsonb(l)-'clearing_decision_id'-'custody_movement_id'$edit177$);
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
  anchor := $edit177$jsonb_agg(to_jsonb(l) ORDER BY l.id)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$jsonb_agg(CASE WHEN l.clearing_decision_id IS NULL
     THEN to_jsonb(l)-'clearing_decision_id' ELSE to_jsonb(l) END ORDER BY l.id)$edit177$);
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
  target constant regprocedure := 'crest_private.canonical_fixed_finance_mapping_matches(text,crest.accounts)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$('service_revenue','4000'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$('debt','2300','liability','credit','debt'),
   ('other_income','4200','revenue','credit',NULL),
   ('service_revenue','4000'$edit177$);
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
  anchor := $edit177$p.last_cent-p.first_cent+1=l.original_cents;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$p.last_cent-p.first_cent+1=l.original_cents
  UNION ALL
  SELECT d.event_id,1::bigint,l.original_cents
  FROM crest.clearing_decisions d JOIN crest.unclassified_money_items i
    ON (i.business_id,i.id,i.funding_origin_id)=(d.business_id,d.item_id,l.origin_id)
  WHERE (d.business_id,d.id,d.target_id,d.cause,d.action,d.cents)=
    (l.business_id,l.clearing_decision_id,l.customer_id,'customer_payment','classify',l.original_cents);$edit177$);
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
  anchor := $edit177$IF NEW.opening_cutover_id IS NOT NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF NEW.clearing_decision_id IS NOT NULL THEN
    PERFORM crest_private.verify_clearing177(NEW.business_id,
      (SELECT d.event_id FROM crest.clearing_decisions d WHERE (d.business_id,d.id)=(NEW.business_id,NEW.clearing_decision_id)));
    RETURN NULL;
   END IF;
   IF NEW.opening_cutover_id IS NOT NULL THEN$edit177$);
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
  anchor := $edit177$IF TG_TABLE_NAME='owner_obligations' AND$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF TG_TABLE_NAME='owner_contribution_lots' AND to_jsonb(NEW)->>'clearing_decision_id' IS NOT NULL THEN
    PERFORM crest_private.verify_clearing177(NEW.business_id,NEW.event_id);RETURN NULL;
  END IF;
  IF TG_TABLE_NAME='owner_obligations' AND$edit177$);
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
  target constant regprocedure := 'crest_private.owner_contribution_original_mapping(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$SELECT CASE WHEN l.source_funding_split_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT CASE WHEN d.id IS NOT NULL THEN d.target_mapping_id WHEN l.source_funding_split_id$edit177$);
  anchor := $edit177$WHERE(l.business_id,l.id)=(business,lot) AND(($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$LEFT JOIN crest.clearing_decisions d ON (d.business_id,d.id,d.event_id,d.cause,d.action,d.target_id,d.cents)=
     (l.business_id,l.clearing_decision_id,l.event_id,'owner_contribution','classify',l.owner_actor_id,l.cents)
    WHERE(l.business_id,l.id)=(business,lot) AND(d.id IS NOT NULL OR ($edit177$);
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
  target constant regprocedure := 'crest_private.verify_owner_contribution_movements(uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$movement.kind IN('capital_return','conversion')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$movement.kind IN('capital_return','conversion','identification_reverse')$edit177$);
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
  target constant regprocedure := 'crest_private.unclassified_outflow_historical_context(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$DECLARE i crest.unclassified_money_items;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$DECLARE i record;clearing_kind text;$edit177$);
  anchor := $edit177$SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,e.unclassified_money_item_id);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT * INTO STRICT i FROM (
   SELECT x.kind,x.actual_on,x.created_by,x.operation_id,x.channel_version_id,x.clearing_mapping_id,x.review_context
   FROM crest.unclassified_money_items x WHERE(x.business_id,x.event_id,x.id)=(business,event,e.unclassified_money_item_id)
   UNION ALL
   SELECT 'inflow',r.effective_on,r.created_by,r.operation_id,r.channel_version_id,r.clearing_mapping_id,r.review_context
   FROM crest.unclassified_inflow_returns r WHERE(r.business_id,r.event_id,r.item_id)=(business,event,e.unclassified_money_item_id)
 ) movement;
 clearing_kind:=CASE i.kind WHEN 'outflow' THEN 'suspense_outflow' WHEN 'inflow' THEN 'unidentified_inflow' END;$edit177$);
  anchor := $edit177$m.purpose<>'suspense_outflow'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$m.purpose IS DISTINCT FROM clearing_kind$edit177$);
  anchor := $edit177$fixed_finance_mapping_matches('suspense_outflow',a)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$fixed_finance_mapping_matches(clearing_kind,a)$edit177$);
  anchor := $edit177$c.purpose='suspense_outflow' AND c.created_at$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$c.purpose=clearing_kind AND c.created_at$edit177$);
  anchor := $edit177$c.purpose='suspense_outflow' AND c.version$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$c.purpose=clearing_kind AND c.version$edit177$);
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
  anchor := $edit177$banking:=crest_private.unclassified_money_source_context(business,actor,epoch,'inflow',channel,on_date,zone);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF before_sequence IS NULL THEN
  banking:=crest_private.unclassified_money_source_context(business,actor,epoch,'inflow',channel,on_date,zone);
 ELSE
  SELECT crest_private.unclassified_outflow_historical_context(business,r.event_id) INTO STRICT banking
  FROM crest.unclassified_inflow_returns r
  JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE(r.business_id,r.item_id,g.commit_sequence)=(business,item,before_sequence);
 END IF;$edit177$);
  anchor := $edit177$(f.business_id,f.origin_id)=(business,i.funding_origin_id))$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(f.business_id,f.origin_id)=(business,i.funding_origin_id) AND crest_private.identified_ancestor177(f) IS NULL)$edit177$);
  anchor := $edit177$ IF(SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,item))>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_HISTORY_CAPACITY_REQUIRED';END IF;
 IF EXISTS(WITH prior AS(SELECT r.source_version,r.source_sha256,r.revision,crest_private.unclassified_inflow_return_digest(r) AS computed_sha,row_number() OVER(ORDER BY g.commit_sequence,e.event_sequence,r.id) AS ordinal FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence)) SELECT FROM prior r WHERE r.source_version<>1 OR r.source_sha256<>r.computed_sha OR r.revision<>r.ordinal) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_HISTORY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'businessId',r.business_id,'itemId',r.item_id,'fundingOriginId',r.funding_origin_id,'operationId',r.operation_id,'eventId',r.event_id,'groupSequence',g.commit_sequence::text,'eventSequence',e.event_sequence,'componentSequence',1,'action',CASE WHEN r.action='return' THEN 'classify' ELSE 'reverse' END,'cause','mistaken_return','cents',r.cents::text,'effectiveOn',r.effective_on,'ranges',r.ranges,'reversesId',r.reverses_id,'originalSourceSha256',r.original_source_sha256,'sourceSha256',r.source_sha256) ORDER BY g.commit_sequence,e.event_sequence,r.id),'[]') INTO history
 FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
 revision:=jsonb_array_length(history);
 WITH prior AS(SELECT r.* FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(before_sequence IS NULL OR g.commit_sequence<before_sequence)),
 recredits AS(SELECT reverses_id,range_agg(crest_private.unclassified_inflow_ranges(i.cents,ranges)) AS restored FROM prior WHERE action='bank_recredit' GROUP BY reverses_id),
 active AS(SELECT p.id,crest_private.unclassified_inflow_ranges(i.cents,p.ranges)-coalesce(c.restored,'{}'::nummultirange) AS portions FROM prior p LEFT JOIN recredits c ON c.reverses_id=p.id WHERE p.action='return')
 SELECT coalesce(range_agg(portions),'{}'::nummultirange),coalesce(sum((SELECT coalesce(sum(upper(s)-lower(s)),0) FROM unnest(portions) s)),0) INTO used,active_sum FROM active;
 SELECT coalesce(sum(upper(s)-lower(s)),0) INTO union_sum FROM unnest(used) s;
 IF active_sum<>union_sum OR union_sum>i.cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_OVERLAP_REQUIRED';END IF;
 available:=nummultirange(numrange(0,i.cents::numeric,'[)'))-used;unidentified:=i.cents::numeric-union_sum;
 IF action_kind='return' THEN
  SELECT coalesce(range_agg(crest_private.unclassified_inflow_ranges(i.cents,r.ranges)),'{}'::nummultirange) INTO later_restored FROM crest.unclassified_inflow_returns r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id,r.action)=(business,item,'bank_recredit') AND r.effective_on>on_date AND(before_sequence IS NULL OR g.commit_sequence<before_sequence);
  eligible:=available-later_restored;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ SELECT f.history,f.available,f.eligible,f.unidentified
 INTO history,available,eligible,unidentified FROM crest_private.clearing_inflow177(i,on_date,before_sequence) f;
 revision:=jsonb_array_length(history);
 IF action_kind='return' THEN
  IF requested_cents>unidentified THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CAPACITY_REQUIRED';END IF;$edit177$);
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
  anchor := $edit177$fresh:=crest_private.unclassified_money_source_context(business,i.created_by,o.recovery_epoch,'inflow',v.channel_id,i.actual_on,e.time_zone);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$fresh:=crest_private.unclassified_outflow_historical_context(business,event);$edit177$);
  anchor := $edit177$(l.business_id,l.origin_id)=(business,i.funding_origin_id))$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(l.business_id,l.origin_id)=(business,i.funding_origin_id) AND crest_private.identified_ancestor177(l) IS NULL)$edit177$);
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
  target constant regprocedure := 'crest_commands.record_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$(SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,(body->>'itemId')::uuid))$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$((SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,(body->>'itemId')::uuid))
          +(SELECT count(*) FROM crest.clearing_decisions WHERE(business_id,item_id)=(business,(body->>'itemId')::uuid)))$edit177$);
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
  target constant regprocedure := 'crest_private.verify_business_transfer_principal(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF principal<0 OR principal>t.gross_cents OR settled>principal$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$settled:=settled+crest_private.clearing_arrivals177(business,transfer,NULL);IF principal<0 OR principal>t.gross_cents OR settled>principal$edit177$);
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
  target constant regprocedure := 'crest_private.business_transfer_receipt(crest.business_transfer_legs)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.business_transfer_principal_cents(leg.business_id,leg.transfer_id,g.commit_sequence)-coalesce($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.business_transfer_principal_cents(leg.business_id,leg.transfer_id,g.commit_sequence)-crest_private.clearing_arrivals177(leg.business_id,leg.transfer_id,g.commit_sequence)-coalesce($edit177$);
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
  target constant regprocedure := 'crest_commands.record_fictional_business_transfer(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.business_transfer_principal_cents(business,transfer,NULL)-coalesce($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.business_transfer_principal_cents(business,transfer,NULL)-crest_private.clearing_arrivals177(business,transfer,NULL)-coalesce($edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_business_transfer_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.business_transfer_principal_cents(business,t.id,NULL)-coalesce($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.business_transfer_principal_cents(business,t.id,NULL)-crest_private.clearing_arrivals177(business,t.id,NULL)-coalesce($edit177$);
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
  target constant regprocedure := 'crest_private.read_business_transfer_history_before_adjustments(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.business_transfer_principal_cents(business,transfer,NULL)-coalesce($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.business_transfer_principal_cents(business,transfer,NULL)-crest_private.clearing_arrivals177(business,transfer,NULL)-coalesce($edit177$);
  anchor := $edit177$IF octet_length(result::text)>16777216 THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.cause,d.target_id)=(business,'transfer_arrival',transfer)) THEN
    result:=result||jsonb_build_object('identifiedArrivals',(SELECT jsonb_agg(entry ORDER BY sequence)
      FROM crest_private.clearing_arrival_rows177(business,transfer)));
  END IF;
  IF octet_length(result::text)>16777216 THEN$edit177$);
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
  target constant regprocedure := 'crest_private.unclassified_transfer_capacity_context(uuid,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$AND l.kind IN('arrival','return'))x;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND l.kind IN('arrival','return') UNION ALL SELECT sequence,entry FROM crest_private.clearing_arrival_rows177(business,transfer))x;$edit177$);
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
  target constant regprocedure := 'crest_private.transfer_transit_source_components(uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$UNION ALL SELECT 'opening_transfer_settlement'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$UNION ALL
 SELECT 'identified_arrival',d.id,d.event_id,m.account_id,d.effective_on,
    CASE d.action WHEN 'classify' THEN -d.cents::numeric ELSE d.cents::numeric END
 FROM crest.clearing_decisions d JOIN crest.account_mapping_versions m
   ON (m.business_id,m.id)=(d.business_id,d.target_mapping_id)
 WHERE d.business_id=business AND d.cause='transfer_arrival' AND d.effective_on<=through_on
 UNION ALL SELECT 'opening_transfer_settlement'$edit177$);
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
  target constant regprocedure := 'crest_private.transfer_transit_ledger_components(uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$THEN 'existing_withdrawal_transfer' END,$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$THEN 'existing_withdrawal_transfer' WHEN l.clearing_decision_id IS NOT NULL THEN 'identified_arrival' END,$edit177$);
  anchor := $edit177$THEN d.id END,e.id,l.account_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$THEN d.id WHEN l.clearing_decision_id IS NOT NULL THEN l.clearing_decision_id END,e.id,l.account_id$edit177$);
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
  anchor := $edit177$IF l.opening_cutover_id IS NULL AND r.opening_origin_id IS NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF l.opening_cutover_id IS NULL AND r.opening_origin_id IS NULL AND l.clearing_decision_id IS NULL THEN$edit177$);
  anchor := $edit177$IF l.opening_cutover_id IS NOT NULL THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF l.clearing_decision_id IS NOT NULL THEN
   fund_source:=jsonb_build_object('kind','identified_inflow','decisionId',l.clearing_decision_id,'eventId',stock.event_id);
 ELSIF l.opening_cutover_id IS NOT NULL THEN$edit177$);
  anchor := $edit177$'schemaVersion',5,'businessId',a.business_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'schemaVersion',CASE WHEN l.clearing_decision_id IS NULL THEN 5 ELSE 6 END,'businessId',a.business_id$edit177$);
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
  anchor := $edit177$IF e.template<>'P04'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF EXISTS(SELECT FROM crest.allocation_events other WHERE (other.business_id,other.id)=(a.business_id,a.id))
   OR e.template<>'P04'$edit177$);
  anchor := $edit177$held.template IN('P03','P05') OR$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$held.template IN('P03','P05') OR (held.template='P35' AND l.clearing_decision_id=l.id
     AND EXISTS(SELECT FROM crest.clearing_decisions d WHERE
       (d.business_id,d.id,d.item_id,d.event_id,d.action,d.cause,d.target_id,d.cents)=
       (l.business_id,l.id,held.unclassified_money_item_id,held.id,'classify','customer_payment',l.customer_id,l.original_cents))) OR$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_held_tip_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$JOIN crest.allocation_unapplications u ON u.business_id=l.business_id AND u.id=l.unapplication_id
  JOIN crest.financial_events e ON e.business_id=u.business_id AND e.unapplication_id=u.id AND e.template='P05'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CROSS JOIN LATERAL crest_private.customer_fund_lot_origin(l) u
  JOIN crest.financial_events e ON e.business_id=l.business_id AND e.id=u.event_id AND e.template IN ('P03','P05','P11','P27','P35')$edit177$);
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
  target constant regprocedure := 'crest_commands.realize_fictional_held_tip(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,bigint,bigint,text,uuid,uuid,uuid,text,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$u crest.allocation_unapplications;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$u record;$edit177$);
  anchor := $edit177$SELECT * INTO STRICT u FROM crest.allocation_unapplications WHERE business_id=requested_business AND id=l.unapplication_id;
 SELECT * INTO STRICT held FROM crest.financial_events WHERE business_id=requested_business AND unapplication_id=u.id;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT * INTO STRICT u FROM crest_private.customer_fund_lot_origin(l);
 SELECT * INTO STRICT held FROM crest.financial_events WHERE business_id=requested_business AND id=u.event_id;$edit177$);
  anchor := $edit177$NOT FOUND OR num_nonnulls(l.collection_failure_recredit_event_id,l.collection_failure_settlement_component_id)>0$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$NOT FOUND OR NOT EXISTS(SELECT FROM crest_private.customer_fund_lot_origin(l))$edit177$);
  anchor := $edit177$result_schema_version=1,result=receipt$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt$edit177$);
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
  anchor := $edit177$u crest.allocation_unapplications;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$u record;$edit177$);
  anchor := $edit177$SELECT * INTO STRICT u FROM crest.allocation_unapplications WHERE business_id=requested_business AND id=l.unapplication_id;
 SELECT * INTO STRICT held FROM crest.financial_events WHERE business_id=requested_business AND unapplication_id=u.id;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT * INTO STRICT u FROM crest_private.customer_fund_lot_origin(l);
 SELECT * INTO STRICT held FROM crest.financial_events WHERE business_id=requested_business AND id=u.event_id;$edit177$);
  anchor := $edit177$held.template<>'P05'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$held.template NOT IN ('P03','P05','P11','P27','P35')$edit177$);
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
  target constant regprocedure := 'crest_private.fictional_tip_realization_receipt(crest.tip_realizations,crest.customer_fund_lots,crest.financial_events)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'reason',t.reason);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'reason',t.reason)
     || CASE WHEN l.unapplication_id IS NOT NULL THEN '{}'::jsonb ELSE
       (SELECT jsonb_build_object('schemaVersion',2,'fundingEventId',original.id,'fundingTemplate',original.template)
        FROM crest_private.customer_fund_lot_origin(l) source
        JOIN crest.financial_events original ON (original.business_id,original.id)=(l.business_id,source.event_id)) END;$edit177$);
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
  target constant regprocedure := 'crest_commands.list_fictional_invoice_payment_allocations(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$  SELECT a.id,e.payment_id,e.effective_on,a.cents,a.cents-coalesce((SELECT sum(u.last_cent-u.first_cent+1)
   FROM crest.allocation_unapplications u WHERE u.business_id=a.business_id AND u.allocation_id=a.id),0) AS available
  FROM crest.receivable_items item
  JOIN crest.allocation_events a ON a.business_id=item.business_id AND a.receivable_id=item.id
  JOIN crest.financial_events e ON e.business_id=a.business_id AND e.id=a.event_id AND e.template='P03'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  SELECT a.id,a.payment_id,a.source_kind,a.origin_id,e.effective_on,a.cents,
     crest_private.clearing_size177(crest_private.available_application177(
      a.business_id,a.id,a.source_kind,a.first_cent,a.last_cent)) AS available
  FROM crest.receivable_items item
  JOIN LATERAL crest_private.applied_funds177(item.business_id,NULL,item.id) a ON a.customer_id=item.customer_id
  JOIN crest.financial_events e ON e.business_id=a.business_id AND e.id=a.event_id$edit177$);
  anchor := $edit177$'availableCents',r.available::text)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'availableCents',r.available::text)
   || CASE WHEN r.source_kind='application' THEN jsonb_build_object('fundingOriginId',r.origin_id) ELSE '{}'::jsonb END$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_allocation_unapplication_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$ SELECT a.id,e.effective_on,e.payment_id,r.id AS receivable_id,i.invoice_number,
  p.first_cent,p.last_cent INTO source
 FROM crest.allocation_events a
 JOIN crest.financial_events e ON e.business_id=a.business_id AND e.id=a.event_id AND e.template='P03'
 JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
 JOIN crest.invoices i ON i.business_id=r.business_id AND i.id=r.invoice_id
 JOIN crest.funding_partitions p ON p.business_id=a.business_id AND p.id=a.partition_id
 JOIN crest.funding_origins f ON f.business_id=p.business_id AND f.id=p.origin_id
 WHERE a.business_id=requested_business AND a.id=requested_allocation AND r.customer_id=requested_customer
  AND f.customer_id=requested_customer;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ SELECT a.id,e.effective_on,a.payment_id,r.id AS receivable_id,i.invoice_number,
  a.first_cent,a.last_cent,a.origin_id,a.source_kind INTO source
 FROM crest_private.applied_funds177(requested_business,requested_allocation,NULL) a
 JOIN crest.financial_events e ON e.business_id=a.business_id AND e.id=a.event_id
 JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
 JOIN crest.invoices i ON i.business_id=r.business_id AND i.id=r.invoice_id
 WHERE r.customer_id=requested_customer AND a.customer_id=requested_customer;$edit177$);
  anchor := $edit177$  SELECT spans.previous_end+1 AS first_cent,spans.next_start-1 AS last_cent
  FROM (
   SELECT lag(boundary.last_cent,1,source.first_cent::numeric-1) OVER(ORDER BY boundary.first_cent) AS previous_end,
    boundary.first_cent AS next_start
   FROM (
    SELECT u.first_cent::numeric,u.last_cent::numeric FROM crest.allocation_unapplications u
    WHERE u.business_id=requested_business AND u.allocation_id=source.id
    UNION ALL SELECT source.last_cent::numeric+1,NULL::numeric
   ) boundary
  ) spans WHERE spans.previous_end+1<spans.next_start ORDER BY spans.previous_end LIMIT 181$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  SELECT lower(span) AS first_cent,upper(span)-1 AS last_cent
  FROM unnest(crest_private.available_application177(requested_business,source.id,source.source_kind,
    source.first_cent,source.last_cent)) span ORDER BY lower(span) LIMIT 181$edit177$);
  anchor := $edit177$'availableRanges',ranges);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'availableRanges',ranges)
  || CASE WHEN source.source_kind='application' THEN jsonb_build_object('fundingOriginId',source.origin_id) ELSE '{}'::jsonb END;$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_paired_invoice_credit_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$FROM crest.allocation_events a WHERE a.business_id=requested_business$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$FROM crest_private.applied_funds177(requested_business,requested_allocation,r.id) a WHERE a.business_id=requested_business$edit177$);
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
  target constant regprocedure := 'crest_commands.unapply_fictional_payment_allocation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,date,bigint,bigint,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$result_schema_version=1,result=receipt$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt$edit177$);
  anchor := $edit177$a crest.allocation_events;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$a record;$edit177$);
  anchor := $edit177$SELECT * INTO a FROM crest.allocation_events WHERE business_id=requested_business AND id=requested_allocation$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT * INTO a FROM crest_private.applied_funds177(requested_business,requested_allocation,NULL) WHERE id=requested_allocation$edit177$);
  anchor := $edit177$source_event.template<>'P03'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$source_event.template NOT IN ('P03','P04')$edit177$);
  anchor := $edit177$root.customer_id<>$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$a.customer_id IS DISTINCT FROM $edit177$);
  anchor := $edit177$requested_first_cent<parent.first_cent OR requested_last_cent>parent.last_cent OR EXISTS(
   SELECT FROM crest.allocation_unapplications taken WHERE taken.business_id=requested_business AND taken.allocation_id=a.id
    AND taken.first_cent<=requested_last_cent AND taken.last_cent>=requested_first_cent)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$NOT (crest_private.available_application177(requested_business,a.id,a.source_kind,a.first_cent,a.last_cent)
        @> numrange(requested_first_cent::numeric,requested_last_cent::numeric+1,'[)'))$edit177$);
  anchor := $edit177$(id,business_id,allocation_id,first_cent,last_cent,reason,operation_id,created_by)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(id,business_id,allocation_id,fund_application_id,first_cent,last_cent,reason,operation_id,created_by)$edit177$);
  anchor := $edit177$VALUES(requested_unapplication,requested_business,a.id,$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$VALUES(requested_unapplication,requested_business,
   CASE WHEN a.source_kind='allocation' THEN a.id END,CASE WHEN a.source_kind='application' THEN a.id END,$edit177$);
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
  target constant regprocedure := 'crest_commands.credit_fictional_paid_invoice_line(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,bigint,bigint,uuid,uuid,uuid,bigint,bigint,uuid,bigint,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$a crest.allocation_events;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$a record;$edit177$);
  anchor := $edit177$SELECT * INTO a FROM crest.allocation_events WHERE business_id=requested_business AND id=requested_allocation$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT * INTO a FROM crest_private.applied_funds177(requested_business,requested_allocation,NULL) WHERE id=requested_allocation$edit177$);
  anchor := $edit177$original_payment.template<>'P03'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$original_payment.template NOT IN ('P03','P04')$edit177$);
  anchor := $edit177$root.customer_id<>$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$a.customer_id IS DISTINCT FROM $edit177$);
  anchor := $edit177$release_first_cent<parent.first_cent OR release_last_cent>parent.last_cent OR EXISTS(
  SELECT FROM crest.allocation_unapplications taken WHERE taken.business_id=requested_business AND taken.allocation_id=a.id
   AND taken.first_cent<=release_last_cent AND taken.last_cent>=release_first_cent)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$NOT (crest_private.available_application177(requested_business,a.id,a.source_kind,a.first_cent,a.last_cent)
        @> numrange(release_first_cent::numeric,release_last_cent::numeric+1,'[)'))$edit177$);
  anchor := $edit177$(id,business_id,allocation_id,first_cent,last_cent,reason,operation_id,created_by)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(id,business_id,allocation_id,fund_application_id,first_cent,last_cent,reason,operation_id,created_by)$edit177$);
  anchor := $edit177$VALUES(requested_unapplication,requested_business,a.id,$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$VALUES(requested_unapplication,requested_business,
   CASE WHEN a.source_kind='allocation' THEN a.id END,CASE WHEN a.source_kind='application' THEN a.id END,$edit177$);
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
  target constant regprocedure := 'crest_private.verify_fictional_unapplication(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$a crest.allocation_events;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$a record;$edit177$);
  anchor := $edit177$SELECT * INTO STRICT a FROM crest.allocation_events WHERE business_id=requested_business AND id=u.allocation_id;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT * INTO STRICT a FROM crest_private.applied_funds177(requested_business,coalesce(u.allocation_id,u.fund_application_id),NULL)
   WHERE (source_kind='allocation' AND id=u.allocation_id) OR (source_kind='application' AND id=u.fund_application_id);$edit177$);
  anchor := $edit177$original.template<>'P03'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$original.template NOT IN ('P03','P04')$edit177$);
  anchor := $edit177$u.first_cent<parent.first_cent OR u.last_cent>parent.last_cent$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$u.first_cent<a.first_cent OR u.last_cent>a.last_cent$edit177$);
  anchor := $edit177$root.customer_id<>r.customer_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$a.customer_id IS DISTINCT FROM r.customer_id$edit177$);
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
  target constant regprocedure := 'crest_private.verify_paired_invoice_credit_release()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$a crest.allocation_events;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$a record;$edit177$);
  anchor := $edit177$SELECT * INTO STRICT a FROM crest.allocation_events WHERE business_id=NEW.business_id AND id=u.allocation_id;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT * INTO STRICT a FROM crest_private.applied_funds177(NEW.business_id,coalesce(u.allocation_id,u.fund_application_id),NULL)
   WHERE (source_kind='allocation' AND id=u.allocation_id) OR (source_kind='application' AND id=u.fund_application_id);$edit177$);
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
  target constant regprocedure := 'crest_private.fictional_unapplication_receipt(crest.allocation_unapplications,crest.customer_fund_lots,crest.financial_events,crest.receivable_items)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'schemaVersion',1$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'schemaVersion',CASE WHEN u.fund_application_id IS NULL THEN 1 ELSE 2 END$edit177$);
  anchor := $edit177$'allocationId',u.allocation_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN u.fund_application_id IS NULL THEN 'allocationId' ELSE 'fundApplicationId' END,coalesce(u.allocation_id,u.fund_application_id)$edit177$);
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
  anchor := $edit177$JOIN crest.allocation_events a ON a.business_id=u.business_id AND a.id=u.allocation_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$LEFT JOIN crest.allocation_events a ON a.business_id=u.business_id AND a.id=u.allocation_id
 LEFT JOIN crest.customer_fund_applications f ON (f.business_id,f.id)=(u.business_id,u.fund_application_id)$edit177$);
  anchor := $edit177$WHERE u.business_id=requested_business AND a.receivable_id=requested_receivable$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE u.business_id=requested_business AND coalesce(a.receivable_id,f.receivable_id)=requested_receivable$edit177$);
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
  target constant regprocedure := 'crest_private.reject_failed_allocation_unapplication()'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$x.allocation_id=NEW.allocation_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(x.allocation_id=NEW.allocation_id OR x.fund_application_id=NEW.fund_application_id)$edit177$);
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
  target constant regprocedure := 'crest_private.collection_failure_component_source(uuid,uuid,text,uuid,bigint,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$WHERE component_kind='application' AND a.id=requested_source$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHERE component_kind='application' AND NOT EXISTS(
  SELECT FROM crest.allocation_unapplications u WHERE (u.business_id,u.fund_application_id)=(a.business_id,a.id)
   AND u.first_cent<=requested_last AND u.last_cent>=requested_first) AND a.id=requested_source$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_collection_failure_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$  SELECT 'allocation' AS kind,u.allocation_id AS source_id,u.first_cent,u.last_cent
  FROM crest.allocation_unapplications u WHERE u.business_id=requested_business
   AND u.allocation_id IN (SELECT source_id FROM eligible WHERE kind='allocation')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  SELECT CASE WHEN u.allocation_id IS NOT NULL THEN 'allocation' ELSE 'application' END AS kind,
   coalesce(u.allocation_id,u.fund_application_id) AS source_id,u.first_cent,u.last_cent
  FROM crest.allocation_unapplications u WHERE u.business_id=requested_business AND
   coalesce(u.allocation_id,u.fund_application_id) IN (SELECT source_id FROM eligible WHERE kind IN ('allocation','application'))$edit177$);
  anchor := $edit177$  SELECT lot.id,coalesce(u.first_cent,p.first_cent) AS first_cent,coalesce(u.last_cent,p.last_cent) AS last_cent
  FROM crest.customer_fund_lots lot
  JOIN crest.funding_partitions p ON p.business_id=lot.business_id AND p.id=lot.parent_partition_id AND p.origin_id=root_id
  LEFT JOIN crest.allocation_unapplications u ON u.business_id=lot.business_id AND u.id=lot.unapplication_id
  LEFT JOIN crest.financial_events released ON released.business_id=lot.business_id AND released.unapplication_id=u.id
  WHERE lot.business_id=requested_business AND lot.origin_id=root_id AND lot.customer_id=requested_customer
   AND (u.id IS NULL OR released.effective_on<=reviewed_on)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  SELECT lot.id,bounds.first_cent,bounds.last_cent
  FROM crest.customer_fund_lots lot
  CROSS JOIN LATERAL (
    SELECT * FROM crest_private.customer_fund_lot_origin(lot)
    UNION ALL
    -- A direct P03 tip has an anchor for failure selection, never spendable funds.
    SELECT lot.receipt_tip_event_id,p.first_cent,p.last_cent FROM crest.funding_partitions p
     WHERE lot.receipt_tip_event_id=source_event AND
      (p.business_id,p.origin_id,p.id)=(lot.business_id,root_id,lot.parent_partition_id)
  ) bounds
  JOIN crest.financial_events held ON (held.business_id,held.id)=(lot.business_id,bounds.event_id)
  WHERE lot.business_id=requested_business AND lot.origin_id=root_id AND lot.customer_id=requested_customer
   AND held.effective_on<=reviewed_on$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- A later application, release or tip never renews an opening refund limit.
-- Count original returns once. Returned transfers still owe the customer and
-- can be paid only through their linked retry, not an independent new refund.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.customer_refund_capacity177(l crest.customer_fund_lots)
RETURNS numeric LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT CASE WHEN f.opening_root_id IS NULL THEN l.original_cents::numeric ELSE
  coalesce((
    SELECT original.opening_refundable_cents::numeric
    FROM crest.customer_fund_lots original
    WHERE (original.business_id,original.origin_id,original.parent_partition_id,original.customer_id,original.opening_cutover_id)=
      (l.business_id,l.origin_id,l.parent_partition_id,l.customer_id,f.opening_cutover_id)
      AND original.opening_item_id IS NOT NULL
  ),0)-coalesce((
    SELECT sum(refund.cents::numeric) FROM crest.customer_fund_lots part
    CROSS JOIN LATERAL (
      SELECT r.cents FROM crest.excess_receipt_returns r WHERE (r.business_id,r.fund_lot_id)=(part.business_id,part.id)
      UNION ALL
      SELECT r.cents FROM crest.service_credit_refunds r WHERE (r.business_id,r.fund_lot_id)=(part.business_id,part.id)
      UNION ALL
      SELECT r.cents FROM crest.tip_realizations t JOIN crest.tip_returns r ON (r.business_id,r.tip_realization_id)=(t.business_id,t.id)
        WHERE (t.business_id,t.fund_lot_id)=(part.business_id,part.id)
    ) refund
    WHERE (part.business_id,part.origin_id,part.parent_partition_id)=(l.business_id,l.origin_id,l.parent_partition_id)
  ),0) END
 FROM crest.funding_origins f WHERE (f.business_id,f.id)=(l.business_id,l.origin_id)
$sql$;

-- The money event and the event making the lot available are distinct.
-- P08 alone can return a service credit's released portion. P09 returns
-- other unused money, including later releases and reviewed recoveries.
CREATE FUNCTION crest_private.unused_payment177(l crest.customer_fund_lots)
RETURNS TABLE(first_cent bigint,last_cent bigint,receipt_id uuid,received_on date,held_id uuid,held_on date,
 payment_id uuid,decision_id uuid,opening_cutover_id uuid,opening_item_id uuid)
LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT bounds.first_cent,bounds.last_cent,receipt.id,receipt.effective_on,held.id,held.effective_on,
   receipt.payment_id,d.id,original.opening_cutover_id,original.opening_item_id
 FROM crest_private.customer_fund_lot_origin(l) bounds
 JOIN crest.financial_events held ON (held.business_id,held.id)=(l.business_id,bounds.event_id)
 JOIN crest.funding_origins f ON (f.business_id,f.id)=(l.business_id,l.origin_id)
 JOIN crest.funding_partitions p ON (p.business_id,p.id,p.origin_id)=(l.business_id,l.parent_partition_id,f.id)
 LEFT JOIN crest.customer_fund_lots original ON f.opening_root_id IS NOT NULL AND
    (original.business_id,original.origin_id,original.parent_partition_id,original.customer_id,original.opening_cutover_id)=
    (l.business_id,l.origin_id,p.id,l.customer_id,f.opening_cutover_id) AND original.opening_item_id IS NOT NULL
 LEFT JOIN crest.clearing_decisions d ON (d.business_id,d.id)=(l.business_id,
    CASE WHEN f.opening_root_id IS NULL AND f.payment_id IS NULL THEN crest_private.identified_ancestor177(l) END)
 JOIN crest.financial_events receipt ON receipt.business_id=l.business_id AND (
    (receipt.template='P03' AND receipt.payment_id=f.payment_id AND f.customer_id=l.customer_id) OR
    (receipt.template='P27' AND receipt.opening_cutover_id=original.opening_cutover_id) OR
    (receipt.template='P35' AND receipt.id=d.event_id))
 WHERE l.receipt_tip_event_id IS NULL
   AND NOT EXISTS(SELECT FROM crest.paired_invoice_credit_releases pair
      WHERE (pair.business_id,pair.unapplication_id)=(l.business_id,l.unapplication_id))
   AND bounds.first_cent>=p.first_cent AND bounds.last_cent<=p.last_cent
   AND bounds.last_cent-bounds.first_cent+1=l.original_cents AND held.effective_on>=receipt.effective_on
   AND (held.template IN ('P05','P11') OR held.id=receipt.id)
$sql$;
REVOKE ALL ON FUNCTION crest_private.unused_payment177(crest.customer_fund_lots),
 crest_private.customer_refund_capacity177(crest.customer_fund_lots) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unused_payment177(crest.customer_fund_lots),
 crest_private.customer_refund_capacity177(crest.customer_fund_lots) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := 'crest_commands.read_fictional_excess_return_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$  SELECT lot.id,source.payment_id,source.effective_on AS received_on,gaps.ranges
  FROM crest.customer_fund_lots lot
  JOIN crest.financial_events source ON source.business_id=lot.business_id AND source.id=lot.receipt_event_id
  JOIN crest.funding_partitions partition ON partition.business_id=lot.business_id AND partition.id=lot.parent_partition_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  SELECT lot.id,partition.payment_id,partition.received_on,partition.decision_id,lot.unapplication_id,gaps.ranges
  FROM crest.customer_fund_lots lot
  CROSS JOIN LATERAL crest_private.unused_payment177(lot) partition$edit177$);
  anchor := $edit177$  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer AND lot.unapplication_id IS NULL
   AND source.template='P03' AND source.effective_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY source.effective_on,lot.id LIMIT 181$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer
   AND partition.opening_cutover_id IS NULL AND partition.held_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY partition.received_on,lot.id LIMIT 181$edit177$);
  anchor := $edit177$'availableRanges',available.ranges)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'availableRanges',available.ranges)
    || CASE WHEN available.decision_id IS NOT NULL THEN jsonb_build_object('identifiedInflowId',available.decision_id) ELSE '{}'::jsonb END
    || CASE WHEN available.unapplication_id IS NOT NULL THEN jsonb_build_object('unapplicationId',available.unapplication_id) ELSE '{}'::jsonb END$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_opening_excess_return_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$  SELECT lot.id,lot.opening_cutover_id,lot.opening_item_id,original.external_id AS original_reference,capacity.refundable_remaining,source.effective_on AS received_on,gaps.ranges
  FROM crest.customer_fund_lots lot
  JOIN crest.funding_origins funding ON funding.business_id=lot.business_id AND funding.id=lot.origin_id
  JOIN crest.opening_funds_origins original ON original.business_id=funding.business_id AND original.id=funding.opening_root_id
  JOIN LATERAL crest_private.customer_fund_lot_origin(lot) origin_source ON true
  JOIN crest.financial_events source ON source.business_id=lot.business_id AND source.id=origin_source.event_id
  CROSS JOIN LATERAL (SELECT crest_private.opening_fund_refund_remaining(lot) AS refundable_remaining) capacity
  JOIN crest.funding_partitions partition ON partition.business_id=lot.business_id AND partition.id=lot.parent_partition_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  SELECT lot.id,partition.opening_cutover_id,partition.opening_item_id,original.external_id AS original_reference,
    capacity.refundable_remaining,partition.received_on,gaps.ranges
  FROM crest.customer_fund_lots lot
  JOIN crest.funding_origins funding ON funding.business_id=lot.business_id AND funding.id=lot.origin_id
  JOIN crest.opening_funds_origins original ON original.business_id=funding.business_id AND original.id=funding.opening_root_id
  CROSS JOIN LATERAL crest_private.unused_payment177(lot) partition
  CROSS JOIN LATERAL (SELECT crest_private.opening_fund_refund_remaining(lot) AS refundable_remaining) capacity$edit177$);
  anchor := $edit177$  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer AND lot.unapplication_id IS NULL
   AND source.template='P27' AND source.opening_cutover_id=lot.opening_cutover_id AND capacity.refundable_remaining>0 AND source.effective_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY source.effective_on,lot.id LIMIT 181$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer
   AND partition.opening_cutover_id IS NOT NULL AND capacity.refundable_remaining>0
   AND partition.held_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY partition.received_on,lot.id LIMIT 181$edit177$);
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
  target constant regprocedure := 'crest_commands.record_fictional_excess_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$requested_return IS NULL OR requested_payment IS NULL OR requested_lot IS NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$requested_return IS NULL OR requested_lot IS NULL$edit177$);
  anchor := $edit177$result_schema_version=1,result=receipt$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt$edit177$);
  anchor := $edit177$partition crest.funding_partitions;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$partition record;$edit177$);
  anchor := $edit177$ SELECT * INTO source FROM crest.financial_events WHERE business_id=requested_business AND payment_id=requested_payment AND template='P03';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_ORIGINAL_PAYMENT_REQUIRED';END IF;
 SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_lot
  AND receipt_event_id=source.id AND unapplication_id IS NULL AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 SELECT * INTO STRICT partition FROM crest.funding_partitions WHERE business_id=requested_business AND id=l.parent_partition_id;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_lot AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 SELECT * INTO partition FROM crest_private.unused_payment177(l);
 IF NOT FOUND OR partition.opening_cutover_id IS NOT NULL OR partition.payment_id IS DISTINCT FROM requested_payment
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_ORIGINAL_PAYMENT_REQUIRED';END IF;
 SELECT * INTO STRICT source FROM crest.financial_events WHERE business_id=requested_business AND id=partition.receipt_id;$edit177$);
  anchor := $edit177$IF actual_on<source.effective_on OR$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF actual_on<partition.held_on OR$edit177$);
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
  target constant regprocedure := 'crest_commands.record_fictional_opening_excess_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$partition crest.funding_partitions;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$partition record;$edit177$);
  anchor := $edit177$ SELECT * INTO source FROM crest.financial_events WHERE business_id=requested_business AND opening_cutover_id=requested_cutover AND template='P27';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_ORIGINAL_PAYMENT_REQUIRED';END IF;
 SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_lot
  AND opening_cutover_id=source.opening_cutover_id AND opening_item_id IS NOT NULL AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 SELECT * INTO STRICT partition FROM crest.funding_partitions WHERE business_id=requested_business AND id=l.parent_partition_id;
 IF NOT EXISTS(SELECT FROM crest_private.customer_fund_lot_origin(l) typed WHERE typed.event_id=source.id
  AND typed.first_cent=partition.first_cent AND typed.last_cent=partition.last_cent) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_lot AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 SELECT * INTO partition FROM crest_private.unused_payment177(l);
 IF NOT FOUND OR partition.opening_cutover_id IS DISTINCT FROM requested_cutover
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_ORIGINAL_PAYMENT_REQUIRED';END IF;
 SELECT * INTO STRICT source FROM crest.financial_events WHERE business_id=requested_business AND id=partition.receipt_id;$edit177$);
  anchor := $edit177$IF actual_on<source.effective_on OR$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF actual_on<partition.held_on OR$edit177$);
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
  target constant regprocedure := 'crest_private.verify_fictional_excess_return(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$  OR NOT coalesce(((source.template='P03' AND
   (l.receipt_event_id,origin.payment_id,origin.customer_id,partition.origin_id) IS NOT DISTINCT FROM (source.id,source.payment_id,l.customer_id,origin.id)
   AND l.unapplication_id IS NULL AND partition.last_cent=origin.cents AND l.original_cents=partition.last_cent-partition.first_cent+1)
   OR (source.template='P27' AND source.payment_id IS NULL AND origin.payment_id IS NULL
    AND l.opening_cutover_id=source.opening_cutover_id AND origin.opening_cutover_id=l.opening_cutover_id
    AND partition.origin_id=origin.id AND l.original_cents=partition.last_cent-partition.first_cent+1
    AND EXISTS(SELECT FROM crest_private.customer_fund_lot_origin(l) typed WHERE typed.event_id=source.id
     AND typed.first_cent=partition.first_cent AND typed.last_cent=partition.last_cent)
    AND crest_private.opening_fund_refund_remaining(l)>=0)),false)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$  OR NOT EXISTS(
    SELECT FROM crest_private.unused_payment177(l) typed
    JOIN crest.financial_events held ON (held.business_id,held.id)=(l.business_id,typed.held_id)
    JOIN crest.atomic_finance_groups prior ON (prior.business_id,prior.id)=(held.business_id,held.group_id)
    JOIN crest.atomic_finance_groups later ON (later.business_id,later.id)=(e.business_id,e.group_id)
    WHERE typed.receipt_id=source.id AND typed.held_on<=s.actual_on AND prior.commit_sequence<later.commit_sequence
     AND s.first_cent>=typed.first_cent AND s.last_cent<=typed.last_cent
     AND (source.template<>'P27' OR crest_private.opening_fund_refund_remaining(l)>=0))$edit177$);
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
  target constant regprocedure := 'crest_commands.list_fictional_service_refund_credits(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$l.original_cents-coalesce((SELECT sum((taken.last_cent::numeric-taken.first_cent)+1)$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$least(crest_private.customer_refund_capacity177(l),l.original_cents-coalesce((SELECT sum((taken.last_cent::numeric-taken.first_cent)+1)$edit177$);
  anchor := $edit177$taken.fund_lot_id=l.id),0) AS available$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$taken.fund_lot_id=l.id),0)) AS available$edit177$);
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
  target constant regprocedure := 'crest_private.opening_fund_refund_remaining(crest.customer_fund_lots)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$ SELECT l.opening_refundable_cents::numeric-coalesce((SELECT sum(returned.cents::numeric)
 FROM crest.excess_receipt_returns returned
 JOIN crest.customer_fund_lots descendant ON descendant.business_id=returned.business_id AND descendant.id=returned.fund_lot_id
 WHERE descendant.business_id=l.business_id AND descendant.origin_id=l.origin_id
  AND descendant.parent_partition_id=l.parent_partition_id),0)
 WHERE l.opening_cutover_id IS NOT NULL AND l.opening_item_id IS NOT NULL;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$ SELECT crest_private.customer_refund_capacity177(l) WHERE EXISTS(SELECT FROM crest.funding_origins f
   WHERE (f.business_id,f.id)=(l.business_id,l.origin_id) AND f.opening_root_id IS NOT NULL);$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_service_refund_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$range_end bigint;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$range_end bigint; cap numeric;$edit177$);
  anchor := $edit177$u.last_cent INTO lot,issued,range_start,range_end$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$u.last_cent,crest_private.customer_refund_capacity177(l) INTO lot,issued,range_start,range_end,cap$edit177$);
  anchor := $edit177$spans.next_start-1 AS last_cent$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$least(spans.next_start-1,spans.previous_end+cap) AS last_cent$edit177$);
  anchor := $edit177$spans WHERE spans.previous_end+1<spans.next_start$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$spans WHERE cap>0 AND spans.previous_end+1<spans.next_start$edit177$);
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
  target constant regprocedure := 'crest_commands.record_fictional_service_refund(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF requested_first_cent<u.first_cent$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF coalesce(crest_private.customer_refund_capacity177(l),-1)<requested_last_cent::numeric-requested_first_cent+1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_REFUND_CEILING_EXCEEDED';END IF;
 IF requested_first_cent<u.first_cent$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_tip_return_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$remaining.cents AS remaining$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$least(remaining.cents,capacity.cents) AS remaining$edit177$);
  anchor := $edit177$AND remaining.cents>0$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND remaining.cents>0 AND capacity.cents>0$edit177$);
  anchor := $edit177$CROSS JOIN LATERAL crest_private.tip_generation_posting(tip) event$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CROSS JOIN LATERAL crest_private.tip_generation_posting(tip) event
  CROSS JOIN LATERAL (SELECT crest_private.customer_refund_capacity177(lot) AS cents) capacity$edit177$);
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
  target constant regprocedure := 'crest_commands.record_fictional_tip_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,text,text,jsonb,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF actual_on<original.effective_on OR$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF coalesce(crest_private.customer_refund_capacity177(l),-1)<verified_cents
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_REFUND_CEILING_EXCEEDED';END IF;
 IF actual_on<original.effective_on OR$edit177$);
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
  target constant regprocedure := 'crest_private.verify_fictional_service_refund(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$OR e.event_sequence<>1$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$OR e.event_sequence<>1 OR coalesce(crest_private.customer_refund_capacity177(l),-1)<0$edit177$);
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
  target constant regprocedure := 'crest_private.verify_fictional_tip_return(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$OR e.event_sequence<>1$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$OR e.event_sequence<>1 OR coalesce(crest_private.customer_refund_capacity177(l),-1)<0$edit177$);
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
  target constant regprocedure := 'crest_private.fictional_excess_return_receipt(crest.excess_receipt_returns,crest.financial_events,crest.customer_fund_lots,crest.financial_events,crest.money_movements,crest.money_channel_versions)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$CASE WHEN source.template='P27' THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN source.template='P35' AND l.unapplication_id IS NOT NULL THEN
      jsonb_build_object('schemaVersion',4,'identifiedInflowId',crest_private.identified_ancestor177(l),'unapplicationId',l.unapplication_id)
    WHEN source.template='P35' THEN jsonb_build_object('schemaVersion',3,'identifiedInflowId',l.clearing_decision_id)
    WHEN source.template='P27' THEN$edit177$);
  anchor := $edit177$'cutoverId',l.opening_cutover_id,'itemId',l.opening_item_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'cutoverId',source.opening_cutover_id,'itemId',(SELECT opening_item_id FROM crest_private.unused_payment177(l))$edit177$);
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
  anchor := $edit177$BEGIN IF EXISTS(SELECT FROM crest.unclassified_inflow_returns$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$BEGIN
 IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template='P16')
   OR EXISTS(SELECT FROM crest.clearing_decisions WHERE business_id=$1 AND event_id=$2)
 THEN PERFORM crest_private.verify_clearing177($1,$2);RETURN;END IF;
 IF EXISTS(SELECT FROM crest.unclassified_inflow_returns$edit177$);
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
  target constant regprocedure := 'crest_private.verify_unclassified_resolution_event(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$IF cause='owner_distribution' THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF cause IN ('tax_payable_settlement','debt_principal') THEN
   PERFORM crest_private.verify_clearing177(business,event);
 ELSIF cause='owner_distribution' THEN$edit177$);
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
  target constant regprocedure := 'crest_private.unclassified_resolution_history_v7(uuid,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$'payable_settlement','transfer_dispatch')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'payable_settlement','transfer_dispatch','debt_principal','tax_payable_settlement')$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- A balance is computed from named sources and then independently tied to
-- the ledger, with a separate equation for each account and each direction.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.owner_positions177(tenant uuid, last_on date)
RETURNS TABLE(item_id uuid,kind text,account uuid,cents numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH changes AS (
    SELECT r.item_id,r.event_id,CASE WHEN r.action='classify' THEN r.cents::numeric ELSE -r.cents::numeric END AS used
    FROM crest.unclassified_outflow_resolutions r WHERE r.business_id=tenant
    UNION ALL
    SELECT r.item_id,r.event_id,CASE WHEN r.action='return' THEN r.cents::numeric ELSE -r.cents::numeric END
    FROM crest.unclassified_inflow_returns r WHERE r.business_id=tenant
    UNION ALL
    SELECT d.item_id,d.event_id,CASE WHEN d.action='classify' THEN d.cents::numeric ELSE -d.cents::numeric END
    FROM crest.clearing_decisions d WHERE d.business_id=tenant AND d.kind='inflow'
  ), totals AS (
    SELECT c.item_id,sum(c.used) AS used FROM changes c
    JOIN crest.financial_events e ON e.business_id=tenant AND e.id=c.event_id
    WHERE e.effective_on<=last_on GROUP BY c.item_id
  )
  SELECT i.id,i.kind,m.account_id,i.cents::numeric-coalesce(t.used,0)
  FROM crest.unclassified_money_items i
  JOIN crest.financial_events e ON (e.business_id,e.id)=(i.business_id,i.event_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(i.business_id,i.clearing_mapping_id)
  LEFT JOIN totals t ON t.item_id=i.id
  WHERE i.business_id=tenant AND e.effective_on<=last_on
$sql$;

CREATE FUNCTION crest_private.owner_suspense177(tenant uuid, last_on date)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
DECLARE result jsonb;
BEGIN
  WITH positions AS MATERIALIZED (
    SELECT * FROM crest_private.owner_positions177(tenant,last_on)
  ), totals AS (
    SELECT p.account,p.kind,sum(p.cents) AS cents FROM positions p GROUP BY p.account,p.kind
  ), ledger AS (
    SELECT a.id AS account, CASE a.control_kind WHEN 'suspense_outflow' THEN 'outflow' ELSE 'inflow' END AS kind,
      sum(CASE a.control_kind WHEN 'suspense_outflow' THEN l.debit_cents::numeric-l.credit_cents
               ELSE l.credit_cents::numeric-l.debit_cents END) AS cents
    FROM crest.accounts a JOIN crest.journal_lines l ON (l.business_id,l.account_id)=(a.business_id,a.id)
    JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
    JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
    WHERE a.business_id=tenant AND a.control_kind IN ('suspense_outflow','unidentified_inflow') AND e.effective_on<=last_on
    GROUP BY a.id,a.control_kind
  )
  SELECT jsonb_build_object(
    'unresolvedOutflowCount',(count(*) FILTER (WHERE kind='outflow' AND cents>0))::text,
    'unresolvedOutflowCents',coalesce(sum(cents) FILTER (WHERE kind='outflow'),0)::text,
    'unresolvedInflowCount',(count(*) FILTER (WHERE kind='inflow' AND cents>0))::text,
    'unresolvedInflowCents',coalesce(sum(cents) FILTER (WHERE kind='inflow'),0)::text
  ) INTO result FROM positions
  HAVING NOT coalesce(bool_or(cents<0),false) AND NOT EXISTS (
    SELECT FROM totals t FULL JOIN ledger l USING(account,kind) WHERE t.cents IS DISTINCT FROM l.cents);
  IF result IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_SUSPENSE_CONTROL_FAILED'; END IF;
  RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.owner_positions177(uuid,date),crest_private.owner_suspense177(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_positions177(uuid,date),crest_private.owner_suspense177(uuid,date)
  TO crest_finance_account_owner;
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_report177(tenant uuid,last_on date) RETURNS void
LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
BEGIN
  IF EXISTS (
    WITH changes AS (
      SELECT 'debt' AS kind,d.source_id,d.account_id,d.cents FROM crest_private.clearing_debt177(tenant) d
      JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,d.event_id) WHERE e.effective_on<=last_on
      UNION ALL
      SELECT 'other_receivable',x.source_id,x.account_id,x.cents
      FROM crest_private.clearing_changes177(tenant,last_on,'supplier_refund_claim') x
      JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,x.event_id) WHERE e.effective_on<=last_on
    ), schedules AS (
      SELECT kind,source_id,account_id,sum(cents) AS balance FROM changes GROUP BY kind,source_id,account_id
    ), expected AS (
      SELECT kind,account_id,sum(balance) AS balance,min(balance) AS least_remaining FROM schedules GROUP BY kind,account_id
    ), actual AS (
      SELECT a.control_kind AS kind,l.account_id,
        sum(CASE WHEN a.control_kind='debt' THEN l.credit_cents::numeric-l.debit_cents
          ELSE l.debit_cents::numeric-l.credit_cents END) AS balance
      FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
      JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
      JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
      WHERE l.business_id=tenant AND e.effective_on<=last_on AND a.control_kind IN ('debt','other_receivable')
      GROUP BY a.control_kind,l.account_id
    )
    SELECT FROM expected p FULL JOIN actual a USING(kind,account_id)
    WHERE p.balance IS DISTINCT FROM a.balance OR p.least_remaining<0
  ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CLEARING_CONTROL_FAILED'; END IF;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_report177(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_report177(uuid,date) TO crest_finance_account_owner;
RESET ROLE;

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
  anchor := $edit177$(e.template='P33' AND e.template_version=1 AND EXISTS$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(e.template IN ('P16','P35') AND e.template_version=1 AND EXISTS(
      SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.event_id)=(e.business_id,e.id)
        AND ((d.kind='inflow' AND e.template='P35' AND d.item_id=e.unclassified_money_item_id)
          OR (d.kind='claim' AND e.template='P16'))))
    OR (e.template='P35' AND e.template_version=1 AND EXISTS(
      SELECT FROM crest.unclassified_money_items i WHERE (i.business_id,i.id,i.kind)=(e.business_id,e.unclassified_money_item_id,'inflow')
        AND (i.event_id=e.id OR EXISTS(SELECT FROM crest.unclassified_inflow_returns x
             WHERE (x.business_id,x.item_id,x.event_id)=(e.business_id,i.id,e.id)))))
    OR (e.template='P33' AND e.template_version=1 AND EXISTS$edit177$);
  anchor := $edit177$suspense:=jsonb_build_object('unresolvedOutflowCount',unresolved_count::text,'unresolvedOutflowCents',unresolved_cents::text);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$suspense:=crest_private.owner_suspense177(requested_business,through_on);
 IF (suspense->>'unresolvedOutflowCount',suspense->>'unresolvedOutflowCents')
   IS DISTINCT FROM (unresolved_count::text,unresolved_cents::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_SUSPENSE_CONTROL_FAILED';END IF;$edit177$);
  anchor := $edit177$'P33','P34','P27'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'P33','P34','P35','P27'$edit177$);
  anchor := $edit177$jsonb_build_array('P14','P15','P17'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$jsonb_build_array('P14','P15','P16','P17'$edit177$);
  anchor := $edit177$'payable_settlement','transfer_dispatch')$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'payable_settlement','transfer_dispatch','debt_principal','tax_payable_settlement')$edit177$);
  anchor := $edit177$AND ((a.fund_application_id IS NOT NULL$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$AND ((a.clearing_decision_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.id,d.event_id)=(a.business_id,a.clearing_decision_id,applied.id)))
      OR (a.fund_application_id IS NOT NULL$edit177$);
  anchor := $edit177$(e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$((l.clearing_decision_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.id,d.event_id)=(l.business_id,l.clearing_decision_id,e.id)))
      OR e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id$edit177$);
  anchor := $edit177$SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$SELECT m.account_id,sum(CASE d.action WHEN 'classify' THEN -d.cents::numeric ELSE d.cents::numeric END) AS cents
    FROM crest.clearing_decisions d JOIN crest.tax_payable_mapping_versions m
      ON (m.business_id,m.id)=(d.business_id,d.jurisdiction_mapping_id)
    WHERE d.business_id=requested_business AND d.cause='tax_payable_settlement' AND d.effective_on<=through_on GROUP BY m.account_id
    UNION ALL
    SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents$edit177$);
  anchor := $edit177$PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);
 PERFORM crest_private.clearing_report177(requested_business,through_on);$edit177$);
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
  anchor := $edit177$CASE WHEN event.template='P33' THEN 'unclassified_outflow'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN line.clearing_decision_id IS NOT NULL THEN 'clearing_decision'
        WHEN bank_ret.id IS NOT NULL THEN 'unclassified_inflow_return'
        WHEN event.template='P35' THEN 'unclassified_inflow' WHEN event.template='P33' THEN 'unclassified_outflow'$edit177$);
  anchor := $edit177$'id',coalesce(event.unclassified_money_item_id,resolution.id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'id',coalesce(line.clearing_decision_id,bank_ret.id,event.unclassified_money_item_id,resolution.id$edit177$);
  anchor := $edit177$LEFT JOIN crest.unclassified_outflow_resolutions resolution ON$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$LEFT JOIN crest.unclassified_inflow_returns bank_ret
    ON (bank_ret.business_id,bank_ret.event_id)=(event.business_id,event.id)
  LEFT JOIN crest.unclassified_outflow_resolutions resolution ON$edit177$);
  anchor := $edit177$('unclassified_outflow',coalesce(event.unclassified_money_item_id,resolution.item_id,capital_origin.item_id))$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$('unclassified_outflow',CASE WHEN event.template<>'P35' THEN coalesce(event.unclassified_money_item_id,resolution.item_id,capital_origin.item_id) END),
    ('unclassified_inflow',CASE WHEN event.template='P35' THEN event.unclassified_money_item_id END),
    ('unclassified_inflow_return',bank_ret.id),('clearing_decision',line.clearing_decision_id)$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

-- Derive control-account activity from typed sources, independently of
-- journal amounts. Event, purpose, account and signed cents must all match.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_balances177(tenant uuid,as_of date)
RETURNS TABLE(event_id uuid,account_id uuid,purpose text,cents numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT r.event_id,m.account_id,'unclassified_capital_target',
    CASE r.action WHEN 'classify' THEN r.cents::numeric ELSE -r.cents::numeric END
  FROM crest.unclassified_capital_resolutions c
  JOIN crest.unclassified_outflow_resolutions r ON (r.business_id,r.id)=(c.business_id,c.id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(c.business_id,c.mapping_id)
  WHERE c.business_id=tenant AND e.effective_on<=as_of
  UNION ALL
  SELECT r.event_id,m.account_id,'capital_recognition_control',
    CASE r.action WHEN 'post' THEN -r.cents::numeric ELSE r.cents::numeric END
  FROM crest.capital_recognition_events r
  JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(r.business_id,r.control_mapping_id)
  WHERE r.business_id=tenant AND e.effective_on<=as_of
  UNION ALL
  SELECT r.event_id,m.account_id,'unclassified_transfer_target',
    CASE r.action WHEN 'classify' THEN r.cents::numeric ELSE -r.cents::numeric END
  FROM crest.unclassified_transfer_dispatch_resolutions x
  JOIN crest.unclassified_outflow_resolutions r ON (r.business_id,r.id)=(x.business_id,x.id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(r.business_id,x.transit_mapping_id)
  WHERE x.business_id=tenant AND e.effective_on<=as_of
  UNION ALL
  SELECT d.event_id,m.account_id,CASE WHEN d.kind='claim' THEN 'clearing_holding' ELSE 'clearing_target' END,
    CASE WHEN (d.kind='inflow')=(d.action='classify') THEN -d.cents::numeric ELSE d.cents::numeric END
  FROM crest.clearing_decisions d
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,
    CASE WHEN d.kind='claim' THEN d.holding_mapping_id ELSE d.target_mapping_id END)
  WHERE d.business_id=tenant AND d.effective_on<=as_of
    AND (d.kind='claim' OR d.cause IN ('borrowing','debt_principal','transfer_arrival','supplier_refund_claim'))
$sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_balances177(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_balances177(uuid,date) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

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
  anchor := $edit177$crest_private.owner_actual_return_report_context($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.unclassified_report_context176($edit177$);
  anchor := $edit177$(e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$((l.clearing_decision_id IS NOT NULL AND EXISTS(
         SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.id,d.event_id)=(l.business_id,l.clearing_decision_id,e.id)))
       OR e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id$edit177$);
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
  anchor := $edit177$crest_private.owner_actual_return_report_context($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.unclassified_report_context176($edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_reconciliation_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.owner_actual_return_report_context($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.unclassified_report_context176($edit177$);
  anchor := $edit177$WHEN 'P15' THEN 'Supplier payment' ELSE 'Recorded bank movement'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHEN 'P15' THEN 'Supplier payment'
      WHEN 'P33' THEN 'Unclassified withdrawal' WHEN 'P34' THEN 'Bank correction'
      WHEN 'P35' THEN 'Deposit or bank adjustment' ELSE 'Recorded bank movement'$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_statement_match_review_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.owner_actual_return_report_context($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.unclassified_report_context176($edit177$);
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
  target constant regprocedure := 'crest_commands.review_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.owner_actual_return_report_context($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.unclassified_report_context176($edit177$);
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
  target constant regprocedure := 'crest_private.statement_plan_v3(uuid,uuid,bigint,uuid,jsonb,jsonb,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.owner_actual_return_report_context($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.unclassified_report_context176($edit177$);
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
  target constant regprocedure := 'crest_private.initial_statement_plan_v2(uuid,uuid,bigint,jsonb,jsonb,text)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$crest_private.owner_actual_return_report_context($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.unclassified_report_context176($edit177$);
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
  anchor := $edit177$crest_private.owner_actual_return_report_context($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_private.unclassified_report_context176($edit177$);
  anchor := $edit177$'crest.period-close-balance-control-inventory.v3'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.period-close-balance-control-inventory.v4'$edit177$);
  anchor := $edit177$WITH owner_activity AS MATERIALIZED ($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WITH classified AS MATERIALIZED(
    SELECT * FROM crest_private.clearing_balances177(business,as_of)
   ),classified_totals AS (
    SELECT account_id,sum(cents) AS cents,count(*) AS n FROM classified GROUP BY account_id
   ),owner_activity AS MATERIALIZED ($edit177$);
  anchor := $edit177$(l.purpose='transfer_transit' AND EXISTS$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$EXISTS(SELECT FROM classified x
      WHERE (x.event_id,x.account_id,x.purpose,x.cents)=(e.id,l.account_id,l.purpose,l.debit_cents::numeric-l.credit_cents)) OR
    (l.purpose='transfer_transit' AND EXISTS$edit177$);
  anchor := $edit177$'fixed_asset','accumulated_depreciation','prepaid','debt','due_owner'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'fixed_asset','accumulated_depreciation','prepaid','debt','due_owner','other_receivable'$edit177$);
  anchor := $edit177$coalesce(t.n,0) AS transfer_count,$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce(t.n,0) AS transfer_count,coalesce(cl.cents,0) AS classified_cents,coalesce(cl.n,0) AS classified_count,$edit177$);
  anchor := $edit177$LEFT JOIN transfers t ON t.account_id=a.id$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$LEFT JOIN transfers t ON t.account_id=a.id LEFT JOIN classified_totals cl ON cl.account_id=a.id$edit177$);
  anchor := $edit177$'transferLegCount',x.transfer_count::text,$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'transferLegCount',x.transfer_count::text,'classifiedCents',x.classified_cents::text,'classificationCount',x.classified_count::text,$edit177$);
  anchor := $edit177$x.transfer_cents+x.owner_cents)::text$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$x.transfer_cents+x.owner_cents+x.classified_cents)::text$edit177$);
  anchor := $edit177$x.transfer_cents+x.owner_cents THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$x.transfer_cents+x.owner_cents+x.classified_cents THEN$edit177$);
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
  target constant regprocedure := 'crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$rows jsonb;body jsonb;$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$rows jsonb;body jsonb;items jsonb;$edit177$);
  anchor := $edit177$body:=jsonb_build_object('profile','crest.period-close-suspense-inventory.v1'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$PERFORM crest_private.owner_suspense177(business,period.through_on);
 SELECT coalesce(jsonb_agg(jsonb_build_object('itemId',item_id,'accountId',account,'kind',kind,'remainingCents',cents::text)
   ORDER BY item_id),'[]'::jsonb) INTO items FROM crest_private.owner_positions177(business,period.through_on) WHERE cents>0;
 body:=jsonb_build_object('profile','crest.period-close-suspense-inventory.v2','openItems',items$edit177$);
  anchor := $edit177$'typedResolutionSupported',false$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'typedResolutionSupported',true$edit177$);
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
  anchor := $edit177$crest_commands.read_fictional_trial_balance_v15($edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$crest_commands.read_fictional_trial_balance_v16($edit177$);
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
  target constant regprocedure := 'crest_private.period_closing_receipt(uuid,uuid)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$saved.report_original->>'schemaVersion' IS DISTINCT FROM '15'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(CASE body#>>'{components,suspense,profile}'
       WHEN 'crest.period-close-suspense-inventory.v1' THEN saved.report_original->'schemaVersion' IS DISTINCT FROM '15'::jsonb
       WHEN 'crest.period-close-suspense-inventory.v2' THEN saved.report_original->'schemaVersion' IS DISTINCT FROM '16'::jsonb
         OR body#>'{components,suspense,typedResolutionSupported}' IS DISTINCT FROM 'true'::jsonb
         OR saved.report_original#>'{controls,unclassifiedSourcesTie}' IS DISTINCT FROM 'true'::jsonb
         OR saved.report_original#>'{controls,capitalRecognitionSourcesTie}' IS DISTINCT FROM 'true'::jsonb
         OR (body->'components')#>'{suspense,openItems}' IS DISTINCT FROM '[]'::jsonb
    OR saved.report_original->'suspense' IS DISTINCT FROM jsonb_build_object('unresolvedOutflowCount','0','unresolvedOutflowCents','0',
       'unresolvedInflowCount','0','unresolvedInflowCents','0')
    OR EXISTS(SELECT FROM jsonb_array_elements((body->'components')#>'{suspense,rows}')s WHERE s->>'netDebitCents' IS DISTINCT FROM '0')
       ELSE true END)$edit177$);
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
  target constant regprocedure := 'crest_private.period_close_plan_report_v168(jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$original->'schemaVersion' IS DISTINCT FROM '15'::jsonb$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$coalesce(original->'schemaVersion','null') NOT IN ('15'::jsonb,'16'::jsonb)$edit177$);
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
  target constant regprocedure := 'crest_private.period_close_source_policy_v168(jsonb,jsonb)'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  anchor := $edit177$report->>'schemaVersion' IS DISTINCT FROM '15'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$(CASE WHEN c#>>'{suspense,profile}'='crest.period-close-suspense-inventory.v2' THEN
      report->'schemaVersion' IS DISTINCT FROM '16'::jsonb OR c#>>'{balances,profile}' IS DISTINCT FROM 'crest.period-close-balance-control-inventory.v4'
      OR c#>'{suspense,typedResolutionSupported}' IS DISTINCT FROM 'true'::jsonb
      OR report#>'{controls,unclassifiedSourcesTie}' IS DISTINCT FROM 'true'::jsonb
      OR report#>'{controls,capitalRecognitionSourcesTie}' IS DISTINCT FROM 'true'::jsonb
    ELSE report->>'schemaVersion' IS DISTINCT FROM '15' END)$edit177$);
  anchor := $edit177$IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{suspense,rows}')s WHERE jsonb_array_length(s->'lines')>0) THEN$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$IF (CASE WHEN c#>>'{suspense,profile}'='crest.period-close-suspense-inventory.v2' THEN
    c#>'{suspense,openItems}' IS DISTINCT FROM '[]'::jsonb
    OR report->'suspense' IS DISTINCT FROM jsonb_build_object('unresolvedOutflowCount','0','unresolvedOutflowCents','0',
       'unresolvedInflowCount','0','unresolvedInflowCents','0')
    OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{suspense,rows}')s WHERE s->>'netDebitCents' IS DISTINCT FROM '0')
  ELSE EXISTS(SELECT FROM jsonb_array_elements(c#>'{suspense,rows}')s WHERE jsonb_array_length(s->'lines')>0) END) THEN$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
RESET ROLE;
SET LOCAL ROLE crest_auth_reader;
CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_outflow_runtime_history()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog, pg_temp SET row_security=on AS $roster$
  SELECT coalesce(jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version),'[]'::jsonb)
  FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 178) migrations
$roster$;
CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_report_history176()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog, pg_temp SET row_security=on AS $history_guard$
DECLARE history jsonb := crest_commands.read_unclassified_outflow_runtime_history();
BEGIN
  IF history IS DISTINCT FROM $registered$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"},{"version":"20270601185600","name":"owner_operations"}]$registered$::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_REPORT_VERSION_REQUIRED'; END IF;
  RETURN history;
END $history_guard$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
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
  anchor := $edit177$WHEN 'crest.journal_lines' THEN fields||ARRAY['unclassified_money_item_id']$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$WHEN 'crest.journal_lines' THEN fields||ARRAY['unclassified_money_item_id','clearing_decision_id']
 WHEN 'crest.customer_fund_lots' THEN fields||ARRAY['clearing_decision_id']
 WHEN 'crest.fund_lot_range_consumptions' THEN fields||ARRAY['clearing_decision_id']
 WHEN 'crest.owner_contribution_lots' THEN fields||ARRAY['clearing_decision_id']
 WHEN 'crest.owner_contribution_movements' THEN fields||ARRAY['clearing_decision_id']
 WHEN 'crest.allocation_unapplications' THEN fields||ARRAY['fund_application_id']$edit177$);
  anchor := $edit177$UNION ALL SELECT * FROM(VALUES$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$UNION ALL SELECT * FROM(VALUES
 ('crest.unclassified_inflow_returns',ARRAY['id','business_id','item_id','funding_origin_id','action','cents','effective_on','ranges','event_id','money_movement_id','evidence_id','channel_version_id','clearing_mapping_id','reverses_id','original_source_sha256','revision','unidentified_after','operation_id','created_by','created_at','source_version','source_sha256','request','review_context'],'business_id'),
 ('crest.clearing_decisions',ARRAY['id','business_id','event_id','operation_id','created_by','created_at','kind','action','cause','item_id','target_id','cents','effective_on','holding_mapping_id','target_mapping_id','jurisdiction_mapping_id','reverses_id','revision','ranges','lot_ranges','review','request','source_sha256'],'business_id'),$edit177$);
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
  anchor := $edit177$'crest.business.rows/unclassified-v1'$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$'crest.business.rows/owner-v28'$edit177$);
  anchor := $edit177$d.source_name=ANY(ARRAY[$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$d.source_name=ANY(ARRAY['crest.journal_lines','crest.customer_fund_lots','crest.fund_lot_range_consumptions','crest.owner_contribution_lots','crest.owner_contribution_movements','crest.allocation_unapplications','crest.unclassified_inflow_returns','crest.clearing_decisions',$edit177$);
  anchor := $edit177$CASE WHEN requested_source='crest.accounting_period_closes' THEN 33554432$edit177$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,$edit177$CASE WHEN requested_source IN ('crest.accounting_period_closes','crest.unclassified_inflow_returns','crest.clearing_decisions') THEN 33554432$edit177$);
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;

RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $export177$
DECLARE d record; relation regclass; fields_sql text;
BEGIN
  IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>232
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_SOURCE_SCHEMA_REQUIRED'; END IF;
  FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified()
    WHERE source_name IN ('crest.journal_lines','crest.customer_fund_lots','crest.fund_lot_range_consumptions','crest.owner_contribution_lots','crest.owner_contribution_movements','crest.allocation_unapplications','crest.unclassified_inflow_returns','crest.clearing_decisions')
  LOOP
    relation:=to_regclass(d.source_name);
    IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r'
       AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
      OR d.fields IS DISTINCT FROM (SELECT array_agg(a.attname::text ORDER BY a.attnum)
          FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
    THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_SOURCE_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
    SELECT string_agg(format('%I',field),',') INTO fields_sql FROM unnest(d.fields) field;
    EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',fields_sql,relation);
    IF d.source_name IN ('crest.unclassified_inflow_returns','crest.clearing_decisions') THEN
      EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation);
      EXECUTE format($policy$CREATE POLICY owner_export_scope ON %s FOR SELECT TO crest_business_source_owner
        USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid)$policy$,relation);
    END IF;
  END LOOP;
END $export177$;
RESET ROLE;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs DROP CONSTRAINT export_jobs_profile_schema_check;
ALTER TABLE crest_private.export_jobs ADD CONSTRAINT export_jobs_profile_schema_check CHECK((profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR(profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177)));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_source_schema_version_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_request_text_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(octet_length(request_text) BETWEEN 1 AND (CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177) THEN 33554432 ELSE 1048576 END));
CREATE OR REPLACE FUNCTION crest_private.source_export_snapshot_plan(original text,j crest_private.export_jobs) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp AS $$
DECLARE maximum_bytes integer:=CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177) THEN 33554432 ELSE 1048576 END;r jsonb;p jsonb;f jsonb;names text[]:=ARRAY[]::text[];ids text[]:=ARRAY[]::text[];previous_name text;name text;n bigint:=0;position integer:=0;stamp timestamptz;plan_text text;
BEGIN
 IF original IS NULL OR octet_length(original) NOT BETWEEN 1 AND maximum_bytes OR NOT(original IS JSON OBJECT WITH UNIQUE KEYS) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 r:=original::jsonb;p:=r->'plan';plan_text:=(original::json->'plan')::text;
 IF NOT crest_private.export_json_object(r,ARRAY['plan','planSha256'])
 OR jsonb_typeof(r->'planSha256') IS DISTINCT FROM 'string' OR r->>'planSha256' IS DISTINCT FROM encode(sha256(convert_to(plan_text,'UTF8')),'hex')
 OR NOT crest_private.export_json_object(p,ARRAY['formatVersion','claim','generationId','observedAt','appReleaseId','sourceSchemaVersion','manifestSha256','parts','totalBytes','referenceClosureComplete','completePortableExport','completeBackup']||CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177) THEN ARRAY['originals'] ELSE ARRAY[]::text[] END)
 OR p->'formatVersion' IS DISTINCT FROM '1'::jsonb OR NOT crest_private.source_export_claim_matches(p->'claim',j) OR NOT crest_private.export_json_uuid(p->'generationId')
 OR p->'appReleaseId' IS DISTINCT FROM to_jsonb(j.app_release_id) OR p->'sourceSchemaVersion' IS DISTINCT FROM to_jsonb(j.source_schema_version)
 OR p->'referenceClosureComplete' IS DISTINCT FROM 'false'::jsonb OR p->'completePortableExport' IS DISTINCT FROM 'false'::jsonb OR p->'completeBackup' IS DISTINCT FROM 'false'::jsonb
 OR jsonb_typeof(p->'manifestSha256') IS DISTINCT FROM 'string' OR coalesce(p->>'manifestSha256','')!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(p->'observedAt') IS DISTINCT FROM 'string' OR coalesce(p->>'observedAt','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,6})?\+00:00$'
 OR jsonb_typeof(p->'parts') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'totalBytes') IS DISTINCT FROM 'number' OR coalesce(p->>'totalBytes','')!~'^[1-9][0-9]{0,7}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF jsonb_array_length(p->'parts') NOT BETWEEN 2 AND 1024 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 stamp:=(p->>'observedAt')::timestamptz;
 IF NOT isfinite(stamp) OR stamp>clock_timestamp() OR NOT EXISTS(SELECT 1 FROM crest_private.export_job_attempts a WHERE a.business_id=j.business_id AND a.export_job_id=j.id AND a.id=j.lease_id AND a.leased_at<=stamp) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(p->'parts') LOOP
  position:=position+1;
  IF NOT crest_private.export_json_object(f,ARRAY['partId','fileName','contentType','bytes','sha256']) OR NOT crest_private.export_json_uuid(f->'partId')
  OR jsonb_typeof(f->'fileName') IS DISTINCT FROM 'string' OR coalesce(f->>'fileName','')!~'^[a-z][a-z0-9_]{0,79}\.(csv|json|txt)$'
  OR jsonb_typeof(f->'bytes') IS DISTINCT FROM 'number' OR coalesce(f->>'bytes','')!~'^[1-9][0-9]{0,6}$' OR (f->>'bytes')::bigint>8388608
  OR jsonb_typeof(f->'sha256') IS DISTINCT FROM 'string' OR coalesce(f->>'sha256','')!~'^[a-f0-9]{64}$'
  OR f->'contentType' IS DISTINCT FROM to_jsonb(CASE WHEN right(f->>'fileName',4)='.csv' THEN 'text/csv; charset=utf-8' WHEN right(f->>'fileName',5)='.json' THEN 'application/json' ELSE 'text/plain; charset=utf-8' END)
  OR f->>'fileName'=ANY(names) OR f->>'partId'=ANY(ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  name:=f->>'fileName';
  IF position=jsonb_array_length(p->'parts') THEN
   IF name<>'source_manifest.json' OR f->'sha256' IS DISTINCT FROM p->'manifestSha256' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  ELSIF name='source_manifest.json' OR previous_name IS NOT NULL AND name COLLATE "C"<=previous_name COLLATE "C" THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
  END IF;
  previous_name:=name;names:=array_append(names,name);ids:=array_append(ids,f->>'partId');n:=n+(f->>'bytes')::bigint;
 END LOOP;
 IF n<>(p->>'totalBytes')::bigint OR n>67108864 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177) AND crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_ORIGINAL_INDEX_REQUIRED';END IF;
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
 IF o.command_type='export.request' AND r->'job'->>'profile'='crest.current-business-source-bundle.v1' AND r->'job'->'source_schema_version' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb,'145'::jsonb,'146'::jsonb,'147'::jsonb,'148'::jsonb,'149'::jsonb,'170'::jsonb,'173'::jsonb,'175'::jsonb,'176'::jsonb,'177'::jsonb) THEN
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
 AND ((v->'reference'->>'profile'='crest.business-source-journal-bundle.v1' AND v->'reference'->'sourceSchemaVersion'='43'::jsonb) OR (v->'reference'->>'profile'='crest.current-business-source-bundle.v1' AND v->'reference'->'sourceSchemaVersion' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb,'145'::jsonb,'146'::jsonb,'147'::jsonb,'148'::jsonb,'149'::jsonb,'170'::jsonb,'173'::jsonb,'175'::jsonb,'176'::jsonb,'177'::jsonb))),false);
END $$;
CREATE FUNCTION crest_commands.request_current_source_export_v20_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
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
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',177)::text,'UTF8')),'hex');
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
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,177,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','177'::jsonb),'job',after_state,'auditEventId',event);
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
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v20_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v20_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
ALTER FUNCTION crest_commands.request_current_source_export_v20_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) OWNER TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_source_export_original(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_job uuid,requested_generation uuid,requested_kind text,requested_attachment uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;original jsonb;original_index jsonb;matches jsonb;
BEGIN
 IF requested_attachment IS NULL OR requested_kind IS NULL OR requested_kind NOT IN('expense_receipt','supplier_document','condition_photo') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_ORIGINAL_FILE_REQUIRED';END IF;
 context:=crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF context->'header'->>'profile' IS DISTINCT FROM 'crest.current-business-source-bundle.v1'
 OR (context->'header'->>'sourceSchemaVersion')::integer NOT IN(136,137,138,140,141,142,143,144,145,146,147,148,149,170,173,175,176,177)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT request_text::jsonb->'plan'->'originals' INTO original_index FROM crest_private.export_job_snapshots WHERE business_id=requested_business AND export_job_id=requested_job AND generation_id=requested_generation;
 IF NOT FOUND OR original_index->>'profile' IS DISTINCT FROM 'crest.source-export-original-index.v1' OR jsonb_typeof(original_index->'files') IS DISTINCT FROM 'array'
 OR coalesce(original_index->>'inventorySha256','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT coalesce(jsonb_agg(value),'[]'::jsonb) INTO matches FROM jsonb_array_elements(original_index->'files') WHERE value->>'kind'=requested_kind AND value->>'attachmentId'=requested_attachment::text;
 IF jsonb_array_length(matches)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_OUTSIDE_SNAPSHOT';END IF;
 IF (context->'header'->>'sourceSchemaVersion')::integer IN(142,143,144,145,146,147,148,149,170,173,175,176,177) THEN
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
 WHERE i.business_id=business AND i.object_key=object_path AND j.profile='crest.current-business-source-bundle.v1' AND j.source_schema_version IN(173,175,176,177);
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
DECLARE history jsonb;known jsonb:='[[["20261021031357","database_boundary"],["20261021032954","identity_foundation"],["20261021113648","session_foundation"],["20261021144015","live_provider_session"],["20261021172958","local_session_revocation"],["20261021180111","session_issuance"],["20261021183931","locked_session_refresh"],["20261021215031","login_admission"],["20261021222140","browser_session_state"],["20261021232210","session_request_admission"],["20261022061000","tenant_read_boundary"],["20261022174500","mutation_recovery_fence"],["20261022183000","operation_audit_storage"],["20261022194000","operation_lookup_integrity"],["20261022204800","business_name_command"],["20261022221500","business_settings_context"],["20261022235000","provider_cleanup_references"],["20261023002000","provider_session_inventory"],["20261023021500","provider_reconciliation_evidence"],["20261023035000","provider_login_attempts"],["20261023043000","provider_login_targets"],["20261023050000","login_attempt_fences"],["20261023054500","provider_cleanup_requests"],["20261023063000","provider_cleanup_executor"],["20261023083000","provider_reconciliation_review"],["20261023110000","provider_evidence_snapshot"],["20261023143000","provider_reference_snapshot"],["20261024062000","business_configuration_export"],["20261024070000","business_history_export"],["20261024090000","business_identity_export"],["20261024111000","session_metadata_export"],["20261025020000","customer_directory"],["20261025030000","customer_check_roundtrip"],["20261025040000","customer_addresses"],["20261025060000","vehicle_directory"],["20261025080000","vehicle_associations"],["20261025100000","lead_intake"],["20261025120000","lead_state_events"],["20261025140000","lead_vehicles"],["20261025160000","lead_addresses"],["20261025180000","lead_conversion"],["20261026010000","original_operation_resolution"],["20261027010000","source_export_journal"],["20261028010000","service_catalog"],["20261028020000","quote_drafts"],["20261028030000","quote_review"],["20261028040000","appointment_proposals"],["20261028050000","quote_acceptance"],["20261029050000","owner_expenses"],["20261030160000","confirmed_bookings"],["20261102180000","booking_conflict_review"],["20261103180000","quote_amendment_preparation"],["20261104180000","quote_amendment_acceptance"],["20261105180000","field_workspace"],["20261109180000","work_completion_context"],["20261110180000","job_mileage_trips"],["20261111180000","support_trip_readers"],["20261112180000","unfulfilled_cancellation_context"],["20261113180000","job_work_time"],["20261114180000","job_work_boundary_correction"],["20261115180000","job_work_start_correction"],["20261116180000","job_work_end_correction"],["20261117180000","mobile_trip_departure_correction"],["20261118180000","review_message_outcomes"],["20261119180000","review_message_history"],["20261120180000","maintenance_follow_up"],["20261121180000","dropoff_custody"],["20261122180000","dropoff_policy_revision"],["20261123180000","pickup_custody"],["20261124180000","pickup_return_workflow"],["20261125180000","finance_account_configuration"],["20261126180000","finance_tax_profiles"],["20261127180000","finance_expense_category_mappings"],["20261128180000","finance_money_channels"],["20261129180000","finance_invoice_preparation"],["20261130180000","finance_invoice_drafts"],["20261201180000","finance_invoice_issue"],["20261202180000","finance_direct_receipts"],["20261203180000","finance_same_day_expenses"],["20261204180000","finance_posted_reports"],["20261205180000","finance_allocation_unapplication"],["20261206180000","finance_customer_fund_application"],["20261207180000","finance_held_tip"],["20261208180000","finance_invoice_credit"],["20261209180000","finance_paired_invoice_credit"],["20261210180000","fictional_service_refund"],["20261211180000","fictional_google_calendar"],["20261212180000","fictional_receivable_aging"],["20261213180000","posted_finance_owner_download"],["20261214180000","fictional_customer_funds"],["20261215180000","fictional_excess_receipts"],["20261216180000","fictional_apply_receipt_funds"],["20261217180000","fictional_excess_return"],["20261218180000","fictional_tip_return"],["20261219180000","fictional_collection_failure"],["20261220180000","fictional_refund_transfer"],["20261221180000","fictional_direct_receipt_tip"],["20261222180000","fictional_refund_transfer_withheld_fee"],["20261223180000","fictional_collection_failure_held_recredit"],["20261224180000","fictional_collection_failure_grouped_recredit"],["20261225180000","fictional_collection_failure_restored_tip"],["20261226180000","fictional_opening_worksheet"],["20261227180000","fictional_statement_staging"],["20261228180000","fictional_recorded_income_statement"],["20261229180000","fictional_opening_receivables_schedule"],["20261230180000","fictional_statement_match_review"],["20261231180000","fictional_statement_match_drafts"],["20270101180000","fictional_supplier_bill_drafts"],["20270102180000","fictional_supplier_payables"],["20270103180000","legacy_contact_saved_matches"],["20270104180000","legacy_contact_import_batches"],["20270105180000","legacy_contact_effect_review"],["20270106180000","legacy_contact_target_review"],["20270107180000","legacy_contact_decisions"],["20270108180000","legacy_contact_approvals"],["20270109180000","legacy_contact_background_application"],["20270110180000","legacy_contact_application_download"],["20270111180000","lead_follow_up_queue"],["20270112180000","lead_match_review"],["20270113180000","record_job_history"],["20270114180000","customer_profile"],["20270115180000","invoice_outstanding"],["20270116180000","finance_mapping_recording_history"],["20270117180000","finance_history_recording"],["20270118180000","google_calendar_shared_admission"],["20270119180000","google_calendar_disconnect_runtime"],["20270120180000","google_calendar_unsent_restart"],["20270121180000","google_calendar_initial_identity"],["20270122180000","google_calendar_verified_reconnect"],["20270123180000","google_calendar_reconnect_result"],["20270124180000","google_calendar_current_source"],["20270125180000","export_migration_metadata"],["20270126180000","current_business_source"],["20270127180000","current_source_export_jobs"],["20270128180000","provider_source_export"],["20270129180000","source_export_original_membership"],["20270130180000","source_export_original_typed_reader"],["20270131180000","recovery_backup_reader"],["20270205183000","fictional_opening_funds_sources"],["20270206183000","opening_funds_workspace_export"],["20270217183000","fictional_opening_supplier_sources"],["20270218185000","opening_document_workspace"],["20270227185000","opening_balance_details_workspace"],["20270401185000","opening_posted_workspace"],["20270405185000","opening_journal_commands"],["20270413185000","period_close_count_workspace"],["20270419185000","business_money_transfers"],["20270429185000","opening_transfer_settlements"],["20270502185000","transfer_report_transit_controls"],["20270503185000","money_account_fees"],["20270511185000","owner_money_workspace"],["20270512185000","existing_owner_custody_openings"],["20270513185000","owner_finance_export_handoff"],["20270514185000","owner_money_runtime_permissions"],["20270515185000","finance_runtime_permissions"],["20270516185000","owner_money_report_coverage"],["20270517185000","owner_actual_capital_return"],["20270518185000","owner_external_evidence"],["20270519185000","owner_external_matching"],["20270520185000","owner_external_matching_corrections"],["20270521185000","owner_funded_fees"],["20270522185000","fee_original_current"],["20270523185000","owner_reference_custody"],["20270524185000","owner_custody_fee_report"],["20270525185000","owner_custody_interval_reviews"],["20270526185000","owner_custody_interval_history"],["20270527185000","owner_workspace"],["20270528185100","managed_provider_compatibility"],["20270528185200","managed_backup_read_access"],["20270528185300","current_business_source_exports"],["20270528185400","period_closing_current"],["20270528185500","period_closing_runtime_permissions"],["20270528185600","current_closing_private_exports"],["20270529185600","unclassified_money_current_successor"],["20270530185600","current_accounting_workspace_adoption"],["20270531185600","unclassified_resolution_reference_recovery"],["20270601185600","owner_operations"]]]'::jsonb;
 operation uuid:=gen_random_uuid();event uuid;recorded timestamptz;scope jsonb;receipt jsonb;source_version integer;observed timestamptz;
BEGIN
 SELECT jsonb_agg(jsonb_build_array(version,name) ORDER BY version),count(*)::integer INTO history,source_version FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 178) bounded_history;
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

-- Append-only owner decisions. These are allocations for reporting and
-- historical references. They never post entries or rewrite customer data.
-- The existing immutable operations journal preserves audit, restore and
-- full CSV provenance, with the same 64 KiB receipt bound as close reviews.
SET LOCAL search_path=pg_catalog;
SET LOCAL ROLE crest_schema_owner;

CREATE INDEX owner_review_heads177 ON crest_private.operations
  (business_id,command_type,(result->>'target'),((result->>'sequence')::bigint) DESC)
  WHERE state='committed' AND command_type IN
    ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide');
CREATE UNIQUE INDEX owner_one_decision177 ON crest_private.operations (business_id,(result->>'target'))
  WHERE state='committed' AND command_type='owner.history.decide';

CREATE POLICY owner_review_read177 ON crest_private.operations FOR SELECT TO crest_finance_account_owner
  USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire'));
CREATE POLICY owner_review_claim177 ON crest_private.operations FOR INSERT TO crest_finance_account_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
    AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
    AND command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
    AND state='pending' AND schema_version=1 AND actor_id=created_by AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_review_finish177 ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
  USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
    AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
    AND command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
    AND state='pending')
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
    AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
    AND command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
    AND state='committed' AND result_schema_version=1 AND result->>'profile'='crest.owner-review.v1'
    AND result->'financialEffect'='false'::jsonb AND octet_length(result::text)<=65536);
CREATE POLICY owner_review_audit177 ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
    AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
    AND entity_kind='owner_reviews' AND entity_id=operation_id AND entity_version=1
    AND action IN ('cost','duplicate','stage','decide','retire') AND actor_id=created_by
    AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL);

CREATE FUNCTION crest_private.owner_heads177(tenant uuid, kind text)
RETURNS TABLE(target uuid,receipt jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  SELECT DISTINCT ON (o.result->>'target') (o.result->>'target')::uuid,o.result
  FROM crest_private.operations o
  WHERE o.business_id=tenant AND o.state='committed' AND o.command_type=kind
    AND o.command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide')
  ORDER BY o.result->>'target',(o.result->>'sequence')::bigint DESC
$sql$;

-- Debit and credit splits retain their sign. A split cannot be reused
-- by another job. All postings and earlier reviews remain immutable.
CREATE FUNCTION crest_private.owner_expenses177(tenant uuid, focus uuid)
RETURNS TABLE(line uuid, booked date, code text, description text, template text, amount numeric, available numeric,
              original uuid, origin uuid, assigned numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH used AS (
    SELECT (part->>'line')::uuid AS id,
      sum((part->>'cents')::numeric) FILTER (WHERE h.target<>focus) AS elsewhere,
      sum((part->>'cents')::numeric) FILTER (WHERE h.target=focus) AS here
    FROM crest_private.owner_heads177(tenant,'owner.cost.review') h
    CROSS JOIN LATERAL jsonb_array_elements(h.receipt#>'{data,parts}') part
    GROUP BY 1
  )
  SELECT l.id,e.effective_on,a.code,v.name,e.template,l.debit_cents::numeric-l.credit_cents,
         l.debit_cents::numeric-l.credit_cents-coalesce(u.elsewhere,0),
         e.id,coalesce(e.posted_expense_id,e.supplier_payable_id,e.money_account_fee_id),coalesce(u.here,0)
  FROM crest.journal_lines l JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
  JOIN LATERAL (SELECT av.name FROM crest.account_versions av
    WHERE (av.business_id,av.account_id)=(a.business_id,a.id) ORDER BY version DESC LIMIT 1) v ON true
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
  LEFT JOIN used u ON u.id=l.id
  WHERE l.business_id=tenant AND a.account_type='expense' AND e.template<>'P27'
$sql$;

REVOKE ALL ON FUNCTION crest_private.owner_heads177(uuid,text),crest_private.owner_expenses177(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_heads177(uuid,text),crest_private.owner_expenses177(uuid,uuid)
  TO crest_finance_account_owner;

-- Rows only become visible as historical evidence after a separate approval.
-- No source document is interpreted as an opening, receipt or live balance.
CREATE FUNCTION crest_private.owner_references177(tenant uuid)
RETURNS TABLE(batch uuid, source text, file_sha256 text, approved_at timestamptz, item jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  SELECT s.operation_id,s.result#>>'{data,source}',s.result#>>'{data,fileSha256}',d.committed_at,r
  FROM crest_private.operations d
  JOIN crest_private.operations s ON (s.business_id,s.operation_id)=(d.business_id,(d.result->>'target')::uuid)
  CROSS JOIN LATERAL jsonb_array_elements(s.result#>'{data,rows}') r
  WHERE d.business_id=tenant AND d.command_type='owner.history.decide' AND d.state='committed'
    AND d.result#>>'{data,decision}'='approve' AND s.command_type='owner.history.stage' AND s.state='committed'
    AND r->>'result' IN ('create','similar')
$sql$;

CREATE FUNCTION crest_private.owner_history_preview177(tenant uuid, input jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $fn$
DECLARE
  keys constant text[] := ARRAY['kind','occurredOn','customer','description','status','amountCents','externalId','relatedId'];
  source_name text := input->>'source';
  file_hash text := input->>'fileSha256';
  mapping jsonb := input->'mapping';
  prior_row integer := 0;
  fields jsonb;
  candidates jsonb := '[]'::jsonb;
  seen_ids jsonb := '{}'::jsonb;
  seen_values jsonb := '{}'::jsonb;
  item jsonb;
  row_n integer;
  external_id text;
  fp text;
  disposition text;
  issue text;
  day date;
BEGIN
  IF jsonb_typeof(input) IS DISTINCT FROM 'object' OR NOT input?&ARRAY['source','fileSha256','mapping','rows','amountUnit']
    OR input-ARRAY['source','fileSha256','mapping','rows','amountUnit']<>'{}'::jsonb
    OR input->>'amountUnit' IS NULL OR input->>'amountUnit' NOT IN ('dollars','cents')
    OR jsonb_typeof(input->'source')<>'string' OR length(source_name) NOT BETWEEN 1 AND 80
    OR source_name<>btrim(source_name) OR source_name~'[[:cntrl:]]' OR file_hash IS NULL OR file_hash!~'^[0-9a-f]{64}$'
    OR jsonb_typeof(input->'fileSha256')<>'string'
    OR jsonb_typeof(mapping)<>'object' OR NOT mapping?&keys OR mapping-keys<>'{}'::jsonb
    OR EXISTS(SELECT FROM jsonb_each(mapping) m WHERE NOT (
         (m.value='null'::jsonb AND m.key IN ('status','amountCents','externalId','relatedId')) OR
         (jsonb_typeof(m.value)='string' AND length(btrim(m.value#>>'{}')) BETWEEN 1 AND 120
            AND m.value#>>'{}'!~'[[:cntrl:]]')))
    OR EXISTS(SELECT FROM jsonb_each_text(mapping) m WHERE m.value IS NOT NULL GROUP BY lower(m.value) HAVING count(*)>1)
    OR jsonb_typeof(input->'rows')<>'array' OR jsonb_array_length(input->'rows') NOT BETWEEN 1 AND 64
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_HISTORY_MAPPING_REQUIRED'; END IF;
  -- Bound and validate everything at the write boundary, even if the CSV was
  -- already checked in the browser. A malformed date never rolls into March.
  FOR item IN SELECT value FROM jsonb_array_elements(input->'rows') LOOP
    IF jsonb_typeof(item)<>'object' OR NOT item?&keys OR NOT item?'row' OR (item-keys)-'row'<>'{}'::jsonb
       OR EXISTS(SELECT FROM jsonb_each(item) m WHERE jsonb_typeof(m.value)<>'string')
       OR item->>'row'!~'^[1-9][0-9]{0,6}$' OR (item->>'row')::integer<=greatest(1,prior_row)
       OR EXISTS(SELECT FROM jsonb_each_text(mapping) m WHERE m.value IS NULL AND item->>m.key<>'')
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_HISTORY_ROW_REQUIRED'; END IF;
    row_n := (item->>'row')::integer;
    prior_row := row_n;
    fields := item-'row';
    external_id := lower(fields->>'externalId');
    day := NULL;
    IF fields->>'occurredOn'~'^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$' THEN
      BEGIN day := (fields->>'occurredOn')::date;
      EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN day := NULL; END;
    END IF;
    issue := CASE
      WHEN EXISTS(SELECT FROM jsonb_each_text(fields) f WHERE f.value<>btrim(f.value) OR f.value~'[[:cntrl:]]')
        THEN 'text'
      WHEN fields->>'kind' NOT IN ('job','quote','invoice','payment') THEN 'kind'
      WHEN day IS NULL OR day<DATE '1900-01-01' THEN 'date'
      WHEN length(fields->>'customer') NOT BETWEEN 1 AND 180 THEN 'customer'
      WHEN length(fields->>'description') NOT BETWEEN 1 AND 500 THEN 'description'
      WHEN length(fields->>'status')>80 OR length(external_id)>120 OR length(fields->>'relatedId')>120 THEN 'reference'
      WHEN fields->>'amountCents'<>'' AND fields->>'amountCents'!~'^(0|-?[1-9][0-9]{0,14})$' THEN 'amount'
    END;
    fp := encode(sha256(convert_to(lower((fields-'externalId')::text),'UTF8')),'hex');
    disposition := CASE
      WHEN issue IS NOT NULL THEN 'reject'
      WHEN external_id<>'' AND seen_ids?external_id THEN
        CASE WHEN seen_ids->>external_id=fp THEN 'match' ELSE 'conflict' END
      WHEN seen_values?fp AND (external_id='' OR seen_values->>fp='') THEN 'match'
      WHEN seen_values?fp THEN 'similar'
      ELSE 'create'
    END;
    IF disposition IN ('create','similar') THEN
      IF external_id<>'' THEN seen_ids := seen_ids||jsonb_build_object(external_id,fp); END IF;
      seen_values := seen_values||jsonb_build_object(fp,external_id);
    END IF;
    candidates := candidates||jsonb_build_array(item||jsonb_build_object('fingerprint',fp,'issue',issue,'result',disposition));
  END LOOP;

  -- Materialize accepted references once, then compare both stable external
  -- IDs and the source-file row. Remapping an accepted row cannot replay it.
  WITH known AS MATERIALIZED (
    SELECT refs.file_sha256,refs.item->>'row' AS row_id,lower(refs.item->>'externalId') AS external_id,refs.item->>'fingerprint' AS fp
    FROM crest_private.owner_references177(tenant) refs WHERE lower(refs.source)=lower(source_name)
  ), classified AS (
    SELECT n, candidate,
      CASE WHEN candidate->>'result'='reject' THEN 'reject'
        WHEN candidate->>'externalId'<>'' AND EXISTS(SELECT FROM jsonb_array_elements(candidates) alt
          WHERE alt->>'result'<>'reject' AND lower(alt->>'externalId')=lower(candidate->>'externalId')
            AND alt->>'fingerprint'<>candidate->>'fingerprint') THEN 'conflict'
        WHEN candidate->>'result' NOT IN ('create','similar') THEN candidate->>'result'
        WHEN same_key.different THEN 'conflict'
        WHEN same_key.found OR same_content.match THEN 'match'
        WHEN same_content.similar THEN 'similar'
        ELSE candidate->>'result' END AS verdict
    FROM jsonb_array_elements(candidates) WITH ORDINALITY c(candidate,n)
    LEFT JOIN LATERAL (
      SELECT bool_or(true) AS found,bool_or(k.fp<>candidate->>'fingerprint') AS different FROM known k
      WHERE (k.file_sha256=file_hash AND k.row_id=candidate->>'row')
        OR (k.external_id<>'' AND k.external_id=lower(candidate->>'externalId'))
    ) same_key ON true
    LEFT JOIN LATERAL (
      SELECT bool_or(true) AS similar,bool_or(k.external_id='' OR candidate->>'externalId'='') AS match
      FROM known k WHERE k.fp=candidate->>'fingerprint'
    ) same_content ON true
  )
  SELECT jsonb_agg(candidate||jsonb_build_object('result',verdict) ORDER BY n) INTO candidates FROM classified;
  RETURN jsonb_set(input,'{rows}',candidates)||jsonb_build_object('mappingVersion',1,'currency','USD');
END $fn$;

REVOKE ALL ON FUNCTION crest_private.owner_references177(uuid),crest_private.owner_history_preview177(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_references177(uuid),crest_private.owner_history_preview177(uuid,jsonb)
  TO crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_owner_review177(
  credential bytea, session_id uuid, actor uuid, issuer text, subject uuid,
  provider_session uuid, valid_until timestamptz, business uuid, request jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog, pg_temp
SET row_security=on SET timezone='UTC' AS $read$
DECLARE
  section text := request->>'section';
  focus uuid := (request->>'id')::uuid;
  search text := lower(request->>'filter');
  skip integer := (request->>'offset')::integer;
  label text;
  current_review jsonb;
  decision text;
  page jsonb;
  count_rows bigint := 0;
BEGIN
  PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true), set_config('crest.actor_id',actor::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REVIEW_REQUIRED'; END IF;
  IF section IS NULL OR section NOT IN ('cost','duplicate','batches','history','batch','lookup')
     OR (focus IS NULL)<>(section IN ('batches','history')) OR search IS NULL OR length(search)>160
     OR skip IS NULL OR skip<0 OR skip%25<>0 OR (section IN ('batch','lookup') AND (skip<>0 OR search<>''))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REVIEW_FILTER_REQUIRED'; END IF;
  IF section='cost' THEN
    SELECT c.display_name INTO label FROM crest.jobs j
      JOIN crest.customers c ON (c.business_id,c.id)=(j.business_id,j.customer_id)
      WHERE j.business_id=business AND j.id=focus AND j.state='completed';
    SELECT h.receipt INTO current_review FROM crest_private.owner_heads177(business,'owner.cost.review') h
      WHERE h.target=($9->>'id')::uuid;
    WITH options AS MATERIALIZED (
      SELECT * FROM crest_private.owner_expenses177(business,focus) e
      WHERE e.available<>0 AND strpos(lower(concat_ws(' ',e.code,e.description,e.line::text,e.booked::text,
           e.original::text,e.origin::text,e.template,e.amount::text)),search)>0
    )
    SELECT (SELECT count(*) FROM options),jsonb_agg(jsonb_build_object(
      'line',o.line,'date',o.booked,'name',o.description,'account',o.code,'template',o.template,
      'amount',o.amount::text,'available',o.available::text,'event',o.original,'origin',o.origin,
      'assigned',o.assigned::text) ORDER BY o.booked DESC,o.line)
    INTO count_rows,page FROM (SELECT * FROM options ORDER BY booked DESC,line OFFSET skip LIMIT 25) o;
  ELSIF section='duplicate' THEN
    SELECT l.label INTO label FROM crest.leads l WHERE l.business_id=business AND l.id=focus;
    SELECT h.receipt INTO current_review FROM crest_private.owner_heads177(business,'owner.lead.review') h
      WHERE h.target=($9->>'id')::uuid;
    WITH options AS MATERIALIZED (
      SELECT l.id,l.label,l.created_at,l.state,l.source_snapshot->>'label' AS source
      FROM crest.leads l LEFT JOIN crest_private.owner_heads177(business,'owner.lead.review') h ON h.target=l.id
      WHERE l.business_id=business AND l.id<>focus AND (h.receipt#>>'{data,original}' IS NULL OR l.state='won')
        AND strpos(lower(concat_ws(' ',l.label,l.id::text,l.source_snapshot->>'label')),search)>0
    )
    SELECT (SELECT count(*) FROM options),jsonb_agg(to_jsonb(o) ORDER BY o.created_at DESC,o.id)
    INTO count_rows,page FROM (SELECT * FROM options ORDER BY created_at DESC,id OFFSET skip LIMIT 25) o;
  ELSIF section='history' THEN
    WITH options AS MATERIALIZED (
      SELECT * FROM crest_private.owner_references177(business) r
      WHERE strpos(lower(concat_ws(' ',r.source,r.item->>'kind',r.item->>'customer',r.item->>'description',
        r.item->>'status',r.item->>'occurredOn',r.item->>'externalId',r.item->>'relatedId',r.batch::text)),search)>0
    )
    SELECT (SELECT count(*) FROM options),jsonb_agg(to_jsonb(o) ORDER BY o.item->>'occurredOn' DESC,o.batch,(o.item->>'row')::integer)
    INTO count_rows,page FROM (
      SELECT * FROM options ORDER BY item->>'occurredOn' DESC,batch,(item->>'row')::integer OFFSET skip LIMIT 25
    ) o;
  ELSIF section='batches' THEN
    WITH options AS MATERIALIZED (
      SELECT s.operation_id AS id,s.result#>>'{data,source}' AS source,s.committed_at AS staged,
        jsonb_array_length(s.result#>'{data,rows}') AS count,coalesce(d.receipt#>>'{data,decision}','pending') AS status
      FROM crest_private.operations s LEFT JOIN crest_private.owner_heads177(business,'owner.history.decide') d
        ON d.target=s.operation_id
      WHERE s.business_id=business AND s.command_type='owner.history.stage' AND s.state='committed'
        AND strpos(lower(concat_ws(' ',s.result#>>'{data,source}',s.operation_id::text,
                       coalesce(d.receipt#>>'{data,decision}','pending'))),search)>0
    )
    SELECT (SELECT count(*) FROM options),jsonb_agg(to_jsonb(o) ORDER BY (o.status='pending') DESC,o.staged DESC,o.id)
    INTO count_rows,page FROM (
      SELECT * FROM options ORDER BY (status='pending') DESC,staged DESC,id OFFSET skip LIMIT 25
    ) o;
  ELSE
    SELECT o.result INTO current_review FROM crest_private.operations o
      WHERE o.business_id=business AND o.operation_id=focus AND o.state='committed'
        AND o.command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
        AND (section='batch' AND o.command_type='owner.history.stage' OR section='lookup' AND o.actor_id=actor);
    IF section='batch' THEN
      SELECT h.receipt#>>'{data,decision}' INTO decision FROM crest_private.owner_heads177(business,'owner.history.decide') h
        WHERE h.target=($9->>'id')::uuid;
      decision := coalesce(decision,'pending');
    END IF;
  END IF;
  IF (section IN ('cost','duplicate') AND label IS NULL) OR (section='batch' AND current_review IS NULL)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REVIEW_SOURCE_REQUIRED'; END IF;
  RETURN jsonb_build_object('profile','crest.owner-review-page.v1','businessId',business,'section',section,
    'id',focus,'filter',request->>'filter','offset',skip,'total',count_rows,'rows',coalesce(page,'[]'::jsonb),
    'label',label,'current',current_review,'decision',decision,'financialEffect',false);
END $read$;

CREATE FUNCTION crest_commands.save_owner_review177(
  credential bytea, session_id uuid, actor uuid, issuer text, subject uuid,
  provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid, body jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog, pg_temp
SET row_security=on SET timezone='UTC' AS $save$
DECLARE
  kind text := body->>'kind';
  command_name text := CASE kind WHEN 'cost' THEN 'owner.cost.review' WHEN 'duplicate' THEN 'owner.lead.review'
    WHEN 'stage' THEN 'owner.history.stage' WHEN 'decide' THEN 'owner.history.decide' WHEN 'retire' THEN 'owner.review.retire' END;
  capability text := CASE WHEN kind='cost' THEN 'finance.post' ELSE 'crm.manage' END;
  focus uuid := (body->>'target')::uuid;
  previous uuid := (body->>'previous')::uuid;
  data jsonb := body->'data';
  reason text := body->>'reason';
  id_pattern constant text := '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$';
  saved crest_private.operations;
  digest text;
  claimed uuid;
  audit_id uuid := gen_random_uuid();
  prior jsonb;
  seq bigint := 1;
  receipt jsonb;
  title text;
  matched integer;
  assignments jsonb;
  amount numeric;
  primary_lead uuid;
  stage jsonb;
  checked jsonb;
BEGIN
  IF operation IS NULL OR command_name IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object'
    OR octet_length(body::text)>49152 OR NOT body?&ARRAY['kind','target','previous','data','reason']
    OR body-ARRAY['kind','target','previous','data','reason']<>'{}'::jsonb
    OR (focus IS NULL)<>(kind IN ('stage','retire')) OR body->>'target'!~id_pattern
    OR previous IS NOT NULL AND kind NOT IN ('cost','duplicate') OR body->>'previous'!~id_pattern
    OR jsonb_typeof(data)<>'object' OR jsonb_typeof(body->'reason')<>'string' OR length(btrim(reason)) NOT BETWEEN 1 AND 600
    OR reason~'[[:cntrl:]]' OR reason<>btrim(reason)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REVIEW_INPUT_REQUIRED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,true);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
          set_config('crest.operation_id',operation::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REVIEW_REQUIRED'; END IF;
  -- Serializes the cross-job expense cap, duplicate graph and reference IDs
  -- across owner devices. This lock never waits on an accounting period.
  PERFORM pg_advisory_xact_lock(hashtextextended(business::text,177));
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,true);
  digest := encode(sha256(convert_to(jsonb_build_array(command_name,1,business,actor,epoch,body)::text,'UTF8')),'hex');
  SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation;
  IF FOUND THEN
    IF (saved.actor_id,saved.recovery_epoch,saved.state) IS DISTINCT FROM (actor,epoch,'committed'::text)
      OR saved.command_type NOT IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
      OR (kind<>'retire' AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;

  IF kind IN ('cost','duplicate') THEN
    SELECT h.receipt INTO prior FROM crest_private.owner_heads177(business,command_name) h WHERE h.target=focus;
    IF (prior->>'operationId')::uuid IS DISTINCT FROM previous THEN
      RETURN jsonb_build_object('state','conflict','reason','revision');
    END IF;
    seq := coalesce((prior->>'sequence')::bigint,0)+1;
  END IF;
  IF kind='cost' THEN
    SELECT c.display_name INTO title FROM crest.jobs j
      JOIN crest.customers c ON (c.business_id,c.id)=(j.business_id,j.customer_id)
      WHERE j.business_id=business AND j.id=focus AND j.state='completed';
    IF title IS NULL OR NOT data?&ARRAY['parts','travelCents','complete']
      OR data-ARRAY['parts','travelCents','complete']<>'{}'::jsonb
      OR jsonb_typeof(data->'complete')<>'boolean' OR jsonb_typeof(data->'parts')<>'array'
      OR jsonb_array_length(data->'parts')>64
      OR (data->'travelCents'<>'null'::jsonb AND (jsonb_typeof(data->'travelCents')<>'string'
        OR data->>'travelCents'!~'^[1-9][0-9]{0,14}$'))
      OR EXISTS(SELECT FROM jsonb_array_elements(data->'parts') p WHERE jsonb_typeof(p)<>'object'
        OR NOT p?&ARRAY['line','cents'] OR p-ARRAY['line','cents']<>'{}'::jsonb
        OR jsonb_typeof(p->'line')<>'string' OR p->>'line'!~id_pattern
        OR jsonb_typeof(p->'cents')<>'string' OR p->>'cents'!~'^-?[1-9][0-9]{0,17}$')
      OR EXISTS(SELECT FROM jsonb_array_elements(data->'parts') p GROUP BY p->>'line' HAVING count(*)>1)
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_COST_DETAILS_REQUIRED'; END IF;
    SELECT count(*),coalesce(sum((p->>'cents')::numeric),0),coalesce(jsonb_agg(p||jsonb_build_object(
      'date',e.booked,'account',e.code,'name',e.description,'event',e.original,'amount',e.amount::text
    ) ORDER BY requested.ordinal),'[]'::jsonb)
    INTO matched,amount,assignments
    FROM jsonb_array_elements(data->'parts') WITH ORDINALITY requested(p,ordinal)
    JOIN crest_private.owner_expenses177(business,focus) e
      ON e.line=(p->>'line')::uuid AND sign(e.available)=sign((p->>'cents')::numeric)
      AND abs((p->>'cents')::numeric)<=abs(e.available);
    IF matched<>jsonb_array_length(data->'parts') THEN RETURN jsonb_build_object('state','conflict','reason','allocation'); END IF;
    data := data||jsonb_build_object('parts',assignments,'assignedCents',amount::text,'customer',title);
  ELSIF kind='duplicate' THEN
    primary_lead := (data->>'original')::uuid;
    IF NOT data?'original' OR data-'original'<>'{}'::jsonb OR data->>'original'!~id_pattern
      OR primary_lead=focus OR (primary_lead IS NULL AND prior#>>'{data,original}' IS NULL)
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_DUPLICATE_SOURCE_REQUIRED'; END IF;
    IF NOT EXISTS(SELECT FROM crest.leads l WHERE l.business_id=business AND l.id=focus AND (primary_lead IS NULL OR l.state<>'won'))
      OR (primary_lead IS NOT NULL AND (
        NOT EXISTS(SELECT FROM crest.leads l WHERE l.business_id=business AND l.id=primary_lead)
        OR EXISTS(SELECT FROM crest_private.owner_heads177(business,'owner.lead.review') h
          JOIN crest.leads l ON (l.business_id,l.id)=(business,h.target) WHERE h.receipt#>>'{data,original}' IS NOT NULL
          AND l.state<>'won' AND (h.target=primary_lead OR (h.receipt#>>'{data,original}')::uuid=focus))))
    THEN RETURN jsonb_build_object('state','conflict','reason','original'); END IF;
  ELSIF kind='stage' THEN
    focus := operation;
    data := crest_private.owner_history_preview177(business,data);
  ELSIF kind='decide' THEN
    IF data->>'decision' IS NULL OR data->>'decision' NOT IN ('approve','discard')
       OR data-'decision'<>'{}'::jsonb
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_HISTORY_DECISION_REQUIRED'; END IF;
    SELECT o.result->'data' INTO stage FROM crest_private.operations o WHERE o.business_id=business
      AND o.command_type='owner.history.stage' AND o.operation_id=focus AND o.state='committed';
    IF stage IS NULL OR EXISTS(SELECT FROM crest_private.owner_heads177(business,'owner.history.decide') h WHERE h.target=focus)
    THEN RETURN jsonb_build_object('state','conflict','reason','revision'); END IF;
    IF data->>'decision'='approve' THEN
      SELECT crest_private.owner_history_preview177(business,(stage-ARRAY['mappingVersion','currency','rows'])||
        jsonb_build_object('rows',jsonb_agg(p-ARRAY['result','fingerprint','issue'] ORDER BY n))) INTO checked
      FROM jsonb_array_elements(stage->'rows') WITH ORDINALITY t(p,n);
      IF checked IS DISTINCT FROM stage THEN RETURN jsonb_build_object('state','conflict','reason','preview'); END IF;
    END IF;
    data := data||jsonb_build_object('fileSha256',stage->>'fileSha256','accepted',(
      SELECT count(*) FROM jsonb_array_elements(stage->'rows') p
      WHERE data->>'decision'='approve' AND p->>'result' IN ('create','similar')));
  ELSE
    IF data<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REVIEW_INPUT_REQUIRED'; END IF;
    focus := operation;
  END IF;

  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
    ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  receipt := jsonb_build_object('schemaVersion',1,'profile','crest.owner-review.v1','businessId',business,
    'operationId',operation,'actorId',actor,'recoveryEpoch',epoch,'auditEventId',audit_id,'kind',kind,
    'target',focus,'previous',previous,'sequence',seq::text,'reason',reason,'data',data,
    'recordedAt',clock_timestamp(),'financialEffect',false);
  IF octet_length(receipt::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_REVIEW_CAPACITY_REQUIRED'; END IF;
  INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
      entity_version,action,reason,delta,origin)
    VALUES(audit_id,business,operation,actor,actor,'owner_reviews',operation,1,kind,reason,
      jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt
    WHERE o.business_id=business AND o.operation_id=operation;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,true);
  RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;

REVOKE ALL ON FUNCTION crest_commands.read_owner_review177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb),
  crest_commands.save_owner_review177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_review177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb),
  crest_commands.save_owner_review177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;

-- Owner report. The command alone establishes the authorized tenant. The
-- internal projections run as its caller with FORCE RLS and no write grants.
SET LOCAL search_path = pg_catalog;
SET LOCAL ROLE crest_schema_owner;

GRANT SELECT (current_appointment_id, first_work_at) ON crest.jobs TO crest_finance_account_owner;
GRANT SELECT (created_at) ON crest.customers TO crest_finance_account_owner;
GRANT SELECT (name) ON crest.service_versions TO crest_finance_account_owner;
GRANT SELECT (sequence, entitlement_version_id, authorization_state) ON crest.allocation_plan_versions TO crest_finance_account_owner;
GRANT SELECT (stable_partition_id, gross_inclusive_cents, discount_inclusive_cents, amount_cents, scope_description)
  ON crest.scope_allocations TO crest_finance_account_owner;
GRANT SELECT ON crest.current_scope_allocation_parts TO crest_finance_account_owner;

GRANT SELECT (id, business_id, job_id, start_at, end_at, replaces_id, created_at, confirmation_state)
  ON crest.appointments TO crest_finance_account_owner;
GRANT SELECT (id, business_id, job_id, customer_id, encounter_id)
  ON crest.job_encounters TO crest_finance_account_owner;
GRANT SELECT (id, business_id, label, created_at, state, source_snapshot)
  ON crest.leads TO crest_finance_account_owner;
GRANT SELECT (id, business_id, lead_id, effective_at, from_state, to_state)
  ON crest.lead_events TO crest_finance_account_owner;
GRANT SELECT (id, business_id, lead_id) ON crest.quote_families TO crest_finance_account_owner;
GRANT SELECT (id, business_id, job_id, kind, started_at, ended_at, replaces_id)
  ON crest.work_intervals TO crest_finance_account_owner;
GRANT SELECT (id, business_id, logical_id, job_context_id, driven_vehicle_id, purpose, departed_at,
              arrived_at, state, replaces_id, origin_snapshot, destination_snapshot)
  ON crest.travel_legs TO crest_finance_account_owner;
GRANT SELECT (id, business_id, leg_version_id, leg_id, movement_kind, source, actual_miles, estimate_miles,
              estimate_source, odometer_start, odometer_end, confirmed_at, allocation_state, replaces_id)
  ON crest.mileage_evidence TO crest_finance_account_owner;
GRANT SELECT (business_id, evidence_id, job_id, fraction) ON crest.leg_job_allocations TO crest_finance_account_owner;
GRANT SELECT (business_id, id, job_id, state, mode) ON crest.custody_cases TO crest_finance_account_owner;
GRANT SELECT (business_id, id, job_id, reserved_at) ON crest.custody_photo_attempts TO crest_finance_account_owner;
GRANT SELECT (business_id, photo_id) ON crest.custody_photo_originals TO crest_finance_account_owner;
DO $report_access$
DECLARE relation text;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'appointments', 'job_encounters', 'leads', 'lead_events', 'quote_families',
    'work_intervals', 'travel_legs', 'mileage_evidence', 'leg_job_allocations',
    'custody_cases', 'custody_photo_attempts', 'custody_photo_originals'
  ] LOOP
    IF NOT EXISTS (SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
                   WHERE n.nspname='crest' AND c.relname=relation AND c.relrowsecurity AND c.relforcerowsecurity) THEN
      RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='OWNER_REPORT_RLS_REQUIRED';
    END IF;
    EXECUTE format(
      'CREATE POLICY owner_report177 ON crest.%I FOR SELECT TO crest_finance_account_owner
       USING (business_id = nullif(current_setting(''crest.business_id'', true), '''')::uuid)', relation);
  END LOOP;
END $report_access$;

-- Completed jobs and scheduled jobs are deliberately different cohorts.
-- Current job heads prevent reschedules and linked visits inflating counts.
CREATE FUNCTION crest_private.owner_work177(
  tenant uuid, zone text, starts timestamptz, ends timestamptz, observed timestamptz
) RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH jobs AS MATERIALIZED (
    SELECT j.id,j.customer_id,j.state,j.completion_outcome,j.completed_at,j.current_appointment_id,
           coalesce(nullif(btrim(j.work_location_snapshot#>>'{snapshot,city}'),''),'Unallocated') AS city,
           c.display_name
    FROM crest.jobs j JOIN crest.customers c ON (c.business_id,c.id)=(j.business_id,j.customer_id)
    WHERE j.business_id=tenant
  ), scheduled AS (
    SELECT j.*,a.start_at,a.end_at,a.confirmation_state
    FROM jobs j JOIN crest.appointments a ON (a.business_id,a.id,a.job_id)=(tenant,j.current_appointment_id,j.id)
  ), active AS MATERIALIZED (
    SELECT w.id,w.job_id,w.started_at,w.ended_at,
           round(extract(epoch FROM w.ended_at-w.started_at)*1000000) AS elapsed
    FROM crest.work_intervals w
    WHERE w.business_id=tenant AND w.kind='active' AND NOT EXISTS (
      SELECT FROM crest.work_intervals n WHERE n.business_id=w.business_id AND n.replaces_id=w.id
    )
  ), hours AS (
    SELECT w.job_id, sum(w.elapsed) AS duration, bool_and(w.ended_at IS NOT NULL AND w.elapsed>0) AS closed
    FROM active w GROUP BY w.job_id
  ), billed AS (
    SELECT i.job_id, sum(item.net_cents::numeric-coalesce(refund.reversed,0)) AS net
    FROM crest.invoices i JOIN crest.invoice_items item ON (item.business_id,item.invoice_id)=(i.business_id,i.id)
    LEFT JOIN (
      SELECT invoice_item_id,sum(net_cents) AS reversed FROM crest.invoice_credits
      WHERE business_id=tenant GROUP BY invoice_item_id
    ) refund ON refund.invoice_item_id=item.id
    WHERE i.business_id=tenant GROUP BY i.job_id
  ), unbilled AS (
    SELECT DISTINCT w.job_id FROM crest.work_scope_outcomes w
    WHERE w.business_id=tenant AND w.outcome='completed' AND NOT EXISTS (
      SELECT FROM crest.invoice_items i WHERE (i.business_id,i.outcome_id)=(w.business_id,w.id))
  ), completed AS (
    SELECT j.*,CASE WHEN u.job_id IS NULL THEN b.net END AS net,h.duration,h.closed,
      costs.receipt->>'operationId' AS review_id,costs.receipt->>'recordedAt' AS cost_time,
      costs.receipt#>>'{data,complete}'='true' AS reviewed,
      (costs.receipt#>>'{data,assignedCents}')::numeric AS assigned,
      (costs.receipt#>>'{data,travelCents}')::numeric AS travel
    FROM jobs j LEFT JOIN billed b ON b.job_id=j.id LEFT JOIN hours h ON h.job_id=j.id
    LEFT JOIN unbilled u ON u.job_id=j.id
    LEFT JOIN crest_private.owner_heads177(tenant,'owner.cost.review') costs ON costs.target=j.id
    WHERE j.state='completed' AND j.completed_at>=starts AND j.completed_at<ends
  ), duplicates AS MATERIALIZED (
    SELECT target,receipt#>>'{data,original}' AS original FROM crest_private.owner_heads177(tenant,'owner.lead.review')
    WHERE receipt#>>'{data,original}' IS NOT NULL
  ), encounters AS (
    SELECT j.customer_id,coalesce(e.encounter_id,j.id) AS encounter,min(j.completed_at) AS first_at
    FROM jobs j LEFT JOIN crest.job_encounters e ON (e.business_id,e.job_id,e.customer_id)=(tenant,j.id,j.customer_id)
    WHERE j.state='completed' AND j.completed_at<ends
    GROUP BY j.customer_id,coalesce(e.encounter_id,j.id)
  ), customers AS (
    SELECT customer_id,min(first_at) AS first_at,min(first_at) FILTER(WHERE first_at>=starts) AS observed_at,
           count(*) AS encounters
    FROM encounters GROUP BY customer_id HAVING bool_or(first_at>=starts)
  )
  SELECT 'job',j.id,(j.completed_at AT TIME ZONE zone)::date,j.display_name,
         jsonb_strip_nulls(jsonb_build_object(
           'customer',j.customer_id,'area',j.city,'outcome',j.completion_outcome,
           'costReview',j.review_id,'costReviewedAt',j.cost_time,'assignedCents',j.assigned::text,
           'travelCents',j.travel::text,'serviceCents',j.net::text,'activeMicros',j.duration::text,
           'costStatus',CASE WHEN j.reviewed THEN 'reviewed' ELSE 'incomplete' END,
           'contributionCents',CASE WHEN j.reviewed THEN (j.net-j.assigned-coalesce(j.travel,0))::text END)),
         jsonb_strip_nulls(jsonb_build_object(
           'completedJobs',1,'partialJobs',CASE WHEN j.completion_outcome='partial' THEN 1 END,
           'pendingBilling',CASE WHEN j.net IS NULL THEN 1 END,
           'billedJobs',CASE WHEN j.net IS NOT NULL THEN 1 END,'ticketCents',j.net,
           'assignedCostCents',j.assigned,'travelEstimateCents',j.travel,
           'missingCosts',CASE WHEN j.reviewed IS NOT TRUE THEN 1 END,
           'reviewedJobs',CASE WHEN j.reviewed THEN 1 END,
           'contributionJobs',CASE WHEN j.reviewed AND j.net IS NOT NULL THEN 1 END,
           'reviewedContributionCents',CASE WHEN j.reviewed THEN j.net-j.assigned-coalesce(j.travel,0) END,
           'missingTiming',CASE WHEN j.closed IS NOT TRUE THEN 1 END,
           'cohortMicros',CASE WHEN j.closed THEN j.duration END))
  FROM completed j
  UNION ALL
  SELECT 'appointment',s.current_appointment_id,(s.end_at AT TIME ZONE zone)::date,s.display_name,
         jsonb_build_object('customer',s.customer_id,'area',s.city,'outcome',s.state,'job',s.id),
         jsonb_strip_nulls(jsonb_build_object(
           'scheduledJobs',1,'finishedScheduled',CASE WHEN s.state='completed' THEN 1 END,
           'partialScheduled',CASE WHEN s.completion_outcome='partial' THEN 1 END,
           'cancelledJobs',CASE WHEN s.state='cancelled' THEN 1 END,
           'unresolvedJobs',CASE WHEN s.state NOT IN ('completed','cancelled') THEN 1 END))
  FROM scheduled s WHERE s.end_at>=starts AND s.end_at<ends
    AND (s.confirmation_state='confirmed' OR s.state='cancelled')
  UNION ALL
  SELECT 'allocation',p.stable_partition_id,(s.start_at AT TIME ZONE zone)::date,s.display_name,
         jsonb_build_object('customer',s.customer_id,'area',s.city,'job',s.id,'agreement',p.agreement_id),
         jsonb_build_object('contractedCents',p.amount_cents)
  FROM scheduled s JOIN crest.current_scope_allocation_parts p ON (p.business_id,p.job_id)=(tenant,s.id)
  WHERE s.start_at>=starts AND s.start_at<ends AND s.start_at>observed AND s.confirmation_state='confirmed'
    AND s.state IN ('scheduled','en_route') AND p.allocation_state='assigned'
  UNION ALL
  SELECT 'reschedule',a.id,(a.created_at AT TIME ZONE zone)::date,j.display_name,
         jsonb_build_object('customer',j.customer_id,'job',j.id,'previous',a.replaces_id),
         jsonb_build_object('reschedules',1)
  FROM crest.appointments a JOIN jobs j ON j.id=a.job_id
  JOIN crest.appointments prior ON (prior.business_id,prior.id,prior.job_id)=(a.business_id,a.replaces_id,a.job_id)
  WHERE a.business_id=tenant AND a.confirmation_state='confirmed' AND a.created_at>=starts AND a.created_at<ends
    AND (a.start_at,a.end_at) IS DISTINCT FROM (prior.start_at,prior.end_at)
  UNION ALL
  SELECT 'work',w.id,(w.started_at AT TIME ZONE zone)::date,j.display_name,
         jsonb_build_object('customer',j.customer_id,'job',w.job_id,'started',w.started_at,'ended',w.ended_at),
         CASE WHEN w.elapsed>0 THEN jsonb_build_object('activeMicros',w.elapsed)
              ELSE jsonb_build_object('openIntervals',1) END
  FROM active w JOIN jobs j ON j.id=w.job_id WHERE w.started_at>=starts AND w.started_at<ends
  UNION ALL
  SELECT 'encounter',c.id,(e.observed_at AT TIME ZONE zone)::date,c.display_name,
         jsonb_build_object('customer',c.id,'firstEncounter',e.first_at,'encounters',e.encounters::text),
         jsonb_strip_nulls(jsonb_build_object(
           'servedCustomers',1,'newCustomers',CASE WHEN e.first_at>=starts THEN 1 END,
           'repeatCustomers',CASE WHEN e.encounters>1 THEN 1 END))
  FROM customers e JOIN crest.customers c ON (c.business_id,c.id)=(tenant,e.customer_id)
  UNION ALL
  SELECT 'customer',c.id,(c.created_at AT TIME ZONE zone)::date,c.display_name,
         jsonb_build_object('customer',c.id),jsonb_build_object('createdCustomers',1)
  FROM crest.customers c WHERE c.business_id=tenant AND c.created_at>=starts AND c.created_at<ends
  UNION ALL
  SELECT 'lead',l.id,(l.created_at AT TIME ZONE zone)::date,l.label,
         jsonb_strip_nulls(jsonb_build_object('source',coalesce(l.source_snapshot->>'label','Unallocated'),
           'outcome',l.state,'original',d.original)),
         CASE WHEN d.target IS NOT NULL THEN jsonb_build_object('duplicateLeads',1)
         ELSE jsonb_strip_nulls(jsonb_build_object(
           'leads',1,'wonLeads',CASE WHEN l.state='won' THEN 1 END,
           'openLeads',CASE WHEN l.state NOT IN ('won','lost') THEN 1 END)) END
  FROM crest.leads l LEFT JOIN duplicates d ON d.target=l.id AND l.state<>'won'
  WHERE l.business_id=tenant AND l.created_at>=starts AND l.created_at<ends
  UNION ALL
  SELECT 'win',l.id,(min(e.effective_at) AT TIME ZONE zone)::date,l.label,
         jsonb_build_object('source',coalesce(l.source_snapshot->>'label','Unallocated')),
         jsonb_build_object('periodWins',1)
  FROM crest.lead_events e JOIN crest.leads l ON (l.business_id,l.id)=(e.business_id,e.lead_id)
  WHERE e.business_id=tenant AND e.to_state='won' AND e.from_state IS DISTINCT FROM 'won'
    AND e.effective_at>=starts AND e.effective_at<ends
  GROUP BY l.id,l.label,l.source_snapshot
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_work177(uuid,text,timestamptz,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_work177(uuid,text,timestamptz,timestamptz,timestamptz) TO crest_finance_account_owner;

-- Count a physical leg once. A subsequent leg correction invalidates the
-- previous reading until reviewed, irrespective of the amount recorded.
CREATE FUNCTION crest_private.owner_trips177(tenant uuid, zone text)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH trips AS (
    SELECT l.id, l.logical_id, l.job_context_id, l.purpose, l.driven_vehicle_id,
           l.departed_at,l.arrived_at,l.state,
           coalesce(l.origin_snapshot->>'locationText',l.origin_snapshot#>>'{snapshot,city}') AS origin,
           coalesce(l.destination_snapshot->>'locationText',l.destination_snapshot#>>'{snapshot,city}') AS destination,
           m.id AS evidence_id,m.source,m.movement_kind,m.actual_miles,m.estimate_miles,m.estimate_source,
           m.odometer_start,m.odometer_end,m.confirmed_at,m.allocation_state,
           CASE WHEN l.state='open' THEN 'open'
                WHEN m.id IS NULL THEN 'missing'
                WHEN l.id IS DISTINCT FROM m.leg_version_id THEN 'needs_review'
                WHEN m.actual_miles IS NOT NULL THEN 'confirmed_actual'
                ELSE 'estimated' END AS distance_status
    FROM crest.travel_legs l
    LEFT JOIN crest.mileage_evidence m ON (m.business_id,m.leg_id)=(l.business_id,l.logical_id)
      AND NOT EXISTS(SELECT FROM crest.mileage_evidence n WHERE n.business_id=m.business_id AND n.replaces_id=m.id)
    WHERE l.business_id=tenant AND l.state<>'cancelled'
      AND NOT EXISTS (SELECT FROM crest.travel_legs next WHERE next.business_id=l.business_id AND next.replaces_id=l.id)
  ), allocations AS (
    SELECT evidence_id,jsonb_agg(jsonb_build_object('job',job_id,'fraction',fraction::text) ORDER BY job_id) AS jobs
    FROM crest.leg_job_allocations WHERE business_id=tenant GROUP BY evidence_id
  )
  SELECT 'trip',t.id,(t.departed_at AT TIME ZONE zone)::date,replace(t.purpose,'_',' '),
    jsonb_strip_nulls(jsonb_build_object(
      'leg',t.logical_id,'purpose',t.purpose,'vehicle',t.driven_vehicle_id,'job',t.job_context_id,
      'movement',coalesce(t.movement_kind,'unclassified'),'status',t.distance_status,
      'started',t.departed_at,'ended',t.arrived_at,'from',t.origin,'to',t.destination,
      'evidence',t.evidence_id,'method',t.source,'actual',t.actual_miles::text,'estimate',t.estimate_miles::text,
      'estimateSource',t.estimate_source,'odometerStart',t.odometer_start::text,'odometerEnd',t.odometer_end::text,
      'confirmed',t.confirmed_at,'assignment',t.allocation_state,'jobShares',a.jobs::text)),
    jsonb_strip_nulls(jsonb_build_object(
      'trips',1,
      'travelMicros',CASE WHEN t.state='closed' AND t.arrived_at>t.departed_at
                       THEN round(extract(epoch FROM t.arrived_at-t.departed_at)*1000000) END,
      'openLegs',CASE WHEN t.state='open' THEN 1 END,
      'missingMileage',CASE WHEN t.distance_status IN ('missing','needs_review') OR
                          (t.state='closed' AND t.movement_kind='unclassified') THEN 1 END,
      'actualDistance',CASE WHEN t.distance_status='confirmed_actual' THEN round(t.actual_miles*10000) END,
      'estimatedDistance',CASE WHEN t.distance_status='estimated' THEN round(t.estimate_miles*10000) END,
      'unclassifiedDistance',CASE WHEN t.movement_kind='unclassified' AND t.distance_status IN ('confirmed_actual','estimated')
                                  THEN round(coalesce(t.actual_miles,t.estimate_miles)*10000) END))
  FROM trips t LEFT JOIN allocations a ON a.evidence_id=t.evidence_id
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_trips177(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_trips177(uuid,text) TO crest_finance_account_owner;

-- Sales are counted once per posted journal line. Refunds, failures and
-- invoice adjustments are deliberately attributed to their original sources.
CREATE FUNCTION crest_private.owner_book177(tenant uuid, first_on date, last_on date)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH ledger AS MATERIALIZED (
    SELECT l.id AS line,e.id AS event,e.template,e.template_version,e.effective_on,e.posted_at,
           j.id AS entry_id,e.group_id,e.period_id,l.debit_cents,l.credit_cents,
           l.money_movement_id,l.allocation_event_id,l.tax_payable_movement_id,
           a.id AS account,a.code,a.account_type,l.purpose,l.receivable_id,l.fund_lot_id,
           l.credit_cents::numeric-l.debit_cents::numeric AS amount,
           l.invoice_item_id,l.invoice_credit_id,l.tip_realization_id,l.tip_return_id,
           e.payment_id,e.collection_failure_id,e.collection_failure_settlement_id,e.collection_failure_recredit_id,
           e.posted_expense_id,e.supplier_payable_id
    FROM crest.financial_events e JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
    JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
    JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
    WHERE e.business_id=tenant AND e.effective_on<=last_on
  ), names AS MATERIALIZED (
    SELECT DISTINCT ON (v.account_id) v.account_id,v.name
    FROM crest.account_versions v WHERE v.business_id=tenant ORDER BY v.account_id,v.version DESC
  ), income AS (
    SELECT l.*,coalesce(i.customer_id,p.customer_id,lot.customer_id,cs.customer_id,cr.customer_id) AS customer,
           item.id AS item,i.id AS invoice,i.invoice_number,i.job_id,sv.name AS service,
           coalesce(i.location_snapshot#>>'{snapshot,city}',i.location_snapshot->>'city') AS city,
           lead.source_snapshot->>'label' AS origin,
           l.effective_on>=first_on AS in_period,
           l.account_type IN ('revenue','contra_revenue') AND l.code IN ('4000','4900','4910') AS is_service,
           l.account_type='revenue' AND l.code='4100' AS is_tip
    FROM ledger l
    LEFT JOIN crest.invoice_credits ic ON (ic.business_id,ic.id)=(tenant,l.invoice_credit_id)
    LEFT JOIN crest.invoice_items item ON (item.business_id,item.id)=(tenant,coalesce(l.invoice_item_id,ic.invoice_item_id))
    LEFT JOIN crest.invoices i ON (i.business_id,i.id)=(tenant,item.invoice_id)
    LEFT JOIN crest.agreements contract ON (contract.business_id,contract.id)=(tenant,item.agreement_id)
    LEFT JOIN crest.quote_families family ON (family.business_id,family.id)=(tenant,contract.family_id)
    LEFT JOIN crest.leads lead ON (lead.business_id,lead.id)=(tenant,family.lead_id)
    LEFT JOIN crest.service_versions sv ON (sv.business_id,sv.id)=(tenant,item.service_version_id)
    LEFT JOIN crest.tip_returns tr ON (tr.business_id,tr.id)=(tenant,l.tip_return_id)
    LEFT JOIN crest.tip_realizations tip ON (tip.business_id,tip.id)=(tenant,coalesce(l.tip_realization_id,tr.tip_realization_id))
    LEFT JOIN crest.customer_fund_lots lot ON (lot.business_id,lot.id)=(tenant,tip.fund_lot_id)
    LEFT JOIN crest.collection_failures failure ON (failure.business_id,failure.id)=(tenant,l.collection_failure_id)
    LEFT JOIN crest.payments p ON (p.business_id,p.id)=(tenant,coalesce(l.payment_id,failure.payment_id))
    LEFT JOIN crest.collection_failure_settlements cs ON (cs.business_id,cs.id)=(tenant,l.collection_failure_settlement_id)
    LEFT JOIN crest.collection_failure_recredits cr ON (cr.business_id,cr.id)=(tenant,l.collection_failure_recredit_id)
    WHERE l.account_type IN ('revenue','contra_revenue','expense') AND l.template<>'P27'
      AND (l.effective_on>=first_on OR l.code IN ('4000','4900','4910','4100'))
  ), ar AS (
    SELECT receivable_id AS id,-sum(amount) AS cents,min(effective_on) AS first_on
    FROM ledger WHERE receivable_id IS NOT NULL AND account_type='asset'
    GROUP BY receivable_id HAVING sum(amount)<0
  ), funds AS (
    SELECT fund_lot_id AS id,sum(amount) AS cents,min(effective_on) AS first_on
    FROM ledger WHERE code='2000' AND fund_lot_id IS NOT NULL
    GROUP BY fund_lot_id HAVING sum(amount)>0
  ), suspense AS (
    SELECT item_id AS id,cents FROM crest_private.owner_positions177(tenant,last_on) WHERE cents>0
  )
  SELECT 'journal',l.line,l.effective_on,n.name,
    jsonb_strip_nulls(jsonb_build_object(
      'category',l.code,'account',l.account,'accountType',l.account_type,'classification',l.purpose,
      'groupId',l.group_id,'entry',l.entry_id,'event',l.event,'period',l.period_id,'posted',l.posted_at,
      'template',l.template,'templateVersion',l.template_version::text,
      'debit',l.debit_cents::text,'credit',l.credit_cents::text,'movementId',l.money_movement_id,
      'taxMovement',l.tax_payable_movement_id,'allocation',l.allocation_event_id,
      'item',l.invoice_item_id,'receivable',l.receivable_id,'fund',l.fund_lot_id,
      'creditId',l.invoice_credit_id,'tip',l.tip_realization_id,'payment',l.payment_id,
      'expense',l.posted_expense_id,'payable',l.supplier_payable_id)),
    jsonb_build_object('journalLines',1,'debitCents',l.debit_cents,'creditCents',l.credit_cents)
  FROM ledger l JOIN names n ON n.account_id=l.account
  WHERE l.effective_on>=first_on
  UNION ALL
  SELECT 'trial',l.account,last_on,n.name,
    jsonb_build_object('account',l.account,'category',l.code,'accountType',l.account_type,
      'periodDebit',coalesce(sum(l.debit_cents) FILTER (WHERE l.effective_on>=first_on),0)::text,
      'periodCredit',coalesce(sum(l.credit_cents) FILTER (WHERE l.effective_on>=first_on),0)::text,
      'debit',greatest(0,-sum(l.amount))::text,'credit',greatest(0,sum(l.amount))::text),
    jsonb_build_object('trialAccounts',1,'balanceDebitsCents',greatest(0,-sum(l.amount)),
      'balanceCreditsCents',greatest(0,sum(l.amount)))
  FROM ledger l JOIN names n ON n.account_id=l.account
  GROUP BY l.account,l.code,l.account_type,n.name
  UNION ALL
  SELECT 'invoice',i.id,i.issued_on,c.display_name,
    jsonb_strip_nulls(jsonb_build_object('customer',i.customer_id,'job',i.job_id,'invoiceNumber',i.invoice_number::text,
      'due',i.due_on,'net',sum(t.net_cents)::text,'tax',sum(t.tax_cents)::text,'discount',sum(t.discount_net_cents)::text)),
    jsonb_build_object('invoicedCents',i.total_cents)
  FROM crest.invoices i JOIN crest.invoice_items t ON (t.business_id,t.invoice_id)=(i.business_id,i.id)
  JOIN crest.customers c ON (c.business_id,c.id)=(i.business_id,i.customer_id)
  WHERE i.business_id=tenant AND i.issued_on BETWEEN first_on AND last_on
  GROUP BY i.id,c.display_name
  UNION ALL
  SELECT 'reconciliation',s.id,s.ends_on,'Statement ending '||to_char(s.ends_on,'YYYY-MM-DD'),
    jsonb_strip_nulls(jsonb_build_object('from',s.starts_on,'account',s.account_id,'fileSha256',s.file_sha256,
      'openingCents',s.opening_cents::text,'closingCents',s.closing_cents::text,'signedRowsCents',s.signed_rows_cents::text,
      'differenceCents',s.statement_difference_cents::text,'count',s.row_count::text,
      'status',CASE WHEN r.id IS NULL THEN 'pending' ELSE 'approved' END,
      'approval',r.id,'approvedAt',r.approved_at,'generation',r.generation::text)),
    jsonb_build_object('statementCount',1)
  FROM crest.statement_imports s
  LEFT JOIN LATERAL (SELECT a.id,a.generation,a.approved_at FROM crest.statement_reconciliations a
    WHERE (a.business_id,a.statement_id)=(s.business_id,s.id) ORDER BY a.generation DESC,a.approved_at DESC LIMIT 1) r ON true
  WHERE s.business_id=tenant AND s.ends_on BETWEEN first_on AND last_on
  UNION ALL
  SELECT 'line',l.line,l.effective_on,coalesce(c.display_name,l.purpose),
    jsonb_strip_nulls(jsonb_build_object(
      'customer',coalesce(l.customer::text,'Unallocated'),'customerName',c.display_name,
      'invoice',l.invoice,'invoiceNumber',l.invoice_number,'job',l.job_id,'item',l.item,
      'event',l.event,'template',l.template,'category',l.code,'account',l.account,
      'classification',l.purpose,'expense',l.posted_expense_id,'payable',l.supplier_payable_id,
      'service',coalesce(l.service,'Unallocated'),'area',coalesce(nullif(btrim(l.city),''),'Unallocated'),
      'source',coalesce(l.origin,'Unallocated'))),
    jsonb_strip_nulls(jsonb_build_object(
      'grossServiceCents',CASE WHEN l.in_period AND l.code='4000' THEN l.amount END,
      'netServiceCents',CASE WHEN l.in_period AND l.is_service THEN l.amount END,
      'discountCents',CASE WHEN l.in_period AND l.code='4900' THEN -l.amount END,
      'returnCents',CASE WHEN l.in_period AND l.code='4910' THEN -l.amount END,
      'tipCents',CASE WHEN l.in_period AND l.is_tip THEN l.amount END,
      'otherRevenueCents',CASE WHEN l.in_period AND NOT l.is_tip AND NOT l.is_service AND l.account_type<>'expense' THEN l.amount END,
      'revenueCents',CASE WHEN l.in_period AND l.account_type<>'expense' THEN l.amount END,
      'expenseCents',CASE WHEN l.in_period AND l.account_type='expense' THEN -l.amount END,
      'incomeCents',CASE WHEN l.in_period THEN l.amount END,
      'lifetimeCents',CASE WHEN l.is_service OR l.is_tip THEN l.amount END))
  FROM income l LEFT JOIN crest.customers c ON (c.business_id,c.id)=(tenant,l.customer)
  UNION ALL
  SELECT 'receivable',r.id,ar.first_on,c.display_name,
    jsonb_strip_nulls(jsonb_build_object(
      'customer',r.customer_id,'invoice',r.invoice_id,'due',r.due_on,'opening',r.opening_origin_id,
      'aging',CASE WHEN r.due_on IS NULL THEN 'Unknown due date' WHEN r.due_on>=last_on THEN 'Current'
                   WHEN last_on-r.due_on<=30 THEN '1–30 days' WHEN last_on-r.due_on<=60 THEN '31–60 days'
                   WHEN last_on-r.due_on<=90 THEN '61–90 days' ELSE '91+ days' END)),
    jsonb_strip_nulls(jsonb_build_object(
      'receivableCents',ar.cents,'overdueCents',CASE WHEN r.due_on<last_on THEN ar.cents END,
      'overdueItems',CASE WHEN r.due_on<last_on THEN 1 END,
      'unknownDueCents',CASE WHEN r.due_on IS NULL THEN ar.cents END))
  FROM ar JOIN crest.receivable_items r ON (r.business_id,r.id)=(tenant,ar.id)
  JOIN crest.customers c ON (c.business_id,c.id)=(tenant,r.customer_id)
  UNION ALL
  SELECT 'fund',f.id,bal.first_on,c.display_name,
         jsonb_build_object('customer',f.customer_id,'originId',f.origin_id),
         jsonb_build_object('heldCents',bal.cents,'heldLots',1)
  FROM funds bal JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(tenant,bal.id)
  JOIN crest.customers c ON (c.business_id,c.id)=(tenant,f.customer_id)
  UNION ALL
  SELECT 'suspense',u.id,u.actual_on,u.kind,jsonb_build_object('due',u.resolution_due_on,'event',u.event_id),
         jsonb_build_object(CASE WHEN u.kind='outflow' THEN 'unknownOutCents' ELSE 'unknownInCents' END,s.cents,
                            'unclassifiedItems',1)
  FROM suspense s JOIN crest.unclassified_money_items u ON (u.business_id,u.id)=(tenant,s.id)
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_book177(uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_book177(uuid,date,date) TO crest_finance_account_owner;

-- Keep gross customer money distinct from income, chargebacks, returns
-- and transfers. Recredit and retry events remain visible on their own day.
CREATE FUNCTION crest_private.owner_cash177(tenant uuid, first_on date, last_on date)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH components AS (
    SELECT a.event_id,sum(a.cents) AS applied FROM crest.allocation_events a
    WHERE a.business_id=tenant GROUP BY a.event_id
  ), transactions AS (
    SELECT 'payment' AS kind,p.id,p.customer_id,p.actual_on,p.gross_cents AS signed,
      jsonb_build_object('receivedCents',p.gross_cents,'appliedCents',coalesce(a.applied,0),
        'receivedTipsCents',coalesce(tip.original_cents,0),'excessCents',coalesce(extra.original_cents,0)) AS parts
    FROM crest.payments p JOIN crest.financial_events e ON (e.business_id,e.payment_id)=(p.business_id,p.id)
    LEFT JOIN components a ON a.event_id=e.id
    LEFT JOIN crest.customer_fund_lots tip ON (tip.business_id,tip.receipt_tip_event_id)=(p.business_id,e.id)
    LEFT JOIN crest.customer_fund_lots extra ON (extra.business_id,extra.receipt_event_id)=(p.business_id,e.id)
    WHERE p.business_id=tenant AND e.template='P03'
    UNION ALL
    -- Bank date, net of attribution corrections known by the report cutoff.
    -- The later application or tip classification never collects cash again.
    SELECT 'identified_receipt',d.id,d.target_id,i.actual_on,x.held,
      jsonb_build_object('receivedCents',x.held,'excessCents',x.held)
    FROM crest.clearing_decisions d JOIN crest.unclassified_money_items i
      ON (i.business_id,i.id)=(d.business_id,d.item_id)
    CROSS JOIN LATERAL (
      SELECT d.cents-coalesce(sum(r.cents),0) AS held FROM crest.clearing_decisions r
      WHERE (r.business_id,r.reverses_id)=(tenant,d.id) AND r.effective_on<=last_on
    ) x
    WHERE d.business_id=tenant AND d.cause='customer_payment' AND d.action='classify'
      AND d.effective_on<=last_on AND x.held>0
    UNION ALL
    SELECT 'service_return',r.id,f.customer_id,r.actual_on,-r.cents,
      jsonb_build_object('refundedCents',r.cents,'refundServiceCents',r.cents)
    FROM crest.service_credit_refunds r JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(r.business_id,r.fund_lot_id)
    WHERE r.business_id=tenant
    UNION ALL
    SELECT 'fund_return',r.id,f.customer_id,r.actual_on,-r.cents,
      jsonb_build_object('refundedCents',r.cents,'refundFundsCents',r.cents)
    FROM crest.excess_receipt_returns r JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(r.business_id,r.fund_lot_id)
    WHERE r.business_id=tenant
    UNION ALL
    SELECT 'tip_return',r.id,f.customer_id,r.actual_on,-r.cents,
      jsonb_build_object('refundedCents',r.cents,'refundTipCents',r.cents)
    FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
    JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(t.business_id,t.fund_lot_id)
    WHERE r.business_id=tenant
    UNION ALL
    SELECT 'failure',r.id,p.customer_id,r.effective_on,-r.cents,jsonb_build_object('failedCents',r.cents)
    FROM crest.collection_failures r JOIN crest.payments p ON (p.business_id,p.id)=(r.business_id,r.payment_id)
    WHERE r.business_id=tenant
    UNION ALL
    SELECT 'recredit',r.id,r.customer_id,r.actual_on,r.last_cent-r.first_cent+1,
      jsonb_build_object('recoveredCents',r.last_cent-r.first_cent+1)
    FROM crest.collection_failure_recredits r WHERE r.business_id=tenant
    UNION ALL
    SELECT 'settlement',r.id,r.customer_id,r.actual_on,r.cents,jsonb_build_object('recoveredCents',r.cents)
    FROM crest.collection_failure_settlements r WHERE r.business_id=tenant
    UNION ALL
    SELECT 'refund_'||r.kind,r.id,f.customer_id,r.actual_on,CASE WHEN r.kind='retry' THEN -r.cents ELSE r.cents END,
      jsonb_build_object(CASE WHEN r.kind='retry' THEN 'retryCents' ELSE 'refundRecreditCents' END,r.cents)
    FROM crest.refund_transfer_adjustments r JOIN crest.customer_fund_lots f ON (f.business_id,f.id)=(r.business_id,r.fund_lot_id)
    WHERE r.business_id=tenant
  )
  SELECT t.kind,t.id,t.actual_on,c.display_name,jsonb_build_object('customer',t.customer_id,'classification',t.kind),
    t.parts||jsonb_build_object('netCashCents',t.signed)
  FROM transactions t JOIN crest.customers c ON (c.business_id,c.id)=(tenant,t.customer_id)
  WHERE t.actual_on BETWEEN first_on AND last_on
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_cash177(uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_cash177(uuid,date,date) TO crest_finance_account_owner;

-- Live action queues have no period filter. A reserved upload without a
-- verified original needs attention, but is not proof of a failed transfer.
CREATE FUNCTION crest_private.owner_attention177(tenant uuid, zone text)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  SELECT 'custody',c.id,NULL::date,replace(c.mode,'_',' '),jsonb_build_object('job',c.job_id),jsonb_build_object('inCustody',1)
  FROM crest.custody_cases c WHERE c.business_id=tenant AND c.state='held'
  UNION ALL
  SELECT 'statement',s.id,s.ends_on,'Statement',jsonb_build_object('account',s.account_id,'from',s.starts_on),
         jsonb_build_object('pendingStatements',1)
  FROM crest.statement_imports s WHERE s.business_id=tenant AND NOT EXISTS (
    SELECT FROM crest.statement_reconciliations r WHERE (r.business_id,r.statement_id)=(s.business_id,s.id))
  UNION ALL
  SELECT 'batch',s.operation_id,(s.committed_at AT TIME ZONE zone)::date,s.result#>>'{data,source}',
         jsonb_build_object('classification','Reference history only'),jsonb_build_object('pendingHistory',1)
  FROM crest_private.operations s WHERE s.business_id=tenant AND s.state='committed' AND s.command_type='owner.history.stage'
    AND NOT EXISTS(SELECT FROM crest_private.owner_heads177(tenant,'owner.history.decide') h WHERE h.target=s.operation_id)
  UNION ALL
  SELECT 'expense',r.expense_id,(r.recorded_at AT TIME ZONE zone)::date,'Expense review',
         jsonb_build_object('revision',r.revision::text),jsonb_build_object('unpostedExpenses',1)
  FROM crest.expense_revisions r WHERE r.business_id=tenant
    AND NOT EXISTS(SELECT FROM crest.expense_revisions n WHERE (n.business_id,n.expense_id)=(r.business_id,r.expense_id) AND n.revision>r.revision)
    AND NOT EXISTS(SELECT FROM crest.posted_expenses p WHERE (p.business_id,p.expense_id)=(r.business_id,r.expense_id))
    AND r.payload->>'voided' IS DISTINCT FROM 'true'
  UNION ALL
  SELECT 'outcome',w.id,(j.completed_at AT TIME ZONE zone)::date,c.display_name,
         jsonb_build_object('job',j.id,'customer',j.customer_id,'partition',w.partition_id),
         jsonb_build_object('unbilledParts',1,'unbilledCents',w.completed_cents)
  FROM crest.work_scope_outcomes w JOIN crest.jobs j ON (j.business_id,j.id)=(w.business_id,w.job_id)
  JOIN crest.customers c ON (c.business_id,c.id)=(j.business_id,j.customer_id)
  WHERE w.business_id=tenant AND w.outcome='completed'
    AND NOT EXISTS(SELECT FROM crest.invoice_items i WHERE (i.business_id,i.outcome_id)=(w.business_id,w.id))
  UNION ALL
  SELECT 'photo',p.id,(p.reserved_at AT TIME ZONE zone)::date,'Custody photo',
         jsonb_build_object('job',p.job_id),jsonb_build_object('unverifiedUploads',1)
  FROM crest.custody_photo_attempts p WHERE p.business_id=tenant AND NOT EXISTS (
    SELECT FROM crest.custody_photo_originals o WHERE (o.business_id,o.photo_id)=(p.business_id,p.id))
  UNION ALL
  SELECT 'receipt',r.receipt_id,(r.recorded_at AT TIME ZONE zone)::date,'Receipt',
         jsonb_build_object('expense',r.expense_id),jsonb_build_object('unverifiedUploads',1)
  FROM crest.expense_receipt_revisions r WHERE r.business_id=tenant AND r.candidate IS NULL
    AND NOT EXISTS(SELECT FROM crest.expense_receipt_revisions n WHERE (n.business_id,n.receipt_id)=(r.business_id,r.receipt_id) AND n.revision>r.revision)
  UNION ALL
  SELECT 'bill_original',s.id,(s.reserved_at AT TIME ZONE zone)::date,'Supplier bill',
         jsonb_build_object('bill',s.bill_id),jsonb_build_object('unverifiedUploads',1)
  FROM crest.supplier_bill_original_intents s WHERE s.business_id=tenant AND NOT EXISTS (
    SELECT FROM crest.supplier_bill_originals o WHERE (o.business_id,o.id)=(s.business_id,s.id))
  UNION ALL
  SELECT 'opening_original',s.id,(s.recorded_at AT TIME ZONE zone)::date,'Opening evidence',
         '{}'::jsonb,jsonb_build_object('unverifiedUploads',1)
  FROM crest.opening_document_intents s WHERE s.business_id=tenant AND NOT EXISTS (
    SELECT FROM crest.opening_document_originals o WHERE (o.business_id,o.id)=(s.business_id,s.id))
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_attention177(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_attention177(uuid,text) TO crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_session_owner;
GRANT EXECUTE ON FUNCTION crest_commands.authorize_source_export_read(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid)
  TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_owner_activity177(
  credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text,
  expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamptz, requested_business uuid,
  from_on date, through_on date, metric text, dimension text, group_key text, row_offset integer, expected_snapshot text,
  bulk boolean DEFAULT false
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog, pg_temp
SET row_security=on SET timezone='UTC' AS $report$
DECLARE
  authority jsonb;
  zone text;
  today date;
  as_of date;
  starts timestamptz;
  ends timestamptz;
  report jsonb;
  observed timestamptz := statement_timestamp();
  page_size integer := CASE WHEN bulk THEN 500 ELSE 50 END;
BEGIN
  IF bulk THEN
    authority := crest_commands.authorize_source_export_read($1,$2,$3,$4,$5,$6,$7,$8);
  ELSE
    authority := crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  END IF;
  zone := authority->>'timezone';
  today := (observed AT TIME ZONE zone)::date;
  IF from_on IS NULL AND through_on IS NULL AND metric IS NULL THEN
    from_on := today;
    through_on := today;
  END IF;
  IF from_on IS NULL OR through_on IS NULL OR from_on<DATE '1900-01-01' OR through_on>DATE '9999-12-31'
     OR through_on<from_on OR row_offset IS NULL OR row_offset<0 OR row_offset%page_size<>0
     OR bulk IS NULL OR (bulk AND (dimension IS NOT NULL OR metric IS NULL))
     OR (metric='workbookRows' AND NOT bulk)
     OR (metric IS NULL AND (dimension IS NOT NULL OR row_offset<>0 OR expected_snapshot IS NOT NULL))
     OR (metric IS NOT NULL AND (metric !~ '^[a-z][a-zA-Z]{1,50}$' OR expected_snapshot IS NULL OR expected_snapshot !~ '^[a-f0-9]{64}$'))
     OR (dimension IS NULL AND group_key IS NOT NULL) OR octet_length(group_key)>4096
     OR dimension NOT IN ('customer','service','area','source','category','movement','vehicle','purpose','status','aging','outcome','classification')
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPORT_REQUEST_REQUIRED'; END IF;
  PERFORM set_config('crest.business_id',requested_business::text,true);
  as_of := least(through_on,today);
  starts := from_on::timestamp AT TIME ZONE zone;
  ends := (through_on+1)::timestamp AT TIME ZONE zone;

  -- A single MVCC statement produces both the accounting proof and every
  -- total/detail. Changing the sources between pages requires a fresh report.
  WITH controls AS MATERIALIZED (
    SELECT crest_private.unclassified_report_context176(requested_business,as_of,zone) AS proof
  ), trips AS MATERIALIZED (
    SELECT * FROM crest_private.owner_trips177(requested_business,zone)
  ), facts AS MATERIALIZED (
    SELECT * FROM crest_private.owner_work177(requested_business,zone,starts,ends,observed)
    UNION ALL SELECT * FROM crest_private.owner_book177(requested_business,from_on,as_of)
    UNION ALL SELECT * FROM crest_private.owner_cash177(requested_business,from_on,as_of)
    UNION ALL SELECT * FROM crest_private.owner_attention177(requested_business,zone)
    UNION ALL SELECT * FROM trips WHERE on_date BETWEEN from_on AND through_on
    UNION ALL SELECT 'trip_review',source_id,on_date,title,dimensions,
        jsonb_strip_nulls(jsonb_build_object('needsMileage',measures->'missingMileage','travelling',measures->'openLegs'))
        FROM trips WHERE measures ?| ARRAY['missingMileage','openLegs']
  ), totals AS (
    SELECT coalesce(jsonb_object_agg(key,total::text),'{}'::jsonb) AS amounts FROM (
      SELECT m.key,sum(m.value::numeric) AS total FROM facts f CROSS JOIN LATERAL jsonb_each_text(f.measures) m
      GROUP BY m.key
    ) s
  ), signature AS (
    SELECT encode(sha256(convert_to(
      jsonb_build_array(requested_business,zone,from_on,through_on,as_of)::text||
      coalesce(string_agg(encode(sha256(convert_to(to_jsonb(f)::text,'UTF8')),'hex'),'' ORDER BY source,source_id),''),
      'UTF8')),'hex') AS digest FROM facts f
  ), selected AS (
    SELECT f.source,f.source_id,f.on_date,f.title,f.dimensions,coalesce(f.dimensions->>dimension,'Unallocated') AS bucket,
           f.measures->>metric AS amount,metric AS part
    FROM facts f WHERE metric IS NOT NULL AND metric<>'workbookRows' AND f.measures ? metric
    UNION ALL
    SELECT f.source,f.source_id,f.on_date,f.title,f.dimensions||jsonb_build_object('sheet',m.key),NULL,m.value,m.key
    FROM facts f CROSS JOIN LATERAL jsonb_each_text(f.measures) m
    WHERE metric='workbookRows' AND m.key IN ('journalLines','trips','netServiceCents','netCashCents','receivableCents',
      'heldCents','expenseCents','trialAccounts','invoicedCents','receivedCents','statementCount','completedJobs')
  ), breakdown AS (
    SELECT bucket,CASE WHEN dimension='customer' THEN
           max(coalesce(dimensions->>'customerName',title)) ELSE bucket END AS label,
           sum(amount::numeric) AS amount,count(*) AS records
    FROM selected WHERE dimension IS NOT NULL AND group_key IS NULL GROUP BY bucket
  ), detail AS (
    SELECT * FROM selected WHERE dimension IS NULL OR bucket=group_key
  ), pages AS (
    SELECT count(*) AS size,'groups' AS mode,
      (SELECT jsonb_agg(jsonb_build_object('key',bucket,'label',label,'amount',amount::text,'count',records::text)
                        ORDER BY amount DESC,bucket)
       FROM (SELECT * FROM breakdown ORDER BY amount DESC,bucket OFFSET row_offset LIMIT 50) batch) AS rows
    FROM breakdown WHERE dimension IS NOT NULL AND group_key IS NULL
    UNION ALL
    SELECT count(*),'sources',
      (SELECT jsonb_agg(jsonb_build_object('kind',source,'id',source_id,'day',on_date,'label',title,'amount',amount,'details',dimensions)
                        ORDER BY on_date DESC NULLS LAST,source,source_id,part)
       FROM (SELECT * FROM detail ORDER BY on_date DESC NULLS LAST,source,source_id,part OFFSET row_offset LIMIT page_size) batch)
    FROM detail
  )
  SELECT jsonb_build_object(
    'version',1,'businessId',requested_business,'currency','USD','timeZone',zone,
    'fromOn',from_on,'throughOn',through_on,'asOf',as_of,'observedAt',proof->'observedAt',
    'coverageStart',proof->'coverageStart','openingIncluded',proof#>'{coverage,openingBalancesIncluded}',
    'postedEvents',proof->'postedEventCount','snapshot',digest,'totals',amounts,
    'metric',metric,'dimension',dimension,'group',group_key,'offset',row_offset,
    'totalRows',size::text,'rows',coalesce(rows,'[]'::jsonb))
  INTO STRICT report FROM controls CROSS JOIN totals CROSS JOIN signature CROSS JOIN pages
  WHERE mode=CASE WHEN dimension IS NOT NULL AND group_key IS NULL THEN 'groups' ELSE 'sources' END
    AND proof->>'businessId'=requested_business::text AND proof->>'currency'='USD'
    AND NOT EXISTS(SELECT FROM jsonb_each_text(proof->'controls') WHERE value<>'true')
    AND coalesce(amounts->>'unknownOutCents','0')=proof#>>'{suspense,unresolvedOutflowCents}'
    AND coalesce(amounts->>'unknownInCents','0')=proof#>>'{suspense,unresolvedInflowCents}';
  IF bulk THEN
    PERFORM crest_commands.authorize_source_export_read($1,$2,$3,$4,$5,$6,$7,$8);
  ELSE
    PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  END IF;
  IF expected_snapshot IS NOT NULL AND expected_snapshot IS DISTINCT FROM report->>'snapshot' THEN
    RETURN jsonb_build_object('changed',true);
  END IF;
  RETURN report;
END $report$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_activity177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date,text,text,text,integer,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_activity177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date,text,text,text,integer,text,boolean) TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;

-- Schema 67 pinned these nine checks to the original custody column set.
-- The assembly verifies all 2,100 predecessor routines, owners and ACLs first.
-- Keep the fail-closed drift check in each command and change only the
-- reviewed column digest. No replacement of a missing or additional routine.
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $field_guard$
DECLARE
  prior constant text := 'afcc9a7a4ad42648c2f29067aaa86fdb755b59d66b11256c6e1f162d96b2901b';
  reviewed constant text := 'e21dc269ee9cd1ff7e3a8d4876abfe49bf20de50388712b160e4b6f11ca5c47c';
  changed integer := 0;
  original record;
  replacement text;
BEGIN
  IF (SELECT encode(sha256(convert_to(string_agg(n.nspname||'.'||c.relname||'.'||a.attname,chr(10)
        ORDER BY (n.nspname||'.'||c.relname||'.'||a.attname) COLLATE "C"),'UTF8')),'hex')
      FROM pg_namespace n JOIN pg_class c ON c.relnamespace=n.oid JOIN pg_attribute a ON a.attrelid=c.oid
      WHERE n.nspname='crest' AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped)
      IS DISTINCT FROM reviewed
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FIELD_COLUMNS_REQUIRED'; END IF;
  FOR original IN
    SELECT p.oid,p.proname,p.proowner,p.proacl,p.prosecdef,pg_get_functiondef(p.oid) AS definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname IN ('crest_commands','crest_private') AND p.prokind='f' AND strpos(p.prosrc,prior)>0
  LOOP
    IF original.proname NOT IN ('book_job','cancel_scheduled_job','cancel_unfulfilled_job','field_source_context',
         'interrupt_mobile_job','quote_amendment_accepted_source_context','quote_amendment_accepted_source_plans',
         'record_support_trip','apply_quote_amendment_acceptance')
       OR length(original.definition)-length(replace(original.definition,prior,''))<>length(prior)
    THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FIELD_PREDECESSOR_REQUIRED'; END IF;
    replacement := replace(original.definition,prior,reviewed);
    EXECUTE replacement;
    IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=original.oid AND p.proowner=original.proowner
       AND p.proacl IS NOT DISTINCT FROM original.proacl AND p.prosecdef=original.prosecdef
       AND pg_get_functiondef(p.oid)=replacement)
    THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FIELD_GUARD_REQUIRED'; END IF;
    changed := changed+1;
  END LOOP;
  IF changed<>9 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FIELD_ROUTINES_REQUIRED'; END IF;
END $field_guard$;
