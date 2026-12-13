-- HELD150. Typed standalone P20 fee source; all legacy checks preserved.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.fee_components DROP CONSTRAINT fee_components_mode_check;
ALTER TABLE crest.fee_components ADD CONSTRAINT fee_components_mode_check CHECK(mode IN('embedded','standalone'));
CREATE TABLE crest.money_account_fees (
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),
 actual_on date NOT NULL CHECK(actual_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 channel_version_id uuid NOT NULL,fee_mapping_id uuid NOT NULL,cents bigint NOT NULL CHECK(cents>0),
 debit_evidence_id uuid NOT NULL,fee_component_id uuid NOT NULL,
 debit_confirmation text NOT NULL CHECK(char_length(debit_confirmation)>=1 AND char_length(debit_confirmation)<=1000 AND debit_confirmation=btrim(debit_confirmation) AND debit_confirmation!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,debit_evidence_id),UNIQUE(business_id,fee_component_id),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,fee_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,debit_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,fee_component_id) REFERENCES crest.fee_components(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.financial_events ADD COLUMN money_account_fee_id uuid;
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,money_account_fee_id);
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,money_account_fee_id) REFERENCES crest.money_account_fees(business_id,id);
ALTER TABLE crest.journal_lines ADD COLUMN money_account_fee_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,money_account_fee_id) REFERENCES crest.money_account_fees(business_id,id);
ALTER TABLE crest.money_movements ADD COLUMN money_account_fee_id uuid;
ALTER TABLE crest.money_movements ADD FOREIGN KEY(business_id,money_account_fee_id) REFERENCES crest.money_account_fees(business_id,id);
DO $checks$ DECLARE expression text;digest text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF digest<>'34fd966eb81d3c5f311cba829b440f56f84309230ae5f9a6b2831e749965e233' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MONEY_FEE_EVENT_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((money_account_fee_id IS NULL AND (%s)) OR(money_account_fee_id IS NOT NULL AND (template=''P20'' AND template_version=1 AND num_nonnulls(opening_transfer_settlement_id,business_transfer_leg_id,opening_cutover_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_id,payment_id,posted_expense_id,unapplication_id,fund_application_id,tip_realization_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id)=0) IS TRUE))',expression);
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'ac78d6f9e3de8a776f240defbddce7a3165fab7291028343e3fd708695c58b21' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MONEY_FEE_JOURNAL_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((money_account_fee_id IS NULL AND (%s)) OR(money_account_fee_id IS NOT NULL AND (num_nonnulls(opening_transfer_settlement_id,business_transfer_leg_id,opening_component_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_settlement_component_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_item_id,allocation_event_id,unapplication_id,fund_lot_id,receivable_id,fund_application_id,tip_realization_id,tax_payable_movement_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id)=0 AND ((purpose=''money_account_fee_money'' AND money_movement_id IS NOT NULL AND fixed_mapping_id IS NULL AND debit_cents=0 AND credit_cents>0) OR(purpose=''money_account_fee_expense'' AND money_movement_id IS NULL AND fixed_mapping_id IS NOT NULL AND debit_cents>0 AND credit_cents=0))) IS TRUE))',expression);
END $checks$;
ALTER TABLE crest.money_account_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.money_account_fees FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.money_account_fees FROM PUBLIC;
GRANT SELECT,INSERT ON crest.money_account_fees TO crest_finance_account_owner;
GRANT SELECT ON crest.money_account_fees TO crest_finance_integrity_owner;
CREATE POLICY money_fee_read ON crest.money_account_fees FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY money_fee_integrity_read ON crest.money_account_fees FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.money_account_fees FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.money_account_fees FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.money_account_fees FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['money_account_fees','fee_components','external_money_evidence','money_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY money_fee_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.money_account_fee.record'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY money_fee_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.money_account_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY money_fee_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.money_account_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY money_fee_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.money_account_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.money_account_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY money_fee_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.money_account_fee.record');
CREATE POLICY money_fee_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='money_account_fees');
CREATE POLICY money_fee_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='money_account_fees' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
