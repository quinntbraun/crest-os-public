-- Held148 source storage. Registered147 and production composition stay unchanged.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.opening_transfer_settlements (
 id uuid PRIMARY KEY,business_id uuid NOT NULL,component_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN('arrival','return')),
 actual_on date NOT NULL CHECK(actual_on>=DATE '1900-01-01' AND actual_on<=DATE '9999-12-31'),
 expected_remaining_cents bigint NOT NULL CHECK(expected_remaining_cents>0),
 gross_cents bigint NOT NULL CHECK(gross_cents>0),net_cents bigint NOT NULL CHECK(net_cents>=0),
 fee_state text NOT NULL CHECK(fee_state IN('confirmed','unconfirmed')),
 fee_cents bigint NOT NULL CHECK(fee_cents>=0),fee_confirmation text,
 target_version_id uuid NOT NULL,fee_mapping_id uuid,inflow_evidence_id uuid,inflow_confirmation text,
 settlement_reference text NOT NULL CHECK(char_length(settlement_reference)>=1 AND char_length(settlement_reference)<=200),
 settlement_sha256 text NOT NULL CHECK(settlement_sha256~'^[a-f0-9]{64}$'),
 reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,component_id) REFERENCES crest.opening_posted_components(business_id,id),
 FOREIGN KEY(business_id,target_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,fee_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,inflow_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(gross_cents::numeric=net_cents::numeric+fee_cents::numeric),
 CHECK((fee_cents>0)=(fee_mapping_id IS NOT NULL)),
 CHECK((net_cents>0)=(inflow_evidence_id IS NOT NULL)),
 CHECK((net_cents=0 AND inflow_confirmation IS NULL) OR(net_cents>0 AND inflow_confirmation IS NOT NULL AND char_length(inflow_confirmation)>=1 AND char_length(inflow_confirmation)<=1000)),
 CHECK((fee_state='unconfirmed' AND fee_cents=0 AND fee_confirmation IS NULL) OR(fee_state='confirmed' AND fee_confirmation IS NOT NULL AND char_length(fee_confirmation)>=1 AND char_length(fee_confirmation)<=1000))
);
CREATE INDEX opening_transfer_settlement_lot ON crest.opening_transfer_settlements(business_id,component_id,actual_on,id);
ALTER TABLE crest.financial_events ADD COLUMN opening_transfer_settlement_id uuid;
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,opening_transfer_settlement_id);
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,opening_transfer_settlement_id) REFERENCES crest.opening_transfer_settlements(business_id,id);
ALTER TABLE crest.money_movements ADD COLUMN opening_transfer_settlement_id uuid;
ALTER TABLE crest.money_movements ADD FOREIGN KEY(business_id,opening_transfer_settlement_id) REFERENCES crest.opening_transfer_settlements(business_id,id);
ALTER TABLE crest.journal_lines ADD COLUMN opening_transfer_settlement_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,opening_transfer_settlement_id) REFERENCES crest.opening_transfer_settlements(business_id,id);
-- Preserve the complete old expression; unknown baselines refuse migration.
DO $checks$ DECLARE old_expression text;digest text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT old_expression,digest
 FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF digest<>'a13eb6e7600f267192acaeb81733bf0b377fca32f7ae03cc5f67e2322de9bdef' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_TRANSFER_EVENT_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((opening_transfer_settlement_id IS NULL AND (%s)) OR(opening_transfer_settlement_id IS NOT NULL AND (template=''P18'' AND template_version=1 AND num_nonnulls(business_transfer_leg_id,opening_cutover_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_id,payment_id,posted_expense_id,unapplication_id,fund_application_id,tip_realization_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id)=0) IS TRUE))',old_expression);
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT old_expression,digest
 FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'1ec1ab1ff4626a111ae3da0fbe2fc492a9e2cfb5b20e6118f03737f622b15ec9' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_TRANSFER_JOURNAL_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((opening_transfer_settlement_id IS NULL AND (%s)) OR(opening_transfer_settlement_id IS NOT NULL AND (num_nonnulls(business_transfer_leg_id,opening_component_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_settlement_component_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_item_id,allocation_event_id,unapplication_id,fund_lot_id,receivable_id,fund_application_id,tip_realization_id,tax_payable_movement_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id)=0 AND ((purpose=''opening_transfer_money'' AND money_movement_id IS NOT NULL AND fixed_mapping_id IS NULL AND debit_cents>0 AND credit_cents=0) OR(purpose=''opening_transfer_transit'' AND money_movement_id IS NULL AND fixed_mapping_id IS NULL AND debit_cents=0 AND credit_cents>0) OR(purpose=''opening_transfer_fee'' AND money_movement_id IS NULL AND fixed_mapping_id IS NOT NULL AND debit_cents>0 AND credit_cents=0))) IS TRUE))',old_expression);
END $checks$;
ALTER TABLE crest.opening_transfer_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.opening_transfer_settlements FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.opening_transfer_settlements FROM PUBLIC;
GRANT SELECT,INSERT ON crest.opening_transfer_settlements TO crest_finance_account_owner;
GRANT SELECT ON crest.opening_transfer_settlements TO crest_finance_integrity_owner;
CREATE POLICY opening_transfer_read ON crest.opening_transfer_settlements FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY opening_transfer_integrity ON crest.opening_transfer_settlements FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.opening_transfer_settlements FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.opening_transfer_settlements FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.opening_transfer_settlements FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.opening_cutovers,crest.opening_posted_components TO crest_finance_account_owner,crest_finance_integrity_owner;
CREATE POLICY opening_transfer_component_read ON crest.opening_posted_components FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY opening_transfer_cutover_read ON crest.opening_cutovers FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
DO $tables$ DECLARE source text;BEGIN
  FOREACH source IN ARRAY ARRAY['opening_transfer_settlements','external_money_evidence','money_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
  EXECUTE format('CREATE POLICY opening_transfer_insert ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.opening_transfer.record'' AND o.state=''pending''))',source);
 END LOOP;
END $tables$;
CREATE POLICY opening_transfer_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.opening_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY opening_transfer_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.opening_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_transfer_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.opening_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.opening_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY opening_transfer_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.opening_transfer.record');
CREATE POLICY opening_transfer_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='opening_transfer_settlements');
CREATE POLICY opening_transfer_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='opening_transfer_settlements' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);

RESET ROLE;
