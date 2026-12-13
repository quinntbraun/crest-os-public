-- HELD150. Provider-retained P03 fee facts; original gross payment remains intact.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.external_money_evidence ADD COLUMN zero_net_receipt_payment_id uuid;
ALTER TABLE crest.external_money_evidence ADD UNIQUE(business_id,zero_net_receipt_payment_id);
ALTER TABLE crest.external_money_evidence ADD FOREIGN KEY(business_id,zero_net_receipt_payment_id) REFERENCES crest.payments(business_id,id);
CREATE TABLE crest.receipt_embedded_fees (
 business_id uuid NOT NULL,payment_id uuid PRIMARY KEY,cents bigint NOT NULL CHECK(cents>0),net_cents bigint NOT NULL CHECK(net_cents>=0),zero_net_evidence_id uuid,
 mapping_id uuid NOT NULL,base_schema_version integer NOT NULL CHECK(base_schema_version IN(1,2,3)),
 confirmation text NOT NULL CHECK(char_length(confirmation)>=1 AND char_length(confirmation)<=1000 AND confirmation=btrim(confirmation) AND confirmation!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,payment_id),UNIQUE(business_id,operation_id),UNIQUE(business_id,zero_net_evidence_id),
 CHECK(net_cents=0 OR zero_net_evidence_id IS NULL),
 FOREIGN KEY(business_id,zero_net_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,payment_id) REFERENCES crest.payments(business_id,id),
 FOREIGN KEY(business_id,mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.receipt_embedded_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.receipt_embedded_fees FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.receipt_embedded_fees FROM PUBLIC;
GRANT SELECT,INSERT ON crest.receipt_embedded_fees TO crest_finance_account_owner;
GRANT SELECT ON crest.receipt_embedded_fees TO crest_finance_integrity_owner;
CREATE POLICY receipt_fee_read ON crest.receipt_embedded_fees FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY receipt_fee_integrity_read ON crest.receipt_embedded_fees FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY receipt_fee_append ON crest.receipt_embedded_fees FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=receipt_embedded_fees.business_id AND o.operation_id=receipt_embedded_fees.operation_id AND o.actor_id=receipt_embedded_fees.created_by AND o.command_type='finance.receipt.record' AND o.state='pending'));
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.receipt_embedded_fees FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.receipt_embedded_fees FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.receipt_embedded_fees FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $checks$ DECLARE expression text;digest text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'e54b6e19efecc07d9d0e825552cf0437d23e8d3af729226b252cd23c59b5ea82' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_FEE_JOURNAL_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR(purpose=''receipt_fee'' AND debit_cents>0 AND credit_cents=0 AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL AND num_nonnulls(money_account_fee_id,opening_transfer_settlement_id,business_transfer_leg_id,opening_component_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_settlement_component_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_item_id,allocation_event_id,unapplication_id,fund_lot_id,receivable_id,fund_application_id,tip_realization_id,tax_payable_movement_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id)=0) IS TRUE)',expression);
END $checks$;
RESET ROLE;
