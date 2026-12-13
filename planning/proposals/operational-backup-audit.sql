-- Held operational backup audit proposal; not registered or production-authorized.
-- DATABASE8 / EXPORTS_AND_BACKUPS5-6. The independent vault remains authority.
-- A row cannot establish protection, authorize a retry or grant financial access.
-- Pinned CLI origin is recorded privately; ordered migration adoption is separate.
RESET ROLE;
SET LOCAL search_path=pg_catalog;

DO $backup_audit_predecessor$
DECLARE count integer;digest text;
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $history$[{"version":"20261021031357","name":"database_boundary"},{"version":"20261021032954","name":"identity_foundation"},{"version":"20261021113648","name":"session_foundation"},{"version":"20261021144015","name":"live_provider_session"},{"version":"20261021172958","name":"local_session_revocation"},{"version":"20261021180111","name":"session_issuance"},{"version":"20261021183931","name":"locked_session_refresh"},{"version":"20261021215031","name":"login_admission"},{"version":"20261021222140","name":"browser_session_state"},{"version":"20261021232210","name":"session_request_admission"},{"version":"20261022061000","name":"tenant_read_boundary"},{"version":"20261022174500","name":"mutation_recovery_fence"},{"version":"20261022183000","name":"operation_audit_storage"},{"version":"20261022194000","name":"operation_lookup_integrity"},{"version":"20261022204800","name":"business_name_command"},{"version":"20261022221500","name":"business_settings_context"},{"version":"20261022235000","name":"provider_cleanup_references"},{"version":"20261023002000","name":"provider_session_inventory"},{"version":"20261023021500","name":"provider_reconciliation_evidence"},{"version":"20261023035000","name":"provider_login_attempts"},{"version":"20261023043000","name":"provider_login_targets"},{"version":"20261023050000","name":"login_attempt_fences"},{"version":"20261023054500","name":"provider_cleanup_requests"},{"version":"20261023063000","name":"provider_cleanup_executor"},{"version":"20261023083000","name":"provider_reconciliation_review"},{"version":"20261023110000","name":"provider_evidence_snapshot"},{"version":"20261023143000","name":"provider_reference_snapshot"},{"version":"20261024062000","name":"business_configuration_export"},{"version":"20261024070000","name":"business_history_export"},{"version":"20261024090000","name":"business_identity_export"},{"version":"20261024111000","name":"session_metadata_export"},{"version":"20261025020000","name":"customer_directory"},{"version":"20261025030000","name":"customer_check_roundtrip"},{"version":"20261025040000","name":"customer_addresses"},{"version":"20261025060000","name":"vehicle_directory"},{"version":"20261025080000","name":"vehicle_associations"},{"version":"20261025100000","name":"lead_intake"},{"version":"20261025120000","name":"lead_state_events"},{"version":"20261025140000","name":"lead_vehicles"},{"version":"20261025160000","name":"lead_addresses"},{"version":"20261025180000","name":"lead_conversion"},{"version":"20261026010000","name":"original_operation_resolution"},{"version":"20261027010000","name":"source_export_journal"},{"version":"20261028010000","name":"service_catalog"},{"version":"20261028020000","name":"quote_drafts"},{"version":"20261028030000","name":"quote_review"},{"version":"20261028040000","name":"appointment_proposals"},{"version":"20261028050000","name":"quote_acceptance"},{"version":"20261029050000","name":"owner_expenses"},{"version":"20261030160000","name":"confirmed_bookings"},{"version":"20261102180000","name":"booking_conflict_review"},{"version":"20261103180000","name":"quote_amendment_preparation"},{"version":"20261104180000","name":"quote_amendment_acceptance"},{"version":"20261105180000","name":"field_workspace"},{"version":"20261109180000","name":"work_completion_context"},{"version":"20261110180000","name":"job_mileage_trips"},{"version":"20261111180000","name":"support_trip_readers"},{"version":"20261112180000","name":"unfulfilled_cancellation_context"},{"version":"20261113180000","name":"job_work_time"},{"version":"20261114180000","name":"job_work_boundary_correction"},{"version":"20261115180000","name":"job_work_start_correction"},{"version":"20261116180000","name":"job_work_end_correction"},{"version":"20261117180000","name":"mobile_trip_departure_correction"},{"version":"20261118180000","name":"review_message_outcomes"},{"version":"20261119180000","name":"review_message_history"},{"version":"20261120180000","name":"maintenance_follow_up"},{"version":"20261121180000","name":"dropoff_custody"},{"version":"20261122180000","name":"dropoff_policy_revision"},{"version":"20261123180000","name":"pickup_custody"},{"version":"20261124180000","name":"pickup_return_workflow"},{"version":"20261125180000","name":"finance_account_configuration"},{"version":"20261126180000","name":"finance_tax_profiles"},{"version":"20261127180000","name":"finance_expense_category_mappings"},{"version":"20261128180000","name":"finance_money_channels"},{"version":"20261129180000","name":"finance_invoice_preparation"},{"version":"20261130180000","name":"finance_invoice_drafts"},{"version":"20261201180000","name":"finance_invoice_issue"},{"version":"20261202180000","name":"finance_direct_receipts"},{"version":"20261203180000","name":"finance_same_day_expenses"},{"version":"20261204180000","name":"finance_posted_reports"},{"version":"20261205180000","name":"finance_allocation_unapplication"},{"version":"20261206180000","name":"finance_customer_fund_application"},{"version":"20261207180000","name":"finance_held_tip"},{"version":"20261208180000","name":"finance_invoice_credit"},{"version":"20261209180000","name":"finance_paired_invoice_credit"},{"version":"20261210180000","name":"fictional_service_refund"},{"version":"20261211180000","name":"fictional_google_calendar"},{"version":"20261212180000","name":"fictional_receivable_aging"},{"version":"20261213180000","name":"posted_finance_owner_download"},{"version":"20261214180000","name":"fictional_customer_funds"},{"version":"20261215180000","name":"fictional_excess_receipts"},{"version":"20261216180000","name":"fictional_apply_receipt_funds"},{"version":"20261217180000","name":"fictional_excess_return"},{"version":"20261218180000","name":"fictional_tip_return"},{"version":"20261219180000","name":"fictional_collection_failure"},{"version":"20261220180000","name":"fictional_refund_transfer"},{"version":"20261221180000","name":"fictional_direct_receipt_tip"},{"version":"20261222180000","name":"fictional_refund_transfer_withheld_fee"},{"version":"20261223180000","name":"fictional_collection_failure_held_recredit"},{"version":"20261224180000","name":"fictional_collection_failure_grouped_recredit"},{"version":"20261225180000","name":"fictional_collection_failure_restored_tip"},{"version":"20261226180000","name":"fictional_opening_worksheet"},{"version":"20261227180000","name":"fictional_statement_staging"},{"version":"20261228180000","name":"fictional_recorded_income_statement"},{"version":"20261229180000","name":"fictional_opening_receivables_schedule"},{"version":"20261230180000","name":"fictional_statement_match_review"},{"version":"20261231180000","name":"fictional_statement_match_drafts"},{"version":"20270101180000","name":"fictional_supplier_bill_drafts"},{"version":"20270102180000","name":"fictional_supplier_payables"},{"version":"20270103180000","name":"legacy_contact_saved_matches"},{"version":"20270104180000","name":"legacy_contact_import_batches"},{"version":"20270105180000","name":"legacy_contact_effect_review"},{"version":"20270106180000","name":"legacy_contact_target_review"},{"version":"20270107180000","name":"legacy_contact_decisions"},{"version":"20270108180000","name":"legacy_contact_approvals"},{"version":"20270109180000","name":"legacy_contact_background_application"},{"version":"20270110180000","name":"legacy_contact_application_download"},{"version":"20270111180000","name":"lead_follow_up_queue"},{"version":"20270112180000","name":"lead_match_review"},{"version":"20270113180000","name":"record_job_history"},{"version":"20270114180000","name":"customer_profile"},{"version":"20270115180000","name":"invoice_outstanding"},{"version":"20270116180000","name":"finance_mapping_recording_history"},{"version":"20270117180000","name":"finance_history_recording"},{"version":"20270118180000","name":"google_calendar_shared_admission"},{"version":"20270119180000","name":"google_calendar_disconnect_runtime"},{"version":"20270120180000","name":"google_calendar_unsent_restart"},{"version":"20270121180000","name":"google_calendar_initial_identity"},{"version":"20270122180000","name":"google_calendar_verified_reconnect"},{"version":"20270123180000","name":"google_calendar_reconnect_result"},{"version":"20270124180000","name":"google_calendar_current_source"},{"version":"20270125180000","name":"export_migration_metadata"},{"version":"20270126180000","name":"current_business_source"},{"version":"20270127180000","name":"current_source_export_jobs"},{"version":"20270128180000","name":"provider_source_export"},{"version":"20270129180000","name":"source_export_original_membership"},{"version":"20270130180000","name":"source_export_original_typed_reader"},{"version":"20270131180000","name":"recovery_backup_reader"},{"version":"20270205183000","name":"fictional_opening_funds_sources"},{"version":"20270206183000","name":"opening_funds_workspace_export"},{"version":"20270217183000","name":"fictional_opening_supplier_sources"},{"version":"20270218185000","name":"opening_document_workspace"},{"version":"20270227185000","name":"opening_balance_details_workspace"},{"version":"20270401185000","name":"opening_posted_workspace"},{"version":"20270405185000","name":"opening_journal_commands"},{"version":"20270413185000","name":"period_close_count_workspace"},{"version":"20270419185000","name":"business_money_transfers"},{"version":"20270429185000","name":"opening_transfer_settlements"},{"version":"20270502185000","name":"transfer_report_transit_controls"},{"version":"20270503185000","name":"money_account_fees"},{"version":"20270511185000","name":"owner_money_workspace"},{"version":"20270512185000","name":"existing_owner_custody_openings"},{"version":"20270513185000","name":"owner_finance_export_handoff"},{"version":"20270514185000","name":"owner_money_runtime_permissions"},{"version":"20270515185000","name":"finance_runtime_permissions"},{"version":"20270516185000","name":"owner_money_report_coverage"},{"version":"20270517185000","name":"owner_actual_capital_return"},{"version":"20270518185000","name":"owner_external_evidence"},{"version":"20270519185000","name":"owner_external_matching"},{"version":"20270520185000","name":"owner_external_matching_corrections"},{"version":"20270521185000","name":"owner_funded_fees"},{"version":"20270522185000","name":"fee_original_current"},{"version":"20270523185000","name":"owner_reference_custody"},{"version":"20270524185000","name":"owner_custody_fee_report"},{"version":"20270525185000","name":"owner_custody_interval_reviews"},{"version":"20270526185000","name":"owner_custody_interval_history"},{"version":"20270527185000","name":"owner_workspace"},{"version":"20270528185100","name":"managed_provider_compatibility"},{"version":"20270528185200","name":"managed_backup_read_access"},{"version":"20270528185300","name":"current_business_source_exports"},{"version":"20270528185400","name":"period_closing_current"},{"version":"20270528185500","name":"period_closing_runtime_permissions"},{"version":"20270528185600","name":"current_closing_private_exports"},{"version":"20270529185600","name":"unclassified_money_current_successor"},{"version":"20270530185600","name":"current_accounting_workspace_adoption"},{"version":"20270531185600","name":"unclassified_resolution_reference_recovery"}]$history$::jsonb THEN RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='BACKUP_AUDIT_PREDECESSOR_REVIEW_REQUIRED';END IF;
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
 IF count<>2100 OR digest<>'fbb9e1c3ca60a83374a1a73837ca18a267f6a0bd3fd2ab7b9ed7214e4dec47f9' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BACKUP_AUDIT_PREDECESSOR_REVIEW_REQUIRED';END IF;
END $backup_audit_predecessor$;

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
