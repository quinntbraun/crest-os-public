-- Unregistered successor174 for retained P33/P34. Original19 financial fragments stay immutable.
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $current173_predecessor$
DECLARE actual_count integer; actual_sha256 text;
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) FROM supabase_migrations.schema_migrations)
 IS DISTINCT FROM $expected_history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"}]$expected_history$::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CURRENT173_PREDECESSOR_REQUIRED';
 END IF;
 SELECT routine_count,sha256 INTO actual_count,actual_sha256 FROM (WITH routines AS (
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
 IF actual_count<>1964 OR actual_sha256<>'16cdc63b5fd674855b9b17b650c88ffb5bf830497cd1d46bd1cef1f5258d300c' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CURRENT173_PREDECESSOR_REQUIRED';
 END IF;
END $current173_predecessor$;

RESET ROLE;
-- Original part: planning/proposals/unclassified_money_source.sql
-- Held successor construction after the exact closing168 assembly on167.
-- Not registered, admitted, installable or a posting capability.
RESET ROLE;
DO $baseline$
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>173
 OR to_regclass('crest.accounting_period_closes') IS NULL
 OR to_regclass('crest.unclassified_money_items') IS NOT NULL
 OR (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     WHERE n.nspname='crest' AND c.relname IN('external_money_evidence','money_movements','funding_origins','financial_events','money_channel_versions','account_mapping_versions')
     AND c.relkind='r' AND c.relowner='crest_schema_owner'::regrole AND c.relrowsecurity AND c.relforcerowsecurity)<>6
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_MONEY_SOURCE_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_money_items (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL REFERENCES crest.businesses(id),
 kind text NOT NULL CHECK(kind IN('outflow','inflow')),
 actual_on date NOT NULL CHECK(actual_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 cents bigint NOT NULL CHECK(cents>0),
 currency text NOT NULL CHECK(currency='USD'),
 channel_version_id uuid NOT NULL,
 clearing_mapping_id uuid NOT NULL,
 evidence_id uuid NOT NULL,
 event_id uuid NOT NULL,
 money_movement_id uuid NOT NULL,
 funding_origin_id uuid,
 evidence_reference text NOT NULL CHECK(char_length(evidence_reference) BETWEEN 1 AND 200 AND evidence_reference=btrim(evidence_reference) AND evidence_reference!~'[[:cntrl:]]'),
 evidence_sha256 text NOT NULL CHECK(evidence_sha256~'^[a-f0-9]{64}$'),
 approved_by uuid NOT NULL,
 approval_reference text NOT NULL CHECK(char_length(approval_reference) BETWEEN 1 AND 200 AND approval_reference=btrim(approval_reference) AND approval_reference!~'[[:cntrl:]]'),
 approval_sha256 text NOT NULL CHECK(approval_sha256~'^[a-f0-9]{64}$'),
 resolution_task_id uuid NOT NULL,
 resolution_assigned_actor_id uuid NOT NULL,
 resolution_due_on date NOT NULL CHECK(resolution_due_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 resolution_reason text NOT NULL CHECK(char_length(resolution_reason) BETWEEN 1 AND 1000 AND resolution_reason=btrim(resolution_reason) AND resolution_reason!~'[[:cntrl:]]'),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),
 UNIQUE(business_id,operation_id),
 UNIQUE(business_id,evidence_id),
 UNIQUE(business_id,event_id),
 UNIQUE(business_id,money_movement_id),
 UNIQUE(business_id,funding_origin_id),
 UNIQUE(business_id,resolution_task_id),
 CHECK((kind='inflow')=(funding_origin_id IS NOT NULL)),
 CHECK(approved_by=created_by AND resolution_assigned_actor_id=created_by),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,clearing_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,evidence_id) REFERENCES crest.external_money_evidence(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,money_movement_id) REFERENCES crest.money_movements(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,funding_origin_id) REFERENCES crest.funding_origins(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX unclassified_money_item_date ON crest.unclassified_money_items(business_id,actual_on,id);
CREATE INDEX unclassified_money_task_due ON crest.unclassified_money_items(business_id,resolution_due_on,id);
ALTER TABLE crest.unclassified_money_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_money_items FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_money_items FROM PUBLIC;
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_money_items FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_money_items FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_money_items FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
-- No runtime or command INSERT grant/policy until independent posting proof,
-- original-save recovery and complete source/recovery adoption are supplied.
GRANT SELECT ON crest.unclassified_money_items TO crest_finance_integrity_owner;
CREATE POLICY unclassified_money_integrity ON crest.unclassified_money_items FOR SELECT TO crest_finance_integrity_owner USING(true);
RESET ROLE;


RESET ROLE;
-- Original part: planning/proposals/unclassified_money_context.sql
-- Held source-context preparation. No posting, runtime grant or normal admission.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>173 OR to_regclass('crest.accounting_period_closes') IS NULL OR to_regclass('crest.unclassified_money_items') IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_MONEY_SOURCE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.unclassified_money_source_context(business uuid,actor uuid,epoch uuid,kind text,channel uuid,on_date date,zone text)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $context$
DECLARE v crest.money_channel_versions;m crest.account_mapping_versions;period jsonb;channel_end date;mapping_end date;mapping jsonb;identities jsonb;body jsonb;clearing_purpose text;
BEGIN
 IF kind IS NULL OR kind NOT IN('outflow','inflow') OR channel IS NULL OR on_date IS NULL OR on_date<DATE '1900-01-01' OR on_date>(clock_timestamp() AT TIME ZONE zone)::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_MONEY_INPUT_REQUIRED';END IF;
 SELECT crest_private.fictional_accounting_period_snapshot(p)||jsonb_build_object('operationId',p.operation_id,'state',CASE WHEN l.state='locked' THEN 'locked' ELSE 'open' END,'generation',coalesce(l.generation,0)::text) INTO period
 FROM crest.accounting_periods p LEFT JOIN LATERAL(SELECT h.state,h.generation FROM crest.accounting_period_locks h WHERE(h.business_id,h.period_id)=(p.business_id,p.id) ORDER BY h.generation DESC LIMIT 1)l ON true
 WHERE p.business_id=business AND p.time_zone=zone AND on_date BETWEEN p.starts_on AND p.through_on;
 IF period IS NULL OR period->>'state'<>'open' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_MONEY_OPEN_PERIOD_REQUIRED';END IF;
 SELECT * INTO v FROM crest.money_channel_versions x WHERE x.business_id=business AND x.id=crest_private.direct_receipt_channel(business,channel,on_date,zone);
 IF v.id IS NULL OR NOT v.active OR v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_MONEY_CHANNEL_REQUIRED';END IF;
 SELECT min(x.effective_from) INTO channel_end FROM crest.money_channel_versions x WHERE x.business_id=business AND x.channel_id=channel AND x.version>v.version;
 clearing_purpose:=CASE WHEN kind='outflow' THEN 'suspense_outflow' ELSE 'unidentified_inflow' END;
 SELECT selected.* INTO m FROM(SELECT x.* FROM crest.account_mapping_versions x WHERE x.business_id=business AND x.purpose=clearing_purpose AND x.effective_from<=on_date ORDER BY x.effective_from DESC LIMIT 1)selected
 JOIN crest.accounts a ON(a.business_id,a.id)=(selected.business_id,selected.account_id)
 JOIN LATERAL(SELECT x.active FROM crest.account_versions x WHERE(x.business_id,x.account_id)=(a.business_id,a.id) ORDER BY x.version DESC LIMIT 1)available ON available.active
 WHERE crest_private.fixed_finance_mapping_matches(clearing_purpose,a);
 IF m.id IS NULL OR m.account_id=v.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_MONEY_MAPPING_REQUIRED';END IF;
 SELECT min(x.effective_from) INTO mapping_end FROM crest.account_mapping_versions x WHERE x.business_id=business AND x.purpose=clearing_purpose AND x.version>m.version;
 SELECT crest_private.finance_mapping_snapshot(m)||jsonb_build_object('accountCode',a.code,'accountType',a.account_type,'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role,'currency',a.currency,'effectiveUntil',to_char(mapping_end,'YYYY-MM-DD')) INTO mapping FROM crest.accounts a WHERE(a.business_id,a.id)=(business,m.account_id);
 -- Read the shared evidence table across every economic family, never only
 -- suspense items. Refuse overflow rather than return a partial duplicate list.
 IF (SELECT count(*) FROM(SELECT 1 FROM crest.external_money_evidence x WHERE x.business_id=business LIMIT 10001)bounded)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_MONEY_IDENTITY_CAPACITY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',x.business_id,'providerNamespace',x.provider_namespace,'accountId',x.external_account_id,'envelopeId',x.id,'identity',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id)) ORDER BY x.id),'[]'::jsonb) INTO identities FROM crest.external_money_evidence x WHERE x.business_id=business;
 body:=jsonb_build_object('businessId',business,'recoveryEpoch',epoch,'ownerActorId',actor,'businessOn',to_char((clock_timestamp() AT TIME ZONE zone)::date,'YYYY-MM-DD'),'period',period,'channel',jsonb_build_object('versionId',v.id,'effectiveUntil',to_char(channel_end,'YYYY-MM-DD'),'channel',crest_private.money_channel_snapshot(v)),'clearingMapping',mapping,'externalEvidence',identities);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_MONEY_SOURCE_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $context$;
REVOKE ALL ON FUNCTION crest_private.unclassified_money_source_context(uuid,uuid,uuid,text,uuid,date,text) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_unclassified_money_context(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,kind text,channel uuid,on_date date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $read$
DECLARE auth jsonb;body jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 body:=crest_private.unclassified_money_source_context(business,actor,epoch,kind,channel,on_date,auth->>'timezone');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 RETURN body;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_money_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_outflow_posting.sql
-- Held P33 construction. No runtime grant, registration or release admission.
RESET ROLE;
DO $empty$ BEGIN
 IF EXISTS(SELECT FROM crest.unclassified_money_items) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_EMPTY_BASE_REQUIRED';END IF;
END $empty$;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.unclassified_money_items ADD COLUMN request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072);
ALTER TABLE crest.unclassified_money_items ADD COLUMN review_context jsonb NOT NULL CHECK(jsonb_typeof(review_context)='object' AND octet_length(review_context::text)<=131072);
ALTER TABLE crest.financial_events ADD COLUMN unclassified_money_item_id uuid;
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,unclassified_money_item_id);
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,unclassified_money_item_id) REFERENCES crest.unclassified_money_items(business_id,id);
ALTER TABLE crest.journal_lines ADD COLUMN unclassified_money_item_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,unclassified_money_item_id) REFERENCES crest.unclassified_money_items(business_id,id);
ALTER TABLE crest.money_movements ADD COLUMN unclassified_money_item_id uuid;
ALTER TABLE crest.money_movements ADD FOREIGN KEY(business_id,unclassified_money_item_id) REFERENCES crest.unclassified_money_items(business_id,id);
DO $checks$ DECLARE expression text;digest text;other_ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF digest<>'fcf501ade5e5f27d76fe4f792e44650a6b572b976bafa43612118550a261a6e2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_EVENT_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO other_ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id','unclassified_money_item_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((unclassified_money_item_id IS NULL AND (%s)) OR(unclassified_money_item_id IS NOT NULL AND (template=''P33'' AND template_version=1 AND event_sequence=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,other_ids);
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'a471a357668de6a8a1245a5c755e5867b69860d4ee8fa553419984920ef13ded' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_JOURNAL_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO other_ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','unclassified_money_item_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((unclassified_money_item_id IS NULL AND (%s)) OR(unclassified_money_item_id IS NOT NULL AND (num_nonnulls(%s)=0 AND ((purpose=''unclassified_outflow_clearing'' AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL AND debit_cents>0 AND credit_cents=0) OR(purpose=''unclassified_outflow_money'' AND fixed_mapping_id IS NULL AND money_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0))) IS TRUE))',expression,other_ids);
END $checks$;
GRANT SELECT,INSERT ON crest.unclassified_money_items TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.business_transfer_text(jsonb,integer) TO crest_finance_integrity_owner;
CREATE POLICY unclassified_outflow_read ON crest.unclassified_money_items FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_money_items','external_money_evidence','money_movements','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY unclassified_outflow_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.record'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY unclassified_outflow_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_outflow_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.record' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_outflow_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.record' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.record' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_outflow_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.record');
CREATE POLICY unclassified_outflow_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='unclassified_money_items');
CREATE POLICY unclassified_outflow_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='unclassified_money_items' AND entity_version=1 AND action='record' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.unclassified_uuid(value jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(value)='string' AND value#>>'{}'~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false);
$valid$;
CREATE FUNCTION crest_private.unclassified_document(value jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(value)='object' AND value ?& ARRAY['reference','sha256'] AND value-ARRAY['reference','sha256']='{}'::jsonb AND crest_private.business_transfer_text(value->'reference',200) AND jsonb_typeof(value->'sha256')='string' AND value->>'sha256'~'^[a-f0-9]{64}$',false);
$valid$;
CREATE FUNCTION crest_private.valid_unclassified_outflow_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(body)='object' AND octet_length(body::text)<=131072 AND body ?& ARRAY['schemaVersion','businessId','reference','kind','actualOn','sourceSha256','channel','cents','externalEvidence','approval','resolutionTask','reason'] AND body-ARRAY['schemaVersion','businessId','reference','kind','actualOn','sourceSha256','channel','cents','externalEvidence','approval','resolutionTask','reason']='{}'::jsonb AND body->'schemaVersion'='1'::jsonb AND body->>'kind'='outflow'
 AND crest_private.unclassified_uuid(body->'businessId') AND jsonb_typeof(body->'actualOn')='string' AND body->>'actualOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND jsonb_typeof(body->'sourceSha256')='string' AND body->>'sourceSha256'~'^[a-f0-9]{64}$'
 AND CASE WHEN jsonb_typeof(body->'cents')='string' AND body->>'cents'~'^[1-9][0-9]{0,18}$' THEN (body->>'cents')::numeric<=9223372036854775807 ELSE false END AND crest_private.business_transfer_text(body->'reason',1000)
 AND jsonb_typeof(body->'reference')='object' AND body->'reference' ?& ARRAY['operationId','recoveryEpoch','itemId','fundingOriginId'] AND (body->'reference')-ARRAY['operationId','recoveryEpoch','itemId','fundingOriginId']='{}'::jsonb AND crest_private.unclassified_uuid(body->'reference'->'operationId') AND crest_private.unclassified_uuid(body->'reference'->'recoveryEpoch') AND crest_private.unclassified_uuid(body->'reference'->'itemId') AND body->'reference'->'fundingOriginId'='null'::jsonb AND body->'reference'->>'operationId'<>body->'reference'->>'recoveryEpoch' AND body->'reference'->>'operationId'<>body->'reference'->>'itemId' AND body->'reference'->>'recoveryEpoch'<>body->'reference'->>'itemId'
 AND jsonb_typeof(body->'channel')='object' AND body->'channel' ?& ARRAY['channelId','version'] AND (body->'channel')-ARRAY['channelId','version']='{}'::jsonb AND crest_private.unclassified_uuid(body->'channel'->'channelId') AND jsonb_typeof(body->'channel'->'version')='string' AND body->'channel'->>'version'~'^[1-9][0-9]{0,18}$'
 AND jsonb_typeof(body->'externalEvidence')='object' AND body->'externalEvidence' ?& ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence'] AND (body->'externalEvidence')-ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'externalEvidence'->'envelopeId') AND crest_private.business_transfer_text(body->'externalEvidence'->'rawReference',1000) AND body->'externalEvidence'->>'confirmedOn'=body->>'actualOn' AND body->'externalEvidence'->>'signedCents'='-'||(body->>'cents') AND body->'externalEvidence'->>'providerStatus'='confirmed' AND crest_private.unclassified_document(body->'externalEvidence'->'evidence')
 AND jsonb_typeof(body->'externalEvidence'->'identity')='object' AND body->'externalEvidence'->'identity' ?& ARRAY['namespace','id'] AND (body->'externalEvidence'->'identity')-ARRAY['namespace','id']='{}'::jsonb AND jsonb_typeof(body->'externalEvidence'->'identity'->'namespace')='string' AND body->'externalEvidence'->'identity'->>'namespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' AND crest_private.business_transfer_text(body->'externalEvidence'->'identity'->'id',200)
 AND jsonb_typeof(body->'approval')='object' AND body->'approval' ?& ARRAY['actorId','evidence'] AND (body->'approval')-ARRAY['actorId','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'approval'->'actorId') AND crest_private.unclassified_document(body->'approval'->'evidence')
 AND jsonb_typeof(body->'resolutionTask')='object' AND body->'resolutionTask' ?& ARRAY['taskId','assignedActorId','dueOn','reason'] AND (body->'resolutionTask')-ARRAY['taskId','assignedActorId','dueOn','reason']='{}'::jsonb AND crest_private.unclassified_uuid(body->'resolutionTask'->'taskId') AND crest_private.unclassified_uuid(body->'resolutionTask'->'assignedActorId') AND jsonb_typeof(body->'resolutionTask'->'dueOn')='string' AND body->'resolutionTask'->>'dueOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND crest_private.business_transfer_text(body->'resolutionTask'->'reason',1000),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.unclassified_uuid(jsonb),crest_private.unclassified_document(jsonb),crest_private.valid_unclassified_outflow_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_uuid(jsonb),crest_private.unclassified_document(jsonb),crest_private.valid_unclassified_outflow_request(jsonb),crest_private.unclassified_money_source_context(uuid,uuid,uuid,text,uuid,date,text) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_outflow_receipt(item crest.unclassified_money_items) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',item.business_id,'itemId',item.id,'operationId',item.operation_id,'eventId',item.event_id,'moneyMovementId',item.money_movement_id,'body',item.request,'classificationResolved',false,'cleanCloseEligible',false);
$receipt$;
CREATE FUNCTION crest_private.verify_unclassified_outflow(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $proof$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;body jsonb;receipt jsonb;journal uuid;captured jsonb;fresh jsonb;identities jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,e.unclassified_money_item_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,i.operation_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,i.channel_version_id);SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,i.evidence_id);
 body:=i.request;receipt:=crest_private.unclassified_outflow_receipt(i);captured:=i.review_context;
 IF NOT crest_private.valid_unclassified_outflow_request(body) OR(i.kind,i.currency,i.funding_origin_id) IS DISTINCT FROM('outflow','USD',NULL::uuid) OR(e.template,e.template_version,e.event_sequence,e.effective_on,i.event_id) IS DISTINCT FROM('P33',1,1,i.actual_on,e.id)
 OR(body->>'businessId',body->'reference'->>'itemId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'channel'->>'channelId',body->'channel'->>'version',body->>'actualOn',body->>'cents',body->'externalEvidence'->>'envelopeId',body->>'reason') IS DISTINCT FROM(business::text,i.id::text,i.operation_id::text,o.recovery_epoch::text,v.channel_id::text,v.version::text,to_char(i.actual_on,'YYYY-MM-DD'),i.cents::text,x.id::text,i.reason)
 OR(body->'approval'->>'actorId',body->'approval'->'evidence'->>'reference',body->'approval'->'evidence'->>'sha256',body->'resolutionTask'->>'taskId',body->'resolutionTask'->>'assignedActorId',body->'resolutionTask'->>'dueOn',body->'resolutionTask'->>'reason',body->'externalEvidence'->'evidence'->>'reference',body->'externalEvidence'->'evidence'->>'sha256') IS DISTINCT FROM(i.created_by::text,i.approval_reference,i.approval_sha256,i.resolution_task_id::text,i.created_by::text,to_char(i.resolution_due_on,'YYYY-MM-DD'),i.resolution_reason,i.evidence_reference,i.evidence_sha256)
 OR(x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',i.actual_on,-i.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(i.operation_id,i.created_by,o.recovery_epoch) OR(o.command_type,o.actor_id,o.state,o.result_schema_version,o.result) IS DISTINCT FROM('finance.unclassified_outflow.record',i.created_by,'committed',1,receipt)
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.record',1,business,i.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR captured->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256'
 OR NOT EXISTS(SELECT FROM crest.money_movements mm WHERE(mm.business_id,mm.id,mm.event_id,mm.account_id,mm.evidence_id,mm.signed_cents,mm.unclassified_money_item_id)=(business,i.money_movement_id,event,v.account_id,x.id,-i.cents,i.id)) OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1
 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=(business,i.operation_id,i.created_by,'unclassified_money_items',i.id,1,'record',i.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_SOURCE_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',prior_evidence.business_id,'providerNamespace',prior_evidence.provider_namespace,'accountId',prior_evidence.external_account_id,'envelopeId',prior_evidence.id,'identity',jsonb_build_object('namespace',prior_evidence.id_namespace,'id',prior_evidence.external_id)) ORDER BY prior_evidence.id),'[]'::jsonb) INTO identities FROM crest.external_money_evidence prior_evidence WHERE prior_evidence.business_id=business AND EXISTS(SELECT FROM crest.money_movements mm JOIN crest.financial_events pe ON(pe.business_id,pe.id)=(mm.business_id,mm.event_id) JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(mm.business_id,mm.evidence_id)=(prior_evidence.business_id,prior_evidence.id) AND pg.commit_sequence<g.commit_sequence);
 fresh:=crest_private.unclassified_money_source_context(business,i.created_by,o.recovery_epoch,'outflow',v.channel_id,i.actual_on,e.time_zone);
 fresh:=(fresh-'sourceSha256')||jsonb_build_object('externalEvidence',identities,'businessOn',captured->'businessOn');
 IF (captured-'sourceSha256'-'externalEvidenceCount') IS DISTINCT FROM(fresh-'externalEvidence') OR captured->'externalEvidenceCount' IS DISTINCT FROM to_jsonb(jsonb_array_length(identities)) OR captured->>'sourceSha256' IS DISTINCT FROM encode(sha256(convert_to(((captured-'sourceSha256'-'externalEvidenceCount')||jsonb_build_object('externalEvidence',identities))::text,'UTF8')),'hex') OR(captured->>'businessOn')::date<i.actual_on OR(captured->>'businessOn')::date>(g.created_at AT TIME ZONE e.time_zone)::date OR(e.period_id::text,e.period_generation::text,i.clearing_mapping_id::text,i.channel_version_id::text) IS DISTINCT FROM(captured->'period'->>'id',captured->'period'->>'generation',captured->'clearingMapping'->>'id',captured->'channel'->>'versionId')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_REVIEW_SOURCE_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id) AS(SELECT m.account_id,'unclassified_outflow_clearing'::text,i.cents,0::bigint,m.id,NULL::uuid,i.id UNION ALL SELECT v.account_id,'unclassified_outflow_money',0,i.cents,NULL,i.money_movement_id,i.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,unclassified_money_item_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_JOURNAL_REQUIRED';END IF;
END $proof$;
CREATE FUNCTION crest_private.verify_unclassified_outflow_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $item$
BEGIN PERFORM crest_private.verify_unclassified_outflow(NEW.business_id,NEW.event_id);RETURN NULL;END $item$;
CREATE FUNCTION crest_private.require_unclassified_outflow_row_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE expected uuid;BEGIN
 IF TG_TABLE_NAME='money_movements' THEN SELECT unclassified_money_item_id INTO expected FROM crest.financial_events WHERE(business_id,id)=(NEW.business_id,NEW.event_id);
 ELSE SELECT e.unclassified_money_item_id INTO expected FROM crest.financial_events e JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);END IF;
 IF NEW.unclassified_money_item_id IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_ROW_OWNER_REQUIRED';END IF;RETURN NEW;
END $row$;
CREATE FUNCTION crest_private.verify_unclassified_outflow_operation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $operation$
DECLARE item crest.unclassified_money_items;BEGIN
 SELECT * INTO item FROM crest.unclassified_money_items WHERE(business_id,operation_id,created_by)=(NEW.business_id,NEW.operation_id,NEW.actor_id);
 IF item.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_OPERATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_unclassified_outflow(item.business_id,item.event_id);RETURN NULL;
END $operation$;
REVOKE ALL ON FUNCTION crest_private.require_unclassified_outflow_row_owner(),crest_private.verify_unclassified_outflow_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.require_unclassified_outflow_row_owner(),crest_private.verify_unclassified_outflow_operation() TO crest_schema_owner;
REVOKE ALL ON FUNCTION crest_private.unclassified_outflow_receipt(crest.unclassified_money_items),crest_private.verify_unclassified_outflow(uuid,uuid),crest_private.verify_unclassified_outflow_item() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_outflow_receipt(crest.unclassified_money_items) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_outflow_item() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE definition text;changed text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'78bba020293033486b1f620dd870b4229856a3825f5f419268f8549977987bd2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_DISPATCH_BASE_REQUIRED';END IF;
 changed:=replace(definition,'BEGIN IF EXISTS(SELECT FROM crest.financial_events',E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND unclassified_money_item_id IS NOT NULL) THEN PERFORM crest_private.verify_unclassified_outflow($1,$2);RETURN;END IF;\n IF EXISTS(SELECT FROM crest.financial_events');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_DISPATCH_BASE_REQUIRED';END IF;EXECUTE changed;
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_outflow_posted AFTER INSERT ON crest.unclassified_money_items DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_outflow_item();
CREATE TRIGGER unclassified_outflow_row_owner BEFORE INSERT ON crest.money_movements FOR EACH ROW EXECUTE FUNCTION crest_private.require_unclassified_outflow_row_owner();
CREATE TRIGGER unclassified_outflow_row_owner BEFORE INSERT ON crest.journal_lines FOR EACH ROW EXECUTE FUNCTION crest_private.require_unclassified_outflow_row_owner();
CREATE CONSTRAINT TRIGGER unclassified_outflow_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.record' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_outflow_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_unclassified_outflow(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $record$
DECLARE auth jsonb;context jsonb;digest text;claim uuid;saved crest_private.operations;i crest.unclassified_money_items;g uuid;event uuid:=gen_random_uuid();movement uuid:=gen_random_uuid();journal uuid;evidence uuid;receipt jsonb;
BEGIN
 IF NOT crest_private.valid_unclassified_outflow_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'approval'->>'actorId',body->'resolutionTask'->>'assignedActorId') IS DISTINCT FROM(business::text,operation::text,epoch::text,actor::text,actor::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_OUTFLOW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_outflow.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.unclassified_outflow.record' AND o.state='committed';IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 context:=crest_private.unclassified_money_source_context(business,actor,epoch,'outflow',(body->'channel'->>'channelId')::uuid,(body->>'actualOn')::date,auth->>'timezone');
 IF context->>'sourceSha256' IS DISTINCT FROM body->>'sourceSha256' OR context->'channel'->'channel'->>'version' IS DISTINCT FROM body->'channel'->>'version' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_OUTFLOW_SOURCE_CHANGED';END IF;
 evidence:=(body->'externalEvidence'->>'envelopeId')::uuid;
 INSERT INTO crest.external_money_evidence(id,business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(evidence,business,context->'channel'->'channel'->>'providerNamespace',(context->'channel'->'channel'->>'accountId')::uuid,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',(body->>'actualOn')::date,-(body->>'cents')::bigint,'USD');
 INSERT INTO crest.unclassified_money_items(id,business_id,kind,actual_on,cents,currency,channel_version_id,clearing_mapping_id,evidence_id,event_id,money_movement_id,funding_origin_id,evidence_reference,evidence_sha256,approved_by,approval_reference,approval_sha256,resolution_task_id,resolution_assigned_actor_id,resolution_due_on,resolution_reason,reason,operation_id,created_by,request,review_context) VALUES((body->'reference'->>'itemId')::uuid,business,'outflow',(body->>'actualOn')::date,(body->>'cents')::bigint,'USD',(context->'channel'->>'versionId')::uuid,(context->'clearingMapping'->>'id')::uuid,evidence,event,movement,NULL,body->'externalEvidence'->'evidence'->>'reference',body->'externalEvidence'->'evidence'->>'sha256',actor,body->'approval'->'evidence'->>'reference',body->'approval'->'evidence'->>'sha256',(body->'resolutionTask'->>'taskId')::uuid,actor,(body->'resolutionTask'->>'dueOn')::date,body->'resolutionTask'->>'reason',body->>'reason',operation,actor,body,(context-'externalEvidence')||jsonb_build_object('externalEvidenceCount',jsonb_array_length(context->'externalEvidence'))) RETURNING * INTO i;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id INTO g;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,unclassified_money_item_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(event,business,g,1,i.id,(context->'period'->>'id')::uuid,(context->'period'->>'generation')::bigint,i.actual_on,auth->>'timezone','P33',1);
 INSERT INTO crest.money_movements(id,business_id,event_id,account_id,evidence_id,signed_cents,unclassified_money_item_id) VALUES(movement,business,event,(context->'channel'->'channel'->>'accountId')::uuid,evidence,-i.cents,i.id);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,unclassified_money_item_id) VALUES(business,journal,(context->'clearingMapping'->>'accountId')::uuid,'unclassified_outflow_clearing',i.cents,0,i.clearing_mapping_id,i.id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,unclassified_money_item_id) VALUES(business,journal,(context->'channel'->'channel'->>'accountId')::uuid,'unclassified_outflow_money',0,i.cents,movement,i.id);
 receipt:=crest_private.unclassified_outflow_receipt(i);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'unclassified_money_items',i.id,1,'record',i.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
CREATE FUNCTION crest_commands.lookup_fictional_unclassified_outflow_original(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid,item uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;i crest.unclassified_money_items;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR item IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_OUTFLOW_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 SELECT * INTO i FROM crest.unclassified_money_items WHERE(business_id,id,operation_id,created_by)=(business,item,operation,actor);
 IF i.id IS NULL OR saved.command_type<>'finance.unclassified_outflow.record' OR saved.recovery_epoch<>original_epoch OR saved.result IS DISTINCT FROM crest_private.unclassified_outflow_receipt(i) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_outflow(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_outflow_history.sql
-- Held P33 historical proof. Original commit-time guards remain unchanged.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_outflow_historical_context(business uuid,event uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $history$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;v crest.money_channel_versions;m crest.account_mapping_versions;a crest.accounts;p crest.accounting_periods;generation bigint;channel_end date;mapping_end date;business_day date;period jsonb;mapping jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,e.unclassified_money_item_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,i.operation_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,i.channel_version_id);
 SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);
 SELECT * INTO STRICT p FROM crest.accounting_periods WHERE(business_id,id)=(business,e.period_id);
 business_day:=(i.review_context->>'businessOn')::date;
 IF p.created_at>g.created_at OR p.time_zone<>e.time_zone OR i.actual_on NOT BETWEEN p.starts_on AND p.through_on OR business_day<i.actual_on OR business_day>(g.created_at AT TIME ZONE e.time_zone)::date
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_PERIOD_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id)=(business,p.id) AND l.created_at<=g.created_at;
 IF generation%2<>0 OR e.period_generation<>generation THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_PERIOD_REQUIRED';END IF;
 period:=crest_private.fictional_accounting_period_snapshot(p)||jsonb_build_object('operationId',p.operation_id,'state','open','generation',generation::text);
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,v.account_id);
 IF v.created_at>g.created_at OR NOT v.active OR v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business' OR NOT crest_private.money_channel_account_matches(v.kind,v.ownership_scope,a)
 OR v.id IS DISTINCT FROM(SELECT c.id FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,v.channel_id) AND c.created_at<=g.created_at AND c.effective_from<=i.actual_on ORDER BY c.effective_from DESC LIMIT 1)
 OR(SELECT c.active FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,v.channel_id) AND c.created_at<=g.created_at AND c.effective_from<=business_day ORDER BY c.effective_from DESC LIMIT 1) IS DISTINCT FROM true
 OR(SELECT av.active FROM crest.account_versions av WHERE(av.business_id,av.account_id)=(business,v.account_id) AND av.created_at<=g.created_at ORDER BY av.version DESC LIMIT 1) IS DISTINCT FROM true
 OR NOT((v.opening_state='verified_zero' AND v.opening_on<=i.actual_on) OR(crest_private.opening_channel_approved(v,i.actual_on,e.time_zone) AND EXISTS(SELECT FROM crest.opening_cutovers c JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(c.business_id,c.group_id) WHERE c.business_id=business AND c.posted_at<=g.created_at AND og.commit_sequence<g.commit_sequence)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_CHANNEL_REQUIRED';END IF;
 SELECT min(c.effective_from) INTO channel_end FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,v.channel_id) AND c.version>v.version AND c.created_at<=g.created_at;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,m.account_id);
 IF m.created_at>g.created_at OR m.purpose<>'suspense_outflow' OR m.account_id=v.account_id OR NOT crest_private.fixed_finance_mapping_matches('suspense_outflow',a)
 OR m.id IS DISTINCT FROM(SELECT c.id FROM crest.account_mapping_versions c WHERE c.business_id=business AND c.purpose='suspense_outflow' AND c.created_at<=g.created_at AND c.effective_from<=i.actual_on ORDER BY c.effective_from DESC LIMIT 1)
 OR(SELECT av.active FROM crest.account_versions av WHERE(av.business_id,av.account_id)=(business,m.account_id) AND av.created_at<=g.created_at ORDER BY av.version DESC LIMIT 1) IS DISTINCT FROM true
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_MAPPING_REQUIRED';END IF;
 SELECT min(c.effective_from) INTO mapping_end FROM crest.account_mapping_versions c WHERE c.business_id=business AND c.purpose='suspense_outflow' AND c.version>m.version AND c.created_at<=g.created_at;
 mapping:=crest_private.finance_mapping_snapshot(m)||jsonb_build_object('accountCode',a.code,'accountType',a.account_type,'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role,'currency',a.currency,'effectiveUntil',to_char(mapping_end,'YYYY-MM-DD'));
 -- No source authority is minted here. The copied verifier reconstructs prior
 -- economic identities and recomputes the original captured fingerprint.
 RETURN jsonb_build_object('businessId',business,'recoveryEpoch',o.recovery_epoch,'ownerActorId',i.created_by,'businessOn',to_char(business_day,'YYYY-MM-DD'),'period',period,'channel',jsonb_build_object('versionId',v.id,'effectiveUntil',to_char(channel_end,'YYYY-MM-DD'),'channel',crest_private.money_channel_snapshot(v)),'clearingMapping',mapping);
END $history$;
REVOKE ALL ON FUNCTION crest_private.unclassified_outflow_historical_context(uuid,uuid) FROM PUBLIC;
DO $derive$ DECLARE definition text;changed text;needle text:='fresh:=crest_private.unclassified_money_source_context(business,i.created_by,o.recovery_epoch,''outflow'',v.channel_id,i.actual_on,e.time_zone);';BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_unclassified_outflow(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='50f5c7a3d837316acfb04c2cbcd3a4748a0a41ca8f4c64de0fbce53275e5f50b') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_PROOF_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef('crest_private.verify_unclassified_outflow(uuid,uuid)'::regprocedure) INTO definition;
 changed:=replace(definition,'CREATE OR REPLACE FUNCTION crest_private.verify_unclassified_outflow(','CREATE OR REPLACE FUNCTION crest_private.verify_unclassified_outflow_history(');
 IF changed=definition OR(length(changed)-length(replace(changed,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_PROOF_BASE_REQUIRED';END IF;
 changed:=replace(changed,needle,'fresh:=crest_private.unclassified_outflow_historical_context(business,event);');EXECUTE changed;
END $derive$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_outflow_history(uuid,uuid) FROM PUBLIC;
DO $dispatch$ DECLARE definition text;original text;prefix text:=E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND unclassified_money_item_id IS NOT NULL) THEN PERFORM crest_private.verify_unclassified_outflow($1,$2);RETURN;END IF;\n IF EXISTS(SELECT FROM crest.financial_events';BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 original:=replace(definition,prefix,'BEGIN IF EXISTS(SELECT FROM crest.financial_events');
 IF original=definition OR encode(sha256(convert_to(original,'UTF8')),'hex')<>'78bba020293033486b1f620dd870b4229856a3825f5f419268f8549977987bd2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_DISPATCH_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,'PERFORM crest_private.verify_unclassified_outflow($1,$2);','PERFORM crest_private.verify_unclassified_outflow_history($1,$2);');
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_outflow_identity_history.sql
-- Held P33 prefix proof: include approved zero-net receipt envelopes.
-- Existing accepted source bytes are preserved; only identity aggregation changes.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_prior_economic_identities(business uuid,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $identities$
DECLARE result jsonb;
BEGIN
 IF business IS NULL OR before_sequence IS NULL OR before_sequence<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_OUTFLOW_IDENTITY_PREFIX_REQUIRED';END IF;
 WITH eligible AS(
  SELECT mm.evidence_id AS id FROM crest.money_movements mm JOIN crest.financial_events e ON(e.business_id,e.id)=(mm.business_id,mm.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE mm.business_id=business AND mm.evidence_id IS NOT NULL AND g.commit_sequence<before_sequence
  UNION
  SELECT z.id FROM crest.external_money_evidence z JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id,f.zero_net_evidence_id)=(z.business_id,z.zero_net_receipt_payment_id,z.id)
  JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(f.business_id,f.payment_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE z.business_id=business AND z.signed_cents=0 AND f.net_cents=0 AND g.commit_sequence<before_sequence
 ),bounded AS(SELECT id FROM eligible LIMIT 10001)
 SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',x.business_id,'providerNamespace',x.provider_namespace,'accountId',x.external_account_id,'envelopeId',x.id,'identity',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id)) ORDER BY x.id),'[]'::jsonb) INTO result FROM crest.external_money_evidence x JOIN bounded b ON b.id=x.id WHERE x.business_id=business;
 IF jsonb_array_length(result)>10000 OR octet_length(result::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_OUTFLOW_IDENTITY_PREFIX_CAPACITY_REQUIRED';END IF;
 RETURN result;
END $identities$;
REVOKE ALL ON FUNCTION crest_private.unclassified_prior_economic_identities(uuid,bigint) FROM PUBLIC;
-- The exact prefix expression and accepted source bodies are pinned below.
DO $patch$ DECLARE signature text;expected text;definition text;changed text;needle text:=$needle$SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',prior_evidence.business_id,'providerNamespace',prior_evidence.provider_namespace,'accountId',prior_evidence.external_account_id,'envelopeId',prior_evidence.id,'identity',jsonb_build_object('namespace',prior_evidence.id_namespace,'id',prior_evidence.external_id)) ORDER BY prior_evidence.id),'[]'::jsonb) INTO identities FROM crest.external_money_evidence prior_evidence WHERE prior_evidence.business_id=business AND EXISTS(SELECT FROM crest.money_movements mm JOIN crest.financial_events pe ON(pe.business_id,pe.id)=(mm.business_id,mm.event_id) JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(mm.business_id,mm.evidence_id)=(prior_evidence.business_id,prior_evidence.id) AND pg.commit_sequence<g.commit_sequence);$needle$;BEGIN
 FOR signature,expected IN VALUES ('crest_private.verify_unclassified_outflow(uuid,uuid)','50f5c7a3d837316acfb04c2cbcd3a4748a0a41ca8f4c64de0fbce53275e5f50b'),('crest_private.verify_unclassified_outflow_history(uuid,uuid)','096a352e62285aa8f9c976f53054ee496d9c4622bac88cff5adc3220fe6d7791') LOOP
  IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')=expected) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_IDENTITY_PROOF_BASE_REQUIRED';END IF;
  SELECT pg_get_functiondef(signature::regprocedure) INTO definition;IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_IDENTITY_PROOF_BASE_REQUIRED';END IF;
  changed:=replace(definition,needle,'identities:=crest_private.unclassified_prior_economic_identities(business,g.commit_sequence);');EXECUTE changed;
 END LOOP;
END $patch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_outflow_retirement.sql
-- Held P33 explicit original-attempt retirement. Never changes a posted item.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY unclassified_outflow_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.retire' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_outflow_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.retire' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.retire' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_outflow_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.retire');
CREATE POLICY unclassified_outflow_retire_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.entity_id) AND o.command_type='finance.unclassified_outflow.retire'));
CREATE POLICY unclassified_outflow_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.actor_id,audit_events.entity_id) AND o.command_type='finance.unclassified_outflow.retire' AND o.state='pending'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $lookup$ DECLARE definition text;needle text:='IF NOT FOUND THEN RETURN jsonb_build_object(''state'',CASE WHEN original_epoch=review_epoch THEN ''absent'' ELSE ''review_required'' END);END IF;';extra text;BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='d257ce85d7a1dc483df100e49798515d354a1ed6a206d2e7ebc84d15adf13843') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef('crest_commands.lookup_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)'::regprocedure) INTO definition;
 IF(length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 extra:=$branch$
 IF saved.command_type='finance.unclassified_outflow.retire' THEN
  IF saved.result IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',saved.recovery_epoch,'itemId',item,'auditEventId',(saved.result->>'auditEventId')::uuid) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
$branch$;
 EXECUTE replace(definition,needle,needle||extra);
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_unclassified_outflow_original(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid,item uuid,reason text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claim uuid;event uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR item IS NULL OR operation=original_epoch OR operation=item OR original_epoch=item OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_OUTFLOW_RETIRE_INPUT_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'itemId',item,'auditEventId',event);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_outflow.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN
  result:=crest_commands.lookup_fictional_unclassified_outflow_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(event,business,operation,actor,actor,'operations',claim,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_unclassified_outflow_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved crest_private.operations;decision jsonb;
BEGIN
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_outflow.retire' THEN RETURN NULL;END IF;decision:=saved.result;
 IF(saved.state,saved.schema_version,saved.result_schema_version) IS DISTINCT FROM('committed',1,1)
 OR decision->>'originalEpoch' IS NULL OR decision->>'itemId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'itemId',(decision->>'itemId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.unclassified_money_items i WHERE(i.business_id,i.operation_id)=(saved.business_id,saved.operation_id)) OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id,a.id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id,(decision->>'auditEventId')::uuid) AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND crest_private.business_transfer_text(to_jsonb(a.reason),1000) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision) AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_unclassified_outflow_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_outflow_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_outflow_retire_operation AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.retire') EXECUTE FUNCTION crest_private.check_unclassified_outflow_retirement();
CREATE CONSTRAINT TRIGGER unclassified_outflow_retire_audit AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='operations' AND NEW.action='retire') EXECUTE FUNCTION crest_private.check_unclassified_outflow_retirement();
RESET ROLE;


RESET ROLE;
-- Original part: planning/proposals/unclassified_outflow_resolution_source.sql
-- Held P34 source preparation. Posting branches and runtime admission remain closed.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>173 OR to_regclass('crest.unclassified_outflow_resolutions') IS NOT NULL OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_unclassified_outflow_history(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='7f5b96024d30e3e2d5b342960dc527ab31c3b209ae979039c0e300e18e907acf') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_outflow_resolutions (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL,
 item_id uuid NOT NULL,
 event_id uuid NOT NULL,
 component_sequence integer NOT NULL CHECK(component_sequence>0),
 action text NOT NULL CHECK(action IN('classify','reverse')),
 cause text NOT NULL CHECK(cause IN('ordinary_expense','fixed_asset','prepaid','owner_distribution','payable_settlement','debt_principal','tax_payable_settlement','transfer_dispatch','bank_error_return')),
 cents bigint NOT NULL CHECK(cents>0),
 economic_on date NOT NULL CHECK(economic_on BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
 reverses_id uuid,
 original_source_sha256 text,
 source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 external_evidence_id uuid,
 money_movement_id uuid,
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),
 UNIQUE(business_id,item_id,id,source_sha256),
 UNIQUE(business_id,event_id,component_sequence),
 CHECK((action='classify' AND reverses_id IS NULL AND original_source_sha256 IS NULL) OR(action='reverse' AND reverses_id IS NOT NULL AND reverses_id<>id AND original_source_sha256 IS NOT NULL AND original_source_sha256~'^[a-f0-9]{64}$')),
 CHECK((cause='bank_error_return' AND external_evidence_id IS NOT NULL AND money_movement_id IS NOT NULL) OR(cause<>'bank_error_return' AND external_evidence_id IS NULL AND money_movement_id IS NULL)),
 FOREIGN KEY(business_id,item_id) REFERENCES crest.unclassified_money_items(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,item_id,reverses_id,original_source_sha256) REFERENCES crest.unclassified_outflow_resolutions(business_id,item_id,id,source_sha256) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,external_evidence_id) REFERENCES crest.external_money_evidence(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,money_movement_id) REFERENCES crest.money_movements(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX unclassified_resolution_item_history ON crest.unclassified_outflow_resolutions(business_id,item_id,event_id,component_sequence);
ALTER TABLE crest.unclassified_outflow_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_outflow_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_outflow_resolutions FROM PUBLIC;
GRANT SELECT ON crest.unclassified_outflow_resolutions TO crest_finance_integrity_owner;
CREATE POLICY unclassified_resolution_integrity ON crest.unclassified_outflow_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_outflow_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_outflow_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_outflow_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_outflow_resolution_preparation(business uuid,item uuid,epoch uuid,as_of_on date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $source$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;body jsonb;
BEGIN
 IF business IS NULL OR item IS NULL OR epoch IS NULL OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR as_of_on IS NULL OR as_of_on NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT * INTO i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,item) AND kind='outflow';
 IF i.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,i.event_id);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 PERFORM crest_private.verify_unclassified_outflow_history(business,e.id);
 IF i.actual_on>as_of_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_DATE_REQUIRED';END IF;
 -- There is no typed P34 posting/proof family installed yet. Never project
 -- unsupported records as valid classifications or silently omit them.
 IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.item_id)=(business,item)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_POSTING_NOT_IMPLEMENTED';END IF;
 body:=jsonb_build_object('profile','crest.unclassified-outflow-resolution-preparation.v1','recoveryEpoch',epoch,'binding',jsonb_build_object('businessId',business,'itemId',item,'originalCents',i.cents::text,'actualOn',to_char(i.actual_on,'YYYY-MM-DD'),'groupSequence',g.commit_sequence::text,'asOfOn',to_char(as_of_on,'YYYY-MM-DD')),'entries','[]'::jsonb,'knownEmptyResolutionHistory',true,'typedResolutionPostingSupported',false,'postingAuthorized',false,'cleanCloseEligible',false);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $source$;
REVOKE ALL ON FUNCTION crest_private.unclassified_outflow_resolution_preparation(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_outflow_resolution_preparation(uuid,uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_preparation(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,item uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;body jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 body:=crest_private.unclassified_outflow_resolution_preparation(business,item,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);RETURN body;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_preparation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_outflow_resolution_capacity.sql
-- Held P34 mathematical capacity guard. Does not authorize any posting branch.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_outflow_resolution_capacity(business uuid,item uuid)
RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE original bigint;root_sequence bigint;actual_on date;total integer;seen integer:=0;dates date[];date_index jsonb;size integer:=1;sums numeric[];minimum numeric[];maximum numeric[];node integer;a integer;b integer;low numeric;high numeric;delta numeric;remaining numeric;last_group bigint;entry record;
BEGIN
 SELECT i.cents,g.commit_sequence,i.actual_on INTO original,root_sequence,actual_on FROM crest.unclassified_money_items i JOIN crest.financial_events e ON(e.business_id,e.id)=(i.business_id,i.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(i.business_id,i.id)=(business,item) AND i.kind='outflow';
 IF original IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT count(*) INTO total FROM(SELECT 1 FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.item_id)=(business,item) LIMIT 10001)bounded;
 IF total>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_RESOLUTION_HISTORY_CAPACITY_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(g.commit_sequence<=root_sequence OR e.effective_on<actual_on OR e.effective_on>DATE '9999-12-31')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_ORDER_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) LEFT JOIN crest.unclassified_outflow_resolutions p ON(p.business_id,p.item_id,p.id)=(r.business_id,r.item_id,r.reverses_id) LEFT JOIN crest.financial_events pe ON(pe.business_id,pe.id)=(p.business_id,p.event_id) LEFT JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND r.action='reverse' AND(p.id IS NULL OR p.action<>'classify' OR p.cause<>r.cause OR p.source_sha256<>r.original_source_sha256 OR p.economic_on<>r.economic_on OR pe.effective_on>e.effective_on OR(pg.commit_sequence,pe.event_sequence,p.component_sequence)>=(g.commit_sequence,e.event_sequence,r.component_sequence))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_REVERSAL_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions p WHERE(p.business_id,p.item_id)=(business,item) AND p.action='classify' AND(SELECT coalesce(sum(r.cents::numeric),0) FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.item_id,r.reverses_id)=(p.business_id,p.item_id,p.id))>p.cents::numeric) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_REVERSAL_CAPACITY_REQUIRED';END IF;
 IF EXISTS(SELECT g.id FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) GROUP BY g.id HAVING bool_or(r.action='reverse') AND count(DISTINCT e.effective_on)>1) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_CORRECTION_DATE_REQUIRED';END IF;
 SELECT array_agg(day ORDER BY day) INTO dates FROM(SELECT actual_on AS day UNION SELECT e.effective_on FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) WHERE(r.business_id,r.item_id)=(business,item))d;
 SELECT jsonb_object_agg(to_char(d.day,'YYYY-MM-DD'),d.position) INTO date_index FROM unnest(dates) WITH ORDINALITY d(day,position);
 WHILE size<cardinality(dates) LOOP size:=size*2;END LOOP;
 sums:=array_fill(0::numeric,ARRAY[size*2]);minimum:=sums;maximum:=sums;remaining:=original;last_group:=root_sequence;
 FOR entry IN SELECT r.action,r.cents,e.effective_on,g.commit_sequence,e.event_sequence,r.component_sequence FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) ORDER BY g.commit_sequence,e.event_sequence,r.component_sequence LOOP
  IF entry.commit_sequence<>last_group AND(minimum[1]<-original::numeric OR maximum[1]>0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_DATED_CAPACITY_REQUIRED';END IF;last_group:=entry.commit_sequence;
  delta:=CASE WHEN entry.action='classify' THEN -entry.cents::numeric ELSE entry.cents::numeric END;remaining:=remaining+delta;
  IF remaining<0 OR remaining>original::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_ITEM_CAPACITY_REQUIRED';END IF;
  node:=size+(date_index->>to_char(entry.effective_on,'YYYY-MM-DD'))::integer-1;sums[node]:=sums[node]+delta;minimum[node]:=least(0,sums[node]);maximum[node]:=greatest(0,sums[node]);
  WHILE node>1 LOOP node:=node/2;a:=node*2;b:=a+1;sums[node]:=sums[a]+sums[b];low:=sums[a]+minimum[b];high:=sums[a]+maximum[b];minimum[node]:=least(minimum[a],low);maximum[node]:=greatest(maximum[a],high);END LOOP;
  seen:=seen+1;
 END LOOP;
 IF seen<>total THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_LINK_REQUIRED';END IF;
 IF minimum[1]<-original::numeric OR maximum[1]>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_DATED_CAPACITY_REQUIRED';END IF;
 RETURN remaining::bigint;
END $capacity$;
REVOKE ALL ON FUNCTION crest_private.unclassified_outflow_resolution_capacity(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_outflow_resolution_capacity(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_owner_distribution.sql
-- Held P34 owner-distribution classification and reversal. No runtime admission.
RESET ROLE;
DO $empty$ BEGIN IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_DISTRIBUTION_EMPTY_BASE_REQUIRED';END IF;END $empty$;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN revision bigint NOT NULL CHECK(revision>0);
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN unresolved_after bigint NOT NULL CHECK(unresolved_after>=0);
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN previous_revision bigint GENERATED ALWAYS AS(nullif(revision-1,0)) STORED;
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN previous_history_sha256 text NOT NULL CHECK(previous_history_sha256~'^[a-f0-9]{64}$');
ALTER TABLE crest.unclassified_outflow_resolutions ADD COLUMN history_sha256 text NOT NULL CHECK(history_sha256~'^[a-f0-9]{64}$');
ALTER TABLE crest.unclassified_outflow_resolutions ADD UNIQUE(business_id,item_id,revision);
ALTER TABLE crest.unclassified_outflow_resolutions ADD UNIQUE(business_id,item_id,revision,history_sha256);
ALTER TABLE crest.unclassified_outflow_resolutions ADD FOREIGN KEY(business_id,item_id,previous_revision,previous_history_sha256) REFERENCES crest.unclassified_outflow_resolutions(business_id,item_id,revision,history_sha256) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE crest.unclassified_owner_distribution_resolutions (
 id uuid PRIMARY KEY,business_id uuid NOT NULL,owner_mapping_id uuid NOT NULL,
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 UNIQUE(business_id,id),
 FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id),
 FOREIGN KEY(business_id,owner_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id)
);
ALTER TABLE crest.unclassified_owner_distribution_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_owner_distribution_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_owner_distribution_resolutions FROM PUBLIC;
GRANT SELECT,INSERT ON crest.unclassified_owner_distribution_resolutions,crest.unclassified_outflow_resolutions TO crest_finance_account_owner;
GRANT SELECT ON crest.unclassified_owner_distribution_resolutions TO crest_finance_integrity_owner;
CREATE POLICY distribution_integrity ON crest.unclassified_owner_distribution_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY distribution_read ON crest.unclassified_owner_distribution_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY distribution_resolution_read ON crest.unclassified_outflow_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_owner_distribution_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_owner_distribution_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_owner_distribution_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
-- P34 is owned by the immutable common source's event FK and deferred proof.
-- No nullable marker is added to previously signed shared journal/event rows.
DO $checks$ DECLARE expression text;digest text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF digest<>'fbac783621166e973ed98d0e039923657bc5402e7c6a0ea7026d160164d2d9a8' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_DISTRIBUTION_EVENT_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((%s) OR((template=''P34'' AND template_version=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'e01c64a6b3c64d6455946c0454d0c954a3ab3cefa91c5884403aeb577b8721d9' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_DISTRIBUTION_JOURNAL_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((purpose IN(''unclassified_distribution_target'',''unclassified_distribution_clearing'') AND fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
END $checks$;
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_outflow_resolutions','unclassified_owner_distribution_resolutions','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY unclassified_distribution_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.distribution'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY distribution_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.distribution' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY distribution_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.distribution' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY distribution_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.distribution' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.distribution' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY distribution_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.distribution');
CREATE POLICY distribution_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='unclassified_outflow_resolutions');
CREATE POLICY distribution_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='unclassified_outflow_resolutions' AND entity_version=1 AND action IN('classify','reverse') AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_resolution_entry(r crest.unclassified_outflow_resolutions) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $entry$
 SELECT jsonb_build_object('id',r.id,'businessId',r.business_id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'groupSequence',g.commit_sequence::text,'eventSequence',e.event_sequence,'componentSequence',r.component_sequence,'action',r.action,'cause',r.cause,'cents',r.cents::text,'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'economicOn',to_char(r.economic_on,'YYYY-MM-DD'),'reversesId',r.reverses_id,'originalSourceSha256',r.original_source_sha256,'sourceSha256',r.source_sha256,'moneyEvidence',CASE WHEN r.money_movement_id IS NULL THEN NULL ELSE jsonb_build_object('externalEvidenceId',r.external_evidence_id,'moneyMovementId',r.money_movement_id,'signedCents',mm.signed_cents::text) END) FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) LEFT JOIN crest.money_movements mm ON(mm.business_id,mm.id)=(r.business_id,r.money_movement_id) WHERE(e.business_id,e.id)=(r.business_id,r.event_id);
$entry$;
CREATE FUNCTION crest_private.unclassified_resolution_root_sha(business uuid,item uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $root$
 SELECT encode(sha256(convert_to(jsonb_build_object('profile','crest.unclassified-resolution-root.v1','businessId',i.business_id,'itemId',i.id,'originalCents',i.cents::text,'actualOn',to_char(i.actual_on,'YYYY-MM-DD'),'originalEventId',i.event_id,'originalOperationId',i.operation_id,'originalGroupSequence',g.commit_sequence::text,'originalCaptureSha256',i.request->>'sourceSha256','clearingMappingId',i.clearing_mapping_id)::text,'UTF8')),'hex') FROM crest.unclassified_money_items i JOIN crest.financial_events e ON(e.business_id,e.id)=(i.business_id,i.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(i.business_id,i.id)=(business,item) AND i.kind='outflow';
$root$;
CREATE FUNCTION crest_private.unclassified_resolution_extend_sha(prior text,entry jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $extend$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-resolution-chain.v1',prior,entry)::text,'UTF8')),'hex');
$extend$;
CREATE FUNCTION crest_private.unclassified_distribution_source_sha(business uuid,actor uuid,epoch uuid,event uuid,period uuid,generation bigint,zone text,economic_on date,clearing_mapping uuid,owner_mapping uuid,body jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-owner-distribution.v1',business,actor,epoch,event,period,generation::text,zone,to_char(economic_on,'YYYY-MM-DD'),clearing_mapping,owner_mapping,body)::text,'UTF8')),'hex');
$sha$;
CREATE FUNCTION crest_private.unclassified_distribution_receipt(r crest.unclassified_outflow_resolutions,d crest.unclassified_owner_distribution_resolutions) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'resolutionId',r.id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'body',d.request,'sourceSha256',r.source_sha256,'revision',r.revision::text,'historySha256',r.history_sha256,'unresolvedCents',r.unresolved_after::text,'moneyMovementRecorded',false);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.unclassified_resolution_entry(crest.unclassified_outflow_resolutions),crest_private.unclassified_resolution_root_sha(uuid,uuid),crest_private.unclassified_resolution_extend_sha(text,jsonb),crest_private.unclassified_distribution_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_distribution_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_owner_distribution_resolutions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_resolution_entry(crest.unclassified_outflow_resolutions),crest_private.unclassified_resolution_root_sha(uuid,uuid),crest_private.unclassified_resolution_extend_sha(text,jsonb),crest_private.unclassified_distribution_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_distribution_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_owner_distribution_resolutions) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
-- Extend the retained dispatcher only after authenticating its registered base.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE definition text;base text;changed text;prefix text:=E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND unclassified_money_item_id IS NOT NULL) THEN PERFORM crest_private.verify_unclassified_outflow_history($1,$2);RETURN;END IF;\n IF EXISTS(SELECT FROM crest.financial_events';BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 base:=replace(definition,prefix,'BEGIN IF EXISTS(SELECT FROM crest.financial_events');
 IF base=definition OR encode(sha256(convert_to(base,'UTF8')),'hex')<>'78bba020293033486b1f620dd870b4229856a3825f5f419268f8549977987bd2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_DISTRIBUTION_DISPATCH_BASE_REQUIRED';END IF;
 changed:=replace(definition,prefix,E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template=''P34'') THEN PERFORM crest_private.verify_unclassified_distribution($1,$2);RETURN;END IF;\n '||substring(prefix FROM 7));EXECUTE changed;
END $dispatch$;
CREATE FUNCTION crest_private.verify_unclassified_distribution_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE r crest.unclassified_outflow_resolutions;BEGIN
 SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(NEW.business_id,NEW.id);
 PERFORM crest_private.verify_unclassified_distribution(r.business_id,r.event_id);PERFORM crest_private.unclassified_outflow_resolution_capacity(r.business_id,r.item_id);RETURN NULL;
END $row$;
CREATE FUNCTION crest_private.verify_unclassified_distribution_operation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $operation$
DECLARE r crest.unclassified_outflow_resolutions;BEGIN
 IF(SELECT count(*) FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.operation_id,q.created_by)=(NEW.business_id,NEW.operation_id,NEW.actor_id))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_OPERATION_SOURCE_REQUIRED';END IF;
 SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);PERFORM crest_private.verify_unclassified_distribution(r.business_id,r.event_id);RETURN NULL;
END $operation$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_distribution_row(),crest_private.verify_unclassified_distribution_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_distribution_row(),crest_private.verify_unclassified_distribution_operation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER distribution_source_posted AFTER INSERT ON crest.unclassified_outflow_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_distribution_row();
CREATE CONSTRAINT TRIGGER distribution_detail_posted AFTER INSERT ON crest.unclassified_owner_distribution_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_distribution_row();
CREATE CONSTRAINT TRIGGER distribution_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.distribution' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_distribution_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_history(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,item uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;body jsonb;BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 body:=crest_private.unclassified_resolution_history(business,item,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);RETURN body;
END $read$;
CREATE FUNCTION crest_commands.record_fictional_unclassified_owner_distribution(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $record$
DECLARE auth jsonb;history jsonb;digest text;claim uuid;saved crest_private.operations;i crest.unclassified_money_items;r crest.unclassified_outflow_resolutions;d crest.unclassified_owner_distribution_resolutions;parent crest.unclassified_outflow_resolutions;m crest.account_mapping_versions;clearing crest.account_mapping_versions;a crest.accounts;period record;g uuid;group_sequence bigint;event uuid:=gen_random_uuid();journal uuid;receipt jsonb;entry jsonb;on_date date;amount bigint;remaining numeric;source_sha text;new_revision bigint;
BEGIN
 IF NOT crest_private.valid_unclassified_distribution_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch') IS DISTINCT FROM(business::text,operation::text,epoch::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_DISTRIBUTION_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.distribution',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_outflow.distribution',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.unclassified_outflow.distribution' AND o.state='committed';IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 history:=crest_private.unclassified_resolution_history(business,(body->>'itemId')::uuid,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 IF(body->>'historySha256',body->>'expectedRevision') IS DISTINCT FROM(history->>'historySha256',history->>'revision') THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_DISTRIBUTION_HISTORY_CHANGED';END IF;
 IF(body->>'expectedRevision')::bigint>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_RESOLUTION_HISTORY_CAPACITY_REQUIRED';END IF;
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,(body->>'itemId')::uuid);on_date:=(body->>'effectiveOn')::date;amount:=(body->>'cents')::bigint;
 IF on_date<i.actual_on OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 IF period.generation::text IS DISTINCT FROM body->>'expectedGeneration' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='UNCLASSIFIED_DISTRIBUTION_PERIOD_CHANGED';END IF;
 IF body->>'action'='reverse' THEN
  SELECT * INTO parent FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,id)=(business,i.id,(body->>'reversesId')::uuid);
  IF parent.id IS NULL OR parent.action<>'classify' OR parent.cause<>'owner_distribution' OR parent.source_sha256 IS DISTINCT FROM body->>'originalSourceSha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_REVERSAL_REQUIRED';END IF;
  SELECT v.* INTO m FROM crest.account_mapping_versions v JOIN crest.unclassified_owner_distribution_resolutions x ON(x.business_id,x.owner_mapping_id)=(v.business_id,v.id) WHERE(x.business_id,x.id)=(business,parent.id);
 ELSE SELECT * INTO m FROM crest.account_mapping_versions WHERE business_id=business AND purpose='owner_draw' AND effective_from<=on_date ORDER BY effective_from DESC LIMIT 1;END IF;
 IF m.id IS NULL OR m.id::text IS DISTINCT FROM body->>'ownerMappingId' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,m.account_id);IF NOT crest_private.fixed_finance_mapping_matches('owner_draw',a) OR(SELECT active FROM crest.account_versions WHERE(business_id,account_id)=(business,a.id) ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT clearing FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,clearing.account_id);
 IF m.account_id=clearing.account_id OR NOT crest_private.fixed_finance_mapping_matches('suspense_outflow',a) OR(SELECT active FROM crest.account_versions WHERE(business_id,account_id)=(business,a.id) ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CLEARING_REQUIRED';END IF;
 remaining:=(history->>'unresolvedCents')::numeric+CASE WHEN body->>'action'='reverse' THEN amount::numeric ELSE -amount::numeric END;
 IF remaining<0 OR remaining>i.cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_ITEM_CAPACITY_REQUIRED';END IF;
 new_revision:=(history->>'revision')::bigint+1;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id,commit_sequence INTO g,group_sequence;
 source_sha:=crest_private.unclassified_distribution_source_sha(business,actor,epoch,event,period.period_id,period.generation,auth->>'timezone',i.actual_on,clearing.id,m.id,body);
 entry:=jsonb_build_object('id',body->'reference'->>'resolutionId','businessId',business,'itemId',i.id,'operationId',operation,'eventId',event,'groupSequence',group_sequence::text,'eventSequence',1,'componentSequence',1,'action',body->>'action','cause','owner_distribution','cents',amount::text,'effectiveOn',to_char(on_date,'YYYY-MM-DD'),'economicOn',to_char(i.actual_on,'YYYY-MM-DD'),'reversesId',body->'reversesId','originalSourceSha256',body->'originalSourceSha256','sourceSha256',source_sha,'moneyEvidence',NULL);
 INSERT INTO crest.unclassified_outflow_resolutions(id,business_id,item_id,event_id,component_sequence,action,cause,cents,economic_on,reverses_id,original_source_sha256,source_sha256,operation_id,created_by,revision,unresolved_after,previous_history_sha256,history_sha256) VALUES((body->'reference'->>'resolutionId')::uuid,business,i.id,event,1,body->>'action','owner_distribution',amount,i.actual_on,(body->>'reversesId')::uuid,body->>'originalSourceSha256',source_sha,operation,actor,new_revision,remaining::bigint,history->>'historySha256',crest_private.unclassified_resolution_extend_sha(history->>'historySha256',entry)) RETURNING * INTO r;
 INSERT INTO crest.unclassified_owner_distribution_resolutions(id,business_id,owner_mapping_id,request) VALUES(r.id,business,m.id,body) RETURNING * INTO d;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(event,business,g,1,period.period_id,period.generation,on_date,auth->>'timezone','P34',1);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id) VALUES(business,journal,m.account_id,'unclassified_distribution_target',CASE WHEN r.action='classify' THEN amount ELSE 0 END,CASE WHEN r.action='reverse' THEN amount ELSE 0 END,m.id),(business,journal,clearing.account_id,'unclassified_distribution_clearing',CASE WHEN r.action='reverse' THEN amount ELSE 0 END,CASE WHEN r.action='classify' THEN amount ELSE 0 END,clearing.id);
 receipt:=crest_private.unclassified_distribution_receipt(r,d);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'unclassified_outflow_resolutions',r.id,1,r.action,body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_private.unclassified_outflow_resolution_capacity(business,i.id);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid),crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_distribution_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(body)='object' AND octet_length(body::text)<=131072 AND body ?& ARRAY['schemaVersion','businessId','reference','itemId','action','cents','effectiveOn','expectedGeneration','ownerMappingId','historySha256','expectedRevision','reversesId','originalSourceSha256','evidence','reason'] AND body-ARRAY['schemaVersion','businessId','reference','itemId','action','cents','effectiveOn','expectedGeneration','ownerMappingId','historySha256','expectedRevision','reversesId','originalSourceSha256','evidence','reason']='{}'::jsonb AND body->'schemaVersion'='1'::jsonb AND crest_private.unclassified_uuid(body->'businessId') AND crest_private.unclassified_uuid(body->'itemId') AND body->>'action' IN('classify','reverse')
 AND jsonb_typeof(body->'reference')='object' AND body->'reference' ?& ARRAY['operationId','recoveryEpoch','resolutionId'] AND(body->'reference')-ARRAY['operationId','recoveryEpoch','resolutionId']='{}'::jsonb AND crest_private.unclassified_uuid(body->'reference'->'operationId') AND crest_private.unclassified_uuid(body->'reference'->'recoveryEpoch') AND crest_private.unclassified_uuid(body->'reference'->'resolutionId')
 AND CASE WHEN jsonb_typeof(body->'cents')='string' AND body->>'cents'~'^[1-9][0-9]{0,18}$' THEN(body->>'cents')::numeric<=9223372036854775807 ELSE false END
 AND CASE WHEN jsonb_typeof(body->'expectedRevision')='string' AND body->>'expectedRevision'~'^(0|[1-9][0-9]{0,18})$' THEN(body->>'expectedRevision')::numeric<9223372036854775807 ELSE false END
 AND CASE WHEN jsonb_typeof(body->'expectedGeneration')='string' AND body->>'expectedGeneration'~'^(0|[1-9][0-9]{0,18})$' THEN(body->>'expectedGeneration')::numeric<=9223372036854775807 AND mod((body->>'expectedGeneration')::numeric,2)=0 ELSE false END
 AND jsonb_typeof(body->'effectiveOn')='string' AND body->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND crest_private.unclassified_uuid(body->'ownerMappingId') AND jsonb_typeof(body->'historySha256')='string' AND body->>'historySha256'~'^[a-f0-9]{64}$'
 AND((body->>'action'='classify' AND body->'reversesId'='null'::jsonb AND body->'originalSourceSha256'='null'::jsonb) OR(body->>'action'='reverse' AND crest_private.unclassified_uuid(body->'reversesId') AND jsonb_typeof(body->'originalSourceSha256')='string' AND body->>'originalSourceSha256'~'^[a-f0-9]{64}$')) AND crest_private.unclassified_document(body->'evidence') AND crest_private.business_transfer_text(body->'reason',1000),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_distribution_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_distribution_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_unclassified_distribution(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $proof$
DECLARE r crest.unclassified_outflow_resolutions;d crest.unclassified_owner_distribution_resolutions;i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;m crest.account_mapping_versions;clearing crest.account_mapping_versions;a crest.accounts;p crest.accounting_periods;prior crest.unclassified_outflow_resolutions;parent crest.unclassified_outflow_resolutions;parent_detail crest.unclassified_owner_distribution_resolutions;previous_remaining bigint;previous_hash text;expected_remaining numeric;body jsonb;receipt jsonb;journal uuid;generation bigint;reverse boolean;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 IF(SELECT count(*) FROM crest.unclassified_outflow_resolutions x WHERE(x.business_id,x.event_id)=(business,event))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_SOURCE_REQUIRED';END IF;
 SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,event_id)=(business,event);SELECT * INTO STRICT d FROM crest.unclassified_owner_distribution_resolutions WHERE(business_id,id)=(business,r.id);SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,r.item_id);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,r.operation_id);SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,d.owner_mapping_id);SELECT * INTO STRICT clearing FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT p FROM crest.accounting_periods WHERE(business_id,id)=(business,e.period_id);
 body:=d.request;receipt:=crest_private.unclassified_distribution_receipt(r,d);reverse:=r.action='reverse';
 IF NOT crest_private.valid_unclassified_distribution_request(body) OR(r.cause,r.component_sequence,r.economic_on,r.external_evidence_id,r.money_movement_id) IS DISTINCT FROM('owner_distribution',1,i.actual_on,NULL::uuid,NULL::uuid) OR(e.template,e.template_version,e.event_sequence) IS DISTINCT FROM('P34',1,1)
 OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'reference'->>'resolutionId',body->>'itemId',body->>'action',body->>'cents',body->>'effectiveOn',body->>'expectedGeneration',body->>'ownerMappingId') IS DISTINCT FROM(business::text,r.operation_id::text,o.recovery_epoch::text,r.id::text,r.item_id::text,r.action,r.cents::text,to_char(e.effective_on,'YYYY-MM-DD'),e.period_generation::text,m.id::text)
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(r.operation_id,r.created_by,o.recovery_epoch) OR(o.command_type,o.state,o.result_schema_version,o.actor_id,o.result) IS DISTINCT FROM('finance.unclassified_outflow.distribution','committed',1,r.created_by,receipt)
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.distribution',1,business,r.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR r.source_sha256 IS DISTINCT FROM crest_private.unclassified_distribution_source_sha(business,r.created_by,o.recovery_epoch,event,p.id,e.period_generation,e.time_zone,r.economic_on,clearing.id,m.id,body)
 OR body->>'expectedRevision' IS DISTINCT FROM(r.revision-1)::text OR body->>'historySha256' IS DISTINCT FROM r.previous_history_sha256 OR r.history_sha256 IS DISTINCT FROM crest_private.unclassified_resolution_extend_sha(r.previous_history_sha256,crest_private.unclassified_resolution_entry(r))
 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1 OR EXISTS(SELECT FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 OR(SELECT count(*) FROM crest_private.audit_events x WHERE(x.business_id,x.operation_id,x.actor_id,x.entity_kind,x.entity_id,x.entity_version,x.action,x.reason)=(business,r.operation_id,r.created_by,'unclassified_outflow_resolutions',r.id,1,r.action,body->>'reason') AND x.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_SOURCE_REQUIRED';END IF;
 IF r.revision=1 THEN previous_remaining:=i.cents;previous_hash:=crest_private.unclassified_resolution_root_sha(business,i.id);
 ELSE SELECT * INTO STRICT prior FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,revision)=(business,i.id,r.revision-1);previous_remaining:=prior.unresolved_after;previous_hash:=prior.history_sha256;IF(SELECT(pg.commit_sequence,pe.event_sequence,prior.component_sequence)>=(g.commit_sequence,e.event_sequence,r.component_sequence) FROM crest.financial_events pe JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(pe.business_id,pe.id)=(business,prior.event_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CHAIN_REQUIRED';END IF;END IF;
 expected_remaining:=previous_remaining::numeric+CASE WHEN reverse THEN r.cents::numeric ELSE -r.cents::numeric END;
 IF r.previous_history_sha256 IS DISTINCT FROM previous_hash OR expected_remaining<0 OR expected_remaining>i.cents::numeric OR r.unresolved_after::numeric<>expected_remaining THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CHAIN_REQUIRED';END IF;
 IF reverse THEN SELECT * INTO STRICT parent FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,id)=(business,i.id,r.reverses_id);SELECT * INTO STRICT parent_detail FROM crest.unclassified_owner_distribution_resolutions WHERE(business_id,id)=(business,parent.id);IF parent.action<>'classify' OR parent.cause<>'owner_distribution' OR parent.source_sha256<>r.original_source_sha256 OR m.id<>parent_detail.owner_mapping_id OR(body->>'reversesId',body->>'originalSourceSha256') IS DISTINCT FROM(parent.id::text,parent.source_sha256) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_REVERSAL_REQUIRED';END IF;
 ELSE IF r.reverses_id IS NOT NULL OR r.original_source_sha256 IS NOT NULL OR m.id IS DISTINCT FROM(SELECT v.id FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose='owner_draw' AND v.effective_from<=e.effective_on AND v.created_at<=g.created_at ORDER BY v.effective_from DESC LIMIT 1) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_MAPPING_REQUIRED';END IF;END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id)=(business,p.id) AND l.created_at<=g.created_at;
 IF p.created_at>g.created_at OR p.time_zone<>e.time_zone OR e.effective_on NOT BETWEEN p.starts_on AND p.through_on OR e.effective_on<i.actual_on OR e.effective_on>(g.created_at AT TIME ZONE e.time_zone)::date OR e.period_generation<>generation OR generation%2<>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_PERIOD_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,m.account_id);IF m.purpose<>'owner_draw' OR m.created_at>g.created_at OR NOT crest_private.fixed_finance_mapping_matches('owner_draw',a) OR(SELECT v.active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(business,a.id) AND v.created_at<=g.created_at ORDER BY v.version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,clearing.account_id);IF m.account_id=clearing.account_id OR NOT crest_private.fixed_finance_mapping_matches('suspense_outflow',a) OR(SELECT v.active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(business,a.id) AND v.created_at<=g.created_at ORDER BY v.version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CLEARING_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id) AS(SELECT m.account_id,'unclassified_distribution_target'::text,CASE WHEN reverse THEN 0::bigint ELSE r.cents END,CASE WHEN reverse THEN r.cents ELSE 0::bigint END,m.id UNION ALL SELECT clearing.account_id,'unclassified_distribution_clearing',CASE WHEN reverse THEN r.cents ELSE 0::bigint END,CASE WHEN reverse THEN 0::bigint ELSE r.cents END,clearing.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_JOURNAL_REQUIRED';END IF;
END $proof$;
CREATE FUNCTION crest_private.unclassified_resolution_history(business uuid,item uuid,epoch uuid,as_of_on date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $history$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;r crest.unclassified_outflow_resolutions;rows jsonb;head text;current_revision bigint:=0;remaining bigint;body jsonb;
BEGIN
 SELECT * INTO i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,item) AND kind='outflow';IF i.id IS NULL OR epoch IS NULL OR as_of_on IS NULL OR as_of_on<i.actual_on OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,i.event_id);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);PERFORM crest_private.verify_unclassified_outflow_history(business,i.event_id);head:=crest_private.unclassified_resolution_root_sha(business,item);remaining:=crest_private.unclassified_outflow_resolution_capacity(business,item);
 FOR r IN SELECT q.* FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id)=(business,item) ORDER BY q.revision LOOP
  PERFORM crest_private.verify_unclassified_distribution(business,r.event_id);IF r.revision<>current_revision+1 OR r.previous_history_sha256<>head THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CHAIN_REQUIRED';END IF;current_revision:=r.revision;head:=r.history_sha256;
 END LOOP;
 IF current_revision>0 AND remaining<>(SELECT q.unresolved_after FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id,q.revision)=(business,item,current_revision)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_CHAIN_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(crest_private.unclassified_resolution_entry(q) ORDER BY q.revision),'[]'::jsonb) INTO rows FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id)=(business,item);
 body:=jsonb_build_object('profile','crest.unclassified-outflow-resolution-history.v2','recoveryEpoch',epoch,'binding',jsonb_build_object('businessId',business,'itemId',item,'originalCents',i.cents::text,'actualOn',to_char(i.actual_on,'YYYY-MM-DD'),'groupSequence',g.commit_sequence::text,'asOfOn',to_char(as_of_on,'YYYY-MM-DD')),'entries',rows,'revision',current_revision::text,'historySha256',head,'unresolvedCents',remaining::text,'supportedCauses',jsonb_build_array('owner_distribution'),'postingAuthorized',false,'cleanCloseEligible',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_RESOLUTION_HISTORY_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_distribution(uuid,uuid),crest_private.unclassified_resolution_history(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_resolution_history(uuid,uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_unclassified_owner_distribution(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $lookup$
DECLARE saved crest_private.operations;r crest.unclassified_outflow_resolutions;d crest.unclassified_owner_distribution_resolutions;auth jsonb;receipt jsonb;BEGIN
 IF NOT crest_private.valid_unclassified_distribution_request(body) OR body->>'businessId' IS DISTINCT FROM business::text THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_DISTRIBUTION_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',body->'reference'->>'operationId',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,(body->'reference'->>'operationId')::uuid,actor) AND o.state='committed';
 IF saved.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN body->'reference'->>'recoveryEpoch'=review_epoch::text THEN 'absent' ELSE 'review_required' END);END IF;
 SELECT * INTO r FROM crest.unclassified_outflow_resolutions WHERE(business_id,id,operation_id,created_by)=(business,(body->'reference'->>'resolutionId')::uuid,saved.operation_id,actor);
 SELECT * INTO d FROM crest.unclassified_owner_distribution_resolutions WHERE(business_id,id)=(business,r.id);
 IF r.id IS NULL OR d.id IS NULL OR d.request IS DISTINCT FROM body OR saved.command_type<>'finance.unclassified_outflow.distribution' OR saved.recovery_epoch::text IS DISTINCT FROM body->'reference'->>'recoveryEpoch' THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 PERFORM crest_private.unclassified_resolution_history(business,r.item_id,review_epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 receipt:=crest_private.unclassified_distribution_receipt(r,d);IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_DISTRIBUTION_SOURCE_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_expense_resolution.sql
-- Held P34 ordinary-expense cost source. No normal runtime grant/admission.
RESET ROLE;
DO $base$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_unclassified_distribution(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='57bf23701b49bfb10d8f7c4b008cb5bd3db40dbe960cfc882d2c4a2dccf35b74') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.valid_unclassified_distribution_request(jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='aedec9e207f92e9df2c31398edd6e661fddc48a6e54fd1a681e1c8105a947042') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_VALIDATOR_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_expense_resolutions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,category_mapping_id uuid NOT NULL,
 incurred_on date NOT NULL CHECK(incurred_on BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
 description text NOT NULL CHECK(char_length(description) BETWEEN 1 AND 500 AND btrim(description)=description AND description!~'[[:cntrl:]]'),
 vendor text,unknown_vendor_reason text,
 purchase_tax_cents bigint NOT NULL CHECK(purchase_tax_cents>=0),
 purchase_tax_treatment text NOT NULL CHECK((purchase_tax_treatment='none' AND purchase_tax_cents=0) OR(purchase_tax_treatment='verified_nonrecoverable' AND purchase_tax_cents>0)),
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 UNIQUE(business_id,id),
 FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id),
 FOREIGN KEY(business_id,category_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 CHECK((vendor IS NOT NULL AND unknown_vendor_reason IS NULL) OR(vendor IS NULL AND unknown_vendor_reason IS NOT NULL))
);
ALTER TABLE crest.unclassified_expense_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_expense_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_expense_resolutions FROM PUBLIC;
GRANT SELECT,INSERT ON crest.unclassified_expense_resolutions TO crest_finance_account_owner;
GRANT SELECT ON crest.unclassified_expense_resolutions TO crest_finance_integrity_owner;
CREATE POLICY expense_resolution_integrity ON crest.unclassified_expense_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY expense_resolution_read ON crest.unclassified_expense_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_expense_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_expense_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_expense_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $journal$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF(SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source')<>'0bc76fbb3eabc93324ea28bd9cd55340da4b31e2995274c9a1b06ba67e8b82d7' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_JOURNAL_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((purpose IN(''unclassified_expense_target'',''unclassified_expense_clearing'') AND fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
END $journal$;
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_expense_resolutions','unclassified_outflow_resolutions','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY expense_resolution_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.expense'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY expense_resolution_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.expense' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY expense_resolution_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.expense' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY expense_resolution_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.expense' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.expense' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY expense_resolution_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.expense');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_expense_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(crest_private.valid_unclassified_distribution_request((body-ARRAY['cost','categoryPurpose','categoryMappingId'])||jsonb_build_object('ownerMappingId',body->'categoryMappingId')) AND NOT body?'ownerMappingId' AND crest_private.expense_category_mapping_purpose(body->>'categoryPurpose')
 AND jsonb_typeof(body->'cost')='object' AND body->'cost' ?& ARRAY['incurredOn','description','vendor','unknownVendorReason','purchaseTaxCents','purchaseTaxTreatment'] AND(body->'cost')-ARRAY['incurredOn','description','vendor','unknownVendorReason','purchaseTaxCents','purchaseTaxTreatment']='{}'::jsonb
 AND jsonb_typeof(body->'cost'->'incurredOn')='string' AND body->'cost'->>'incurredOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND body->'cost'->>'incurredOn'<=body->>'effectiveOn' AND crest_private.business_transfer_text(body->'cost'->'description',500)
 AND((crest_private.business_transfer_text(body->'cost'->'vendor',200) AND body->'cost'->'unknownVendorReason'='null'::jsonb) OR(body->'cost'->'vendor'='null'::jsonb AND crest_private.business_transfer_text(body->'cost'->'unknownVendorReason',1000)))
 AND CASE WHEN jsonb_typeof(body->'cost'->'purchaseTaxCents')='string' AND body->'cost'->>'purchaseTaxCents'~'^(0|[1-9][0-9]{0,18})$' THEN(body->'cost'->>'purchaseTaxCents')::numeric<=(body->>'cents')::numeric ELSE false END
 AND((body->'cost'->>'purchaseTaxTreatment'='none' AND body->'cost'->>'purchaseTaxCents'='0') OR(body->'cost'->>'purchaseTaxTreatment'='verified_nonrecoverable' AND(body->'cost'->>'purchaseTaxCents')::numeric>0)),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_expense_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_expense_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_expense_source_sha(business uuid,actor uuid,epoch uuid,event uuid,period uuid,generation bigint,zone text,economic_on date,clearing_mapping uuid,category_mapping uuid,body jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-expense.v1',business,actor,epoch,event,period,generation::text,zone,to_char(economic_on,'YYYY-MM-DD'),clearing_mapping,category_mapping,body)::text,'UTF8')),'hex');
$sha$;
CREATE FUNCTION crest_private.unclassified_expense_receipt(r crest.unclassified_outflow_resolutions,d crest.unclassified_expense_resolutions) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'resolutionId',r.id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'body',d.request,'sourceSha256',r.source_sha256,'revision',r.revision::text,'historySha256',r.history_sha256,'unresolvedCents',r.unresolved_after::text,'moneyMovementRecorded',false);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.unclassified_expense_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_expense_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_expense_resolutions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_expense_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_expense_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_expense_resolutions) TO crest_finance_account_owner;
-- Clone the complete accepted proof and change only the named source family,
-- explicit category mapping, purchase source and separate tax-range checks.
DO $proof$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution(uuid,uuid)'::regprocedure) INTO definition;
 definition:=replace(replace(replace(replace(replace(replace(replace(replace(replace(definition,'verify_unclassified_distribution','verify_unclassified_expense'),'unclassified_owner_distribution_resolutions','unclassified_expense_resolutions'),'unclassified_distribution_receipt','unclassified_expense_receipt'),'valid_unclassified_distribution_request','valid_unclassified_expense_request'),'unclassified_distribution_source_sha','unclassified_expense_source_sha'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.expense'),'owner_distribution','ordinary_expense'),'owner_mapping_id','category_mapping_id'),'ownerMappingId','categoryMappingId');
 definition:=replace(definition,'UNCLASSIFIED_DISTRIBUTION_','UNCLASSIFIED_EXPENSE_');
 definition:=replace(definition,'''owner_draw''','(body->>''categoryPurpose'')');
 definition:=replace(definition,'unclassified_distribution_target','unclassified_expense_target');definition:=replace(definition,'unclassified_distribution_clearing','unclassified_expense_clearing');
 definition:=replace(definition,'''ordinary_expense'',1,i.actual_on,NULL::uuid,NULL::uuid','''ordinary_expense'',1,d.incurred_on,NULL::uuid,NULL::uuid');
 definition:=replace(definition,'OR body->>''expectedRevision''',E'OR (body->''cost''->>''incurredOn'',body->''cost''->>''description'',body->''cost''->>''vendor'',body->''cost''->>''unknownVendorReason'',body->''cost''->>''purchaseTaxCents'',body->''cost''->>''purchaseTaxTreatment'') IS DISTINCT FROM(to_char(d.incurred_on,''YYYY-MM-DD''),d.description,d.vendor,d.unknown_vendor_reason,d.purchase_tax_cents::text,d.purchase_tax_treatment)\n OR body->>''expectedRevision''');
 definition:=replace(definition,'IF m.purpose<>','IF a.account_type<>''expense'' OR a.control_kind IS NOT NULL OR a.report_role<>''expense'' OR m.purpose<>');
 definition:=replace(definition,'END $function$',E'IF reverse AND (\n (d.incurred_on,d.description,d.vendor,d.unknown_vendor_reason) IS DISTINCT FROM(parent_detail.incurred_on,parent_detail.description,parent_detail.vendor,parent_detail.unknown_vendor_reason)\n OR d.request->>''categoryPurpose'' IS DISTINCT FROM parent_detail.request->>''categoryPurpose''\n OR (SELECT coalesce(sum(x.purchase_tax_cents::numeric),0)>parent_detail.purchase_tax_cents::numeric OR coalesce(sum(q.cents::numeric-x.purchase_tax_cents::numeric),0)>parent.cents::numeric-parent_detail.purchase_tax_cents::numeric FROM crest.unclassified_outflow_resolutions q JOIN crest.unclassified_expense_resolutions x ON(x.business_id,x.id)=(q.business_id,q.id) WHERE(q.business_id,q.item_id,q.reverses_id)=(business,r.item_id,parent.id))\n ) THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_EXPENSE_TAX_RANGE_REQUIRED'';END IF;\nEND $function$');
 IF strpos(definition,'UNCLASSIFIED_EXPENSE_TAX_RANGE_REQUIRED')=0 OR strpos(definition,'d.purchase_tax_cents::text')=0 OR strpos(definition,'unclassified_owner_distribution_resolutions')>0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_PROOF_CONSTRUCTION_REQUIRED';END IF;EXECUTE definition;
END $proof$;
CREATE FUNCTION crest_private.verify_unclassified_resolution_event(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $event$
DECLARE cause text;BEGIN
 SELECT r.cause INTO cause FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.event_id)=(business,event);
 IF cause='owner_distribution' THEN PERFORM crest_private.verify_unclassified_distribution(business,event);
 ELSIF cause='ordinary_expense' THEN PERFORM crest_private.verify_unclassified_expense(business,event);
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_TYPED_SOURCE_REQUIRED';END IF;
END $event$;
DO $history$ DECLARE definition text;BEGIN
 IF(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_private.unclassified_resolution_history(uuid,uuid,uuid,date)'::regprocedure)<>'8d3729c0c29bd6ef37e982a44fb53861e7a9c9756872a16c9104908e8c3dd2a3' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_HISTORY_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef('crest_private.unclassified_resolution_history(uuid,uuid,uuid,date)'::regprocedure) INTO definition;
 definition:=replace(replace(replace(replace(definition,'unclassified_resolution_history(','unclassified_resolution_history_v3('),'verify_unclassified_distribution(','verify_unclassified_resolution_event('),'crest.unclassified-outflow-resolution-history.v2','crest.unclassified-outflow-resolution-history.v3'),'jsonb_build_array(''owner_distribution'')','jsonb_build_array(''owner_distribution'',''ordinary_expense'')');EXECUTE definition;
 -- Preserve the complete old posting dispatcher and source-row callback except
 -- for selecting the mandatory typed proof for the recorded cause.
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;IF strpos(definition,'verify_unclassified_distribution($1,$2)')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_DISPATCH_BASE_REQUIRED';END IF;EXECUTE replace(definition,'verify_unclassified_distribution($1,$2)','verify_unclassified_resolution_event($1,$2)');
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution_row()'::regprocedure) INTO definition;EXECUTE replace(definition,'verify_unclassified_distribution(r.business_id,r.event_id)','verify_unclassified_resolution_event(r.business_id,r.event_id)');
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution_operation()'::regprocedure) INTO definition;definition:=replace(replace(definition,'verify_unclassified_distribution_operation','verify_unclassified_expense_operation'),'verify_unclassified_distribution(r.business_id,r.event_id)','verify_unclassified_expense(r.business_id,r.event_id)');EXECUTE definition;
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_expense(uuid,uuid),crest_private.verify_unclassified_resolution_event(uuid,uuid),crest_private.unclassified_resolution_history_v3(uuid,uuid,uuid,date),crest_private.verify_unclassified_expense_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_resolution_history_v3(uuid,uuid,uuid,date) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_expense_operation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER expense_resolution_detail_posted AFTER INSERT ON crest.unclassified_expense_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_distribution_row();
CREATE CONSTRAINT TRIGGER expense_resolution_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.expense' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_expense_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $commands$ DECLARE definition text;BEGIN
 IF(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure)<>'8c4b0722f573f767fe6b41db2c39f83a871cb019f664c229fa5f0158698bb9c8' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_COMMAND_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef('crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure) INTO definition;
 -- Existing distribution operations may follow a supported expense entry;
 -- their receipt and all classification-specific checks stay unchanged.
 EXECUTE replace(definition,'unclassified_resolution_history(','unclassified_resolution_history_v3(');
 definition:=replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(definition,'record_fictional_unclassified_owner_distribution','record_fictional_unclassified_expense'),'unclassified_owner_distribution_resolutions','unclassified_expense_resolutions'),'unclassified_distribution_receipt','unclassified_expense_receipt'),'valid_unclassified_distribution_request','valid_unclassified_expense_request'),'unclassified_distribution_source_sha','unclassified_expense_source_sha'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.expense'),'owner_distribution','ordinary_expense'),'owner_mapping_id','category_mapping_id'),'ownerMappingId','categoryMappingId'),'unclassified_resolution_history(','unclassified_resolution_history_v3(');
 definition:=replace(definition,'UNCLASSIFIED_DISTRIBUTION_','UNCLASSIFIED_EXPENSE_');definition:=replace(definition,'''owner_draw''','(body->>''categoryPurpose'')');definition:=replace(definition,'unclassified_distribution_target','unclassified_expense_target');definition:=replace(definition,'unclassified_distribution_clearing','unclassified_expense_clearing');
 definition:=replace(definition,'IF NOT crest_private.fixed_finance_mapping_matches','IF a.account_type<>''expense'' OR a.control_kind IS NOT NULL OR a.report_role<>''expense'' OR NOT crest_private.fixed_finance_mapping_matches');
 definition:=replace(definition,'auth->>''timezone'',i.actual_on,clearing.id','auth->>''timezone'',(body->''cost''->>''incurredOn'')::date,clearing.id');
 definition:=replace(definition,'''economicOn'',to_char(i.actual_on,''YYYY-MM-DD'')','''economicOn'',body->''cost''->>''incurredOn''');
 definition:=replace(definition,'''ordinary_expense'',amount,i.actual_on','''ordinary_expense'',amount,(body->''cost''->>''incurredOn'')::date');
 definition:=replace(definition,'(id,business_id,category_mapping_id,request) VALUES(r.id,business,m.id,body)','(id,business_id,category_mapping_id,incurred_on,description,vendor,unknown_vendor_reason,purchase_tax_cents,purchase_tax_treatment,request) VALUES(r.id,business,m.id,(body->''cost''->>''incurredOn'')::date,body->''cost''->>''description'',body->''cost''->>''vendor'',body->''cost''->>''unknownVendorReason'',(body->''cost''->>''purchaseTaxCents'')::bigint,body->''cost''->>''purchaseTaxTreatment'',body)');EXECUTE definition;
 SELECT pg_get_functiondef('crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure) INTO definition;
 EXECUTE replace(definition,'unclassified_resolution_history(','unclassified_resolution_history_v3(');
 definition:=replace(replace(replace(replace(replace(replace(definition,'lookup_fictional_unclassified_owner_distribution','lookup_fictional_unclassified_expense'),'unclassified_owner_distribution_resolutions','unclassified_expense_resolutions'),'valid_unclassified_distribution_request','valid_unclassified_expense_request'),'unclassified_distribution_receipt','unclassified_expense_receipt'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.expense'),'unclassified_resolution_history(','unclassified_resolution_history_v3(');EXECUTE definition;
 SELECT pg_get_functiondef('crest_commands.read_fictional_unclassified_outflow_resolution_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(replace(definition,'read_fictional_unclassified_outflow_resolution_history(','read_fictional_unclassified_outflow_resolution_history_v3('),'unclassified_resolution_history(','unclassified_resolution_history_v3(');
END $commands$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb),crest_commands.read_fictional_unclassified_outflow_resolution_history_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_capital_resolution.sql
-- Held P34 approved asset/prepaid basis components; no runtime admission.
RESET ROLE;
DO $base$ DECLARE expected record;BEGIN
 FOR expected IN SELECT * FROM(VALUES('crest_private.verify_unclassified_expense(uuid,uuid)','c37f4c56c8dce00225e703a166bbbed94a31c69bec039476187a22b53db9e57b'),('crest_private.valid_unclassified_expense_request(jsonb)','aa1fee530d8dbf8c8c7b7bbdef630673141db6e29bd6297f3284becd14eb98ec'),('crest_private.unclassified_resolution_history_v3(uuid,uuid,uuid,date)','98a98a65549958529e0875e873f6b859bfc81cce5752a383d7d39e79cd8340c5'),('crest_commands.record_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','736be3ccd04c09f38bf3e0138419c095ea689e019a57a8a8f58f6670bf720b0f'))v(signature,digest) LOOP IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure(expected.signature) AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')=expected.digest AND proowner IN('crest_finance_account_owner'::regrole,'crest_finance_integrity_owner'::regrole)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CAPITAL_BASE_REQUIRED';END IF;END LOOP;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_capital_resolutions(LIKE crest.unclassified_expense_resolutions INCLUDING ALL);
ALTER TABLE crest.unclassified_capital_resolutions RENAME COLUMN category_mapping_id TO mapping_id;
ALTER TABLE crest.unclassified_capital_resolutions ADD COLUMN schedule jsonb NOT NULL CHECK(jsonb_typeof(schedule)='object' AND octet_length(schedule::text)<=16384);
ALTER TABLE crest.unclassified_capital_resolutions ADD COLUMN capital_schedule_id uuid GENERATED ALWAYS AS((schedule->>'id')::uuid) STORED;
CREATE UNIQUE INDEX capital_basis_component_identity ON crest.unclassified_capital_resolutions(business_id,capital_schedule_id) WHERE request->>'action'='classify';
ALTER TABLE crest.unclassified_capital_resolutions ADD FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id);
ALTER TABLE crest.unclassified_capital_resolutions ADD FOREIGN KEY(business_id,mapping_id) REFERENCES crest.account_mapping_versions(business_id,id);
ALTER TABLE crest.unclassified_capital_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_capital_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_capital_resolutions FROM PUBLIC;
GRANT SELECT,INSERT ON crest.unclassified_capital_resolutions TO crest_finance_account_owner;
GRANT SELECT ON crest.unclassified_capital_resolutions TO crest_finance_integrity_owner;
CREATE POLICY capital_resolution_integrity ON crest.unclassified_capital_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY capital_resolution_read ON crest.unclassified_capital_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_capital_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_capital_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_capital_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $journal$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF(SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source')<>'b9e504f5e5295e35273de390ca2f2f3a75b3fbf658f67d5363413e3406718c20' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CAPITAL_JOURNAL_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((purpose IN(''unclassified_capital_target'',''unclassified_capital_clearing'') AND fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
END $journal$;
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_capital_resolutions','unclassified_outflow_resolutions','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY capital_resolution_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.capital'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY capital_resolution_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.capital' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY capital_resolution_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.capital' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY capital_resolution_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.capital' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.capital' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY capital_resolution_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.capital');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.unclassified_schedule_date(value jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $date$
BEGIN RETURN coalesce(jsonb_typeof(value)='string' AND value#>>'{}'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND(value#>>'{}')::date BETWEEN DATE '0001-01-01' AND DATE '9999-12-31' AND to_char((value#>>'{}')::date,'YYYY-MM-DD')=value#>>'{}',false);EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RETURN false;END $date$;
REVOKE ALL ON FUNCTION crest_private.unclassified_schedule_date(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_schedule_date(jsonb) TO crest_finance_integrity_owner;
CREATE FUNCTION crest_private.valid_unclassified_capital_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(crest_private.valid_unclassified_expense_request((body-ARRAY['schedule','cause','mappingId'])||jsonb_build_object('categoryMappingId',body->'mappingId','categoryPurpose','category_equipment')) AND NOT body ?| ARRAY['categoryMappingId','categoryPurpose'] AND body->>'cause' IN('fixed_asset','prepaid')
 AND jsonb_typeof(body->'schedule')='object' AND octet_length((body->'schedule')::text)<=16384 AND body->'schedule' ?& ARRAY['id','subjectId','kind','label','category','approvedBasisCents','ownershipEvidence','businessUseEvidence','policyVersion','approvalEvidence','placedInServiceOn','benefitStartsOn','benefitThroughOn','residualCents','usefulLifeMonths','method'] AND(body->'schedule')-ARRAY['id','subjectId','kind','label','category','approvedBasisCents','ownershipEvidence','businessUseEvidence','policyVersion','approvalEvidence','placedInServiceOn','benefitStartsOn','benefitThroughOn','residualCents','usefulLifeMonths','method']='{}'::jsonb
 AND crest_private.unclassified_uuid(body->'schedule'->'id') AND crest_private.unclassified_uuid(body->'schedule'->'subjectId') AND body->'schedule'->>'kind'=body->>'cause' AND crest_private.business_transfer_text(body->'schedule'->'label',200) AND crest_private.business_transfer_text(body->'schedule'->'category',200) AND crest_private.business_transfer_text(body->'schedule'->'policyVersion',200) AND crest_private.unclassified_document(body->'schedule'->'ownershipEvidence') AND crest_private.unclassified_document(body->'schedule'->'businessUseEvidence') AND crest_private.unclassified_document(body->'schedule'->'approvalEvidence')
 AND CASE WHEN jsonb_typeof(body->'schedule'->'approvedBasisCents')='string' AND body->'schedule'->>'approvedBasisCents'~'^[1-9][0-9]{0,18}$' THEN(body->'schedule'->>'approvedBasisCents')::numeric<=9223372036854775807 AND CASE WHEN body->>'action'='classify' THEN body->'schedule'->>'approvedBasisCents'=body->>'cents' ELSE(body->'schedule'->>'approvedBasisCents')::numeric>=(body->>'cents')::numeric END ELSE false END
 AND CASE WHEN body->>'cause'='fixed_asset' THEN
 (body->'schedule'->'placedInServiceOn'='null'::jsonb OR(crest_private.unclassified_schedule_date(body->'schedule'->'placedInServiceOn') AND body->'schedule'->>'placedInServiceOn'<=body->>'effectiveOn')) AND body->'schedule'->'benefitStartsOn'='null'::jsonb AND body->'schedule'->'benefitThroughOn'='null'::jsonb
 AND(body->'schedule'->'residualCents'='null'::jsonb OR CASE WHEN jsonb_typeof(body->'schedule'->'residualCents')='string' AND body->'schedule'->>'residualCents'~'^(0|[1-9][0-9]{0,18})$' THEN(body->'schedule'->>'residualCents')::numeric<=(body->'schedule'->>'approvedBasisCents')::numeric ELSE false END)
 AND(body->'schedule'->'usefulLifeMonths'='null'::jsonb OR CASE WHEN jsonb_typeof(body->'schedule'->'usefulLifeMonths')='string' AND body->'schedule'->>'usefulLifeMonths'~'^[1-9][0-9]{0,18}$' THEN(body->'schedule'->>'usefulLifeMonths')::numeric<=9223372036854775807 ELSE false END) AND(body->'schedule'->'method'='null'::jsonb OR crest_private.business_transfer_text(body->'schedule'->'method',200))
 ELSE body->'schedule'->'placedInServiceOn'='null'::jsonb AND body->'schedule'->'residualCents'='null'::jsonb AND body->'schedule'->'usefulLifeMonths'='null'::jsonb AND body->'schedule'->'method'='null'::jsonb AND crest_private.unclassified_schedule_date(body->'schedule'->'benefitStartsOn') AND crest_private.unclassified_schedule_date(body->'schedule'->'benefitThroughOn') AND body->'schedule'->>'benefitStartsOn'<=body->'schedule'->>'benefitThroughOn' AND(body->>'action'='reverse' OR body->'schedule'->>'benefitStartsOn'>=body->>'effectiveOn') END,false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_capital_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_capital_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_capital_source_sha(business uuid,actor uuid,epoch uuid,event uuid,period uuid,generation bigint,zone text,economic_on date,clearing_mapping uuid,capital_mapping uuid,body jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-capital.v1',business,actor,epoch,event,period,generation::text,zone,to_char(economic_on,'YYYY-MM-DD'),clearing_mapping,capital_mapping,body)::text,'UTF8')),'hex');
$sha$;
CREATE FUNCTION crest_private.unclassified_capital_receipt(r crest.unclassified_outflow_resolutions,d crest.unclassified_capital_resolutions) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'resolutionId',r.id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'body',d.request,'sourceSha256',r.source_sha256,'revision',r.revision::text,'historySha256',r.history_sha256,'unresolvedCents',r.unresolved_after::text,'moneyMovementRecorded',false);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.unclassified_capital_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_capital_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_capital_resolutions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_capital_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_capital_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_capital_resolutions) TO crest_finance_account_owner;
DO $proof$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_unclassified_expense(uuid,uuid)'::regprocedure) INTO definition;
 definition:=replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(definition,'verify_unclassified_expense','verify_unclassified_capital'),'unclassified_expense_resolutions','unclassified_capital_resolutions'),'unclassified_expense_receipt','unclassified_capital_receipt'),'valid_unclassified_expense_request','valid_unclassified_capital_request'),'unclassified_expense_source_sha','unclassified_capital_source_sha'),'finance.unclassified_outflow.expense','finance.unclassified_outflow.capital'),'category_mapping_id','mapping_id'),'categoryMappingId','mappingId'),'categoryPurpose','cause'),'UNCLASSIFIED_EXPENSE_','UNCLASSIFIED_CAPITAL_');
 definition:=replace(definition,'''ordinary_expense''','(body->>''cause'')');definition:=replace(definition,'unclassified_expense_target','unclassified_capital_target');definition:=replace(definition,'unclassified_expense_clearing','unclassified_capital_clearing');
 definition:=replace(definition,'a.account_type<>''expense'' OR a.control_kind IS NOT NULL OR a.report_role<>''expense''','a.account_type<>''asset'' OR a.control_kind IS DISTINCT FROM(body->>''cause'')');
 definition:=replace(definition,'OR body->>''expectedRevision''','OR d.schedule IS DISTINCT FROM body->''schedule'' OR body->>''expectedRevision''');
 definition:=replace(definition,'IF reverse AND (','IF reverse AND (d.schedule IS DISTINCT FROM parent_detail.schedule OR ');
 definition:=replace(definition,'END $function$',E'IF EXISTS(SELECT FROM crest.unclassified_capital_resolutions x WHERE x.business_id=business AND x.schedule->>''subjectId''=d.schedule->>''subjectId'' AND(x.schedule->>''kind'',x.schedule->>''label'',x.schedule->>''category'') IS DISTINCT FROM(d.schedule->>''kind'',d.schedule->>''label'',d.schedule->>''category'')) THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_CAPITAL_SUBJECT_IDENTITY_REQUIRED'';END IF;\nEND $function$');
 definition:=replace(definition,'END $function$',E'IF reverse AND body->>''cause''=''fixed_asset'' AND parent_detail.schedule->''residualCents''<>''null''::jsonb AND EXISTS(SELECT FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id,q.reverses_id)=(business,r.item_id,parent.id) HAVING parent.cents::numeric-sum(q.cents::numeric)>0 AND parent.cents::numeric-sum(q.cents::numeric)<(parent_detail.schedule->>''residualCents'')::numeric) THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_CAPITAL_RESIDUAL_CAPACITY_REQUIRED'';END IF;\nEND $function$');
 IF strpos(definition,'UNCLASSIFIED_CAPITAL_TAX_RANGE_REQUIRED')=0 OR strpos(definition,'d.schedule IS DISTINCT FROM parent_detail.schedule')=0 OR strpos(definition,'d.schedule IS DISTINCT FROM body->''schedule''')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CAPITAL_PROOF_CONSTRUCTION_REQUIRED';END IF;EXECUTE definition;
 SELECT pg_get_functiondef('crest_private.verify_unclassified_resolution_event(uuid,uuid)'::regprocedure) INTO definition;
 EXECUTE replace(definition,'ELSE RAISE EXCEPTION','ELSIF cause IN(''fixed_asset'',''prepaid'') THEN PERFORM crest_private.verify_unclassified_capital(business,event);ELSE RAISE EXCEPTION');
 SELECT pg_get_functiondef('crest_private.unclassified_resolution_history_v3(uuid,uuid,uuid,date)'::regprocedure) INTO definition;
 EXECUTE replace(replace(replace(definition,'unclassified_resolution_history_v3(','unclassified_resolution_history_v4('),'crest.unclassified-outflow-resolution-history.v3','crest.unclassified-outflow-resolution-history.v4'),'jsonb_build_array(''owner_distribution'',''ordinary_expense'')','jsonb_build_array(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'')');
 EXECUTE replace(definition,'FOR r IN SELECT',E'IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id)=(business,item) AND q.cause NOT IN(''owner_distribution'',''ordinary_expense'')) THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_V3_HISTORY_UNSUPPORTED_CAUSE'';END IF;\n FOR r IN SELECT');
 SELECT pg_get_functiondef('crest_private.verify_unclassified_expense_operation()'::regprocedure) INTO definition;EXECUTE replace(definition,'verify_unclassified_expense','verify_unclassified_capital');
END $proof$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_capital(uuid,uuid),crest_private.unclassified_resolution_history_v4(uuid,uuid,uuid,date),crest_private.verify_unclassified_capital_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_resolution_history_v4(uuid,uuid,uuid,date) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_capital_operation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER capital_resolution_detail_posted AFTER INSERT ON crest.unclassified_capital_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_distribution_row();
CREATE CONSTRAINT TRIGGER capital_resolution_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.capital' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_capital_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $commands$ DECLARE definition text;signature text;BEGIN
 SELECT pg_get_functiondef('crest_commands.record_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure) INTO definition;
 definition:=replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(definition,'record_fictional_unclassified_expense','record_fictional_unclassified_capital'),'unclassified_expense_resolutions','unclassified_capital_resolutions'),'unclassified_expense_receipt','unclassified_capital_receipt'),'valid_unclassified_expense_request','valid_unclassified_capital_request'),'unclassified_expense_source_sha','unclassified_capital_source_sha'),'finance.unclassified_outflow.expense','finance.unclassified_outflow.capital'),'category_mapping_id','mapping_id'),'categoryMappingId','mappingId'),'categoryPurpose','cause'),'UNCLASSIFIED_EXPENSE_','UNCLASSIFIED_CAPITAL_'),'unclassified_resolution_history_v3(','unclassified_resolution_history_v4(');
 definition:=replace(definition,'''ordinary_expense''','(body->>''cause'')');definition:=replace(definition,'unclassified_expense_target','unclassified_capital_target');definition:=replace(definition,'unclassified_expense_clearing','unclassified_capital_clearing');definition:=replace(definition,'a.account_type<>''expense'' OR a.control_kind IS NOT NULL OR a.report_role<>''expense''','a.account_type<>''asset'' OR a.control_kind IS DISTINCT FROM(body->>''cause'')');
 definition:=replace(definition,'(id,business_id,mapping_id,incurred_on,description,vendor,unknown_vendor_reason,purchase_tax_cents,purchase_tax_treatment,request)','(id,business_id,mapping_id,incurred_on,description,vendor,unknown_vendor_reason,purchase_tax_cents,purchase_tax_treatment,schedule,request)');
 definition:=replace(definition,'body->''cost''->>''purchaseTaxTreatment'',body)','body->''cost''->>''purchaseTaxTreatment'',body->''schedule'',body)');EXECUTE definition;
 SELECT pg_get_functiondef('crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure) INTO definition;
 EXECUTE replace(replace(replace(replace(replace(replace(replace(definition,'lookup_fictional_unclassified_expense','lookup_fictional_unclassified_capital'),'unclassified_expense_resolutions','unclassified_capital_resolutions'),'valid_unclassified_expense_request','valid_unclassified_capital_request'),'unclassified_expense_receipt','unclassified_capital_receipt'),'finance.unclassified_outflow.expense','finance.unclassified_outflow.capital'),'UNCLASSIFIED_EXPENSE_','UNCLASSIFIED_CAPITAL_'),'unclassified_resolution_history_v3(','unclassified_resolution_history_v4(');
 SELECT pg_get_functiondef('crest_commands.read_fictional_unclassified_outflow_resolution_history_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(replace(definition,'read_fictional_unclassified_outflow_resolution_history_v3(','read_fictional_unclassified_outflow_resolution_history_v4('),'unclassified_resolution_history_v3(','unclassified_resolution_history_v4(');
 FOREACH signature IN ARRAY ARRAY['crest_commands.record_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)','crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'] LOOP SELECT pg_get_functiondef(signature::regprocedure) INTO definition;EXECUTE replace(definition,'unclassified_resolution_history_v3(','unclassified_resolution_history_v4(');END LOOP;
END $commands$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb),crest_commands.read_fictional_unclassified_outflow_resolution_history_v4(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/capital_recognition.sql
-- Held reviewed P25/P32 recognition. No automated schedules/runtime admission.
RESET ROLE;
DO $base$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_unclassified_capital(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='dca5ef7c2ac3f2d1434c7e8b19caab2904efb32b49f2affc51412b8c04ea4170') OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='1b1e4dc4d58e2ea95fa2f149614e78cd982888e5b28c6db9a51b0e7edcb55623') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_RECOGNITION_BASE_REQUIRED';END IF;
 IF(SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source')<>'4b6422e705f70c4466b736e824a45a09f8e20229d66ffe551bb45fdd50274527' OR(SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source')<>'e307d662311714c1f6662519fb016e14b384b1cf8427a973da1067bffc812e8c' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_RECOGNITION_LEDGER_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.capital_recognition_events(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,origin_id uuid NOT NULL,event_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN('depreciation','prepaid_release')),
 action text NOT NULL CHECK(action IN('post','reverse')),cents bigint NOT NULL CHECK(cents>0),
 starts_on date NOT NULL,through_on date NOT NULL CHECK(through_on>=starts_on),
 expense_mapping_id uuid NOT NULL,control_mapping_id uuid NOT NULL,
 reverses_id uuid,original_source_sha256 text,source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id),UNIQUE(business_id,operation_id),UNIQUE(business_id,origin_id,id,source_sha256),
 CHECK((action='post' AND reverses_id IS NULL AND original_source_sha256 IS NULL) OR(action='reverse' AND reverses_id IS NOT NULL AND reverses_id<>id AND original_source_sha256~'^[a-f0-9]{64}$')),
 FOREIGN KEY(business_id,origin_id) REFERENCES crest.unclassified_capital_resolutions(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,origin_id,reverses_id,original_source_sha256) REFERENCES crest.capital_recognition_events(business_id,origin_id,id,source_sha256) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,expense_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,control_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX capital_recognition_origin ON crest.capital_recognition_events(business_id,origin_id,created_at,id);
CREATE INDEX capital_recognition_parent ON crest.capital_recognition_events(business_id,origin_id,reverses_id);
CREATE INDEX capital_subject_identity ON crest.unclassified_capital_resolutions(business_id,(schedule->>'subjectId'));
ALTER TABLE crest.capital_recognition_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.capital_recognition_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.capital_recognition_events FROM PUBLIC;
GRANT SELECT,INSERT ON crest.capital_recognition_events TO crest_finance_account_owner;
GRANT SELECT ON crest.capital_recognition_events TO crest_finance_integrity_owner;
CREATE POLICY recognition_read ON crest.capital_recognition_events FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY recognition_integrity ON crest.capital_recognition_events FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.capital_recognition_events FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.capital_recognition_events FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.capital_recognition_events FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $checks$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((%s) OR((template IN(''P25'',''P32'') AND template_version=1 AND event_sequence=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((purpose IN(''capital_recognition_expense'',''capital_recognition_control'') AND fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
END $checks$;
DO $policies$ DECLARE source text;BEGIN FOREACH source IN ARRAY ARRAY['capital_recognition_events','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY recognition_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.capital.recognize'' AND o.state=''pending''))',source);
 END LOOP;END $policies$;
CREATE POLICY recognition_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.capital.recognize' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY recognition_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.capital.recognize' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY recognition_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.capital.recognize' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.capital.recognize' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY recognition_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.capital.recognize');
CREATE POLICY recognition_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='capital_recognition_events');
CREATE POLICY recognition_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='capital_recognition_events' AND entity_version=1 AND action IN('post','reverse') AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_capital_recognition_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(jsonb_typeof(body)='object' AND octet_length(body::text)<=131072 AND body ?& ARRAY['schemaVersion','businessId','reference','originId','kind','action','cents','effectiveOn','startsOn','throughOn','expectedGeneration','expectedRevision','historySha256','expenseMappingId','controlMappingId','categoryPurpose','reversesId','originalSourceSha256','review','reason'] AND body-ARRAY['schemaVersion','businessId','reference','originId','kind','action','cents','effectiveOn','startsOn','throughOn','expectedGeneration','expectedRevision','historySha256','expenseMappingId','controlMappingId','categoryPurpose','reversesId','originalSourceSha256','review','reason']='{}'::jsonb AND body->'schemaVersion'='1'::jsonb AND crest_private.unclassified_uuid(body->'businessId') AND crest_private.unclassified_uuid(body->'originId') AND crest_private.unclassified_uuid(body->'expenseMappingId') AND crest_private.unclassified_uuid(body->'controlMappingId')
 AND jsonb_typeof(body->'reference')='object' AND body->'reference' ?& ARRAY['operationId','recoveryEpoch','recognitionId'] AND(body->'reference')-ARRAY['operationId','recoveryEpoch','recognitionId']='{}'::jsonb AND crest_private.unclassified_uuid(body->'reference'->'operationId') AND crest_private.unclassified_uuid(body->'reference'->'recoveryEpoch') AND crest_private.unclassified_uuid(body->'reference'->'recognitionId')
 AND body->>'kind' IN('depreciation','prepaid_release') AND body->>'action' IN('post','reverse') AND CASE WHEN body->>'cents'~'^[1-9][0-9]{0,18}$' AND jsonb_typeof(body->'cents')='string' THEN(body->>'cents')::numeric<=9223372036854775807 ELSE false END
 AND crest_private.unclassified_schedule_date(body->'effectiveOn') AND crest_private.unclassified_schedule_date(body->'startsOn') AND crest_private.unclassified_schedule_date(body->'throughOn') AND body->>'startsOn'<=body->>'throughOn' AND body->>'throughOn'<=body->>'effectiveOn'
 AND CASE WHEN body->>'expectedGeneration'~'^(0|[1-9][0-9]{0,18})$' AND jsonb_typeof(body->'expectedGeneration')='string' THEN(body->>'expectedGeneration')::numeric<=9223372036854775807 AND mod((body->>'expectedGeneration')::numeric,2)=0 ELSE false END
 AND CASE WHEN body->>'expectedRevision'~'^(0|[1-9][0-9]{0,18})$' AND jsonb_typeof(body->'expectedRevision')='string' THEN(body->>'expectedRevision')::numeric<10000 ELSE false END AND jsonb_typeof(body->'historySha256')='string' AND body->>'historySha256'~'^[a-f0-9]{64}$'
 AND((body->>'action'='post' AND body->'reversesId'='null'::jsonb AND body->'originalSourceSha256'='null'::jsonb) OR(body->>'action'='reverse' AND crest_private.unclassified_uuid(body->'reversesId') AND jsonb_typeof(body->'originalSourceSha256')='string' AND body->>'originalSourceSha256'~'^[a-f0-9]{64}$'))
 AND jsonb_typeof(body->'review')='object' AND body->'review' ?& ARRAY['basisCents','residualCents','method','usefulLifeMonths','policyVersion','calculationEvidence'] AND(body->'review')-ARRAY['basisCents','residualCents','method','usefulLifeMonths','policyVersion','calculationEvidence']='{}'::jsonb AND crest_private.business_transfer_text(body->'review'->'policyVersion',200) AND crest_private.unclassified_document(body->'review'->'calculationEvidence') AND crest_private.business_transfer_text(body->'reason',1000)
 AND CASE WHEN body->'review'->>'basisCents'~'^[1-9][0-9]{0,18}$' AND jsonb_typeof(body->'review'->'basisCents')='string' THEN(body->'review'->>'basisCents')::numeric<=9223372036854775807 ELSE false END
 AND CASE WHEN body->>'kind'='prepaid_release' THEN crest_private.expense_category_mapping_purpose(body->>'categoryPurpose') AND body->'review'->'residualCents'='null'::jsonb AND body->'review'->'method'='null'::jsonb AND body->'review'->'usefulLifeMonths'='null'::jsonb
 ELSE body->'categoryPurpose'='null'::jsonb AND CASE WHEN body->'review'->>'residualCents'~'^(0|[1-9][0-9]{0,18})$' AND jsonb_typeof(body->'review'->'residualCents')='string' THEN(body->'review'->>'residualCents')::numeric<=(body->'review'->>'basisCents')::numeric ELSE false END AND(body->'review'->'method'='null'::jsonb OR crest_private.business_transfer_text(body->'review'->'method',200)) AND(body->'review'->'usefulLifeMonths'='null'::jsonb OR CASE WHEN body->'review'->>'usefulLifeMonths'~'^[1-9][0-9]{0,18}$' AND jsonb_typeof(body->'review'->'usefulLifeMonths')='string' THEN(body->'review'->>'usefulLifeMonths')::numeric<=9223372036854775807 ELSE false END) END,false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_capital_recognition_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_capital_recognition_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.capital_recognition_capacity(business uuid,origin uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE root crest.unclassified_outflow_resolutions;detail crest.unclassified_capital_resolutions;residual bigint;first_review jsonb;total integer;basis numeric;recognized numeric:=0;reserve_released boolean:=false;last_group bigint;latest_basis_date date;dates date[];positions jsonb;size integer:=1;free_sum numeric[];free_min numeric[];rec_sum numeric[];rec_min numeric[];node integer;a integer;b integer;entry record;delta numeric;free_delta numeric;seen integer:=0;
BEGIN
 SELECT * INTO root FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(business,origin) AND action='classify' AND cause IN('fixed_asset','prepaid');IF root.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_RECOGNITION_ORIGIN_REQUIRED';END IF;SELECT * INTO STRICT detail FROM crest.unclassified_capital_resolutions WHERE(business_id,id)=(business,origin);
 SELECT h.request->'review' INTO first_review FROM crest.capital_recognition_events h JOIN crest.financial_events e ON(e.business_id,e.id)=(h.business_id,h.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(h.business_id,h.origin_id)=(business,origin) AND h.action='post' ORDER BY g.commit_sequence LIMIT 1;
 residual:=CASE WHEN root.cause='prepaid' THEN 0 ELSE coalesce((detail.schedule->>'residualCents')::bigint,(first_review->>'residualCents')::bigint,0) END;basis:=root.cents;
 SELECT count(*) INTO total FROM(SELECT 1 FROM crest.capital_recognition_events WHERE(business_id,origin_id)=(business,origin) LIMIT 10001)x;IF total>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CAPITAL_RECOGNITION_HISTORY_CAPACITY_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.capital_recognition_events h LEFT JOIN crest.capital_recognition_events p ON(p.business_id,p.origin_id,p.id)=(h.business_id,h.origin_id,h.reverses_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(h.business_id,h.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) LEFT JOIN crest.financial_events pe ON(pe.business_id,pe.id)=(p.business_id,p.event_id) LEFT JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(h.business_id,h.origin_id)=(business,origin) AND h.action='reverse' AND(p.id IS NULL OR p.action<>'post' OR p.source_sha256<>h.original_source_sha256 OR p.kind<>h.kind OR e.effective_on<pe.effective_on OR g.commit_sequence<=pg.commit_sequence)) OR EXISTS(SELECT FROM crest.capital_recognition_events p WHERE(p.business_id,p.origin_id)=(business,origin) AND p.action='post' AND(SELECT coalesce(sum(h.cents::numeric),0) FROM crest.capital_recognition_events h WHERE(h.business_id,h.origin_id,h.reverses_id)=(business,origin,p.id))>p.cents::numeric) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_REVERSAL_CAPACITY_REQUIRED';END IF;
 SELECT max(e.effective_on) INTO latest_basis_date FROM crest.unclassified_outflow_resolutions q JOIN crest.financial_events e ON(e.business_id,e.id)=(q.business_id,q.event_id) WHERE(q.business_id,q.reverses_id)=(business,origin);
 SELECT array_agg(day ORDER BY day) INTO dates FROM(SELECT e.effective_on AS day FROM crest.financial_events e WHERE(e.business_id,e.id)=(business,root.event_id) UNION SELECT e.effective_on FROM crest.unclassified_outflow_resolutions q JOIN crest.financial_events e ON(e.business_id,e.id)=(q.business_id,q.event_id) WHERE(q.business_id,q.reverses_id)=(business,origin) UNION SELECT e.effective_on FROM crest.capital_recognition_events h JOIN crest.financial_events e ON(e.business_id,e.id)=(h.business_id,h.event_id) WHERE(h.business_id,h.origin_id)=(business,origin))x;
 SELECT jsonb_object_agg(to_char(d.day,'YYYY-MM-DD'),d.position) INTO positions FROM unnest(dates) WITH ORDINALITY d(day,position);WHILE size<cardinality(dates) LOOP size:=size*2;END LOOP;
 free_sum:=array_fill(0::numeric,ARRAY[size*2]);free_min:=free_sum;rec_sum:=free_sum;rec_min:=free_sum;
 FOR entry IN SELECT q.cents,false AS recognition,false AS is_post,e.effective_on,g.commit_sequence FROM crest.unclassified_outflow_resolutions q JOIN crest.financial_events e ON(e.business_id,e.id)=(q.business_id,q.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(q.business_id,q.reverses_id)=(business,origin) UNION ALL SELECT h.cents,true,h.action='post',e.effective_on,g.commit_sequence FROM crest.capital_recognition_events h JOIN crest.financial_events e ON(e.business_id,e.id)=(h.business_id,h.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(h.business_id,h.origin_id)=(business,origin) ORDER BY commit_sequence LOOP
  IF last_group IS DISTINCT FROM entry.commit_sequence AND(last_group IS NOT NULL) AND(free_min[1]<-(root.cents::numeric-residual) OR rec_min[1]<0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_DATED_CAPACITY_REQUIRED';END IF;last_group:=entry.commit_sequence;
  IF entry.recognition THEN delta:=CASE WHEN entry.is_post THEN entry.cents::numeric ELSE -entry.cents::numeric END;recognized:=recognized+delta;free_delta:=-delta;seen:=seen+1;ELSE delta:=0;basis:=basis-entry.cents::numeric;free_delta:=-entry.cents::numeric;END IF;
  IF basis<0 OR recognized<0 OR recognized>basis OR(basis>0 AND basis-recognized<residual) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_BASIS_CAPACITY_REQUIRED';END IF;
  node:=size+(positions->>to_char(entry.effective_on,'YYYY-MM-DD'))::integer-1;free_sum[node]:=free_sum[node]+free_delta;free_min[node]:=least(0,free_sum[node]);rec_sum[node]:=rec_sum[node]+delta;rec_min[node]:=least(0,rec_sum[node]);
  WHILE node>1 LOOP node:=node/2;a:=node*2;b:=a+1;free_sum[node]:=free_sum[a]+free_sum[b];free_min[node]:=least(free_min[a],free_sum[a]+free_min[b]);rec_sum[node]:=rec_sum[a]+rec_sum[b];rec_min[node]:=least(rec_min[a],rec_sum[a]+rec_min[b]);END LOOP;
  IF basis=0 AND NOT reserve_released THEN reserve_released:=true;node:=size+(positions->>to_char(latest_basis_date,'YYYY-MM-DD'))::integer-1;free_sum[node]:=free_sum[node]+residual;free_min[node]:=least(0,free_sum[node]);WHILE node>1 LOOP node:=node/2;a:=node*2;b:=a+1;free_sum[node]:=free_sum[a]+free_sum[b];free_min[node]:=least(free_min[a],free_sum[a]+free_min[b]);END LOOP;END IF;
 END LOOP;
 IF seen<>total OR free_min[1]<-(root.cents::numeric-residual) OR rec_min[1]<0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_DATED_CAPACITY_REQUIRED';END IF;
 RETURN jsonb_build_object('basisCents',basis::text,'recognizedCents',recognized::text,'residualCents',residual::text,'availableCents',greatest(0,basis-recognized-residual)::text,'recordedCarryingCents',(basis-recognized)::text,'verifiedCarryingValue',false);
END $capacity$;
REVOKE ALL ON FUNCTION crest_private.capital_recognition_capacity(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.capital_recognition_capacity(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.capital_recognition_receipt(h crest.capital_recognition_events) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',h.business_id,'recognitionId',h.id,'originId',h.origin_id,'operationId',h.operation_id,'eventId',h.event_id,'body',h.request,'sourceSha256',h.source_sha256,'moneyMovementRecorded',false);
$receipt$;
CREATE FUNCTION crest_private.capital_recognition_source_sha(business uuid,actor uuid,epoch uuid,event uuid,period uuid,generation bigint,zone text,origin_sha text,body jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.capital-recognition.v1',business,actor,epoch,event,period,generation::text,zone,origin_sha,body)::text,'UTF8')),'hex');
$sha$;
CREATE FUNCTION crest_private.verify_capital_recognition(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $proof$
DECLARE h crest.capital_recognition_events;root crest.unclassified_outflow_resolutions;detail crest.unclassified_capital_resolutions;parent crest.capital_recognition_events;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;p crest.accounting_periods;expense crest.account_mapping_versions;control crest.account_mapping_versions;a crest.accounts;first_review jsonb;body jsonb;receipt jsonb;basis numeric;generation bigint;journal uuid;
BEGIN
 SELECT * INTO STRICT h FROM crest.capital_recognition_events WHERE(business_id,event_id)=(business,event);SELECT * INTO STRICT root FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(business,h.origin_id);SELECT * INTO STRICT detail FROM crest.unclassified_capital_resolutions WHERE(business_id,id)=(business,h.origin_id);SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,h.operation_id);SELECT * INTO STRICT p FROM crest.accounting_periods WHERE(business_id,id)=(business,e.period_id);SELECT * INTO STRICT expense FROM crest.account_mapping_versions WHERE(business_id,id)=(business,h.expense_mapping_id);SELECT * INTO STRICT control FROM crest.account_mapping_versions WHERE(business_id,id)=(business,h.control_mapping_id);
 body:=h.request;receipt:=crest_private.capital_recognition_receipt(h);
 IF body->>'expectedRevision' IS DISTINCT FROM(SELECT count(*)::text FROM crest.capital_recognition_events x JOIN crest.financial_events xe ON(xe.business_id,xe.id)=(x.business_id,x.event_id) JOIN crest.atomic_finance_groups xg ON(xg.business_id,xg.id)=(xe.business_id,xe.group_id) WHERE(x.business_id,x.origin_id)=(business,h.origin_id) AND xg.commit_sequence<g.commit_sequence) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_REVISION_REQUIRED';END IF;
 IF NOT crest_private.valid_capital_recognition_request(body) OR root.action<>'classify' OR(root.cause,h.kind) NOT IN(('fixed_asset','depreciation'),('prepaid','prepaid_release')) OR(e.template,e.template_version,e.event_sequence) IS DISTINCT FROM(CASE WHEN h.kind='depreciation' THEN 'P25' ELSE 'P32' END,1,1)
 OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'reference'->>'recognitionId',body->>'originId',body->>'kind',body->>'action',body->>'cents',body->>'effectiveOn',body->>'startsOn',body->>'throughOn',body->>'expectedGeneration',body->>'expenseMappingId',body->>'controlMappingId',body->>'reversesId',body->>'originalSourceSha256') IS DISTINCT FROM(business::text,h.operation_id::text,o.recovery_epoch::text,h.id::text,h.origin_id::text,h.kind,h.action,h.cents::text,to_char(e.effective_on,'YYYY-MM-DD'),to_char(h.starts_on,'YYYY-MM-DD'),to_char(h.through_on,'YYYY-MM-DD'),e.period_generation::text,expense.id::text,control.id::text,h.reverses_id::text,h.original_source_sha256)
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(h.operation_id,h.created_by,o.recovery_epoch) OR(o.command_type,o.state,o.result_schema_version,o.actor_id,o.result) IS DISTINCT FROM('finance.capital.recognize','committed',1,h.created_by,receipt)
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.capital.recognize',1,business,h.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex') OR h.source_sha256 IS DISTINCT FROM crest_private.capital_recognition_source_sha(business,h.created_by,o.recovery_epoch,event,p.id,e.period_generation,e.time_zone,root.source_sha256,body)
 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1 OR EXISTS(SELECT FROM crest.money_movements WHERE(business_id,event_id)=(business,event)) OR(SELECT count(*) FROM crest_private.audit_events x WHERE(x.business_id,x.operation_id,x.actor_id,x.entity_kind,x.entity_id,x.entity_version,x.action,x.reason)=(business,h.operation_id,h.created_by,'capital_recognition_events',h.id,1,h.action,body->>'reason') AND x.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_SOURCE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id)=(business,p.id) AND l.created_at<=g.created_at;
 IF p.created_at>g.created_at OR p.time_zone<>e.time_zone OR e.effective_on NOT BETWEEN p.starts_on AND p.through_on OR e.effective_on>(g.created_at AT TIME ZONE e.time_zone)::date OR e.period_generation<>generation OR generation%2<>0 OR e.effective_on<(SELECT effective_on FROM crest.financial_events WHERE(business_id,id)=(business,root.event_id)) OR h.through_on>e.effective_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_PERIOD_REQUIRED';END IF;
 IF h.kind='depreciation' AND(detail.schedule->>'placedInServiceOn' IS NULL OR h.starts_on<(detail.schedule->>'placedInServiceOn')::date OR detail.schedule->>'residualCents' IS NOT NULL AND body->'review'->>'residualCents' IS DISTINCT FROM detail.schedule->>'residualCents') OR h.kind='prepaid_release' AND(h.starts_on<(detail.schedule->>'benefitStartsOn')::date OR h.through_on>(detail.schedule->>'benefitThroughOn')::date) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_SCHEDULE_REQUIRED';END IF;
 IF h.action='reverse' THEN
  SELECT * INTO STRICT parent FROM crest.capital_recognition_events WHERE(business_id,origin_id,id)=(business,root.id,h.reverses_id);
  IF parent.action<>'post' OR(parent.kind,parent.starts_on,parent.through_on,parent.expense_mapping_id,parent.control_mapping_id,parent.source_sha256,parent.request->'review',parent.request->'categoryPurpose') IS DISTINCT FROM(h.kind,h.starts_on,h.through_on,h.expense_mapping_id,h.control_mapping_id,h.original_source_sha256,body->'review',body->'categoryPurpose') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_REVERSAL_SOURCE_REQUIRED';END IF;
 ELSE
  SELECT root.cents::numeric-coalesce(sum(q.cents::numeric),0) INTO basis FROM crest.unclassified_outflow_resolutions q JOIN crest.financial_events qe ON(qe.business_id,qe.id)=(q.business_id,q.event_id) JOIN crest.atomic_finance_groups qg ON(qg.business_id,qg.id)=(qe.business_id,qe.group_id) WHERE(q.business_id,q.reverses_id)=(business,root.id) AND qg.commit_sequence<g.commit_sequence;
  IF basis::text IS DISTINCT FROM body->'review'->>'basisCents' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_BASIS_REVIEW_REQUIRED';END IF;
  SELECT x.request->'review' INTO first_review FROM crest.capital_recognition_events x JOIN crest.financial_events xe ON(xe.business_id,xe.id)=(x.business_id,x.event_id) JOIN crest.atomic_finance_groups xg ON(xg.business_id,xg.id)=(xe.business_id,xe.group_id) WHERE(x.business_id,x.origin_id)=(business,root.id) AND x.action='post' AND xg.commit_sequence<g.commit_sequence ORDER BY xg.commit_sequence LIMIT 1;
  IF first_review IS NOT NULL AND(first_review->'residualCents',first_review->'method',first_review->'usefulLifeMonths',first_review->'policyVersion') IS DISTINCT FROM(body->'review'->'residualCents',body->'review'->'method',body->'review'->'usefulLifeMonths',body->'review'->'policyVersion') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_POLICY_CHANGE_REQUIRES_REVIEW';END IF;
  IF EXISTS(SELECT FROM crest.capital_recognition_events x JOIN crest.financial_events xe ON(xe.business_id,xe.id)=(x.business_id,x.event_id) JOIN crest.atomic_finance_groups xg ON(xg.business_id,xg.id)=(xe.business_id,xe.group_id) WHERE(x.business_id,x.origin_id)=(business,root.id) AND x.action='post' AND xg.commit_sequence<g.commit_sequence AND x.starts_on<=h.through_on AND h.starts_on<=x.through_on AND x.cents::numeric>(SELECT coalesce(sum(y.cents::numeric),0) FROM crest.capital_recognition_events y JOIN crest.financial_events ye ON(ye.business_id,ye.id)=(y.business_id,y.event_id) JOIN crest.atomic_finance_groups yg ON(yg.business_id,yg.id)=(ye.business_id,ye.group_id) WHERE(y.business_id,y.origin_id,y.reverses_id)=(business,root.id,x.id) AND yg.commit_sequence<g.commit_sequence)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_INTERVAL_OVERLAP';END IF;
  IF expense.id IS DISTINCT FROM(SELECT v.id FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose=CASE WHEN h.kind='depreciation' THEN 'depreciation_expense' ELSE body->>'categoryPurpose' END AND v.effective_from<=e.effective_on AND v.created_at<=g.created_at ORDER BY v.effective_from DESC LIMIT 1) OR h.kind='depreciation' AND control.id IS DISTINCT FROM(SELECT v.id FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose='accumulated_depreciation' AND v.effective_from<=e.effective_on AND v.created_at<=g.created_at ORDER BY v.effective_from DESC LIMIT 1) OR h.kind='prepaid_release' AND control.id<>detail.mapping_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_MAPPING_REQUIRED';END IF;
 END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,expense.account_id);IF a.account_type<>'expense' OR a.control_kind IS NOT NULL OR NOT crest_private.fixed_finance_mapping_matches(CASE WHEN h.kind='depreciation' THEN 'depreciation_expense' ELSE body->>'categoryPurpose' END,a) OR(SELECT active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(business,a.id) AND v.created_at<=g.created_at ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,control.account_id);IF expense.account_id=control.account_id OR NOT crest_private.fixed_finance_mapping_matches(CASE WHEN h.kind='depreciation' THEN 'accumulated_depreciation' ELSE 'prepaid' END,a) OR(SELECT active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(business,a.id) AND v.created_at<=g.created_at ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_MAPPING_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id) AS(SELECT expense.account_id,'capital_recognition_expense'::text,CASE WHEN h.action='post' THEN h.cents ELSE 0::bigint END,CASE WHEN h.action='reverse' THEN h.cents ELSE 0::bigint END,expense.id UNION ALL SELECT control.account_id,'capital_recognition_control',CASE WHEN h.action='reverse' THEN h.cents ELSE 0::bigint END,CASE WHEN h.action='post' THEN h.cents ELSE 0::bigint END,control.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_JOURNAL_REQUIRED';END IF;
END $proof$;
CREATE FUNCTION crest_private.capital_recognition_history(business uuid,origin uuid,epoch uuid,as_of_on date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $history$
DECLARE root crest.unclassified_outflow_resolutions;detail crest.unclassified_capital_resolutions;h crest.capital_recognition_events;body jsonb;entries jsonb;corrections jsonb;state jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR epoch IS NULL OR as_of_on IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_RECOGNITION_SCOPE_REQUIRED';END IF;
 SELECT * INTO root FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(business,origin) AND action='classify' AND cause IN('fixed_asset','prepaid');IF root.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_RECOGNITION_ORIGIN_REQUIRED';END IF;SELECT * INTO STRICT detail FROM crest.unclassified_capital_resolutions WHERE(business_id,id)=(business,origin);PERFORM crest_private.verify_unclassified_capital(business,root.event_id);state:=crest_private.capital_recognition_capacity(business,origin);
 FOR h IN SELECT q.* FROM crest.capital_recognition_events q WHERE(q.business_id,q.origin_id)=(business,origin) LOOP PERFORM crest_private.verify_capital_recognition(business,h.event_id);END LOOP;
 SELECT coalesce(jsonb_agg(crest_private.capital_recognition_receipt(q) ORDER BY g.commit_sequence),'[]'::jsonb) INTO entries FROM crest.capital_recognition_events q JOIN crest.financial_events e ON(e.business_id,e.id)=(q.business_id,q.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(q.business_id,q.origin_id)=(business,origin);
 SELECT coalesce(jsonb_agg(crest_private.unclassified_resolution_entry(q) ORDER BY g.commit_sequence),'[]'::jsonb) INTO corrections FROM crest.unclassified_outflow_resolutions q JOIN crest.financial_events e ON(e.business_id,e.id)=(q.business_id,q.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(q.business_id,q.reverses_id)=(business,origin);
 body:=jsonb_build_object('profile','crest.capital-recognition-history.v1','businessId',business,'originId',origin,'recoveryEpoch',epoch,'asOfOn',to_char(as_of_on,'YYYY-MM-DD'),'originalSourceSha256',root.source_sha256,'origin',detail.request,'basisCorrections',corrections,'entries',entries,'revision',jsonb_array_length(entries)::text,'capacity',state,'postingAuthorized',false,'cleanCloseEligible',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CAPITAL_RECOGNITION_HISTORY_CAPACITY_REQUIRED';END IF;RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $history$;
REVOKE ALL ON FUNCTION crest_private.capital_recognition_receipt(crest.capital_recognition_events),crest_private.capital_recognition_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,text,jsonb),crest_private.verify_capital_recognition(uuid,uuid),crest_private.capital_recognition_history(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.capital_recognition_receipt(crest.capital_recognition_events),crest_private.capital_recognition_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,text,jsonb),crest_private.capital_recognition_history(uuid,uuid,uuid,date) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_capital_recognition_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_capital_recognition(NEW.business_id,NEW.event_id);PERFORM crest_private.capital_recognition_capacity(NEW.business_id,NEW.origin_id);RETURN NULL;END $row$;
CREATE FUNCTION crest_private.verify_capital_recognition_operation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $operation$
DECLARE h crest.capital_recognition_events;BEGIN SELECT * INTO h FROM crest.capital_recognition_events WHERE(business_id,operation_id,created_by)=(NEW.business_id,NEW.operation_id,NEW.actor_id);IF h.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_OPERATION_SOURCE_REQUIRED';END IF;PERFORM crest_private.verify_capital_recognition(h.business_id,h.event_id);RETURN NULL;END $operation$;
REVOKE ALL ON FUNCTION crest_private.verify_capital_recognition_row(),crest_private.verify_capital_recognition_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_capital_recognition_row(),crest_private.verify_capital_recognition_operation() TO crest_schema_owner;
DO $dispatch$ DECLARE definition text;changed text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 changed:=replace(definition,'BEGIN IF EXISTS(SELECT FROM crest.financial_events',E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template IN(''P25'',''P32'')) THEN PERFORM crest_private.verify_capital_recognition($1,$2);RETURN;END IF;\n IF EXISTS(SELECT FROM crest.financial_events');IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_RECOGNITION_DISPATCH_BASE_REQUIRED';END IF;EXECUTE changed;
 SELECT pg_get_functiondef('crest_private.verify_unclassified_capital(uuid,uuid)'::regprocedure) INTO definition;changed:=replace(definition,'END $function$',E'PERFORM crest_private.capital_recognition_capacity(business,CASE WHEN r.action=''classify'' THEN r.id ELSE r.reverses_id END);\nEND $function$');IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_RECOGNITION_BASIS_GUARD_REQUIRED';END IF;EXECUTE changed;
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER recognition_posted AFTER INSERT ON crest.capital_recognition_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_capital_recognition_row();
CREATE CONSTRAINT TRIGGER recognition_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.capital.recognize' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_capital_recognition_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_capital_recognition_history(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,origin uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;body jsonb;BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 body:=crest_private.capital_recognition_history(business,origin,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);RETURN body;
END $read$;
CREATE FUNCTION crest_commands.record_fictional_capital_recognition(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $record$
DECLARE auth jsonb;history jsonb;digest text;claim uuid;saved crest_private.operations;root crest.unclassified_outflow_resolutions;detail crest.unclassified_capital_resolutions;parent crest.capital_recognition_events;h crest.capital_recognition_events;expense crest.account_mapping_versions;control crest.account_mapping_versions;a crest.accounts;period record;g uuid;event uuid:=gen_random_uuid();journal uuid;receipt jsonb;on_date date;source_sha text;
BEGIN
 IF NOT crest_private.valid_capital_recognition_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch') IS DISTINCT FROM(business::text,operation::text,epoch::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CAPITAL_RECOGNITION_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.capital.recognize',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.capital.recognize',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.capital.recognize' AND o.state='committed';IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 history:=crest_private.capital_recognition_history(business,(body->>'originId')::uuid,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 IF(history->>'sourceSha256',history->>'revision') IS DISTINCT FROM(body->>'historySha256',body->>'expectedRevision') THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CAPITAL_RECOGNITION_HISTORY_CHANGED';END IF;
 SELECT * INTO STRICT root FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(business,(body->>'originId')::uuid);SELECT * INTO STRICT detail FROM crest.unclassified_capital_resolutions WHERE(business_id,id)=(business,root.id);
 IF(root.cause,body->>'kind') NOT IN(('fixed_asset','depreciation'),('prepaid','prepaid_release')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_ORIGIN_REQUIRED';END IF;
 on_date:=(body->>'effectiveOn')::date;IF on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_DATE_REQUIRED';END IF;SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');IF period.generation::text IS DISTINCT FROM body->>'expectedGeneration' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CAPITAL_RECOGNITION_PERIOD_CHANGED';END IF;
 IF body->>'action'='reverse' THEN
  SELECT * INTO parent FROM crest.capital_recognition_events WHERE(business_id,origin_id,id)=(business,root.id,(body->>'reversesId')::uuid);IF parent.id IS NULL OR parent.action<>'post' OR parent.source_sha256 IS DISTINCT FROM body->>'originalSourceSha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_REVERSAL_SOURCE_REQUIRED';END IF;SELECT * INTO STRICT expense FROM crest.account_mapping_versions WHERE(business_id,id)=(business,parent.expense_mapping_id);SELECT * INTO STRICT control FROM crest.account_mapping_versions WHERE(business_id,id)=(business,parent.control_mapping_id);
 ELSE
  SELECT * INTO expense FROM crest.account_mapping_versions WHERE business_id=business AND purpose=CASE WHEN body->>'kind'='depreciation' THEN 'depreciation_expense' ELSE body->>'categoryPurpose' END AND effective_from<=on_date ORDER BY effective_from DESC LIMIT 1;
  IF body->>'kind'='depreciation' THEN SELECT * INTO control FROM crest.account_mapping_versions WHERE business_id=business AND purpose='accumulated_depreciation' AND effective_from<=on_date ORDER BY effective_from DESC LIMIT 1;ELSE SELECT * INTO control FROM crest.account_mapping_versions WHERE(business_id,id)=(business,detail.mapping_id);END IF;
 END IF;
 IF expense.id IS NULL OR control.id IS NULL OR(expense.id::text,control.id::text) IS DISTINCT FROM(body->>'expenseMappingId',body->>'controlMappingId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,expense.account_id);IF a.account_type<>'expense' OR a.control_kind IS NOT NULL OR NOT crest_private.fixed_finance_mapping_matches(CASE WHEN body->>'kind'='depreciation' THEN 'depreciation_expense' ELSE body->>'categoryPurpose' END,a) OR(SELECT active FROM crest.account_versions WHERE(business_id,account_id)=(business,a.id) ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,control.account_id);IF expense.account_id=control.account_id OR NOT crest_private.fixed_finance_mapping_matches(CASE WHEN body->>'kind'='depreciation' THEN 'accumulated_depreciation' ELSE 'prepaid' END,a) OR(SELECT active FROM crest.account_versions WHERE(business_id,account_id)=(business,a.id) ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_MAPPING_REQUIRED';END IF;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id INTO g;
 source_sha:=crest_private.capital_recognition_source_sha(business,actor,epoch,event,period.period_id,period.generation,auth->>'timezone',root.source_sha256,body);
 INSERT INTO crest.capital_recognition_events(id,business_id,origin_id,event_id,kind,action,cents,starts_on,through_on,expense_mapping_id,control_mapping_id,reverses_id,original_source_sha256,source_sha256,request,operation_id,created_by) VALUES((body->'reference'->>'recognitionId')::uuid,business,root.id,event,body->>'kind',body->>'action',(body->>'cents')::bigint,(body->>'startsOn')::date,(body->>'throughOn')::date,expense.id,control.id,(body->>'reversesId')::uuid,body->>'originalSourceSha256',source_sha,body,operation,actor) RETURNING * INTO h;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(event,business,g,1,period.period_id,period.generation,on_date,auth->>'timezone',CASE WHEN h.kind='depreciation' THEN 'P25' ELSE 'P32' END,1);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id) VALUES(business,journal,expense.account_id,'capital_recognition_expense',CASE WHEN h.action='post' THEN h.cents ELSE 0 END,CASE WHEN h.action='reverse' THEN h.cents ELSE 0 END,expense.id),(business,journal,control.account_id,'capital_recognition_control',CASE WHEN h.action='reverse' THEN h.cents ELSE 0 END,CASE WHEN h.action='post' THEN h.cents ELSE 0 END,control.id);
 receipt:=crest_private.capital_recognition_receipt(h);INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'capital_recognition_events',h.id,1,h.action,body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_private.capital_recognition_history(business,root.id,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
CREATE FUNCTION crest_commands.lookup_fictional_capital_recognition(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;h crest.capital_recognition_events;auth jsonb;BEGIN
 IF NOT crest_private.valid_capital_recognition_request(body) OR body->>'businessId' IS DISTINCT FROM business::text THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CAPITAL_RECOGNITION_INPUT_REQUIRED';END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',body->'reference'->>'operationId',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,(body->'reference'->>'operationId')::uuid,actor) AND o.state='committed';IF saved.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN body->'reference'->>'recoveryEpoch'=review_epoch::text THEN 'absent' ELSE 'review_required' END);END IF;
 SELECT * INTO h FROM crest.capital_recognition_events WHERE(business_id,id,operation_id,created_by)=(business,(body->'reference'->>'recognitionId')::uuid,saved.operation_id,actor);IF h.id IS NULL OR h.request IS DISTINCT FROM body OR saved.command_type<>'finance.capital.recognize' OR saved.recovery_epoch::text IS DISTINCT FROM body->'reference'->>'recoveryEpoch' THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_private.capital_recognition_history(business,h.origin_id,review_epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);IF saved.result IS DISTINCT FROM crest_private.capital_recognition_receipt(h) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_RECOGNITION_SOURCE_REQUIRED';END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_capital_recognition_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid),crest_commands.record_fictional_capital_recognition(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_capital_recognition(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_bank_return.sql
-- Held P34 whole-movement, single-item confirmed bank-error returns.
RESET ROLE;
DO $base$ DECLARE expected record;BEGIN
 FOR expected IN SELECT * FROM(VALUES('crest_private.unclassified_resolution_history_v4(uuid,uuid,uuid,date)','87b9c1eb5c74b7076f421a659229c23133285a2cceea1bd851f2b736fa8b861b','crest_finance_integrity_owner'),('crest_private.verify_unclassified_resolution_event(uuid,uuid)','4a9c164ab1d0a29493da0376ea9bc50af91d171c18f62827e95db089c0876869','crest_finance_integrity_owner'),('crest_private.valid_unclassified_distribution_request(jsonb)','aedec9e207f92e9df2c31398edd6e661fddc48a6e54fd1a681e1c8105a947042','crest_finance_account_owner'))v(signature,digest,owner_role) LOOP IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure(expected.signature) AND proowner=expected.owner_role::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')=expected.digest) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BANK_ERROR_RETURN_BASE_REQUIRED';END IF;END LOOP;
 IF(SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source')<>'8be180d8d86cc7a72cee60d80d8b124906170a50cf1756da641ba99f099d1ab5' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BANK_ERROR_RETURN_JOURNAL_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_bank_returns(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,channel_version_id uuid NOT NULL,
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 UNIQUE(business_id,id),
 FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id)
);
ALTER TABLE crest.unclassified_bank_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_bank_returns FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_bank_returns FROM PUBLIC;
GRANT SELECT,INSERT ON crest.unclassified_bank_returns TO crest_finance_account_owner;
GRANT SELECT ON crest.unclassified_bank_returns TO crest_finance_integrity_owner;
CREATE POLICY bank_return_integrity ON crest.unclassified_bank_returns FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY bank_return_read ON crest.unclassified_bank_returns FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_bank_returns FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_bank_returns FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_bank_returns FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $journal$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((num_nonnulls(%s)=0 AND ((purpose=''bank_error_return_money'' AND money_movement_id IS NOT NULL AND fixed_mapping_id IS NULL) OR(purpose=''bank_error_return_clearing'' AND money_movement_id IS NULL AND fixed_mapping_id IS NOT NULL))) IS TRUE))',expression,ids);
END $journal$;
DO $policies$ DECLARE source text;BEGIN FOREACH source IN ARRAY ARRAY['unclassified_bank_returns','unclassified_outflow_resolutions','external_money_evidence','money_movements','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY bank_return_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.bank_return'' AND o.state=''pending''))',source);
 END LOOP;END $policies$;
CREATE POLICY bank_return_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.bank_return' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY bank_return_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.bank_return' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY bank_return_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.bank_return' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.bank_return' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY bank_return_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.bank_return');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_bank_return_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(crest_private.valid_unclassified_distribution_request((body-ARRAY['channelId','channelVersion','externalEvidence'])||jsonb_build_object('ownerMappingId',body->'channelId','reference',(body->'reference')-'moneyMovementId')) AND NOT body?'ownerMappingId' AND crest_private.unclassified_uuid(body->'reference'->'moneyMovementId') AND CASE WHEN jsonb_typeof(body->'channelVersion')='string' AND body->>'channelVersion'~'^[1-9][0-9]{0,18}$' THEN(body->>'channelVersion')::numeric<=9223372036854775807 ELSE false END AND jsonb_typeof(body->'externalEvidence'->'signedCents')='string'
 AND jsonb_typeof(body->'externalEvidence')='object' AND body->'externalEvidence' ?& ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence'] AND(body->'externalEvidence')-ARRAY['envelopeId','identity','rawReference','confirmedOn','signedCents','providerStatus','evidence']='{}'::jsonb AND crest_private.unclassified_uuid(body->'externalEvidence'->'envelopeId') AND crest_private.business_transfer_text(body->'externalEvidence'->'rawReference',1000) AND body->'externalEvidence'->>'confirmedOn'=body->>'effectiveOn' AND body->'externalEvidence'->>'signedCents'=CASE WHEN body->>'action'='classify' THEN body->>'cents' ELSE '-'||(body->>'cents') END AND body->'externalEvidence'->>'providerStatus'='confirmed' AND crest_private.unclassified_document(body->'externalEvidence'->'evidence')
 AND jsonb_typeof(body->'externalEvidence'->'identity')='object' AND body->'externalEvidence'->'identity' ?& ARRAY['namespace','id'] AND(body->'externalEvidence'->'identity')-ARRAY['namespace','id']='{}'::jsonb AND jsonb_typeof(body->'externalEvidence'->'identity'->'namespace')='string' AND body->'externalEvidence'->'identity'->>'namespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' AND crest_private.business_transfer_text(body->'externalEvidence'->'identity'->'id',200),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_bank_return_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_bank_return_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_bank_return_receipt(r crest.unclassified_outflow_resolutions,d crest.unclassified_bank_returns) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'resolutionId',r.id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'body',d.request,'sourceSha256',r.source_sha256,'revision',r.revision::text,'historySha256',r.history_sha256,'unresolvedCents',r.unresolved_after::text,'moneyMovementRecorded',true,'moneyMovementId',r.money_movement_id,'externalEvidenceId',r.external_evidence_id);
$receipt$;
CREATE FUNCTION crest_private.unclassified_bank_return_source_sha(business uuid,actor uuid,epoch uuid,event uuid,period uuid,generation bigint,zone text,economic_on date,clearing_mapping uuid,channel_version uuid,body jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-bank-return.v1',business,actor,epoch,event,period,generation::text,zone,to_char(economic_on,'YYYY-MM-DD'),clearing_mapping,channel_version,body)::text,'UTF8')),'hex');
$sha$;
CREATE FUNCTION crest_private.verify_unclassified_bank_return(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $proof$
DECLARE r crest.unclassified_outflow_resolutions;d crest.unclassified_bank_returns;i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;v crest.money_channel_versions;clearing crest.account_mapping_versions;a crest.accounts;p crest.accounting_periods;prior crest.unclassified_outflow_resolutions;parent crest.unclassified_outflow_resolutions;x crest.external_money_evidence;mm crest.money_movements;previous_remaining bigint;previous_hash text;remaining numeric;body jsonb;receipt jsonb;journal uuid;generation bigint;business_day date;
BEGIN
 IF(SELECT count(*) FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.event_id)=(business,event))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_SOURCE_REQUIRED';END IF;
 SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,event_id)=(business,event);SELECT * INTO STRICT d FROM crest.unclassified_bank_returns WHERE(business_id,id)=(business,r.id);SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,r.item_id);SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,r.operation_id);SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,d.channel_version_id);SELECT * INTO STRICT clearing FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT p FROM crest.accounting_periods WHERE(business_id,id)=(business,e.period_id);SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,r.external_evidence_id);SELECT * INTO STRICT mm FROM crest.money_movements WHERE(business_id,id)=(business,r.money_movement_id);
 body:=d.request;receipt:=crest_private.unclassified_bank_return_receipt(r,d);business_day:=(g.created_at AT TIME ZONE e.time_zone)::date;
 IF x.zero_net_receipt_payment_id IS NOT NULL OR EXISTS(SELECT FROM pg_attribute q WHERE q.attrelid='crest.money_movements'::regclass AND q.attnum>0 AND NOT q.attisdropped AND q.atttypid='uuid'::regtype AND q.attname NOT IN('id','business_id','event_id','account_id','evidence_id') AND to_jsonb(mm)->q.attname<>'null'::jsonb) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_SOURCE_REQUIRED';END IF;
 IF NOT crest_private.valid_unclassified_bank_return_request(body) OR i.kind<>'outflow' OR(r.cause,r.component_sequence,r.economic_on) IS DISTINCT FROM('bank_error_return',1,i.actual_on) OR(e.template,e.template_version,e.event_sequence) IS DISTINCT FROM('P34',1,1)
 OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch',body->'reference'->>'resolutionId',body->'reference'->>'moneyMovementId',body->>'itemId',body->>'action',body->>'cents',body->>'effectiveOn',body->>'expectedGeneration',body->>'channelId',body->>'channelVersion',body->'externalEvidence'->>'envelopeId') IS DISTINCT FROM(business::text,r.operation_id::text,o.recovery_epoch::text,r.id::text,mm.id::text,i.id::text,r.action,r.cents::text,to_char(e.effective_on,'YYYY-MM-DD'),e.period_generation::text,v.channel_id::text,v.version::text,x.id::text)
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(r.operation_id,r.created_by,o.recovery_epoch) OR(o.command_type,o.state,o.result_schema_version,o.actor_id,o.result) IS DISTINCT FROM('finance.unclassified_outflow.bank_return','committed',1,r.created_by,receipt)
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.bank_return',1,business,r.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex') OR r.source_sha256 IS DISTINCT FROM crest_private.unclassified_bank_return_source_sha(business,r.created_by,o.recovery_epoch,event,p.id,e.period_generation,e.time_zone,r.economic_on,clearing.id,v.id,body)
 OR body->>'expectedRevision' IS DISTINCT FROM(r.revision-1)::text OR body->>'historySha256' IS DISTINCT FROM r.previous_history_sha256 OR r.history_sha256 IS DISTINCT FROM crest_private.unclassified_resolution_extend_sha(r.previous_history_sha256,crest_private.unclassified_resolution_entry(r))
 OR(x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,x.confirmed_on,x.signed_cents::text,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',e.effective_on,body->'externalEvidence'->>'signedCents','USD')
 OR(mm.event_id,mm.account_id,mm.evidence_id,mm.signed_cents::text,mm.unclassified_money_item_id) IS DISTINCT FROM(event,v.account_id,x.id,body->'externalEvidence'->>'signedCents',NULL::uuid) OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,g.id))<>1
 OR(SELECT count(*) FROM crest_private.audit_events q WHERE(q.business_id,q.operation_id,q.actor_id,q.entity_kind,q.entity_id,q.entity_version,q.action,q.reason)=(business,r.operation_id,r.created_by,'unclassified_outflow_resolutions',r.id,1,r.action,body->>'reason') AND q.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_SOURCE_REQUIRED';END IF;
 IF r.revision=1 THEN previous_remaining:=i.cents;previous_hash:=crest_private.unclassified_resolution_root_sha(business,i.id);ELSE SELECT * INTO STRICT prior FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,revision)=(business,i.id,r.revision-1);previous_remaining:=prior.unresolved_after;previous_hash:=prior.history_sha256;IF(SELECT pg.commit_sequence>=g.commit_sequence FROM crest.financial_events pe JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(pe.business_id,pe.id)=(business,prior.event_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_CHAIN_REQUIRED';END IF;END IF;
 remaining:=previous_remaining::numeric+CASE WHEN r.action='reverse' THEN r.cents::numeric ELSE -r.cents::numeric END;IF r.previous_history_sha256 IS DISTINCT FROM previous_hash OR remaining<0 OR remaining>i.cents::numeric OR r.unresolved_after::numeric<>remaining THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_CHAIN_REQUIRED';END IF;
 IF r.action='reverse' THEN SELECT * INTO STRICT parent FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,id)=(business,i.id,r.reverses_id);IF parent.action<>'classify' OR parent.cause<>'bank_error_return' OR parent.source_sha256<>r.original_source_sha256 OR(body->>'reversesId',body->>'originalSourceSha256') IS DISTINCT FROM(parent.id::text,parent.source_sha256) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_REVERSAL_REQUIRED';END IF;END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id)=(business,p.id) AND l.created_at<=g.created_at;IF p.created_at>g.created_at OR p.time_zone<>e.time_zone OR e.effective_on NOT BETWEEN p.starts_on AND p.through_on OR e.effective_on<i.actual_on OR e.effective_on>business_day OR e.period_generation<>generation OR generation%2<>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_PERIOD_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,v.account_id);
 IF v.created_at>g.created_at OR NOT v.active OR v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business' OR NOT crest_private.money_channel_account_matches(v.kind,v.ownership_scope,a) OR v.id IS DISTINCT FROM(SELECT c.id FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,v.channel_id) AND c.created_at<=g.created_at AND c.effective_from<=e.effective_on ORDER BY c.effective_from DESC LIMIT 1) OR(SELECT c.active FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,v.channel_id) AND c.created_at<=g.created_at AND c.effective_from<=business_day ORDER BY c.effective_from DESC LIMIT 1) IS DISTINCT FROM true OR(SELECT av.active FROM crest.account_versions av WHERE(av.business_id,av.account_id)=(business,v.account_id) AND av.created_at<=g.created_at ORDER BY av.version DESC LIMIT 1) IS DISTINCT FROM true OR NOT((v.opening_state='verified_zero' AND v.opening_on<=e.effective_on) OR(crest_private.opening_channel_approved(v,e.effective_on,e.time_zone) AND EXISTS(SELECT FROM crest.opening_cutovers c JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(c.business_id,c.group_id) WHERE c.business_id=business AND c.posted_at<=g.created_at AND og.commit_sequence<g.commit_sequence))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_CHANNEL_REQUIRED';END IF;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,clearing.account_id);IF clearing.account_id=v.account_id OR NOT crest_private.fixed_finance_mapping_matches('suspense_outflow',a) OR(SELECT av.active FROM crest.account_versions av WHERE(av.business_id,av.account_id)=(business,a.id) AND av.created_at<=g.created_at ORDER BY av.version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_CLEARING_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 IF journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1 OR EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id) AS(SELECT v.account_id,'bank_error_return_money'::text,CASE WHEN r.action='classify' THEN r.cents ELSE 0::bigint END,CASE WHEN r.action='reverse' THEN r.cents ELSE 0::bigint END,NULL::uuid,mm.id UNION ALL SELECT clearing.account_id,'bank_error_return_clearing',CASE WHEN r.action='reverse' THEN r.cents ELSE 0::bigint END,CASE WHEN r.action='classify' THEN r.cents ELSE 0::bigint END,clearing.id,NULL::uuid),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))(SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_JOURNAL_REQUIRED';END IF;
END $proof$;
DO $history$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_unclassified_resolution_event(uuid,uuid)'::regprocedure) INTO definition;IF strpos(definition,'ELSE RAISE EXCEPTION')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BANK_ERROR_RETURN_DISPATCH_BASE_REQUIRED';END IF;EXECUTE replace(definition,'ELSE RAISE EXCEPTION','ELSIF cause=''bank_error_return'' THEN PERFORM crest_private.verify_unclassified_bank_return(business,event);ELSE RAISE EXCEPTION');
 SELECT pg_get_functiondef('crest_private.unclassified_resolution_history_v4(uuid,uuid,uuid,date)'::regprocedure) INTO definition;EXECUTE replace(replace(replace(definition,'unclassified_resolution_history_v4(','unclassified_resolution_history_v5('),'crest.unclassified-outflow-resolution-history.v4','crest.unclassified-outflow-resolution-history.v5'),'jsonb_build_array(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'')','jsonb_build_array(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'',''bank_error_return'')');
 EXECUTE replace(definition,'FOR r IN SELECT',E'IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id)=(business,item) AND q.cause NOT IN(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'')) THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_V4_HISTORY_UNSUPPORTED_CAUSE'';END IF;\n FOR r IN SELECT');
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution_operation()'::regprocedure) INTO definition;EXECUTE replace(replace(definition,'verify_unclassified_distribution_operation','verify_unclassified_bank_return_operation'),'verify_unclassified_distribution(r.business_id,r.event_id)','verify_unclassified_bank_return(r.business_id,r.event_id)');
END $history$;
REVOKE ALL ON FUNCTION crest_private.unclassified_bank_return_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_bank_returns),crest_private.unclassified_bank_return_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.verify_unclassified_bank_return(uuid,uuid),crest_private.unclassified_resolution_history_v5(uuid,uuid,uuid,date),crest_private.verify_unclassified_bank_return_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_bank_return_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_bank_returns),crest_private.unclassified_bank_return_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_resolution_history_v5(uuid,uuid,uuid,date) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_bank_return_operation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER bank_return_detail_posted AFTER INSERT ON crest.unclassified_bank_returns DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_distribution_row();
CREATE CONSTRAINT TRIGGER bank_return_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.bank_return' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_bank_return_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_unclassified_bank_return(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $record$
DECLARE auth jsonb;history jsonb;digest text;claim uuid;saved crest_private.operations;i crest.unclassified_money_items;r crest.unclassified_outflow_resolutions;d crest.unclassified_bank_returns;parent crest.unclassified_outflow_resolutions;v crest.money_channel_versions;clearing crest.account_mapping_versions;a crest.accounts;period record;g uuid;group_sequence bigint;event uuid:=gen_random_uuid();journal uuid;receipt jsonb;entry jsonb;on_date date;amount bigint;remaining numeric;source_sha text;movement uuid;evidence uuid;signed_amount bigint;
BEGIN
 IF NOT crest_private.valid_unclassified_bank_return_request(body) OR(body->>'businessId',body->'reference'->>'operationId',body->'reference'->>'recoveryEpoch') IS DISTINCT FROM(business::text,operation::text,epoch::text) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BANK_ERROR_RETURN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_outflow.bank_return',1,business,actor,epoch,body)::text,'UTF8')),'hex');INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_outflow.bank_return',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.unclassified_outflow.bank_return' AND o.state='committed';IF NOT FOUND OR(saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 history:=crest_private.unclassified_resolution_history_v5(business,(body->>'itemId')::uuid,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);IF(body->>'historySha256',body->>'expectedRevision') IS DISTINCT FROM(history->>'historySha256',history->>'revision') THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='BANK_ERROR_RETURN_HISTORY_CHANGED';END IF;IF(body->>'expectedRevision')::bigint>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_RESOLUTION_HISTORY_CAPACITY_REQUIRED';END IF;
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,(body->>'itemId')::uuid);on_date:=(body->>'effectiveOn')::date;amount:=(body->>'cents')::bigint;movement:=(body->'reference'->>'moneyMovementId')::uuid;evidence:=(body->'externalEvidence'->>'envelopeId')::uuid;signed_amount:=(body->'externalEvidence'->>'signedCents')::bigint;
 IF on_date<i.actual_on OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_DATE_REQUIRED';END IF;SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');IF period.generation::text IS DISTINCT FROM body->>'expectedGeneration' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='BANK_ERROR_RETURN_PERIOD_CHANGED';END IF;
 IF body->>'action'='reverse' THEN SELECT * INTO parent FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,id)=(business,i.id,(body->>'reversesId')::uuid);IF parent.id IS NULL OR parent.action<>'classify' OR parent.cause<>'bank_error_return' OR parent.source_sha256 IS DISTINCT FROM body->>'originalSourceSha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_REVERSAL_REQUIRED';END IF;END IF;
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=business AND id=crest_private.direct_receipt_channel(business,(body->>'channelId')::uuid,on_date,auth->>'timezone');IF v.id IS NULL OR NOT v.active OR v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business' OR v.version::text IS DISTINCT FROM body->>'channelVersion' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_CHANNEL_REQUIRED';END IF;
 SELECT * INTO STRICT clearing FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,clearing.account_id);IF clearing.account_id=v.account_id OR NOT crest_private.fixed_finance_mapping_matches('suspense_outflow',a) OR(SELECT active FROM crest.account_versions WHERE(business_id,account_id)=(business,a.id) ORDER BY version DESC LIMIT 1) IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BANK_ERROR_RETURN_CLEARING_REQUIRED';END IF;
 remaining:=(history->>'unresolvedCents')::numeric+CASE WHEN body->>'action'='reverse' THEN amount::numeric ELSE -amount::numeric END;IF remaining<0 OR remaining>i.cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_ITEM_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest.external_money_evidence(id,business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(evidence,business,v.provider_namespace,v.account_id,body->'externalEvidence'->'identity'->>'namespace',body->'externalEvidence'->'identity'->>'id',body->'externalEvidence'->>'rawReference','exact_case_v1',on_date,signed_amount,'USD');
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups WHERE business_id=business RETURNING id,commit_sequence INTO g,group_sequence;
 source_sha:=crest_private.unclassified_bank_return_source_sha(business,actor,epoch,event,period.period_id,period.generation,auth->>'timezone',i.actual_on,clearing.id,v.id,body);
 entry:=jsonb_build_object('id',body->'reference'->>'resolutionId','businessId',business,'itemId',i.id,'operationId',operation,'eventId',event,'groupSequence',group_sequence::text,'eventSequence',1,'componentSequence',1,'action',body->>'action','cause','bank_error_return','cents',amount::text,'effectiveOn',to_char(on_date,'YYYY-MM-DD'),'economicOn',to_char(i.actual_on,'YYYY-MM-DD'),'reversesId',body->'reversesId','originalSourceSha256',body->'originalSourceSha256','sourceSha256',source_sha,'moneyEvidence',jsonb_build_object('externalEvidenceId',evidence,'moneyMovementId',movement,'signedCents',signed_amount::text));
 INSERT INTO crest.unclassified_outflow_resolutions(id,business_id,item_id,event_id,component_sequence,action,cause,cents,economic_on,reverses_id,original_source_sha256,source_sha256,external_evidence_id,money_movement_id,operation_id,created_by,revision,unresolved_after,previous_history_sha256,history_sha256) VALUES((body->'reference'->>'resolutionId')::uuid,business,i.id,event,1,body->>'action','bank_error_return',amount,i.actual_on,(body->>'reversesId')::uuid,body->>'originalSourceSha256',source_sha,evidence,movement,operation,actor,(history->>'revision')::bigint+1,remaining::bigint,history->>'historySha256',crest_private.unclassified_resolution_extend_sha(history->>'historySha256',entry)) RETURNING * INTO r;
 INSERT INTO crest.unclassified_bank_returns(id,business_id,channel_version_id,request) VALUES(r.id,business,v.id,body) RETURNING * INTO d;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(event,business,g,1,period.period_id,period.generation,on_date,auth->>'timezone','P34',1);
 INSERT INTO crest.money_movements(id,business_id,event_id,account_id,evidence_id,signed_cents) VALUES(movement,business,event,v.account_id,evidence,signed_amount);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id) VALUES(business,journal,v.account_id,'bank_error_return_money',CASE WHEN r.action='classify' THEN amount ELSE 0 END,CASE WHEN r.action='reverse' THEN amount ELSE 0 END,movement);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id) VALUES(business,journal,clearing.account_id,'bank_error_return_clearing',CASE WHEN r.action='reverse' THEN amount ELSE 0 END,CASE WHEN r.action='classify' THEN amount ELSE 0 END,clearing.id);
 receipt:=crest_private.unclassified_bank_return_receipt(r,d);INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'unclassified_outflow_resolutions',r.id,1,r.action,body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_private.unclassified_resolution_history_v5(business,i.id,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
DO $commands$ DECLARE definition text;signature text;BEGIN
 SELECT pg_get_functiondef('crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure) INTO definition;
 EXECUTE replace(replace(replace(replace(replace(replace(replace(definition,'lookup_fictional_unclassified_owner_distribution','lookup_fictional_unclassified_bank_return'),'unclassified_owner_distribution_resolutions','unclassified_bank_returns'),'valid_unclassified_distribution_request','valid_unclassified_bank_return_request'),'unclassified_distribution_receipt','unclassified_bank_return_receipt'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.bank_return'),'UNCLASSIFIED_DISTRIBUTION_','BANK_ERROR_RETURN_'),'unclassified_resolution_history_v4(','unclassified_resolution_history_v5(');
 SELECT pg_get_functiondef('crest_commands.read_fictional_unclassified_outflow_resolution_history_v4(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(replace(definition,'read_fictional_unclassified_outflow_resolution_history_v4(','read_fictional_unclassified_outflow_resolution_history_v5('),'unclassified_resolution_history_v4(','unclassified_resolution_history_v5(');
 FOREACH signature IN ARRAY ARRAY['crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','crest_commands.record_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','crest_commands.record_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)','crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)','crest_commands.lookup_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'] LOOP SELECT pg_get_functiondef(signature::regprocedure) INTO definition;EXECUTE replace(definition,'unclassified_resolution_history_v4(','unclassified_resolution_history_v5(');END LOOP;
END $commands$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_bank_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_bank_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb),crest_commands.read_fictional_unclassified_outflow_resolution_history_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_payable_capacity.sql
-- Held shared P15/P34 per-payable source and capacity. No runtime admission.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='read_fictional_supplier_payables' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='89a9074d299fcf298aab751a2689183fed86ff959ba71fd8539ee8866ce71ce5')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='read_fictional_supplier_settlement_options' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='0d4b2424462d078eea83e2419c3ea240587041a422caa96b2955957fdc9d13dd')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='settle_fictional_supplier_payable' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='b34ba8de8544fa7e06f76a53d1496c2227777180de0b7320e83f9ad2821e2666')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_supplier_payable_settlement' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='b8a868004536f47ba60a073dd3aa8dc2678ee48eaf78e50a61663f1edf8c0e02')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_supplier_payables_report' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='4d085d467f450d5c3eb86c809d9e6b4085b9ee48160af153b7a0b686d81749e4')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
END $baseline$;

CREATE TABLE crest.unclassified_payable_resolutions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,payable_id uuid NOT NULL,event_id uuid NOT NULL,
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id),
 FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id),
 FOREIGN KEY(business_id,payable_id) REFERENCES crest.supplier_payables(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX unclassified_payable_history ON crest.unclassified_payable_resolutions(business_id,payable_id,id);
ALTER TABLE crest.unclassified_payable_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_payable_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_payable_resolutions FROM PUBLIC;
GRANT SELECT ON crest.unclassified_payable_resolutions TO crest_finance_account_owner,crest_finance_integrity_owner;
CREATE POLICY unclassified_payable_read ON crest.unclassified_payable_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY unclassified_payable_integrity ON crest.unclassified_payable_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_payable_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_payable_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_payable_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.supplier_payable_settlement_deltas(business uuid,payable uuid)
RETURNS TABLE(source_id uuid,event_id uuid,effective_on date,commit_sequence bigint,signed_paid numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $deltas$
 SELECT s.id,e.id,e.effective_on,g.commit_sequence,s.paid_cents::numeric FROM crest.supplier_payable_settlements s JOIN crest.financial_events e ON(e.business_id,e.supplier_payable_settlement_id)=(s.business_id,s.id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(s.business_id,s.payable_id)=(business,payable)
 UNION ALL SELECT r.id,e.id,e.effective_on,g.commit_sequence,CASE WHEN r.action='classify' THEN r.cents::numeric ELSE -r.cents::numeric END FROM crest.unclassified_payable_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(d.business_id,d.payable_id)=(business,payable);
$deltas$;
CREATE FUNCTION crest_private.supplier_payable_settled_cents(business uuid,payable uuid,before_sequence bigint) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $paid$
 SELECT coalesce(sum(d.signed_paid),0) FROM crest_private.supplier_payable_settlement_deltas(business,payable)d WHERE before_sequence IS NULL OR d.commit_sequence<before_sequence;
$paid$;
CREATE FUNCTION crest_private.verify_supplier_payable_capacity(business uuid,payable uuid) RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE p crest.supplier_payables;origin record;root_sequence bigint;total integer;seen integer:=0;dates date[];positions jsonb;size integer:=1;sums numeric[];minimum numeric[];maximum numeric[];node integer;a integer;b integer;remaining numeric;previous_group bigint;entry record;
BEGIN
 SELECT * INTO p FROM crest.supplier_payables WHERE(business_id,id)=(business,payable);IF p.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_PAYABLE_CAPACITY_SCOPE_REQUIRED';END IF;SELECT * INTO STRICT origin FROM crest_private.supplier_payable_origin(p);SELECT g.commit_sequence INTO STRICT root_sequence FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(e.business_id,e.id)=(business,origin.event_id);
 IF EXISTS(SELECT FROM crest.unclassified_payable_resolutions d LEFT JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) WHERE(d.business_id,d.payable_id)=(business,payable) AND(r.id IS NULL OR r.cause<>'payable_settlement' OR r.event_id<>d.event_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_TYPED_SETTLEMENT_REQUIRED';END IF;
 SELECT count(*) INTO total FROM(SELECT 1 FROM crest_private.supplier_payable_settlement_deltas(business,payable) LIMIT 10001)x;IF total>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_PAYABLE_CAPACITY_LIMIT_REQUIRED';END IF;
 SELECT array_agg(day ORDER BY day) INTO dates FROM(SELECT origin.effective_on AS day UNION SELECT effective_on FROM crest_private.supplier_payable_settlement_deltas(business,payable))x;SELECT jsonb_object_agg(to_char(d.day,'YYYY-MM-DD'),d.position) INTO positions FROM unnest(dates) WITH ORDINALITY d(day,position);WHILE size<cardinality(dates) LOOP size:=size*2;END LOOP;sums:=array_fill(0::numeric,ARRAY[size*2]);minimum:=sums;maximum:=sums;remaining:=p.gross_cents;
 FOR entry IN SELECT * FROM crest_private.supplier_payable_settlement_deltas(business,payable) ORDER BY commit_sequence,event_id LOOP
  IF entry.commit_sequence<=root_sequence OR entry.effective_on<origin.effective_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_SETTLEMENT_ORDER_REQUIRED';END IF;
  IF previous_group IS DISTINCT FROM entry.commit_sequence AND previous_group IS NOT NULL AND(minimum[1]<-p.gross_cents::numeric OR maximum[1]>0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_DATED_CAPACITY_REQUIRED';END IF;previous_group:=entry.commit_sequence;
  remaining:=remaining-entry.signed_paid;IF remaining<0 OR remaining>p.gross_cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_SETTLEMENT_CAPACITY_REQUIRED';END IF;
  node:=size+(positions->>to_char(entry.effective_on,'YYYY-MM-DD'))::integer-1;sums[node]:=sums[node]-entry.signed_paid;minimum[node]:=least(0,sums[node]);maximum[node]:=greatest(0,sums[node]);WHILE node>1 LOOP node:=node/2;a:=node*2;b:=a+1;sums[node]:=sums[a]+sums[b];minimum[node]:=least(minimum[a],sums[a]+minimum[b]);maximum[node]:=greatest(maximum[a],sums[a]+maximum[b]);END LOOP;seen:=seen+1;
 END LOOP;
 IF seen<>total OR minimum[1]<-p.gross_cents::numeric OR maximum[1]>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_DATED_CAPACITY_REQUIRED';END IF;RETURN remaining::bigint;
END $capacity$;
REVOKE ALL ON FUNCTION crest_private.supplier_payable_settlement_deltas(uuid,uuid),crest_private.supplier_payable_settled_cents(uuid,uuid,bigint),crest_private.verify_supplier_payable_capacity(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.supplier_payable_settlement_deltas(uuid,uuid),crest_private.supplier_payable_settled_cents(uuid,uuid,bigint),crest_private.verify_supplier_payable_capacity(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.supplier_payable_capacity_context(business uuid,payable uuid,before_sequence bigint) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $context$
DECLARE p crest.supplier_payables;origin record;entries jsonb;body jsonb;remaining numeric;
BEGIN
 SELECT * INTO p FROM crest.supplier_payables WHERE(business_id,id)=(business,payable);IF p.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_PAYABLE_CAPACITY_SCOPE_REQUIRED';END IF;SELECT * INTO STRICT origin FROM crest_private.supplier_payable_origin(p);PERFORM crest_private.verify_supplier_payable_capacity(business,payable);
 SELECT coalesce(jsonb_agg(jsonb_build_object('sourceId',d.source_id,'eventId',d.event_id,'effectiveOn',to_char(d.effective_on,'YYYY-MM-DD'),'groupSequence',d.commit_sequence::text,'signedPaidCents',d.signed_paid::text) ORDER BY d.commit_sequence,d.event_id),'[]'::jsonb) INTO entries FROM crest_private.supplier_payable_settlement_deltas(business,payable)d WHERE before_sequence IS NULL OR d.commit_sequence<before_sequence;
 remaining:=p.gross_cents::numeric-crest_private.supplier_payable_settled_cents(business,payable,before_sequence);
 body:=jsonb_build_object('profile','crest.supplier-payable-capacity.v1','businessId',business,'payableId',payable,'originalCents',p.gross_cents::text,'remainingCents',remaining::text,'payableMappingId',p.payable_mapping_id,'payableAccountId',p.payable_account_id,'originEventId',origin.event_id,'originEffectiveOn',to_char(origin.effective_on,'YYYY-MM-DD'),'originIncurredOn',to_char(origin.incurred_on,'YYYY-MM-DD'),'sourceOperationId',p.operation_id,'sourceReview',p.review,'entries',entries,'postingAuthorized',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_PAYABLE_CAPACITY_LIMIT_REQUIRED';END IF;RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $context$;
REVOKE ALL ON FUNCTION crest_private.supplier_payable_capacity_context(uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.supplier_payable_capacity_context(uuid,uuid,bigint) TO crest_finance_account_owner;
DO $proof$ DECLARE definition text;needle text;first_at integer;last_at integer;ending text:='AND prior.commit_sequence<g.commit_sequence;';BEGIN
 SELECT pg_get_functiondef('crest_private.verify_supplier_payable_settlement(uuid,uuid)'::regprocedure) INTO definition;
 first_at:=strpos(definition,'SELECT coalesce(sum(earlier.paid_cents),0) INTO previous_total');last_at:=strpos(definition,ending);IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_P15_PROOF_BASE_REQUIRED';END IF;
 needle:=substring(definition FROM first_at FOR last_at-first_at+length(ending));IF strpos(needle,'FROM crest.supplier_payable_settlements earlier')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_P15_PROOF_BASE_REQUIRED';END IF;
 definition:=replace(definition,needle,'previous_total:=crest_private.supplier_payable_settled_cents(requested_business,s.payable_id,g.commit_sequence);');IF strpos(definition,'END $function$')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_P15_PROOF_BASE_REQUIRED';END IF;definition:=replace(definition,'END $function$',E'PERFORM crest_private.verify_supplier_payable_capacity(requested_business,s.payable_id);\nEND $function$');EXECUTE definition;
END $proof$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_supplier_payable_capacity(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,payable uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE body jsonb;BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;body:=crest_private.supplier_payable_capacity_context(business,payable,NULL);PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);RETURN body;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_supplier_payable_capacity(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
DO $commands$ DECLARE definition text;needle text;first_at integer;last_at integer;signature text;BEGIN
 SELECT pg_get_functiondef('crest_commands.settle_fictional_supplier_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,text,text)'::regprocedure) INTO definition;
 first_at:=strpos(definition,'SELECT p.gross_cents-coalesce(sum(s.paid_cents),0) INTO remaining FROM crest.supplier_payable_settlements s');needle:='WHERE (s.business_id,s.payable_id)=(requested_business,requested_payable);';last_at:=strpos(definition,needle);IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_P15_COMMAND_BASE_REQUIRED';END IF;needle:=substring(definition FROM first_at FOR last_at-first_at+length(needle));EXECUTE replace(definition,needle,'remaining:=(p.gross_cents-crest_private.supplier_payable_settled_cents(requested_business,requested_payable,NULL))::bigint;');
 SELECT pg_get_functiondef('crest_commands.read_fictional_supplier_settlement_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)'::regprocedure) INTO definition;
 first_at:=strpos(definition,'SELECT p.gross_cents::numeric-coalesce(sum(s.paid_cents::numeric),0) INTO remaining');needle:='WHERE s.business_id=requested_business AND s.payable_id=p.id;';last_at:=strpos(definition,needle);IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_OPTIONS_BASE_REQUIRED';END IF;needle:=substring(definition FROM first_at FOR last_at-first_at+length(needle));EXECUTE replace(definition,needle,'remaining:=p.gross_cents::numeric-crest_private.supplier_payable_settled_cents(requested_business,p.id,NULL);');
 SELECT pg_get_functiondef('crest_commands.read_fictional_supplier_payables(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid)'::regprocedure) INTO definition;
 first_at:=strpos(definition,'SELECT s.payable_id,sum(s.paid_cents) AS paid');needle:='GROUP BY s.payable_id';last_at:=strpos(definition,needle);IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_REGISTER_BASE_REQUIRED';END IF;needle:=substring(definition FROM first_at FOR last_at-first_at+length(needle));EXECUTE replace(definition,needle,'SELECT p.id AS payable_id,sum(d.signed_paid) AS paid FROM crest.supplier_payables p CROSS JOIN LATERAL crest_private.supplier_payable_settlement_deltas(requested_business,p.id)d WHERE p.business_id=requested_business AND d.effective_on<=effective_date GROUP BY p.id');
END $commands$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
DO $control$ DECLARE definition text;needle text:=E'  ), ledger AS (';BEGIN
 SELECT pg_get_functiondef('crest_private.verify_supplier_payables_report(uuid,date)'::regprocedure) INTO definition;
 IF strpos(definition,'coalesce(e.supplier_payable_id,e.supplier_payable_settlement_id,l.supplier_payable_id)')=0 OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_CONTROL_BASE_REQUIRED';END IF;
 definition:=replace(definition,needle,E'   UNION ALL SELECT r.id,d.payable_id,p.payable_account_id,e.effective_on,CASE WHEN r.action=''classify'' THEN -r.cents::numeric ELSE r.cents::numeric END FROM crest.unclassified_payable_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) JOIN crest.supplier_payables p ON(p.business_id,p.id)=(d.business_id,d.payable_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(d.business_id,d.event_id) WHERE d.business_id=requested_business AND e.effective_on<=through_on\n  ), ledger AS (');
 definition:=replace(definition,'coalesce(e.supplier_payable_id,e.supplier_payable_settlement_id,l.supplier_payable_id)','coalesce(resolved.id,e.supplier_payable_id,e.supplier_payable_settlement_id,l.supplier_payable_id)');definition:=replace(definition,'coalesce(e.supplier_payable_id,s.payable_id,l.supplier_payable_id)','coalesce(resolved.payable_id,e.supplier_payable_id,s.payable_id,l.supplier_payable_id)');definition:=replace(definition,'LEFT JOIN crest.supplier_payable_settlements s ON','LEFT JOIN crest.unclassified_payable_resolutions resolved ON(resolved.business_id,resolved.event_id)=(e.business_id,e.id) LEFT JOIN crest.supplier_payable_settlements s ON');EXECUTE definition;
END $control$;
RESET ROLE;


RESET ROLE;
-- Original part: planning/proposals/unclassified_payable_posting.sql
-- Held P34 application of an already-recorded outflow to a named supplier bill.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='unclassified_resolution_history_v5' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='3259638e591530b1da4c29f66a6db456203f4e26f0249a719654d0cfddcee5c1')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_unclassified_resolution_event' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='e926046424da67b0317c946fde7025be84e4168fab517ac00f7e582a31e39eb5')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
END $baseline$;
DO $journal_baseline$ BEGIN IF (SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source') IS DISTINCT FROM '9c148e70763ae46da5b2d7292a4c0c0ac44a062fd54a94335fc282718c692afc' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_JOURNAL_BASELINE_REQUIRED';END IF;END $journal_baseline$;
DO $base$ BEGIN IF to_regprocedure('crest_private.supplier_payable_capacity_context(uuid,uuid,bigint)') IS NULL OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_unclassified_distribution(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='57bf23701b49bfb10d8f7c4b008cb5bd3db40dbe960cfc882d2c4a2dccf35b74') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_RESOLUTION_BASE_REQUIRED';END IF;END $base$;
SET LOCAL ROLE crest_schema_owner;
GRANT INSERT ON crest.unclassified_payable_resolutions TO crest_finance_account_owner;
DO $journal$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id');ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((purpose IN(''payable_resolution_target'',''payable_resolution_clearing'') AND fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
END $journal$;
DO $policies$ DECLARE source text;BEGIN FOREACH source IN ARRAY ARRAY['unclassified_payable_resolutions','unclassified_outflow_resolutions','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP EXECUTE format('CREATE POLICY payable_resolution_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.payable'' AND o.state=''pending''))',source);END LOOP;END $policies$;
CREATE POLICY payable_resolution_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.payable' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY payable_resolution_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.payable' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY payable_resolution_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.payable' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.payable' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY payable_resolution_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.payable');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_payable_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(crest_private.valid_unclassified_distribution_request((body-ARRAY['payableId','payableHistorySha256','expectedPayableCents'])||jsonb_build_object('ownerMappingId',body->'payableId')) AND NOT body?'ownerMappingId' AND jsonb_typeof(body->'payableHistorySha256')='string' AND body->>'payableHistorySha256'~'^[a-f0-9]{64}$' AND CASE WHEN jsonb_typeof(body->'expectedPayableCents')='string' AND body->>'expectedPayableCents'~'^(0|[1-9][0-9]{0,18})$' THEN(body->>'expectedPayableCents')::numeric<=9223372036854775807 ELSE false END,false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_payable_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_payable_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_payable_receipt(r crest.unclassified_outflow_resolutions,d crest.unclassified_payable_resolutions) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'resolutionId',r.id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'body',d.request,'sourceSha256',r.source_sha256,'revision',r.revision::text,'historySha256',r.history_sha256,'unresolvedCents',r.unresolved_after::text,'moneyMovementRecorded',false);
$receipt$;
CREATE FUNCTION crest_private.unclassified_payable_source_sha(business uuid,actor uuid,epoch uuid,event uuid,period uuid,generation bigint,zone text,economic_on date,clearing_mapping uuid,payable_mapping uuid,body jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-payable.v1',business,actor,epoch,event,period,generation::text,zone,to_char(economic_on,'YYYY-MM-DD'),clearing_mapping,payable_mapping,body)::text,'UTF8')),'hex');
$sha$;
DO $proof$ DECLARE definition text;needle text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution(uuid,uuid)'::regprocedure) INTO definition;
 definition:=replace(definition,'DECLARE r crest.unclassified_outflow_resolutions;','DECLARE bill crest.supplier_payables;payable_context jsonb;r crest.unclassified_outflow_resolutions;');definition:=replace(definition,'SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,d.owner_mapping_id);','SELECT * INTO STRICT bill FROM crest.supplier_payables WHERE(business_id,id)=(business,d.payable_id);SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,bill.payable_mapping_id);');definition:=replace(definition,'e.period_generation::text,m.id::text)','e.period_generation::text,bill.id::text)');definition:=replace(definition,'m.id<>parent_detail.owner_mapping_id','bill.id<>parent_detail.payable_id');
 needle:='m.id IS DISTINCT FROM(SELECT v.id FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose=''owner_draw'' AND v.effective_from<=e.effective_on AND v.created_at<=g.created_at ORDER BY v.effective_from DESC LIMIT 1)';IF strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_RESOLUTION_MAPPING_PROOF_BASE_REQUIRED';END IF;definition:=replace(definition,needle,'m.id IS DISTINCT FROM bill.payable_mapping_id');
 definition:=replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(definition,'verify_unclassified_distribution','verify_unclassified_payable_resolution'),'unclassified_owner_distribution_resolutions','unclassified_payable_resolutions'),'unclassified_distribution_receipt','unclassified_payable_receipt'),'unclassified_distribution_source_sha','unclassified_payable_source_sha'),'valid_unclassified_distribution_request','valid_unclassified_payable_request'),'owner_mapping_id','payable_id'),'ownerMappingId','payableId'),'owner_distribution','payable_settlement'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.payable'),'''owner_draw''','''payable'''),'UNCLASSIFIED_DISTRIBUTION_','PAYABLE_RESOLUTION_');definition:=replace(replace(definition,'unclassified_distribution_target','payable_resolution_target'),'unclassified_distribution_clearing','payable_resolution_clearing');
 definition:=replace(definition,'END $function$',E'payable_context:=crest_private.supplier_payable_capacity_context(business,bill.id,g.commit_sequence);IF i.kind<>''outflow'' OR d.event_id<>r.event_id OR m.id<>bill.payable_mapping_id OR m.account_id<>bill.payable_account_id OR(body->>''payableHistorySha256'',body->>''expectedPayableCents'') IS DISTINCT FROM(payable_context->>''sourceSha256'',payable_context->>''remainingCents'') THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''PAYABLE_RESOLUTION_PAYABLE_SOURCE_REQUIRED'';END IF;\nEND $function$');IF strpos(definition,'payable_context:=')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_RESOLUTION_PROOF_BASE_REQUIRED';END IF;EXECUTE definition;
 SELECT pg_get_functiondef('crest_private.verify_unclassified_resolution_event(uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(definition,'ELSE RAISE EXCEPTION','ELSIF cause=''payable_settlement'' THEN PERFORM crest_private.verify_unclassified_payable_resolution(business,event);ELSE RAISE EXCEPTION');
 SELECT pg_get_functiondef('crest_private.unclassified_resolution_history_v5(uuid,uuid,uuid,date)'::regprocedure) INTO definition;EXECUTE replace(replace(replace(definition,'unclassified_resolution_history_v5(','unclassified_resolution_history_v6('),'crest.unclassified-outflow-resolution-history.v5','crest.unclassified-outflow-resolution-history.v6'),'jsonb_build_array(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'',''bank_error_return'')','jsonb_build_array(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'',''bank_error_return'',''payable_settlement'')');EXECUTE replace(definition,'FOR r IN SELECT',E'IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id)=(business,item) AND q.cause NOT IN(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'',''bank_error_return'')) THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_V5_HISTORY_UNSUPPORTED_CAUSE'';END IF;\n FOR r IN SELECT');
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution_operation()'::regprocedure) INTO definition;EXECUTE replace(replace(definition,'verify_unclassified_distribution_operation','verify_unclassified_payable_operation'),'verify_unclassified_distribution(r.business_id,r.event_id)','verify_unclassified_payable_resolution(r.business_id,r.event_id)');
END $proof$;
CREATE FUNCTION crest_private.verify_unclassified_payable_detail() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $detail$
BEGIN IF NOT EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.id,r.event_id,r.cause)=(NEW.business_id,NEW.id,NEW.event_id,'payable_settlement')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAYABLE_RESOLUTION_TYPED_DETAIL_REQUIRED';END IF;PERFORM crest_private.verify_unclassified_payable_resolution(NEW.business_id,NEW.event_id);RETURN NULL;END $detail$;
REVOKE ALL ON FUNCTION crest_private.unclassified_payable_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_payable_resolutions),crest_private.unclassified_payable_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.verify_unclassified_payable_resolution(uuid,uuid),crest_private.unclassified_resolution_history_v6(uuid,uuid,uuid,date),crest_private.verify_unclassified_payable_operation(),crest_private.verify_unclassified_payable_detail() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_payable_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_payable_resolutions),crest_private.unclassified_payable_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_resolution_history_v6(uuid,uuid,uuid,date) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_payable_operation(),crest_private.verify_unclassified_payable_detail() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER payable_resolution_detail_posted AFTER INSERT ON crest.unclassified_payable_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_payable_detail();
CREATE CONSTRAINT TRIGGER payable_resolution_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.payable' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_payable_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $commands$ DECLARE definition text;needle text;first_at integer;last_at integer;signature text;BEGIN
 SELECT pg_get_functiondef('crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure) INTO definition;
 definition:=replace(definition,'DECLARE auth jsonb;','DECLARE p crest.supplier_payables;payable_context jsonb;auth jsonb;');first_at:=strpos(definition,'IF body->>''action''=''reverse'' THEN');last_at:=strpos(definition,'IF m.id IS NULL OR m.id::text IS DISTINCT FROM body->>''ownerMappingId'' THEN');IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_RESOLUTION_COMMAND_BASE_REQUIRED';END IF;needle:=substring(definition FROM first_at FOR last_at-first_at);definition:=replace(definition,needle,E'SELECT * INTO p FROM crest.supplier_payables WHERE(business_id,id)=(business,(body->>''payableId'')::uuid);IF p.id IS NULL THEN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''SUPPLIER_PAYABLE_CAPACITY_SCOPE_REQUIRED'';END IF;payable_context:=crest_private.supplier_payable_capacity_context(business,p.id,NULL);IF(body->>''payableHistorySha256'',body->>''expectedPayableCents'') IS DISTINCT FROM(payable_context->>''sourceSha256'',payable_context->>''remainingCents'') THEN RAISE EXCEPTION USING ERRCODE=''40001'',MESSAGE=''PAYABLE_RESOLUTION_PAYABLE_CHANGED'';END IF;\n IF body->>''action''=''reverse'' THEN SELECT * INTO parent FROM crest.unclassified_outflow_resolutions WHERE(business_id,item_id,id)=(business,i.id,(body->>''reversesId'')::uuid);IF parent.id IS NULL OR parent.action<>''classify'' OR parent.cause<>''payable_settlement'' OR parent.source_sha256 IS DISTINCT FROM body->>''originalSourceSha256'' OR p.id IS DISTINCT FROM(SELECT payable_id FROM crest.unclassified_payable_resolutions WHERE(business_id,id)=(business,parent.id)) THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''PAYABLE_RESOLUTION_REVERSAL_REQUIRED'';END IF;END IF;\n SELECT * INTO m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,p.payable_mapping_id);\n ');definition:=replace(definition,'IF m.id IS NULL OR m.id::text IS DISTINCT FROM body->>''ownerMappingId'' THEN','IF m.id IS NULL THEN');
 definition:=replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(definition,'record_fictional_unclassified_owner_distribution','record_fictional_unclassified_payable_resolution'),'unclassified_owner_distribution_resolutions','unclassified_payable_resolutions'),'valid_unclassified_distribution_request','valid_unclassified_payable_request'),'unclassified_distribution_receipt','unclassified_payable_receipt'),'unclassified_distribution_source_sha','unclassified_payable_source_sha'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.payable'),'owner_distribution','payable_settlement'),'owner_mapping_id','payable_id'),'ownerMappingId','payableId'),'''owner_draw''','''payable'''),'UNCLASSIFIED_DISTRIBUTION_','PAYABLE_RESOLUTION_'),'unclassified_resolution_history_v5(','unclassified_resolution_history_v6(');definition:=replace(replace(definition,'unclassified_distribution_target','payable_resolution_target'),'unclassified_distribution_clearing','payable_resolution_clearing');definition:=replace(definition,'(id,business_id,payable_id,request) VALUES(r.id,business,m.id,body)','(id,business_id,payable_id,event_id,request) VALUES(r.id,business,p.id,event,body)');definition:=replace(definition,'PERFORM crest_private.unclassified_outflow_resolution_capacity(business,i.id);','PERFORM crest_private.unclassified_outflow_resolution_capacity(business,i.id);PERFORM crest_private.verify_supplier_payable_capacity(business,p.id);');EXECUTE definition;
 SELECT pg_get_functiondef('crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure) INTO definition;EXECUTE replace(replace(replace(replace(replace(replace(replace(definition,'lookup_fictional_unclassified_owner_distribution','lookup_fictional_unclassified_payable_resolution'),'unclassified_owner_distribution_resolutions','unclassified_payable_resolutions'),'valid_unclassified_distribution_request','valid_unclassified_payable_request'),'unclassified_distribution_receipt','unclassified_payable_receipt'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.payable'),'UNCLASSIFIED_DISTRIBUTION_','PAYABLE_RESOLUTION_'),'unclassified_resolution_history_v5(','unclassified_resolution_history_v6(');
 SELECT pg_get_functiondef('crest_commands.read_fictional_unclassified_outflow_resolution_history_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(replace(definition,'read_fictional_unclassified_outflow_resolution_history_v5(','read_fictional_unclassified_outflow_resolution_history_v6('),'unclassified_resolution_history_v5(','unclassified_resolution_history_v6(');
 FOR signature IN SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_commands' AND p.proname IN('record_fictional_unclassified_owner_distribution','record_fictional_unclassified_expense','record_fictional_unclassified_capital','record_fictional_unclassified_bank_return','lookup_fictional_unclassified_owner_distribution','lookup_fictional_unclassified_expense','lookup_fictional_unclassified_capital','lookup_fictional_unclassified_bank_return') LOOP SELECT pg_get_functiondef(signature::regprocedure) INTO definition;EXECUTE replace(definition,'unclassified_resolution_history_v5(','unclassified_resolution_history_v6(');END LOOP;
END $commands$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_payable_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_payable_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb),crest_commands.read_fictional_unclassified_outflow_resolution_history_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_resolution_retirement.sql
-- Held explicit retirement of an absent P34 original attempt, across all implemented families.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY unclassified_resolution_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_resolution.retire' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_resolution_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_resolution.retire' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_resolution.retire' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_resolution_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_resolution.retire');
CREATE POLICY unclassified_resolution_retire_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.entity_id) AND o.command_type='finance.unclassified_resolution.retire'));
CREATE POLICY unclassified_resolution_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id,o.id)=(audit_events.business_id,audit_events.operation_id,audit_events.actor_id,audit_events.entity_id) AND o.command_type='finance.unclassified_resolution.retire' AND o.state='pending'));

RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_resolution_attempt(family text,body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(CASE family WHEN 'distribution' THEN crest_private.valid_unclassified_distribution_request(body)
 WHEN 'expense' THEN crest_private.valid_unclassified_expense_request(body)
 WHEN 'capital' THEN crest_private.valid_unclassified_capital_request(body)
 WHEN 'bank_return' THEN crest_private.valid_unclassified_bank_return_request(body)
 WHEN 'payable' THEN crest_private.valid_unclassified_payable_request(body) ELSE false END,false);
$valid$;
CREATE FUNCTION crest_private.unclassified_resolution_retirement_result(saved crest_private.operations,family text,body jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp AS $result$
DECLARE expected jsonb;
BEGIN
 expected:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',body->'reference'->>'operationId','originalEpoch',body->'reference'->>'recoveryEpoch','reviewEpoch',saved.recovery_epoch,'itemId',body->>'itemId','resolutionId',body->'reference'->>'resolutionId','family',family,'body',body,'auditEventId',saved.result->>'auditEventId');
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_resolution.retire' OR saved.state<>'committed' OR saved.result_schema_version<>1 OR saved.result IS DISTINCT FROM expected THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN jsonb_build_object('state','retired','receipt',saved.result);
END $result$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_resolution_attempt(text,jsonb),crest_private.unclassified_resolution_retirement_result(crest_private.operations,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_resolution_attempt(text,jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_bank_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='6756778a7f20f0edae9ab2ef5dd78605fdf4fcfc65c0bc11dabc4c1b0f85423d') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='6b8ed51683d1709d1bb1b955a8ab0cc5009a743f4b735d4b90de2fcb7e663908') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='9aba4da8dab5de5a3d80d2b3d1ceb32dcb47bb768ff6472fe11a4924330aefce') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='238d5cc5958f308cfe9ed4aad998faf8ac5963f6dafc7d250bc40642b4cb9a1d') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_commands.lookup_fictional_unclassified_payable_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='37a53341e7415ceacff1764be06039117cb3a753f927ee9011ed6e2b0d92c299') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
END $baseline$;
DO $lookups$ DECLARE candidate record;definition text;needle text:='IF saved.id IS NULL THEN RETURN jsonb_build_object(''state'',CASE WHEN body->''reference''->>''recoveryEpoch''=review_epoch::text THEN ''absent'' ELSE ''review_required'' END);END IF;';BEGIN
 FOR candidate IN SELECT * FROM(VALUES ('distribution','crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'),('expense','crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'),('capital','crest_commands.lookup_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'),('bank_return','crest_commands.lookup_fictional_unclassified_bank_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'),('payable','crest_commands.lookup_fictional_unclassified_payable_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'))v(family,signature) LOOP
  IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=candidate.signature::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
  SELECT pg_get_functiondef(candidate.signature::regprocedure) INTO definition;IF(length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_RETIRE_LOOKUP_BASE_REQUIRED';END IF;
  EXECUTE replace(definition,needle,needle||format(' IF saved.command_type=''finance.unclassified_resolution.retire'' THEN RETURN crest_private.unclassified_resolution_retirement_result(saved,%L,body);END IF;',candidate.family));
 END LOOP;
END $lookups$;
CREATE FUNCTION crest_commands.review_fictional_unclassified_resolution_attempt(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,family text,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
BEGIN
 IF NOT crest_private.valid_unclassified_resolution_attempt(family,body) OR body->>'businessId' IS DISTINCT FROM business::text THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_RETIRE_INPUT_REQUIRED';END IF;
 CASE family WHEN 'distribution' THEN RETURN crest_commands.lookup_fictional_unclassified_owner_distribution($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
 WHEN 'expense' THEN RETURN crest_commands.lookup_fictional_unclassified_expense($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
 WHEN 'capital' THEN RETURN crest_commands.lookup_fictional_unclassified_capital($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
 WHEN 'bank_return' THEN RETURN crest_commands.lookup_fictional_unclassified_bank_return($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
 WHEN 'payable' THEN RETURN crest_commands.lookup_fictional_unclassified_payable_resolution($1,$2,$3,$4,$5,$6,$7,$8,$9,body); ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_RETIRE_INPUT_REQUIRED';END CASE;
END $review$;
CREATE FUNCTION crest_commands.retire_fictional_unclassified_resolution_attempt(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,family text,body jsonb,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE decision jsonb;observed jsonb;claim uuid;event uuid:=gen_random_uuid();operation uuid;digest text;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF NOT crest_private.valid_unclassified_resolution_attempt(family,body) OR body->>'businessId' IS DISTINCT FROM business::text OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_RETIRE_INPUT_REQUIRED';END IF;
 operation:=(body->'reference'->>'operationId')::uuid;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',body->'reference'->>'recoveryEpoch','reviewEpoch',review_epoch,'itemId',body->>'itemId','resolutionId',body->'reference'->>'resolutionId','family',family,'body',body,'auditEventId',event);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_resolution.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.unclassified_resolution.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claim;
 IF claim IS NULL THEN observed:=crest_commands.review_fictional_unclassified_resolution_attempt($1,$2,$3,$4,$5,$6,$7,$8,$9,family,body);IF observed->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN observed;END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(event,business,operation,actor,actor,'operations',claim,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,operation);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.review_fictional_unclassified_resolution_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb),crest_commands.retire_fictional_unclassified_resolution_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_unclassified_resolution_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved crest_private.operations;decision jsonb;body jsonb;family text;
BEGIN
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.unclassified_resolution.retire' THEN RETURN NULL;END IF;decision:=saved.result;body:=decision->'body';family:=decision->>'family';
 IF(saved.state,saved.schema_version,saved.result_schema_version) IS DISTINCT FROM('committed',1,1)
 OR crest_private.valid_unclassified_resolution_attempt(family,body) IS NOT TRUE OR body->>'businessId' IS DISTINCT FROM saved.business_id::text OR body->'reference'->>'operationId' IS DISTINCT FROM saved.operation_id::text
 OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',body->'reference'->>'recoveryEpoch','reviewEpoch',saved.recovery_epoch,'itemId',body->>'itemId','resolutionId',body->'reference'->>'resolutionId','family',family,'body',body,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.operation_id)=(saved.business_id,saved.operation_id)) OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id,a.id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id,(decision->>'auditEventId')::uuid) AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND crest_private.business_transfer_text(to_jsonb(a.reason),1000) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision) AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.unclassified_resolution.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RESOLUTION_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_unclassified_resolution_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_unclassified_resolution_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_resolution_retire_operation AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_resolution.retire') EXECUTE FUNCTION crest_private.check_unclassified_resolution_retirement();
CREATE CONSTRAINT TRIGGER unclassified_resolution_retire_audit AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='operations' AND NEW.action='retire') EXECUTE FUNCTION crest_private.check_unclassified_resolution_retirement();
RESET ROLE;


RESET ROLE;
-- Original part: planning/proposals/unclassified_transfer_dispatch.sql
-- Held P34 transfer-dispatch integration. Installation is coordinator-transactional.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='read_fictional_business_transfer_history' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='3f00324d5e76981406a199fae30572be02ca33bca351e7e254eb0bed141ab338')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='record_fictional_business_transfer' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='0bc89bc90be0912612523a50822befe2320bf381edf35ce13a29e6e0335f09b6')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='review_fictional_unclassified_resolution_attempt' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='3637d15b2067fa86a650dc3921518fc18bdcfeee4106f558fc35724c86c9f2a7')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='business_transfer_receipt' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='aadd0ddc3d38242dd4758b66c99f0c1a411ac594c0c6b93e345e28419f3475f0')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='unclassified_resolution_history_v6' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='3ce0c035b0b6af6f834b8a46cb298725630478610df80f96568c8579aa9f7ab3')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='valid_unclassified_resolution_attempt' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='26152abb630d1189e2669a40fe17892fd6ea91f5fc4a447a220eeece743d4012')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_business_transfer' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='998e4518bff4537f4751f7eeb0c15ddaea57410b8c04b94efac6871a835f866e')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_business_transfer_history' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='3f4969b179607e14fcf0a2ed244a9260a59b76372e6f22c646dfe6863ff27e3d')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_business_transfer_rows' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='9a5fd8c81ae2290808655929b9c9dcc670f15715981fde532be1e6046d6177f0')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_unclassified_distribution' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='57bf23701b49bfb10d8f7c4b008cb5bd3db40dbe960cfc882d2c4a2dccf35b74')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_unclassified_resolution_event' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='4845dbca7a315a01fdf4ac1a8b0a2747b6394dd8f6b775b2e154c67d10c5f4c1')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_BASE_REQUIRED';END IF;
 IF(SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source') IS DISTINCT FROM 'c9ebae7cffd80da6fd6fa288751b761537b8fc98de246ba179e04f245d1cd4e3' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_JOURNAL_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_transfer_dispatch_resolutions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,transit_mapping_id uuid NOT NULL,transfer_id uuid NOT NULL,leg_id uuid NOT NULL,
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 UNIQUE(business_id,id),
 FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id),
 FOREIGN KEY(business_id,transit_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,transfer_id) REFERENCES crest.business_money_transfers(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,leg_id) REFERENCES crest.business_transfer_legs(business_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX suspense_transfer_history ON crest.unclassified_transfer_dispatch_resolutions(business_id,transfer_id,id);
ALTER TABLE crest.unclassified_transfer_dispatch_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_transfer_dispatch_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_transfer_dispatch_resolutions FROM PUBLIC;
GRANT SELECT ON crest.unclassified_transfer_dispatch_resolutions TO crest_finance_account_owner,crest_finance_integrity_owner;
CREATE POLICY suspense_transfer_read ON crest.unclassified_transfer_dispatch_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY suspense_transfer_integrity ON crest.unclassified_transfer_dispatch_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_transfer_dispatch_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_transfer_dispatch_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_transfer_dispatch_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
ALTER TABLE crest.business_transfer_legs ADD COLUMN unclassified_dispatch_resolution_id uuid;
ALTER TABLE crest.business_transfer_legs ADD FOREIGN KEY(business_id,unclassified_dispatch_resolution_id) REFERENCES crest.unclassified_transfer_dispatch_resolutions(business_id,id) DEFERRABLE INITIALLY DEFERRED;
CREATE UNIQUE INDEX suspense_transfer_initial_resolution ON crest.business_transfer_legs(business_id,unclassified_dispatch_resolution_id) WHERE unclassified_dispatch_resolution_id IS NOT NULL;
DO $identity$ DECLARE constraint_name name;BEGIN
 SELECT conname INTO STRICT constraint_name FROM pg_constraint WHERE conrelid='crest.business_transfer_legs'::regclass AND contype='u' AND pg_get_constraintdef(oid,false)='UNIQUE (business_id, outflow_evidence_id)';
 EXECUTE format('ALTER TABLE crest.business_transfer_legs DROP CONSTRAINT %I',constraint_name);
END $identity$;
-- Standard transfers retain the original whole-envelope uniqueness. A P34
-- dispatch allocates already-owned evidence; its common item capacity is binding.
CREATE UNIQUE INDEX business_transfer_ordinary_outflow_identity ON crest.business_transfer_legs(business_id,outflow_evidence_id) WHERE unclassified_dispatch_resolution_id IS NULL;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.business_transfer_leg_event(business uuid,leg uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $event$
 SELECT e.id FROM crest.financial_events e WHERE(e.business_id,e.business_transfer_leg_id)=(business,leg)
 UNION ALL SELECT r.event_id FROM crest.business_transfer_legs l JOIN crest.unclassified_transfer_dispatch_resolutions d ON(d.business_id,d.id)=(l.business_id,l.unclassified_dispatch_resolution_id) JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) WHERE(l.business_id,l.id)=(business,leg) AND(d.transfer_id,d.leg_id,r.cause,r.action)=(l.transfer_id,l.id,'transfer_dispatch','classify');
$event$;
CREATE FUNCTION crest_private.business_transfer_principal_cents(business uuid,transfer uuid,through_sequence bigint) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $principal$
 SELECT t.gross_cents::numeric-coalesce((SELECT sum(r.cents::numeric) FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(d.business_id,d.transfer_id,r.action,r.cause)=(business,transfer,'reverse','transfer_dispatch') AND(through_sequence IS NULL OR g.commit_sequence<=through_sequence)),0) FROM crest.business_money_transfers t WHERE(t.business_id,t.id)=(business,transfer);
$principal$;
CREATE FUNCTION crest_private.verify_business_transfer_principal(business uuid,transfer uuid) RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE t crest.business_money_transfers;initial crest.business_transfer_legs;root_event crest.financial_events;root_sequence bigint;principal numeric;settled numeric;total integer;
BEGIN
 SELECT * INTO STRICT t FROM crest.business_money_transfers WHERE(business_id,id)=(business,transfer);SELECT * INTO STRICT initial FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND kind IN('dispatch','same_day');
 IF initial.kind='same_day' THEN RETURN 0;END IF;
 SELECT * INTO STRICT root_event FROM crest.financial_events WHERE(business_id,id)=(business,crest_private.business_transfer_leg_event(business,initial.id));SELECT commit_sequence INTO STRICT root_sequence FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,root_event.group_id);
 IF EXISTS(SELECT FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(d.business_id,d.transfer_id)=(business,transfer) AND(d.leg_id<>initial.id OR r.cause<>'transfer_dispatch' OR(r.action='classify' AND r.id IS DISTINCT FROM initial.unclassified_dispatch_resolution_id) OR(r.action='reverse' AND(r.reverses_id IS DISTINCT FROM initial.unclassified_dispatch_resolution_id OR e.effective_on<root_event.effective_on OR g.commit_sequence<=root_sequence)))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='TRANSFER_PRINCIPAL_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.business_transfer_legs l JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(l.business_id,l.id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(l.business_id,l.transfer_id)=(business,transfer) AND l.kind IN('arrival','return') AND(e.effective_on<root_event.effective_on OR g.commit_sequence<=root_sequence)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='TRANSFER_PRINCIPAL_ORDER_REQUIRED';END IF;
 SELECT (SELECT count(*) FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer))+(SELECT count(*) FROM crest.unclassified_transfer_dispatch_resolutions WHERE(business_id,transfer_id)=(business,transfer)) INTO total;IF total>20000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='TRANSFER_PRINCIPAL_CAPACITY_LIMIT_REQUIRED';END IF;
 principal:=crest_private.business_transfer_principal_cents(business,transfer,NULL);SELECT coalesce(sum(gross_cents::numeric),0) INTO settled FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND kind IN('arrival','return');IF principal<0 OR principal>t.gross_cents OR settled>principal THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='TRANSFER_PRINCIPAL_CAPACITY_REQUIRED';END IF;RETURN(principal-settled)::bigint;
END $capacity$;
REVOKE ALL ON FUNCTION crest_private.business_transfer_leg_event(uuid,uuid),crest_private.business_transfer_principal_cents(uuid,uuid,bigint),crest_private.verify_business_transfer_principal(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_transfer_leg_event(uuid,uuid),crest_private.business_transfer_principal_cents(uuid,uuid,bigint),crest_private.verify_business_transfer_principal(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

SET LOCAL ROLE crest_schema_owner;
CREATE POLICY transfer_resolution_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.transfer' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY transfer_resolution_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.transfer' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY transfer_resolution_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.transfer' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.transfer' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY transfer_resolution_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.transfer');
CREATE POLICY transfer_resolution_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='unclassified_outflow_resolutions');
CREATE POLICY transfer_resolution_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='unclassified_outflow_resolutions' AND entity_version=1 AND action IN('classify','reverse') AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);

DO $append$ DECLARE source text;BEGIN FOREACH source IN ARRAY ARRAY['unclassified_transfer_dispatch_resolutions','business_money_transfers','business_transfer_legs','unclassified_outflow_resolutions','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP EXECUTE format('GRANT INSERT ON crest.%I TO crest_finance_account_owner',source);EXECUTE format('CREATE POLICY unclassified_transfer_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.transfer'' AND o.state=''pending''))',source);END LOOP;END $append$;
DO $journal$ DECLARE expression text;ids text;BEGIN SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id');ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((purpose IN(''unclassified_transfer_target'',''unclassified_transfer_clearing'') AND fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);END $journal$;
CREATE FUNCTION crest_private.unclassified_transfer_definition(definition text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $replace$
 SELECT replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace($1,'unclassified_owner_distribution_resolutions','unclassified_transfer_dispatch_resolutions'),'unclassified_owner_distribution','unclassified_transfer_dispatch'),'unclassified_distribution','unclassified_transfer'),'owner_mapping_id','transit_mapping_id'),'ownerMappingId','transitMappingId'),'owner_distribution','transfer_dispatch'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.transfer'),'owner_draw','transfer_transit'),'UNCLASSIFIED_DISTRIBUTION_','UNCLASSIFIED_TRANSFER_'),'crest.unclassified-owner-distribution.v1','crest.unclassified-transfer-dispatch.v1'),'''distribution''','''transfer''');
$replace$;
REVOKE ALL ON FUNCTION crest_private.unclassified_transfer_definition(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_transfer_definition(text) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_transfer_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(crest_private.valid_unclassified_distribution_request((body-ARRAY['transitMappingId','transferId','legId','destinationChannelId','destinationVersion','feeExpectationCents'])||jsonb_build_object('ownerMappingId',body->'transitMappingId')) AND NOT body?'ownerMappingId' AND crest_private.unclassified_uuid(body->'transferId') AND crest_private.unclassified_uuid(body->'legId') AND crest_private.unclassified_uuid(body->'destinationChannelId') AND CASE WHEN jsonb_typeof(body->'destinationVersion')='string' AND body->>'destinationVersion'~'^[1-9][0-9]{0,18}$' THEN(body->>'destinationVersion')::numeric<=9223372036854775807 ELSE false END AND(body->'feeExpectationCents'='null'::jsonb OR CASE WHEN jsonb_typeof(body->'feeExpectationCents')='string' AND body->>'feeExpectationCents'~'^(0|[1-9][0-9]{0,18})$' THEN(body->>'feeExpectationCents')::numeric<=9223372036854775807 ELSE false END),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_transfer_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_transfer_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $clone$ DECLARE definition text;signature text;BEGIN
 FOREACH signature IN ARRAY ARRAY['crest_private.unclassified_distribution_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_owner_distribution_resolutions)','crest_private.unclassified_distribution_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb)','crest_private.verify_unclassified_distribution(uuid,uuid)','crest_private.verify_unclassified_distribution_operation()'] LOOP
 SELECT pg_get_functiondef(signature::regprocedure) INTO definition;definition:=crest_private.unclassified_transfer_definition(definition);
 IF signature='crest_private.verify_unclassified_distribution(uuid,uuid)' THEN definition:=replace(definition,'END $function$','PERFORM crest_private.verify_unclassified_transfer_lot(business,r.id);END $function$');END IF;
 EXECUTE definition;
 END LOOP;
END $clone$;
CREATE FUNCTION crest_private.verify_unclassified_transfer_lot(business uuid,resolution uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $lot$
DECLARE r crest.unclassified_outflow_resolutions;d crest.unclassified_transfer_dispatch_resolutions;parent crest.unclassified_transfer_dispatch_resolutions;i crest.unclassified_money_items;lot crest.business_money_transfers;leg crest.business_transfer_legs;origin crest.money_channel_versions;destination crest.money_channel_versions;e crest.financial_events;g crest.atomic_finance_groups;body jsonb;
BEGIN
 SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(business,resolution);SELECT * INTO STRICT d FROM crest.unclassified_transfer_dispatch_resolutions WHERE(business_id,id)=(business,resolution);SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,r.item_id);SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,r.event_id);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);body:=d.request;
 SELECT * INTO STRICT lot FROM crest.business_money_transfers WHERE(business_id,id)=(business,d.transfer_id);SELECT * INTO STRICT leg FROM crest.business_transfer_legs WHERE(business_id,id)=(business,d.leg_id);SELECT * INTO STRICT origin FROM crest.money_channel_versions WHERE(business_id,id)=(business,i.channel_version_id);SELECT * INTO STRICT destination FROM crest.money_channel_versions WHERE(business_id,id)=(business,leg.destination_version_id);
 IF r.cause<>'transfer_dispatch' OR i.kind<>'outflow' OR(d.transfer_id::text,d.leg_id::text) IS DISTINCT FROM(body->>'transferId',body->>'legId') OR leg.kind<>'dispatch' OR leg.transfer_id<>lot.id OR leg.transit_mapping_id<>d.transit_mapping_id OR(leg.origin_version_id,lot.origin_channel_id,lot.origin_account_id,lot.destination_channel_id,lot.destination_account_id) IS DISTINCT FROM(origin.id,origin.channel_id,origin.account_id,destination.channel_id,destination.account_id) OR(destination.channel_id::text,destination.version::text) IS DISTINCT FROM(body->>'destinationChannelId',body->>'destinationVersion') OR lot.fee_expectation_cents::text IS DISTINCT FROM body->>'feeExpectationCents' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_TRANSFER_LOT_SOURCE_REQUIRED';END IF;
 IF r.action='classify' THEN
 IF(leg.unclassified_dispatch_resolution_id,lot.gross_cents,lot.operation_id,lot.created_by,leg.operation_id,leg.created_by,leg.actual_on,leg.gross_cents,leg.outflow_evidence_id,leg.outflow_confirmation,leg.settlement_reference,leg.settlement_sha256,leg.reason) IS DISTINCT FROM(r.id,r.cents,r.operation_id,r.created_by,r.operation_id,r.created_by,e.effective_on,r.cents,i.evidence_id,body->'evidence'->>'reference',body->'evidence'->>'reference',body->'evidence'->>'sha256',body->>'reason') OR leg.created_at>e.posted_at OR lot.created_at>e.posted_at OR NOT destination.active OR destination.id IS DISTINCT FROM(SELECT v.id FROM crest.money_channel_versions v WHERE(v.business_id,v.channel_id)=(business,destination.channel_id) AND v.created_at<=g.created_at AND v.effective_from<=e.effective_on ORDER BY v.effective_from DESC,v.version DESC LIMIT 1) OR destination.effective_from>e.effective_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_TRANSFER_DISPATCH_SOURCE_REQUIRED';END IF;
 ELSE SELECT * INTO STRICT parent FROM crest.unclassified_transfer_dispatch_resolutions WHERE(business_id,id)=(business,r.reverses_id);IF(d.transfer_id,d.leg_id) IS DISTINCT FROM(parent.transfer_id,parent.leg_id) OR(body->'destinationChannelId',body->'destinationVersion',body->'feeExpectationCents') IS DISTINCT FROM(parent.request->'destinationChannelId',parent.request->'destinationVersion',parent.request->'feeExpectationCents') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_TRANSFER_REVERSAL_SOURCE_REQUIRED';END IF;END IF;
 PERFORM crest_private.verify_business_transfer_principal(business,lot.id);
END $lot$;
CREATE FUNCTION crest_private.verify_unclassified_transfer_detail() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $detail$
DECLARE event uuid;BEGIN SELECT event_id INTO STRICT event FROM crest.unclassified_outflow_resolutions WHERE(business_id,id,cause)=(NEW.business_id,NEW.id,'transfer_dispatch');PERFORM crest_private.verify_unclassified_transfer(NEW.business_id,event);RETURN NULL;END $detail$;
REVOKE ALL ON FUNCTION crest_private.unclassified_transfer_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_transfer_dispatch_resolutions),crest_private.unclassified_transfer_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.verify_unclassified_transfer(uuid,uuid),crest_private.verify_unclassified_transfer_lot(uuid,uuid),crest_private.verify_unclassified_transfer_operation(),crest_private.verify_unclassified_transfer_detail() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_transfer_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_transfer_dispatch_resolutions),crest_private.unclassified_transfer_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_transfer_operation(),crest_private.verify_unclassified_transfer_detail() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_transfer_detail_posted AFTER INSERT ON crest.unclassified_transfer_dispatch_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_transfer_detail();
CREATE CONSTRAINT TRIGGER unclassified_transfer_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.transfer' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_transfer_operation();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $record$ DECLARE definition text;needle text;replacement text;signature text;BEGIN
 SELECT pg_get_functiondef('crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure) INTO definition;definition:=crest_private.unclassified_transfer_definition(definition);definition:=replace(definition,'DECLARE auth jsonb;','DECLARE origin crest.money_channel_versions;destination crest.money_channel_versions;auth jsonb;');
 needle:='INSERT INTO crest.unclassified_transfer_dispatch_resolutions(id,business_id,transit_mapping_id,request) VALUES(r.id,business,m.id,body) RETURNING * INTO d;';
 replacement:=$insert$
 IF r.action='classify' THEN
 SELECT * INTO STRICT origin FROM crest.money_channel_versions WHERE(business_id,id)=(business,i.channel_version_id);SELECT * INTO destination FROM crest.money_channel_versions WHERE(business_id,id)=(business,crest_private.direct_receipt_channel(business,(body->>'destinationChannelId')::uuid,on_date,auth->>'timezone'));
 IF destination.id IS NULL OR destination.version::text IS DISTINCT FROM body->>'destinationVersion' OR destination.channel_id=origin.channel_id OR destination.account_id=origin.account_id OR m.account_id IN(origin.account_id,destination.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_TRANSFER_DESTINATION_REQUIRED';END IF;
 INSERT INTO crest.business_money_transfers(id,business_id,origin_channel_id,destination_channel_id,origin_account_id,destination_account_id,gross_cents,fee_expectation_cents,operation_id,created_by) VALUES((body->>'transferId')::uuid,business,origin.channel_id,destination.channel_id,origin.account_id,destination.account_id,amount,(body->>'feeExpectationCents')::bigint,operation,actor);
 INSERT INTO crest.business_transfer_legs(id,business_id,transfer_id,kind,actual_on,gross_cents,origin_version_id,destination_version_id,transit_mapping_id,outflow_evidence_id,outflow_confirmation,settlement_reference,settlement_sha256,reason,operation_id,created_by,unclassified_dispatch_resolution_id) VALUES((body->>'legId')::uuid,business,(body->>'transferId')::uuid,'dispatch',on_date,amount,origin.id,destination.id,m.id,i.evidence_id,body->'evidence'->>'reference',body->'evidence'->>'reference',body->'evidence'->>'sha256',body->>'reason',operation,actor,r.id);
 END IF;
 INSERT INTO crest.unclassified_transfer_dispatch_resolutions(id,business_id,transit_mapping_id,transfer_id,leg_id,request) VALUES(r.id,business,m.id,(body->>'transferId')::uuid,(body->>'legId')::uuid,body) RETURNING * INTO d;
$insert$;
 IF strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_COMMAND_BASE_REQUIRED';END IF;definition:=replace(definition,needle,replacement);definition:=replace(definition,'PERFORM crest_private.unclassified_outflow_resolution_capacity(business,i.id);','PERFORM crest_private.unclassified_outflow_resolution_capacity(business,i.id);PERFORM crest_private.verify_business_transfer_principal(business,d.transfer_id);');EXECUTE replace(definition,'unclassified_resolution_history_v6(','unclassified_resolution_history_v7(');
 SELECT pg_get_functiondef('crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure) INTO definition;EXECUTE replace(crest_private.unclassified_transfer_definition(definition),'unclassified_resolution_history_v6(','unclassified_resolution_history_v7(');
 SELECT pg_get_functiondef('crest_commands.record_fictional_business_transfer(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure) INTO definition;needle:='t.gross_cents::numeric-coalesce(sum(l.gross_cents::numeric),0)';IF strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_SETTLEMENT_BASE_REQUIRED';END IF;EXECUTE replace(definition,needle,'crest_private.business_transfer_principal_cents(business,transfer,NULL)-coalesce(sum(l.gross_cents::numeric),0)');
 SELECT pg_get_functiondef('crest_commands.read_fictional_business_transfer_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)'::regprocedure) INTO definition;definition:=replace(definition,'t.gross_cents::numeric-coalesce(sum(l.gross_cents::numeric)','crest_private.business_transfer_principal_cents(business,transfer,NULL)-coalesce(sum(l.gross_cents::numeric)');definition:=replace(definition,'JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(l.business_id,l.id)','JOIN crest.financial_events e ON(e.business_id,e.id)=(l.business_id,crest_private.business_transfer_leg_event(business,l.id))');EXECUTE definition;
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_transfer_dispatch(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_transfer_dispatch(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $integration$ DECLARE definition text;signature text;needle text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_business_transfer_rows()'::regprocedure) INTO definition;needle:='SELECT id INTO event_id FROM crest.financial_events WHERE(business_id,business_transfer_leg_id)=(NEW.business_id,leg_id);';IF strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_ROWS_BASE_REQUIRED';END IF;EXECUTE replace(definition,needle,'IF EXISTS(SELECT FROM crest.business_transfer_legs WHERE(business_id,id)=(NEW.business_id,leg_id) AND unclassified_dispatch_resolution_id IS NOT NULL) THEN SELECT crest_private.business_transfer_leg_event(NEW.business_id,leg_id) INTO event_id;IF event_id IS NULL THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_TRANSFER_POSTING_REQUIRED'';END IF;PERFORM crest_private.verify_unclassified_transfer(NEW.business_id,event_id);RETURN NULL;END IF;'||needle);
 FOREACH signature IN ARRAY ARRAY['crest_private.verify_business_transfer(uuid,uuid)','crest_private.verify_business_transfer_history(uuid,uuid)'] LOOP SELECT pg_get_functiondef(signature::regprocedure) INTO definition;IF strpos(definition,'END $function$')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_CAPACITY_BASE_REQUIRED';END IF;EXECUTE replace(definition,'END $function$','PERFORM crest_private.verify_business_transfer_principal(business,t.id);END $function$');END LOOP;
 SELECT pg_get_functiondef('crest_private.unclassified_resolution_history_v6(uuid,uuid,uuid,date)'::regprocedure) INTO definition;EXECUTE replace(replace(replace(definition,'unclassified_resolution_history_v6(','unclassified_resolution_history_v7('),'crest.unclassified-outflow-resolution-history.v6','crest.unclassified-outflow-resolution-history.v7'),'jsonb_build_array(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'',''bank_error_return'',''payable_settlement'')','jsonb_build_array(''owner_distribution'',''ordinary_expense'',''fixed_asset'',''prepaid'',''bank_error_return'',''payable_settlement'',''transfer_dispatch'')');EXECUTE replace(definition,'FOR r IN SELECT','IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions q WHERE(q.business_id,q.item_id)=(business,item) AND q.cause=''transfer_dispatch'') THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_V6_HISTORY_UNSUPPORTED_CAUSE'';END IF;FOR r IN SELECT');
 SELECT pg_get_functiondef('crest_private.verify_unclassified_resolution_event(uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(definition,'ELSE RAISE EXCEPTION','ELSIF cause=''transfer_dispatch'' THEN PERFORM crest_private.verify_unclassified_transfer(business,event);ELSE RAISE EXCEPTION');
END $integration$;
REVOKE ALL ON FUNCTION crest_private.unclassified_resolution_history_v7(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_resolution_history_v7(uuid,uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
DO $receipt$ DECLARE definition text;BEGIN SELECT pg_get_functiondef('crest_private.business_transfer_receipt(crest.business_transfer_legs)'::regprocedure) INTO definition;EXECUTE replace(definition,'t.gross_cents::numeric-coalesce','crest_private.business_transfer_principal_cents(leg.business_id,leg.transfer_id,g.commit_sequence)-coalesce');END $receipt$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $histories$ DECLARE signature text;definition text;BEGIN SELECT pg_get_functiondef('crest_commands.read_fictional_unclassified_outflow_resolution_history_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(replace(definition,'read_fictional_unclassified_outflow_resolution_history_v6(','read_fictional_unclassified_outflow_resolution_history_v7('),'unclassified_resolution_history_v6(','unclassified_resolution_history_v7('); FOR signature IN SELECT p.oid::regprocedure::text FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_commands' AND p.proname IN('record_fictional_unclassified_owner_distribution','record_fictional_unclassified_expense','record_fictional_unclassified_capital','record_fictional_unclassified_bank_return','record_fictional_unclassified_payable_resolution','lookup_fictional_unclassified_owner_distribution','lookup_fictional_unclassified_expense','lookup_fictional_unclassified_capital','lookup_fictional_unclassified_bank_return','lookup_fictional_unclassified_payable_resolution') LOOP SELECT pg_get_functiondef(signature::regprocedure) INTO definition;EXECUTE replace(definition,'unclassified_resolution_history_v6(','unclassified_resolution_history_v7(');END LOOP;END $histories$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_history_v7(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
SET LOCAL ROLE crest_schema_owner;
DROP FUNCTION crest_private.unclassified_transfer_definition(text);
RESET ROLE;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_transfer_capacity_context(business uuid,transfer uuid,epoch uuid,as_of date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $context$
DECLARE initial crest.business_transfer_legs;r crest.unclassified_outflow_resolutions;e crest.financial_events;g crest.atomic_finance_groups;entries jsonb;body jsonb;source record;remaining bigint;
BEGIN
 SELECT * INTO initial FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND kind='dispatch';IF initial.unclassified_dispatch_resolution_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_CAPACITY_SCOPE_REQUIRED';END IF;SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(business,initial.unclassified_dispatch_resolution_id);SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,r.event_id);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);IF e.effective_on>as_of THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_TRANSFER_CAPACITY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_unclassified_transfer(business,e.id);remaining:=crest_private.verify_business_transfer_principal(business,transfer);
 FOR source IN SELECT q.event_id FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions q ON(q.business_id,q.id)=(d.business_id,d.id) WHERE(d.business_id,d.transfer_id,q.action)=(business,transfer,'reverse') LOOP PERFORM crest_private.verify_unclassified_transfer(business,source.event_id);END LOOP;
 FOR source IN SELECT fe.id FROM crest.business_transfer_legs l JOIN crest.financial_events fe ON(fe.business_id,fe.business_transfer_leg_id)=(l.business_id,l.id) WHERE(l.business_id,l.transfer_id)=(business,transfer) AND l.kind IN('arrival','return') LOOP PERFORM crest_private.verify_business_transfer_history(business,source.id);END LOOP;
 SELECT coalesce(jsonb_agg(entry ORDER BY sequence),'[]'::jsonb) INTO entries FROM(
 SELECT fg.commit_sequence AS sequence,jsonb_build_object('id',q.event_id,'businessId',business,'transferId',transfer,'operationId',q.operation_id,'eventId',q.event_id,'groupSequence',fg.commit_sequence::text,'kind','dispatch_reversal','effectiveOn',to_char(fe.effective_on,'YYYY-MM-DD'),'grossCents',q.cents::text,'netCents',NULL,'feeState',NULL,'feeCents',NULL,'originalSourceSha256',q.original_source_sha256,'sourceSha256',q.source_sha256,'moneyEvidence',NULL) AS entry FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions q ON(q.business_id,q.id)=(d.business_id,d.id) JOIN crest.financial_events fe ON(fe.business_id,fe.id)=(q.business_id,q.event_id) JOIN crest.atomic_finance_groups fg ON(fg.business_id,fg.id)=(fe.business_id,fe.group_id) WHERE(d.business_id,d.transfer_id,q.action)=(business,transfer,'reverse')
 UNION ALL SELECT fg.commit_sequence,jsonb_build_object('id',fe.id,'businessId',business,'transferId',transfer,'operationId',l.operation_id,'eventId',fe.id,'groupSequence',fg.commit_sequence::text,'kind',l.kind,'effectiveOn',to_char(fe.effective_on,'YYYY-MM-DD'),'grossCents',l.gross_cents::text,'netCents',l.net_cents::text,'feeState',l.fee_state,'feeCents',l.fee_cents::text,'originalSourceSha256',NULL,'sourceSha256',encode(sha256(convert_to(jsonb_build_array('crest.transfer-settlement-source.v1',to_jsonb(l),fe.id,fg.commit_sequence::text,o.payload_hash)::text,'UTF8')),'hex'),'moneyEvidence',CASE WHEN l.net_cents>0 THEN jsonb_build_object('moneyMovementId',m.id,'externalEvidenceId',m.evidence_id,'signedCents',m.signed_cents::text) ELSE NULL END) FROM crest.business_transfer_legs l JOIN crest.financial_events fe ON(fe.business_id,fe.business_transfer_leg_id)=(l.business_id,l.id) JOIN crest.atomic_finance_groups fg ON(fg.business_id,fg.id)=(fe.business_id,fe.group_id) JOIN crest_private.operations o ON(o.business_id,o.operation_id)=(l.business_id,l.operation_id) LEFT JOIN crest.money_movements m ON(m.business_id,m.event_id)=(fe.business_id,fe.id) WHERE(l.business_id,l.transfer_id)=(business,transfer) AND l.kind IN('arrival','return'))x;
 body:=jsonb_build_object('profile','crest.unclassified-transfer-capacity.v1','recoveryEpoch',epoch,'binding',jsonb_build_object('businessId',business,'transferId',transfer,'dispatchResolutionId',r.id,'dispatchSourceSha256',r.source_sha256,'originalCents',r.cents::text,'dispatchOn',to_char(e.effective_on,'YYYY-MM-DD'),'groupSequence',g.commit_sequence::text,'asOfOn',to_char(as_of,'YYYY-MM-DD')),'entries',entries,'remainingTransitCents',remaining::text,'postingAuthorized',false,'cleanCloseEligible',false);IF octet_length(body::text)>33554432 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='TRANSFER_PRINCIPAL_CAPACITY_LIMIT_REQUIRED';END IF;RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $context$;
REVOKE ALL ON FUNCTION crest_private.unclassified_transfer_capacity_context(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_transfer_capacity_context(uuid,uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_transfer_capacity(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,transfer uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;result jsonb;BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;result:=crest_private.unclassified_transfer_capacity_context(business,transfer,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_transfer_capacity(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
DO $retirement$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.valid_unclassified_resolution_attempt(text,jsonb)'::regprocedure) INTO definition;EXECUTE replace(definition,'ELSE false END','WHEN ''transfer'' THEN crest_private.valid_unclassified_transfer_request(body) ELSE false END');
 SELECT pg_get_functiondef('crest_commands.review_fictional_unclassified_resolution_attempt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb)'::regprocedure) INTO definition;EXECUTE replace(definition,'ELSE RAISE EXCEPTION','WHEN ''transfer'' THEN RETURN crest_commands.lookup_fictional_unclassified_transfer_dispatch($1,$2,$3,$4,$5,$6,$7,$8,$9,body);ELSE RAISE EXCEPTION');
END $retirement$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_transfer_reporting.sql
-- Held transfer workspace and source-aware transit reporting successor.
-- Requires the accepted P34 dispatch integration. No runtime activation.
RESET ROLE;
DO $baseline$ BEGIN
 IF(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_commands' AND p.proname='read_fictional_business_transfer_directory' AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='4c8eea8de0906782ba1c8b5a1ecb81ef55332dc1fad9b53117a6802f8ff2743d')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_REPORTING_BASE_REQUIRED';END IF;
 IF(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_commands' AND p.proname='read_fictional_business_transfer_history' AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='e531756dce8850c72add9571fcdf0f0895e0bcfb7e5244984b49364b14c3cb01')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_REPORTING_BASE_REQUIRED';END IF;
 IF(SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_private' AND p.proname='verify_transfer_report_sources' AND p.prosecdef AND p.proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='152b593c0cf24c200ba780d87ea8e7132da82396e5540465181eae8214268d53')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_REPORTING_BASE_REQUIRED';END IF;
END $baseline$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_transfer_history_metadata(business uuid,transfer uuid,as_of date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $metadata$
DECLARE initial crest.business_transfer_legs;r crest.unclassified_outflow_resolutions;corrections jsonb;principal numeric;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_REPORT_BUSINESS_REQUIRED';END IF;
 SELECT * INTO STRICT initial FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND kind='dispatch';SELECT * INTO STRICT r FROM crest.unclassified_outflow_resolutions WHERE(business_id,id)=(business,initial.unclassified_dispatch_resolution_id);
 PERFORM crest_private.unclassified_transfer_capacity_context(business,transfer,NULL,as_of);principal:=crest_private.business_transfer_principal_cents(business,transfer,NULL);
 SELECT coalesce(jsonb_agg(jsonb_build_object('resolutionId',q.id,'operationId',q.operation_id,'eventId',q.event_id,'commitSequence',g.commit_sequence::text,'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'cents',q.cents::text,'sourceSha256',q.source_sha256,'originalSourceSha256',q.original_source_sha256,'reason',d.request->>'reason','evidence',d.request->'evidence') ORDER BY g.commit_sequence),'[]'::jsonb) INTO corrections FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions q ON(q.business_id,q.id)=(d.business_id,d.id) JOIN crest.financial_events e ON(e.business_id,e.id)=(q.business_id,q.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(d.business_id,d.transfer_id,q.action)=(business,transfer,'reverse');
 RETURN jsonb_build_object('withdrawnOn',(SELECT to_char(actual_on,'YYYY-MM-DD') FROM crest.unclassified_money_items WHERE(business_id,id)=(business,r.item_id)),'originKind','existing_withdrawal','dispatchResolutionId',r.id,'dispatchSourceSha256',r.source_sha256,'reversedDispatchCents',(r.cents-principal)::text,'currentPrincipalCents',principal::text,'dispatchCorrections',corrections);
END $metadata$;
REVOKE ALL ON FUNCTION crest_private.unclassified_transfer_history_metadata(uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_transfer_history_metadata(uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $history_base$ DECLARE definition text;BEGIN SELECT pg_get_functiondef('crest_commands.read_fictional_business_transfer_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(definition,'crest_commands.read_fictional_business_transfer_history(','crest_private.read_business_transfer_history_before_adjustments(');END $history_base$;
REVOKE ALL ON FUNCTION crest_private.read_business_transfer_history_before_adjustments(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_business_transfer_history(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,transfer uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE result jsonb;auth jsonb;BEGIN
 result:=crest_private.read_business_transfer_history_before_adjustments($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF NOT EXISTS(SELECT FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND unclassified_dispatch_resolution_id IS NOT NULL) THEN RETURN result;END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);result:=(result-'sourceSha256')||crest_private.unclassified_transfer_history_metadata(business,transfer,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date)||jsonb_build_object('schemaVersion',2);
 IF octet_length(result::text)>33554432 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result||jsonb_build_object('sourceSha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $history$;
DO $directory$ DECLARE definition text;needle text;BEGIN
 SELECT pg_get_functiondef('crest_commands.read_fictional_business_transfer_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint)'::regprocedure) INTO definition;
 needle:='JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(initial.business_id,initial.id)';IF strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_DIRECTORY_BASE_REQUIRED';END IF;definition:=replace(definition,needle,'JOIN crest.financial_events e ON(e.business_id,e.id)=(initial.business_id,crest_private.business_transfer_leg_event(business,initial.id))');
 definition:=replace(definition,'t.gross_cents::numeric-coalesce(','crest_private.business_transfer_principal_cents(business,t.id,NULL)-coalesce(');
 definition:=replace(definition,'origin.version AS origin_version,destination.version AS destination_version,g.commit_sequence,','origin.version AS origin_version,destination.version AS destination_version,g.commit_sequence,CASE WHEN initial.unclassified_dispatch_resolution_id IS NULL THEN initial.actual_on ELSE(SELECT i.actual_on FROM crest.unclassified_outflow_resolutions r JOIN crest.unclassified_money_items i ON(i.business_id,i.id)=(r.business_id,r.item_id) WHERE(r.business_id,r.id)=(business,initial.unclassified_dispatch_resolution_id)) END AS withdrawn_on,initial.unclassified_dispatch_resolution_id AS dispatch_resolution_id,crest_private.business_transfer_principal_cents(business,t.id,NULL) AS current_principal,(SELECT count(*) FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) WHERE(d.business_id,d.transfer_id,r.action)=(business,t.id,''reverse'')) AS correction_count,');
 needle:='''grossCents'',c.gross_cents::text,''remainingTransitCents'',c.remaining::text';IF strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_DIRECTORY_BASE_REQUIRED';END IF;definition:=replace(definition,needle,'''withdrawnOn'',to_char(c.withdrawn_on,''YYYY-MM-DD''),''originKind'',CASE WHEN c.dispatch_resolution_id IS NULL THEN ''ordinary'' ELSE ''existing_withdrawal'' END,''reversedDispatchCents'',(c.gross_cents-c.current_principal)::text,''currentPrincipalCents'',c.current_principal::text,''settledPrincipalCents'',(c.current_principal-c.remaining)::text,''dispatchCorrectionCount'',c.correction_count::text,'||needle);
 definition:=replace(definition,'''schemaVersion'',1,''businessId'',business,''status'',status','''schemaVersion'',2,''businessId'',business,''status'',status');EXECUTE definition;
END $directory$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.transfer_transit_source_components(business uuid,through_on date) RETURNS TABLE(source_kind text,source_id uuid,event_id uuid,account_id uuid,effective_on date,signed_cents numeric) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
 SELECT 'ordinary_transfer',l.id,e.id,m.account_id,e.effective_on,CASE WHEN l.kind='dispatch' THEN l.gross_cents::numeric ELSE -l.gross_cents::numeric END FROM crest.business_transfer_legs l JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(l.business_id,l.id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(l.business_id,l.transit_mapping_id) WHERE l.business_id=business AND l.kind IN('dispatch','arrival','return') AND l.unclassified_dispatch_resolution_id IS NULL AND e.effective_on<=through_on
 UNION ALL SELECT 'existing_withdrawal_transfer',r.id,e.id,m.account_id,e.effective_on,CASE WHEN r.action='classify' THEN r.cents::numeric ELSE -r.cents::numeric END FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(d.business_id,d.transit_mapping_id) WHERE d.business_id=business AND r.cause='transfer_dispatch' AND e.effective_on<=through_on
 UNION ALL SELECT 'opening_transfer',c.id,e.id,c.account_id,e.effective_on,c.debit_cents::numeric-c.credit_cents::numeric FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(o.business_id,o.event_id) WHERE c.business_id=business AND c.source_kind='transfer_transit' AND e.effective_on<=through_on
 UNION ALL SELECT 'opening_transfer_settlement',s.id,e.id,c.account_id,e.effective_on,-s.gross_cents::numeric FROM crest.opening_transfer_settlements s JOIN crest.financial_events e ON(e.business_id,e.opening_transfer_settlement_id)=(s.business_id,s.id) JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(s.business_id,s.component_id) WHERE s.business_id=business AND c.source_kind='transfer_transit' AND e.effective_on<=through_on;
$sources$;
CREATE FUNCTION crest_private.transfer_transit_ledger_components(business uuid,through_on date) RETURNS TABLE(source_kind text,source_id uuid,event_id uuid,account_id uuid,effective_on date,signed_cents numeric) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $ledger$
 SELECT CASE WHEN l.opening_component_id IS NOT NULL THEN 'opening_transfer' WHEN l.opening_transfer_settlement_id IS NOT NULL THEN 'opening_transfer_settlement' WHEN l.business_transfer_leg_id IS NOT NULL AND l.purpose='transfer_transit' THEN 'ordinary_transfer' WHEN d.id IS NOT NULL AND l.purpose='unclassified_transfer_target' THEN 'existing_withdrawal_transfer' END,
 CASE WHEN l.opening_component_id IS NOT NULL THEN l.opening_component_id WHEN l.opening_transfer_settlement_id IS NOT NULL THEN l.opening_transfer_settlement_id WHEN l.business_transfer_leg_id IS NOT NULL AND l.purpose='transfer_transit' THEN l.business_transfer_leg_id WHEN d.id IS NOT NULL AND l.purpose='unclassified_transfer_target' THEN d.id END,e.id,l.account_id,e.effective_on,l.debit_cents::numeric-l.credit_cents::numeric
 FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) LEFT JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.event_id,r.cause)=(e.business_id,e.id,'transfer_dispatch') LEFT JOIN crest.unclassified_transfer_dispatch_resolutions d ON(d.business_id,d.id)=(r.business_id,r.id) WHERE l.business_id=business AND a.control_kind='transfer_transit' AND e.effective_on<=through_on;
$ledger$;
CREATE FUNCTION crest_private.verify_transfer_transit_components(business uuid,through_on date) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE source record;BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='TRANSFER_REPORT_BUSINESS_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.opening_cutovers WHERE business_id=business AND cutover_on<=through_on) THEN PERFORM crest_private.verify_opening_report_sources(business,through_on);END IF;
 FOR source IN SELECT r.event_id FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) WHERE d.business_id=business AND e.effective_on<=through_on LOOP PERFORM crest_private.verify_unclassified_transfer(business,source.event_id);END LOOP;
 IF EXISTS(WITH expected AS(SELECT source_kind,source_id,event_id,account_id,effective_on,sum(signed_cents) AS cents,count(*) AS n FROM crest_private.transfer_transit_source_components(business,through_on) GROUP BY source_kind,source_id,event_id,account_id,effective_on),actual AS(SELECT source_kind,source_id,event_id,account_id,effective_on,sum(signed_cents) AS cents,count(*) AS n FROM crest_private.transfer_transit_ledger_components(business,through_on) GROUP BY source_kind,source_id,event_id,account_id,effective_on) SELECT FROM expected s FULL JOIN actual l USING(source_kind,source_id,event_id,account_id,effective_on) WHERE s.source_id IS NULL OR l.source_id IS NULL OR s.cents IS DISTINCT FROM l.cents OR s.n<>1 OR l.n<>1) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='TRANSFER_TRANSIT_COMPONENT_CONTROL_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest_private.transfer_transit_source_components(business,through_on) GROUP BY account_id HAVING sum(signed_cents)<0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='TRANSFER_TRANSIT_NEGATIVE_REQUIRED';END IF;
END $verify$;
DO $existing$ DECLARE definition text;BEGIN SELECT pg_get_functiondef('crest_private.verify_transfer_report_sources(uuid,date)'::regprocedure) INTO definition;EXECUTE replace(definition,'crest_private.verify_transfer_report_sources(','crest_private.verify_transfer_report_sources_before_suspense(');END $existing$;
CREATE OR REPLACE FUNCTION crest_private.verify_transfer_report_sources(requested_business uuid,through_on date) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
BEGIN PERFORM crest_private.verify_transfer_report_sources_before_suspense(requested_business,through_on);PERFORM crest_private.verify_transfer_transit_components(requested_business,through_on);END $sources$;
CREATE FUNCTION crest_private.transfer_transit_report_context(business uuid,through_on date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
DECLARE rows jsonb;body jsonb;component record;inventory text;BEGIN
 PERFORM crest_private.verify_transfer_report_sources(business,through_on);inventory:=encode(sha256(convert_to(jsonb_build_array('crest.transfer-transit-inventory.v1',business,to_char(through_on,'YYYY-MM-DD'))::text,'UTF8')),'hex');FOR component IN SELECT * FROM crest_private.transfer_transit_source_components(business,through_on) ORDER BY source_kind,source_id,event_id,account_id LOOP inventory:=encode(sha256(convert_to(jsonb_build_array(inventory,to_jsonb(component))::text,'UTF8')),'hex');END LOOP;
 WITH expected AS(SELECT account_id,sum(signed_cents) AS cents,count(*) AS n FROM crest_private.transfer_transit_source_components(business,through_on) GROUP BY account_id),actual AS(SELECT account_id,sum(signed_cents) AS cents FROM crest_private.transfer_transit_ledger_components(business,through_on) GROUP BY account_id)
 SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',a.id,'sourceCents',coalesce(s.cents,0)::text,'ledgerCents',coalesce(l.cents,0)::text,'componentCount',coalesce(s.n,0)::text) ORDER BY a.id),'[]'::jsonb) INTO rows FROM crest.accounts a LEFT JOIN expected s ON s.account_id=a.id LEFT JOIN actual l ON l.account_id=a.id WHERE a.business_id=business AND a.control_kind='transfer_transit';
 body:=jsonb_build_object('profile','crest.transfer-transit-control.v1','businessId',business,'throughOn',to_char(through_on,'YYYY-MM-DD'),'sourceInventorySha256',inventory,'rows',rows,'ledgerAgrees',true,'postingAuthorized',false,'cleanCloseEligible',false);IF octet_length(body::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='TRANSFER_TRANSIT_REPORT_CAPACITY_REQUIRED';END IF;RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $context$;
REVOKE ALL ON FUNCTION crest_private.transfer_transit_source_components(uuid,date),crest_private.transfer_transit_ledger_components(uuid,date),crest_private.verify_transfer_transit_components(uuid,date),crest_private.verify_transfer_report_sources_before_suspense(uuid,date),crest_private.transfer_transit_report_context(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.transfer_transit_report_context(uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_transfer_transit_control(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,through_on date) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;result jsonb;BEGIN auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);IF through_on IS NULL OR through_on<DATE '1900-01-01' OR through_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_DATE_REQUIRED';END IF;PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;result:=crest_private.transfer_transit_report_context(business,through_on);PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_transfer_transit_control(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Original part: planning/proposals/unclassified_business_sources.sql
-- Held complete business rows after P33/P34 and capital recognition. Not admission.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>173
 OR NOT EXISTS(SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='crest_private' AND p.proname='business_source_dictionary_period_closing168' AND p.pronargs=0 AND p.proowner='crest_schema_owner'::regrole AND NOT p.prosecdef AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='0effe9d260b51eddf43e4c87ac5d89e6dcd00d32cb98105c6261ce21e8d2ce05')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_SOURCE_BASE_REQUIRED'; END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_unclassified()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE source_name
 WHEN 'crest.financial_events' THEN fields||ARRAY['unclassified_money_item_id']
 WHEN 'crest.journal_lines' THEN fields||ARRAY['unclassified_money_item_id']
 WHEN 'crest.money_movements' THEN fields||ARRAY['unclassified_money_item_id']
 WHEN 'crest.business_transfer_legs' THEN fields||ARRAY['unclassified_dispatch_resolution_id']
 ELSE fields END,business_column FROM crest_private.business_source_dictionary_period_closing168()
 UNION ALL SELECT * FROM(VALUES
 ('crest.unclassified_money_items',ARRAY['id','business_id','kind','actual_on','cents','currency','channel_version_id','clearing_mapping_id','evidence_id','event_id','money_movement_id','funding_origin_id','evidence_reference','evidence_sha256','approved_by','approval_reference','approval_sha256','resolution_task_id','resolution_assigned_actor_id','resolution_due_on','resolution_reason','reason','operation_id','created_by','created_at','request','review_context'],'business_id'),
 ('crest.unclassified_outflow_resolutions',ARRAY['id','business_id','item_id','event_id','component_sequence','action','cause','cents','economic_on','reverses_id','original_source_sha256','source_sha256','external_evidence_id','money_movement_id','operation_id','created_by','created_at','revision','unresolved_after','previous_revision','previous_history_sha256','history_sha256'],'business_id'),
 ('crest.unclassified_owner_distribution_resolutions',ARRAY['id','business_id','owner_mapping_id','request'],'business_id'),
 ('crest.unclassified_expense_resolutions',ARRAY['id','business_id','category_mapping_id','incurred_on','description','vendor','unknown_vendor_reason','purchase_tax_cents','purchase_tax_treatment','request'],'business_id'),
 ('crest.unclassified_capital_resolutions',ARRAY['id','business_id','mapping_id','incurred_on','description','vendor','unknown_vendor_reason','purchase_tax_cents','purchase_tax_treatment','request','schedule','capital_schedule_id'],'business_id'),
 ('crest.unclassified_bank_returns',ARRAY['id','business_id','channel_version_id','request'],'business_id'),
 ('crest.unclassified_payable_resolutions',ARRAY['id','business_id','payable_id','event_id','request'],'business_id'),
 ('crest.unclassified_transfer_dispatch_resolutions',ARRAY['id','business_id','transit_mapping_id','transfer_id','leg_id','request'],'business_id'),
 ('crest.capital_recognition_events',ARRAY['id','business_id','origin_id','event_id','kind','action','cents','starts_on','through_on','expense_mapping_id','control_mapping_id','reverses_id','original_source_sha256','source_sha256','request','operation_id','created_by','created_at'],'business_id')
 ) additions(source_name,fields,business_column);
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_unclassified() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_unclassified() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 IF(SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>230 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_SOURCE_SCHEMA_REQUIRED';END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified() WHERE source_name=ANY(ARRAY['crest.financial_events','crest.journal_lines','crest.money_movements','crest.business_transfer_legs','crest.unclassified_money_items','crest.unclassified_outflow_resolutions','crest.unclassified_owner_distribution_resolutions','crest.unclassified_expense_resolutions','crest.unclassified_capital_resolutions','crest.unclassified_bank_returns','crest.unclassified_payable_resolutions','crest.unclassified_transfer_dispatch_resolutions','crest.capital_recognition_events']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.unclassified_money_items','crest.unclassified_outflow_resolutions','crest.unclassified_owner_distribution_resolutions','crest.unclassified_expense_resolutions','crest.unclassified_capital_resolutions','crest.unclassified_bank_returns','crest.unclassified_payable_resolutions','crest.unclassified_transfer_dispatch_resolutions','crest.capital_recognition_events']) THEN
   EXECUTE format('CREATE POLICY unclassified_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_unclassified(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL OR (requested_source='crest.accounting_period_closes' AND page_size<>1)
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_unclassified() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/unclassified-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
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
ALTER FUNCTION crest_commands.business_source_page_unclassified(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_unclassified(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;


RESET ROLE;
-- Unregistered174 runtime metadata extension; original19 financial parts unchanged.
-- CLI template:20261204131709_unclassified_runtime_metadata.sql.
-- The finance connection cannot read migration SQL or installer credentials.
RESET ROLE;
GRANT USAGE ON SCHEMA supabase_migrations TO crest_auth_reader;
GRANT SELECT(version,name) ON supabase_migrations.schema_migrations TO crest_auth_reader;
GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
SET LOCAL ROLE crest_auth_reader;
CREATE FUNCTION crest_commands.read_unclassified_outflow_runtime_history() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
 SELECT coalesce(jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version),'[]'::jsonb)
 FROM (SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 175) migrations
$history$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_outflow_runtime_history() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_unclassified_outflow_runtime_history() TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;

RESET ROLE;

RESET ROLE;
-- A saved original remains readable during a recovery pause. New writes retain
-- their mutation fence. Reuse the registered owner-return lookup authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $original$
DECLARE signature text:='crest_commands.lookup_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)';definition text;
 before_text text:='PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,''finance.post'',true);';
 after_text text:='PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);';
BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure
  AND proowner='crest_finance_account_owner'::regrole AND prosecdef
  AND proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']
  AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='8491766a60212b7402c949e1520b68ee321066a670280294bfa30a2f84c24655')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_ORIGINAL_LOOKUP_BASE_REQUIRED';END IF;
 definition:=pg_get_functiondef(signature::regprocedure);
 IF(length(definition)-length(replace(definition,before_text,'')))<>length(before_text)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_ORIGINAL_LOOKUP_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,before_text,after_text);
END $original$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;

RESET ROLE;
-- Bounded owner directory; classification balances come from the existing
-- independently replayed resolution history when an item is opened.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_unclassified_outflow_directory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,after_item uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE results jsonb;more boolean;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 WITH candidates AS MATERIALIZED (
  SELECT i.* FROM crest.unclassified_money_items i
  WHERE i.business_id=business AND i.created_by=actor AND i.kind='outflow' AND(after_item IS NULL OR i.id>after_item)
  ORDER BY i.id LIMIT 26
 ), selected AS(SELECT * FROM candidates ORDER BY id LIMIT 25)
 SELECT coalesce((SELECT jsonb_agg(crest_private.unclassified_outflow_receipt(s::crest.unclassified_money_items) ORDER BY s.id) FROM selected s),'[]'::jsonb),
  (SELECT count(*)>25 FROM candidates) INTO results,more;
 IF octet_length(results::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_DIRECTORY_LIMIT';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'rows',results,'hasMore',more);
END $directory$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_outflow_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
