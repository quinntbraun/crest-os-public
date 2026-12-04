-- Held business transfer candidate; no production adoption.

RESET ROLE;
-- Held ordinary business transfers against root146. Coordinator owns transaction.
-- No production/runtime grant or compatibility adoption. ACCOUNTING4 P17-P19/6.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.business_money_transfers (
 id uuid PRIMARY KEY, business_id uuid NOT NULL REFERENCES crest.businesses(id),
 origin_channel_id uuid NOT NULL,destination_channel_id uuid NOT NULL,
 origin_account_id uuid NOT NULL,destination_account_id uuid NOT NULL,
 gross_cents bigint NOT NULL CHECK(gross_cents>0),
 fee_expectation_cents bigint CHECK(fee_expectation_cents>=0),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 CHECK(origin_channel_id<>destination_channel_id AND origin_account_id<>destination_account_id),
 FOREIGN KEY(business_id,origin_account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,destination_account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE TABLE crest.business_transfer_legs (
 id uuid PRIMARY KEY,business_id uuid NOT NULL,transfer_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN('dispatch','arrival','return','same_day')),
 actual_on date NOT NULL CHECK(actual_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 gross_cents bigint NOT NULL CHECK(gross_cents>0),net_cents bigint CHECK(net_cents>=0),
 fee_state text CHECK(fee_state IN('confirmed','unconfirmed')),
 fee_cents bigint CHECK(fee_cents>=0),fee_confirmation text,
 origin_version_id uuid NOT NULL,destination_version_id uuid NOT NULL,
 transit_mapping_id uuid,fee_mapping_id uuid,
 outflow_evidence_id uuid,inflow_evidence_id uuid,
 outflow_confirmation text,inflow_confirmation text,
 settlement_reference text NOT NULL CHECK(char_length(settlement_reference)>=1 AND char_length(settlement_reference)<=200 AND settlement_reference=btrim(settlement_reference) AND settlement_reference!~'[[:cntrl:]]'),
 settlement_sha256 text NOT NULL CHECK(settlement_sha256~'^[a-f0-9]{64}$'),
 reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 UNIQUE(business_id,outflow_evidence_id),UNIQUE(business_id,inflow_evidence_id),
 CHECK((kind='dispatch' AND net_cents IS NULL AND fee_state IS NULL AND fee_cents IS NULL AND fee_confirmation IS NULL AND fee_mapping_id IS NULL AND inflow_evidence_id IS NULL)
  OR(kind<>'dispatch' AND net_cents IS NOT NULL AND fee_state IS NOT NULL AND fee_cents IS NOT NULL AND gross_cents::numeric=net_cents::numeric+fee_cents::numeric
   AND((fee_state='unconfirmed' AND fee_cents=0 AND fee_confirmation IS NULL) OR(fee_state='confirmed' AND fee_confirmation IS NOT NULL AND char_length(fee_confirmation) BETWEEN 1 AND 1000 AND fee_confirmation=btrim(fee_confirmation) AND fee_confirmation!~'[[:cntrl:]]'))
   AND(fee_cents>0)=(fee_mapping_id IS NOT NULL))),
 CHECK((kind<>'same_day')=(transit_mapping_id IS NOT NULL)),
 CHECK((kind IN('dispatch','same_day'))=(outflow_evidence_id IS NOT NULL)),
 CHECK((coalesce(net_cents,0)>0)=(inflow_evidence_id IS NOT NULL)),
 CHECK((outflow_evidence_id IS NULL AND outflow_confirmation IS NULL) OR(outflow_evidence_id IS NOT NULL AND outflow_confirmation IS NOT NULL AND char_length(outflow_confirmation) BETWEEN 1 AND 1000 AND outflow_confirmation=btrim(outflow_confirmation) AND outflow_confirmation!~'[[:cntrl:]]')),
 CHECK((inflow_evidence_id IS NULL AND inflow_confirmation IS NULL) OR(inflow_evidence_id IS NOT NULL AND inflow_confirmation IS NOT NULL AND char_length(inflow_confirmation) BETWEEN 1 AND 1000 AND inflow_confirmation=btrim(inflow_confirmation) AND inflow_confirmation!~'[[:cntrl:]]')),
 FOREIGN KEY(business_id,transfer_id) REFERENCES crest.business_money_transfers(business_id,id),
 FOREIGN KEY(business_id,origin_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,destination_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,transit_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,fee_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,outflow_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,inflow_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE UNIQUE INDEX business_transfer_initial_leg ON crest.business_transfer_legs(business_id,transfer_id) WHERE kind IN('dispatch','same_day');
CREATE INDEX business_transfer_lot_history ON crest.business_transfer_legs(business_id,transfer_id,actual_on,id);
ALTER TABLE crest.financial_events ADD COLUMN business_transfer_leg_id uuid;
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,business_transfer_leg_id);
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,business_transfer_leg_id) REFERENCES crest.business_transfer_legs(business_id,id);
ALTER TABLE crest.journal_lines ADD COLUMN business_transfer_leg_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,business_transfer_leg_id) REFERENCES crest.business_transfer_legs(business_id,id);
ALTER TABLE crest.money_movements ADD COLUMN business_transfer_leg_id uuid;
ALTER TABLE crest.money_movements ADD FOREIGN KEY(business_id,business_transfer_leg_id) REFERENCES crest.business_transfer_legs(business_id,id);
-- Retain the old one-movement guarantee on every legacy event. New same-day
-- transfers permit exactly two source-owned movements, independently verified.
ALTER TABLE crest.money_movements DROP CONSTRAINT money_movements_business_id_event_id_key;
CREATE UNIQUE INDEX money_movements_legacy_event_unique ON crest.money_movements(business_id,event_id) WHERE business_transfer_leg_id IS NULL;
CREATE UNIQUE INDEX money_movements_transfer_event_account_unique ON crest.money_movements(business_id,event_id,account_id) WHERE business_transfer_leg_id IS NOT NULL;
DO $guard$ BEGIN IF (SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source') IS DISTINCT FROM '56dd539f69bcdcfe87f7587a97429aa0c4699ea7c829951da7b754506223903d' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_TRANSFER_BASELINE_REQUIRED';END IF;END $guard$;
ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((business_transfer_leg_id IS NULL AND ((((opening_cutover_id IS NULL) AND (((supplier_payable_settlement_id IS NULL) AND (((supplier_payable_id IS NULL) AND (((collection_failure_settlement_id IS NULL) AND (((collection_failure_recredit_id IS NULL) AND (((refund_transfer_adjustment_id IS NULL) AND (((((((((((((((((template = ANY (ARRAY['P01'::text, 'P02'::text])) AND (invoice_id IS NOT NULL) AND (payment_id IS NULL) AND (posted_expense_id IS NULL) AND (unapplication_id IS NULL)) OR ((template = 'P03'::text) AND (payment_id IS NOT NULL) AND (invoice_id IS NULL) AND (posted_expense_id IS NULL) AND (unapplication_id IS NULL) AND (zero_effect_reason IS NULL)) OR ((template = 'P12'::text) AND (posted_expense_id IS NOT NULL) AND (invoice_id IS NULL) AND (payment_id IS NULL) AND (unapplication_id IS NULL) AND (zero_effect_reason IS NULL)) OR ((template = 'P05'::text) AND (unapplication_id IS NOT NULL) AND (invoice_id IS NULL) AND (payment_id IS NULL) AND (posted_expense_id IS NULL) AND (zero_effect_reason IS NULL))) AND (fund_application_id IS NULL)) OR ((template = 'P04'::text) AND (fund_application_id IS NOT NULL) AND (invoice_id IS NULL) AND (payment_id IS NULL) AND (posted_expense_id IS NULL) AND (unapplication_id IS NULL) AND (zero_effect_reason IS NULL))) AND (tip_realization_id IS NULL)) OR ((template = 'P06'::text) AND (tip_realization_id IS NOT NULL) AND (fund_application_id IS NULL) AND (invoice_id IS NULL) AND (payment_id IS NULL) AND (posted_expense_id IS NULL) AND (unapplication_id IS NULL) AND (zero_effect_reason IS NULL))) AND (invoice_credit_id IS NULL)) OR ((template = 'P07'::text) AND (invoice_credit_id IS NOT NULL) AND (invoice_id IS NULL) AND (payment_id IS NULL) AND (posted_expense_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (zero_effect_reason IS NULL))) AND (service_refund_id IS NULL)) OR ((template = 'P08'::text) AND (service_refund_id IS NOT NULL) AND (invoice_id IS NULL) AND (payment_id IS NULL) AND (posted_expense_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (invoice_credit_id IS NULL) AND (zero_effect_reason IS NULL))) AND (excess_return_id IS NULL)) OR ((template = 'P09'::text) AND (excess_return_id IS NOT NULL) AND (invoice_id IS NULL) AND (payment_id IS NULL) AND (posted_expense_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (invoice_credit_id IS NULL) AND (service_refund_id IS NULL) AND (zero_effect_reason IS NULL))) AND (tip_return_id IS NULL)) OR ((template = 'P10'::text) AND (tip_return_id IS NOT NULL) AND (num_nonnulls(invoice_id, payment_id, posted_expense_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, zero_effect_reason) = 0))) AND (collection_failure_id IS NULL)) OR ((template = 'P11'::text) AND (collection_failure_id IS NOT NULL) AND (num_nonnulls(invoice_id, payment_id, posted_expense_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, zero_effect_reason) = 0)))) OR ((refund_transfer_adjustment_id IS NOT NULL) AND (num_nonnulls(invoice_id, payment_id, posted_expense_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, zero_effect_reason) = 0)) OR ((template = 'P03'::text) AND (template_version = 1) AND (payment_id IS NOT NULL) AND (tip_realization_id IS NOT NULL) AND (num_nonnulls(invoice_id, posted_expense_id, unapplication_id, fund_application_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, refund_transfer_adjustment_id, zero_effect_reason) = 0)))) OR ((collection_failure_recredit_id IS NOT NULL) AND (template = 'P11'::text) AND (template_version = 2) AND (num_nonnulls(invoice_id, payment_id, posted_expense_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, refund_transfer_adjustment_id, zero_effect_reason) = 0)))) OR ((collection_failure_settlement_id IS NOT NULL) AND (template = 'P11'::text) AND (template_version = 3) AND (num_nonnulls(invoice_id, payment_id, posted_expense_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, refund_transfer_adjustment_id, collection_failure_recredit_id, zero_effect_reason) = 0)))) OR ((supplier_payable_id IS NOT NULL) AND (template = 'P14'::text) AND (template_version = 1) AND (num_nonnulls(invoice_id, payment_id, posted_expense_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, refund_transfer_adjustment_id, collection_failure_recredit_id, collection_failure_settlement_id, zero_effect_reason) = 0)))) OR ((supplier_payable_settlement_id IS NOT NULL) AND (template = 'P15'::text) AND (template_version = 1) AND (num_nonnulls(invoice_id, payment_id, posted_expense_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, refund_transfer_adjustment_id, collection_failure_recredit_id, collection_failure_settlement_id, supplier_payable_id, zero_effect_reason) = 0)))) OR ((opening_cutover_id IS NOT NULL) AND (template = 'P27'::text) AND (template_version = 1) AND (num_nonnulls(invoice_id, payment_id, posted_expense_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, refund_transfer_adjustment_id, collection_failure_recredit_id, collection_failure_settlement_id, supplier_payable_id, supplier_payable_settlement_id) = 0))) IS TRUE)) OR(business_transfer_leg_id IS NOT NULL AND template IN('P17','P18','P19') AND template_version=1 AND zero_effect_reason IS NULL AND num_nonnulls(invoice_id,payment_id,posted_expense_id,unapplication_id,fund_application_id,tip_realization_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,refund_transfer_adjustment_id,collection_failure_recredit_id,collection_failure_settlement_id,supplier_payable_id,supplier_payable_settlement_id,opening_cutover_id)=0));
DO $guard$ BEGIN IF (SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source') IS DISTINCT FROM 'ad2b74abae05c8144df87b22baadeb1deb697bd715418f0089b206ec537b7ff2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_TRANSFER_BASELINE_REQUIRED';END IF;END $guard$;
ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((business_transfer_leg_id IS NULL AND ((((opening_component_id IS NULL) AND (((supplier_payable_settlement_id IS NULL) AND (((supplier_payable_id IS NULL) AND (((num_nonnulls(collection_failure_settlement_id, collection_failure_settlement_component_id) = 0) AND (((collection_failure_recredit_id IS NULL) AND (((refund_transfer_adjustment_id IS NULL) AND (((((((((((((((((purpose = ANY (ARRAY['ar'::text, 'discount'::text, 'service_revenue'::text, 'tax_payable'::text])) AND (invoice_item_id IS NOT NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL) AND ((purpose = 'ar'::text) = (receivable_id IS NOT NULL)) AND ((purpose = 'tax_payable'::text) = (fixed_mapping_id IS NULL))) OR ((purpose = 'receipt_money'::text) AND (money_movement_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (allocation_event_id IS NULL) AND (fixed_mapping_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL)) OR ((purpose = 'receipt_ar'::text) AND (allocation_event_id IS NOT NULL) AND (receivable_id IS NOT NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (invoice_item_id IS NULL) AND (money_movement_id IS NULL) AND (fixed_mapping_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL)) OR ((purpose = 'expense_cost'::text) AND (fixed_mapping_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL)) OR ((purpose = 'expense_money'::text) AND (money_movement_id IS NOT NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (allocation_event_id IS NULL) AND (fixed_mapping_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL)) OR ((purpose = 'unapply_ar'::text) AND (unapplication_id IS NOT NULL) AND (receivable_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (invoice_item_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (fixed_mapping_id IS NULL) AND (fund_lot_id IS NULL)) OR ((purpose = 'unapply_funds'::text) AND (unapplication_id IS NOT NULL) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL))) AND (fund_application_id IS NULL)) OR ((purpose = 'apply_funds'::text) AND (fund_application_id IS NOT NULL) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL)) OR ((purpose = 'apply_ar'::text) AND (fund_application_id IS NOT NULL) AND (receivable_id IS NOT NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (invoice_item_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (fixed_mapping_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL))) AND (tip_realization_id IS NULL)) OR ((purpose = 'tip_funds'::text) AND (tip_realization_id IS NOT NULL) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (tax_payable_movement_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL)) OR ((purpose = 'tip_revenue'::text) AND (tip_realization_id IS NOT NULL) AND (fund_lot_id IS NULL) AND (fixed_mapping_id IS NOT NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (tax_payable_movement_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL)) OR ((purpose = 'tip_tax'::text) AND (tip_realization_id IS NOT NULL) AND (fund_lot_id IS NULL) AND (fixed_mapping_id IS NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (tax_payable_movement_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL))) AND (invoice_credit_id IS NULL)) OR ((purpose = ANY (ARRAY['credit_returns'::text, 'credit_discount'::text])) AND (invoice_credit_id IS NOT NULL) AND (receivable_id IS NULL) AND (fixed_mapping_id IS NOT NULL) AND ((purpose = 'credit_returns'::text) = (debit_cents > 0)) AND ((purpose = 'credit_discount'::text) = (credit_cents > 0)) AND (invoice_item_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (tax_payable_movement_id IS NULL)) OR ((purpose = 'credit_ar'::text) AND (invoice_credit_id IS NOT NULL) AND (receivable_id IS NOT NULL) AND (fixed_mapping_id IS NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (invoice_item_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (tax_payable_movement_id IS NULL)) OR ((purpose = 'credit_tax'::text) AND (invoice_credit_id IS NOT NULL) AND (receivable_id IS NULL) AND (fixed_mapping_id IS NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (invoice_item_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_lot_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (tax_payable_movement_id IS NULL))) AND (service_refund_id IS NULL)) OR ((purpose = 'refund_funds'::text) AND (service_refund_id IS NOT NULL) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (money_movement_id IS NULL) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (invoice_credit_id IS NULL) AND (tax_payable_movement_id IS NULL)) OR ((purpose = 'refund_money'::text) AND (service_refund_id IS NOT NULL) AND (fund_lot_id IS NULL) AND (fixed_mapping_id IS NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (money_movement_id IS NOT NULL) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (invoice_credit_id IS NULL) AND (tax_payable_movement_id IS NULL)) OR ((purpose = 'receipt_funds'::text) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (money_movement_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (invoice_credit_id IS NULL) AND (service_refund_id IS NULL) AND (tax_payable_movement_id IS NULL))) AND (excess_return_id IS NULL)) OR ((purpose = 'excess_return_funds'::text) AND (excess_return_id IS NOT NULL) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (money_movement_id IS NULL) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (invoice_credit_id IS NULL) AND (service_refund_id IS NULL) AND (tax_payable_movement_id IS NULL)) OR ((purpose = 'excess_return_money'::text) AND (excess_return_id IS NOT NULL) AND (fund_lot_id IS NULL) AND (fixed_mapping_id IS NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (money_movement_id IS NOT NULL) AND (invoice_item_id IS NULL) AND (receivable_id IS NULL) AND (allocation_event_id IS NULL) AND (unapplication_id IS NULL) AND (fund_application_id IS NULL) AND (tip_realization_id IS NULL) AND (invoice_credit_id IS NULL) AND (service_refund_id IS NULL) AND (tax_payable_movement_id IS NULL))) AND (tip_return_id IS NULL)) OR ((tip_return_id IS NOT NULL) AND (num_nonnulls(invoice_item_id, receivable_id, allocation_event_id, unapplication_id, fund_lot_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tax_payable_movement_id) = 0) AND (((purpose = 'tip_return_revenue'::text) AND (debit_cents > 0) AND (credit_cents = 0) AND (fixed_mapping_id IS NOT NULL) AND (money_movement_id IS NULL)) OR ((purpose = 'tip_return_tax'::text) AND (debit_cents > 0) AND (credit_cents = 0) AND (fixed_mapping_id IS NULL) AND (money_movement_id IS NULL)) OR ((purpose = 'tip_return_money'::text) AND (debit_cents = 0) AND (credit_cents > 0) AND (fixed_mapping_id IS NULL) AND (money_movement_id IS NOT NULL))))) AND (collection_failure_id IS NULL) AND (collection_failure_component_id IS NULL)) OR ((collection_failure_id IS NOT NULL) AND (num_nonnulls(invoice_item_id, allocation_event_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, tax_payable_movement_id) = 0) AND (((purpose = 'collection_failure_money'::text) AND (credit_cents > 0) AND (debit_cents = 0) AND (collection_failure_component_id IS NULL) AND (num_nonnulls(receivable_id, fund_lot_id, fixed_mapping_id) = 0)) OR ((collection_failure_component_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0) AND (money_movement_id IS NULL) AND (((purpose = 'collection_failure_ar'::text) AND (receivable_id IS NOT NULL) AND (fund_lot_id IS NULL) AND (fixed_mapping_id IS NULL)) OR ((purpose = 'collection_failure_funds'::text) AND (receivable_id IS NULL) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL)) OR ((purpose = 'collection_failure_tip_revenue'::text) AND (receivable_id IS NULL) AND (fund_lot_id IS NULL) AND (fixed_mapping_id IS NOT NULL)) OR ((purpose = 'collection_failure_tip_tax'::text) AND (num_nonnulls(receivable_id, fund_lot_id, fixed_mapping_id) = 0)))))))) OR ((refund_transfer_adjustment_id IS NOT NULL) AND (num_nonnulls(invoice_item_id, receivable_id, tax_payable_movement_id, allocation_event_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, collection_failure_component_id) = 0) AND (((purpose = 'refund_transfer_money'::text) AND (money_movement_id IS NOT NULL) AND (num_nonnulls(fixed_mapping_id, fund_lot_id) = 0)) OR ((purpose = 'refund_transfer_funds'::text) AND (money_movement_id IS NULL) AND (fixed_mapping_id IS NOT NULL) AND (fund_lot_id IS NOT NULL)) OR ((purpose = 'refund_transfer_fee'::text) AND (money_movement_id IS NULL) AND (fixed_mapping_id IS NOT NULL) AND (fund_lot_id IS NULL) AND (debit_cents > 0) AND (credit_cents = 0)))))) OR ((collection_failure_recredit_id IS NOT NULL) AND (num_nonnulls(invoice_item_id, receivable_id, tax_payable_movement_id, allocation_event_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, collection_failure_component_id, refund_transfer_adjustment_id) = 0) AND (((purpose = 'collection_recredit_money'::text) AND (fund_lot_id IS NULL) AND (fixed_mapping_id IS NULL) AND (money_movement_id IS NOT NULL) AND (debit_cents > 0) AND (credit_cents = 0)) OR ((purpose = 'collection_recredit_funds'::text) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL) AND (money_movement_id IS NULL) AND (debit_cents = 0) AND (credit_cents > 0)))))) OR ((collection_failure_settlement_id IS NOT NULL) AND (num_nonnulls(invoice_item_id, tax_payable_movement_id, allocation_event_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, collection_failure_component_id, refund_transfer_adjustment_id, collection_failure_recredit_id) = 0) AND (((purpose = 'collection_settlement_money'::text) AND (collection_failure_settlement_component_id IS NULL) AND (money_movement_id IS NOT NULL) AND (num_nonnulls(receivable_id, fund_lot_id, fixed_mapping_id) = 0) AND (debit_cents > 0) AND (credit_cents = 0)) OR ((collection_failure_settlement_component_id IS NOT NULL) AND (money_movement_id IS NULL) AND (debit_cents = 0) AND (credit_cents > 0) AND (((purpose = 'collection_settlement_ar'::text) AND (receivable_id IS NOT NULL) AND (fund_lot_id IS NULL) AND (fixed_mapping_id IS NULL)) OR ((purpose = 'collection_settlement_funds'::text) AND (receivable_id IS NULL) AND (fund_lot_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL)) OR ((purpose = 'collection_settlement_tip_revenue'::text) AND (num_nonnulls(receivable_id, fund_lot_id) = 0) AND (fixed_mapping_id IS NOT NULL)) OR ((purpose = 'collection_settlement_tip_tax'::text) AND (num_nonnulls(receivable_id, fund_lot_id, fixed_mapping_id) = 0)))))))) OR ((supplier_payable_id IS NOT NULL) AND (fixed_mapping_id IS NOT NULL) AND (num_nonnulls(invoice_item_id, receivable_id, tax_payable_movement_id, money_movement_id, allocation_event_id, unapplication_id, fund_lot_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, collection_failure_component_id, refund_transfer_adjustment_id, collection_failure_recredit_id, collection_failure_settlement_id, collection_failure_settlement_component_id) = 0) AND (((purpose = 'supplier_bill_cost'::text) AND (debit_cents > 0) AND (credit_cents = 0)) OR ((purpose = 'supplier_bill_payable'::text) AND (debit_cents = 0) AND (credit_cents > 0)))))) OR ((supplier_payable_settlement_id IS NOT NULL) AND (num_nonnulls(invoice_item_id, receivable_id, tax_payable_movement_id, allocation_event_id, unapplication_id, fund_lot_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, collection_failure_component_id, refund_transfer_adjustment_id, collection_failure_recredit_id, collection_failure_settlement_id, collection_failure_settlement_component_id, supplier_payable_id) = 0) AND (((purpose = 'supplier_settlement_payable'::text) AND (fixed_mapping_id IS NOT NULL) AND (money_movement_id IS NULL) AND (debit_cents > 0) AND (credit_cents = 0)) OR ((purpose = 'supplier_settlement_money'::text) AND (money_movement_id IS NOT NULL) AND (fixed_mapping_id IS NULL) AND (debit_cents = 0) AND (credit_cents > 0)))))) OR ((opening_component_id IS NOT NULL) AND (purpose ~~ 'opening_%'::text) AND (num_nonnulls(invoice_item_id, tax_payable_movement_id, money_movement_id, allocation_event_id, unapplication_id, fund_application_id, tip_realization_id, invoice_credit_id, service_refund_id, excess_return_id, tip_return_id, collection_failure_id, collection_failure_component_id, refund_transfer_adjustment_id, collection_failure_recredit_id, collection_failure_settlement_id, collection_failure_settlement_component_id, supplier_payable_settlement_id) = 0))) IS TRUE)) OR(business_transfer_leg_id IS NOT NULL AND num_nonnulls(invoice_item_id,receivable_id,tax_payable_movement_id,allocation_event_id,unapplication_id,fund_lot_id,fund_application_id,tip_realization_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id,refund_transfer_adjustment_id,collection_failure_recredit_id,collection_failure_settlement_id,collection_failure_settlement_component_id,supplier_payable_id,supplier_payable_settlement_id,opening_component_id)=0 AND ((purpose IN('transfer_origin_money','transfer_destination_money') AND money_movement_id IS NOT NULL AND fixed_mapping_id IS NULL) OR(purpose IN('transfer_transit','transfer_fee') AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL))));
DO $tables$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['business_money_transfers','business_transfer_legs'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',source);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',source);
  EXECUTE format('REVOKE ALL ON crest.%I FROM PUBLIC',source);
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',source);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',source);
  EXECUTE format('CREATE POLICY transfer_scoped_read ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',source);
  EXECUTE format('CREATE POLICY transfer_integrity_read ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',source);
  EXECUTE format('CREATE TRIGGER retained_update BEFORE UPDATE ON crest.%I FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal()',source);
  EXECUTE format('CREATE TRIGGER retained_delete BEFORE DELETE ON crest.%I FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal()',source);
  EXECUTE format('CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',source);
 END LOOP;
 FOREACH source IN ARRAY ARRAY['business_money_transfers','business_transfer_legs','external_money_evidence','money_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
  EXECUTE format('CREATE POLICY business_transfer_insert ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.business_transfer.record'' AND o.state=''pending''))',source);
 END LOOP;
END $tables$;
CREATE POLICY business_transfer_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.business_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY business_transfer_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.business_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY business_transfer_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.business_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.business_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY business_transfer_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.business_transfer.record');
CREATE POLICY business_transfer_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='business_transfer_legs');
CREATE POLICY business_transfer_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='business_transfer_legs' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;


RESET ROLE;
-- Held ordinary P17/P18/P19 posting. Not a production activation grant.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_transfer_mapping(business uuid,purpose text,on_date date)
RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT m.id FROM(SELECT v.* FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose=$2
  AND v.effective_from<=on_date ORDER BY v.effective_from DESC LIMIT 1)m
 JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id)
 WHERE $2 IN('transfer_transit','fee') AND crest_private.fixed_finance_mapping_matches($2,a)
 AND(SELECT v.active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1);
$mapping$;
CREATE FUNCTION crest_private.business_transfer_receipt(leg crest.business_transfer_legs)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',leg.business_id,'transferId',leg.transfer_id,'legId',leg.id,
  'operationId',leg.operation_id,'kind',leg.kind,'actualOn',leg.actual_on,'grossCents',leg.gross_cents::text,
  'netCents',leg.net_cents::text,'feeState',leg.fee_state,'feeCents',leg.fee_cents::text,
  'eventId',e.id,'remainingTransitCents',CASE WHEN initial.kind='same_day' THEN '0' ELSE
   (t.gross_cents::numeric-coalesce((SELECT sum(l.gross_cents::numeric) FROM crest.business_transfer_legs l
    JOIN crest.financial_events le ON(le.business_id,le.business_transfer_leg_id)=(l.business_id,l.id)
    JOIN crest.atomic_finance_groups lg ON(lg.business_id,lg.id)=(le.business_id,le.group_id)
    WHERE(l.business_id,l.transfer_id)=(leg.business_id,leg.transfer_id) AND l.kind IN('arrival','return') AND lg.commit_sequence<=g.commit_sequence),0))::text END)
 FROM crest.business_money_transfers t
 JOIN crest.business_transfer_legs initial ON(initial.business_id,initial.transfer_id)=(t.business_id,t.id) AND initial.kind IN('dispatch','same_day')
 JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(leg.business_id,leg.id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE(t.business_id,t.id)=(leg.business_id,leg.transfer_id);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.business_transfer_mapping(uuid,text,date),crest_private.business_transfer_receipt(crest.business_transfer_legs) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_transfer_mapping(uuid,text,date),crest_private.business_transfer_receipt(crest.business_transfer_legs) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_business_transfer(business uuid,event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events;l crest.business_transfer_legs;t crest.business_money_transfers;initial crest.business_transfer_legs;
 origin crest.money_channel_versions;destination crest.money_channel_versions;
 transit crest.account_mapping_versions;fee crest.account_mapping_versions;journal uuid;expected_receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT l FROM crest.business_transfer_legs WHERE(business_id,id)=(business,e.business_transfer_leg_id);
 SELECT * INTO STRICT t FROM crest.business_money_transfers WHERE(business_id,id)=(business,l.transfer_id);
 SELECT * INTO initial FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,t.id) AND kind IN('dispatch','same_day');
 SELECT * INTO origin FROM crest.money_channel_versions WHERE(business_id,id)=(business,l.origin_version_id);
 SELECT * INTO destination FROM crest.money_channel_versions WHERE(business_id,id)=(business,l.destination_version_id);
 SELECT * INTO transit FROM crest.account_mapping_versions WHERE(business_id,id)=(business,l.transit_mapping_id);
 SELECT * INTO fee FROM crest.account_mapping_versions WHERE(business_id,id)=(business,l.fee_mapping_id);
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 expected_receipt:=crest_private.business_transfer_receipt(l);
 IF initial.id IS NULL OR(initial.gross_cents,initial.operation_id,initial.created_by) IS DISTINCT FROM(t.gross_cents,t.operation_id,t.created_by)
  OR(initial.kind='same_day' AND l.id<>initial.id) OR l.actual_on<initial.actual_on
  OR(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM
   (CASE l.kind WHEN 'dispatch' THEN 'P17' WHEN 'same_day' THEN 'P19' ELSE 'P18' END,1,1,l.actual_on)
  OR e.posted_at<l.created_at OR l.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR(origin.channel_id,destination.channel_id,origin.account_id,destination.account_id) IS DISTINCT FROM
   (t.origin_channel_id,t.destination_channel_id,t.origin_account_id,t.destination_account_id)
  OR l.origin_version_id IS DISTINCT FROM(CASE WHEN l.kind='arrival' THEN initial.origin_version_id ELSE crest_private.direct_receipt_channel(business,t.origin_channel_id,l.actual_on,e.time_zone) END)
  OR l.destination_version_id IS DISTINCT FROM(CASE WHEN l.kind='return' THEN initial.destination_version_id ELSE crest_private.direct_receipt_channel(business,t.destination_channel_id,l.actual_on,e.time_zone) END)
  OR(l.kind<>'same_day' AND(l.transit_mapping_id IS DISTINCT FROM crest_private.business_transfer_mapping(business,'transfer_transit',l.actual_on)
    OR transit.account_id IS DISTINCT FROM(SELECT m.account_id FROM crest.account_mapping_versions m WHERE(m.business_id,m.id)=(business,initial.transit_mapping_id))))
  OR(l.fee_cents>0 AND l.fee_mapping_id IS DISTINCT FROM crest_private.business_transfer_mapping(business,'fee',l.actual_on))
  OR transit.account_id IN(t.origin_account_id,t.destination_account_id) OR fee.account_id IN(t.origin_account_id,t.destination_account_id,transit.account_id)
  OR (SELECT count(*) FROM crest.business_transfer_legs s WHERE(s.business_id,s.transfer_id)=(business,t.id))>10000
  OR (SELECT coalesce(sum(s.gross_cents::numeric),0) FROM crest.business_transfer_legs s WHERE(s.business_id,s.transfer_id)=(business,t.id) AND s.kind IN('arrival','return'))>t.gross_cents
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest_private.operations o ON(o.business_id,o.operation_id,o.actor_id)=(g.business_id,g.operation_id,g.created_by)
   JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
   JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
   WHERE(g.business_id,g.id,g.operation_id,g.created_by)=(business,e.group_id,l.operation_id,l.created_by)
    AND o.command_type='finance.business_transfer.record' AND o.state='committed' AND o.recovery_epoch=g.recovery_epoch
    AND o.result=expected_receipt AND expected_receipt IS NOT NULL
    AND a.entity_kind='business_transfer_legs' AND a.entity_id=l.id AND a.entity_version=1 AND a.action='record' AND a.reason=l.reason
    AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected_receipt)
    AND e.time_zone=p.time_zone AND l.actual_on BETWEEN p.starts_on AND p.through_on
    AND e.period_generation=coalesce((SELECT max(k.generation) FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id)),0)
    AND e.period_generation%2=0)
  OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_SOURCE_REQUIRED';END IF;
 -- Check the complete movement set in both directions, including source ownership.
 IF EXISTS(WITH expected(account_id,evidence_id,signed_cents) AS(
  SELECT t.origin_account_id,l.outflow_evidence_id,-l.gross_cents WHERE l.kind IN('dispatch','same_day')
  UNION ALL SELECT CASE WHEN l.kind='return' THEN t.origin_account_id ELSE t.destination_account_id END,l.inflow_evidence_id,l.net_cents WHERE l.net_cents>0
 ),actual AS(SELECT account_id,evidence_id,signed_cents FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR EXISTS(SELECT FROM crest.money_movements m LEFT JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(m.business_id,m.evidence_id)
  WHERE(m.business_id,m.event_id)=(business,event) AND(m.business_transfer_leg_id IS DISTINCT FROM l.id OR x.id IS NULL
   OR(x.external_account_id,x.signed_cents,x.confirmed_on,x.provider_namespace) IS DISTINCT FROM
    (m.account_id,m.signed_cents,l.actual_on,CASE WHEN m.signed_cents<0 OR l.kind='return' THEN origin.provider_namespace ELSE destination.provider_namespace END)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_MONEY_REQUIRED';END IF;
 -- No caller-supplied journal. Exact source-derived nonzero rows only.
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,business_transfer_leg_id) AS(
  SELECT t.origin_account_id,'transfer_origin_money'::text,0::bigint,l.gross_cents,NULL::uuid,m.id,l.id FROM crest.money_movements m
   WHERE(m.business_id,m.event_id)=(business,event) AND m.signed_cents<0
  UNION ALL SELECT m.account_id,CASE WHEN l.kind='return' THEN 'transfer_origin_money' ELSE 'transfer_destination_money' END,l.net_cents,0,NULL,m.id,l.id FROM crest.money_movements m WHERE(m.business_id,m.event_id)=(business,event) AND m.signed_cents>0
  UNION ALL SELECT transit.account_id,'transfer_transit',CASE WHEN l.kind='dispatch' THEN l.gross_cents ELSE 0 END,CASE WHEN l.kind='dispatch' THEN 0 ELSE l.gross_cents END,l.transit_mapping_id,NULL,l.id WHERE l.kind<>'same_day'
  UNION ALL SELECT fee.account_id,'transfer_fee',l.fee_cents,0,l.fee_mapping_id,NULL,l.id WHERE l.fee_cents>0
 ),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,business_transfer_leg_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_JOURNAL_REQUIRED';END IF;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_business_transfer(uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
-- Source insertion must finish with its own posting; FK existence is insufficient.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.verify_business_transfer_rows()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $rows$
DECLARE leg_id uuid;event_id uuid;
BEGIN
 IF TG_TABLE_NAME='business_money_transfers' THEN
  SELECT id INTO leg_id FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(NEW.business_id,NEW.id) AND kind IN('dispatch','same_day');
 ELSE leg_id:=NEW.id;END IF;
 SELECT id INTO event_id FROM crest.financial_events WHERE(business_id,business_transfer_leg_id)=(NEW.business_id,leg_id);
 IF event_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_POSTING_REQUIRED';END IF;
 PERFORM crest_private.verify_business_transfer(NEW.business_id,event_id);RETURN NULL;
END $rows$;
REVOKE ALL ON FUNCTION crest_private.verify_business_transfer_rows() FROM PUBLIC;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.verify_business_transfer_rows() OWNER TO crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_business_transfer_rows() TO crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER business_transfer_posting AFTER INSERT ON crest.business_money_transfers DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_business_transfer_rows();
CREATE CONSTRAINT TRIGGER business_transfer_posting AFTER INSERT ON crest.business_transfer_legs DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_business_transfer_rows();
RESET ROLE;


RESET ROLE;
-- Held authenticated transfer posting. Ordinary financial authority is mandatory.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_transfer_text(value jsonb,max_length integer)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $text$
 SELECT coalesce(jsonb_typeof(value)='string' AND char_length(value#>>'{}') BETWEEN 1 AND max_length
 AND value#>>'{}'=btrim(value#>>'{}') AND value#>>'{}'!~'[[:cntrl:]]',false);
$text$;
CREATE FUNCTION crest_private.business_transfer_identity_valid(value jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $identity$
 SELECT coalesce(jsonb_typeof(value)='object' AND value ?& ARRAY['namespace','id','rawReference','confirmation']
 AND(value-ARRAY['namespace','id','rawReference','confirmation'])='{}'::jsonb
 AND jsonb_typeof(value->'namespace')='string' AND(value->>'namespace')~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
 AND crest_private.business_transfer_text(value->'id',200) AND crest_private.business_transfer_text(value->'rawReference',1000)
 AND crest_private.business_transfer_text(value->'confirmation',1000),false);
$identity$;
REVOKE ALL ON FUNCTION crest_private.business_transfer_text(jsonb,integer),crest_private.business_transfer_identity_valid(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_transfer_text(jsonb,integer),crest_private.business_transfer_identity_valid(jsonb) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_business_transfer(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE auth jsonb;digest text;claimed uuid;saved crest_private.operations;key text;
 transfer uuid;leg uuid;kind text;on_date date;gross bigint;net bigint;fee bigint;
 origin crest.money_channel_versions;destination crest.money_channel_versions;initial crest.business_transfer_legs;t crest.business_money_transfers;
 period record;transit crest.account_mapping_versions;fee_mapping crest.account_mapping_versions;
 remaining numeric;outflow uuid;inflow uuid;group_id uuid;event_id uuid;journal uuid;movement uuid;receipt jsonb;retained crest.business_transfer_legs;
BEGIN
 IF body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>16000 OR operation IS NULL
 OR NOT(body ?& ARRAY['transferId','legId','kind','actualOn','originChannelId','destinationChannelId','originVersion','destinationVersion','grossCents','netCents','feeState','feeCents','feeConfirmation','feeExpectationCents','expectedRemainingCents','outflowEvidence','inflowEvidence','settlementEvidence','reason'])
 OR(body-ARRAY['transferId','legId','kind','actualOn','originChannelId','destinationChannelId','originVersion','destinationVersion','grossCents','netCents','feeState','feeCents','feeConfirmation','feeExpectationCents','expectedRemainingCents','outflowEvidence','inflowEvidence','settlementEvidence','reason'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'reason',1000)
 OR jsonb_typeof(body->'settlementEvidence') IS DISTINCT FROM 'object'
 OR NOT(body->'settlementEvidence' ?& ARRAY['reference','sha256']) OR((body->'settlementEvidence')-ARRAY['reference','sha256'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'settlementEvidence'->'reference',200)
 OR jsonb_typeof(body->'settlementEvidence'->'sha256') IS DISTINCT FROM 'string' OR(body->'settlementEvidence'->>'sha256')!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 FOREACH key IN ARRAY ARRAY['transferId','legId','originChannelId','destinationChannelId'] LOOP
  IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 END LOOP;
 FOREACH key IN ARRAY ARRAY['originVersion','destinationVersion','grossCents','netCents','feeCents','feeExpectationCents','expectedRemainingCents'] LOOP
  IF body->key<>'null'::jsonb AND(jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^(0|[1-9][0-9]{0,18})$') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
  IF body->key<>'null'::jsonb AND(body->>key)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 END LOOP;
 kind:=body->>'kind';transfer:=(body->>'transferId')::uuid;leg:=(body->>'legId')::uuid;
 IF kind IS NULL OR kind NOT IN('dispatch','arrival','return','same_day') OR jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string'
 OR(body->>'actualOn')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 on_date:=(body->>'actualOn')::date;gross:=(body->>'grossCents')::bigint;net:=(body->>'netCents')::bigint;fee:=(body->>'feeCents')::bigint;
 IF on_date<DATE '1900-01-01' OR gross IS NULL OR gross<=0 OR coalesce((body->>'originVersion')::bigint,0)<1 OR coalesce((body->>'destinationVersion')::bigint,0)<1
 OR(kind='dispatch' AND(net IS NOT NULL OR fee IS NOT NULL OR body->'feeState'<>'null'::jsonb OR body->'feeConfirmation'<>'null'::jsonb OR body->'inflowEvidence'<>'null'::jsonb))
 OR(kind<>'dispatch' AND(net IS NULL OR fee IS NULL OR gross::numeric<>net::numeric+fee::numeric OR body->'feeExpectationCents'<>'null'::jsonb
  OR(body->>'feeState') IS NULL OR(body->>'feeState') NOT IN('confirmed','unconfirmed')
  OR(body->>'feeState'='unconfirmed' AND(fee<>0 OR body->'feeConfirmation'<>'null'::jsonb))
  OR(body->>'feeState'='confirmed' AND NOT coalesce(crest_private.business_transfer_text(body->'feeConfirmation',1000),false))))
 OR(kind IN('dispatch','same_day') AND body->'expectedRemainingCents'<>'null'::jsonb)
 OR(kind IN('arrival','return') AND(body->>'expectedRemainingCents') IS NULL)
 OR(kind IN('dispatch','same_day') AND NOT crest_private.business_transfer_identity_valid(body->'outflowEvidence'))
 OR(kind IN('arrival','return') AND body->'outflowEvidence'<>'null'::jsonb)
 OR(coalesce(net,0)>0 AND NOT crest_private.business_transfer_identity_valid(body->'inflowEvidence'))
 OR(coalesce(net,0)=0 AND body->'inflowEvidence'<>'null'::jsonb)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.business_transfer.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.business_transfer.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.business_transfer.record' AND o.state='committed';
  IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 SELECT * INTO t FROM crest.business_money_transfers WHERE(business_id,id)=(business,transfer);
 IF kind IN('arrival','return') THEN
  IF t.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_LOT_REQUIRED';END IF;
  SELECT * INTO initial FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND business_transfer_legs.kind='dispatch';
  SELECT t.gross_cents::numeric-coalesce(sum(l.gross_cents::numeric),0) INTO remaining FROM crest.business_transfer_legs l WHERE(l.business_id,l.transfer_id)=(business,transfer) AND l.kind IN('arrival','return');
  IF initial.id IS NULL OR on_date<initial.actual_on OR remaining::text IS DISTINCT FROM body->>'expectedRemainingCents' OR gross>remaining THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='BUSINESS_TRANSFER_LOT_CONFLICT';END IF;
  IF(SELECT count(*) FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer))>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;
 ELSIF t.id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='BUSINESS_TRANSFER_ALREADY_RECORDED';END IF;
 SELECT * INTO origin FROM crest.money_channel_versions WHERE business_id=business AND id=CASE WHEN body->>'kind'='arrival' THEN initial.origin_version_id ELSE crest_private.direct_receipt_channel(business,(body->>'originChannelId')::uuid,on_date,auth->>'timezone') END;
 SELECT * INTO destination FROM crest.money_channel_versions WHERE business_id=business AND id=CASE WHEN body->>'kind'='return' THEN initial.destination_version_id ELSE crest_private.direct_receipt_channel(business,(body->>'destinationChannelId')::uuid,on_date,auth->>'timezone') END;
 IF origin.id IS NULL OR destination.id IS NULL OR origin.version IS DISTINCT FROM(body->>'originVersion')::bigint OR destination.version IS DISTINCT FROM(body->>'destinationVersion')::bigint
 OR origin.account_id=destination.account_id OR origin.channel_id=destination.channel_id
 OR(t.id IS NOT NULL AND(origin.channel_id,destination.channel_id,origin.account_id,destination.account_id) IS DISTINCT FROM(t.origin_channel_id,t.destination_channel_id,t.origin_account_id,t.destination_account_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_CHANNEL_REVIEW_REQUIRED';END IF;
 IF kind<>'same_day' THEN
  SELECT * INTO transit FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'transfer_transit',on_date);
  IF transit.id IS NULL OR transit.account_id IN(origin.account_id,destination.account_id)
  OR(initial.id IS NOT NULL AND transit.account_id IS DISTINCT FROM(SELECT account_id FROM crest.account_mapping_versions WHERE(business_id,id)=(business,initial.transit_mapping_id))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_MAPPING_REQUIRED';END IF;
 END IF;
 IF fee>0 THEN
  SELECT * INTO fee_mapping FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'fee',on_date);
  IF fee_mapping.id IS NULL OR fee_mapping.account_id IN(origin.account_id,destination.account_id,transit.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_MAPPING_REQUIRED';END IF;
 END IF;
 IF t.id IS NULL THEN
  INSERT INTO crest.business_money_transfers(id,business_id,origin_channel_id,destination_channel_id,origin_account_id,destination_account_id,gross_cents,fee_expectation_cents,operation_id,created_by)
  VALUES(transfer,business,origin.channel_id,destination.channel_id,origin.account_id,destination.account_id,gross,(body->>'feeExpectationCents')::bigint,operation,actor);
 END IF;
 IF kind IN('dispatch','same_day') THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
  VALUES(business,origin.provider_namespace,origin.account_id,body->'outflowEvidence'->>'namespace',body->'outflowEvidence'->>'id',body->'outflowEvidence'->>'rawReference','exact_case_v1',on_date,-gross,'USD') RETURNING id INTO outflow;
 END IF;
 IF net>0 THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
  VALUES(business,CASE WHEN kind='return' THEN origin.provider_namespace ELSE destination.provider_namespace END,CASE WHEN kind='return' THEN origin.account_id ELSE destination.account_id END,body->'inflowEvidence'->>'namespace',body->'inflowEvidence'->>'id',body->'inflowEvidence'->>'rawReference','exact_case_v1',on_date,net,'USD') RETURNING id INTO inflow;
 END IF;
 INSERT INTO crest.business_transfer_legs(id,business_id,transfer_id,kind,actual_on,gross_cents,net_cents,fee_state,fee_cents,fee_confirmation,origin_version_id,destination_version_id,transit_mapping_id,fee_mapping_id,outflow_evidence_id,inflow_evidence_id,outflow_confirmation,inflow_confirmation,settlement_reference,settlement_sha256,reason,operation_id,created_by)
 VALUES(leg,business,transfer,kind,on_date,gross,net,body->>'feeState',fee,body->>'feeConfirmation',origin.id,destination.id,transit.id,fee_mapping.id,outflow,inflow,body->'outflowEvidence'->>'confirmation',body->'inflowEvidence'->>'confirmation',body->'settlementEvidence'->>'reference',body->'settlementEvidence'->>'sha256',body->>'reason',operation,actor) RETURNING * INTO retained;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,business_transfer_leg_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(business,group_id,1,leg,period.period_id,period.generation,on_date,auth->>'timezone',CASE kind WHEN 'dispatch' THEN 'P17' WHEN 'same_day' THEN 'P19' ELSE 'P18' END,1) RETURNING id INTO event_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event_id,1) RETURNING id INTO journal;
 IF outflow IS NOT NULL THEN
  INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents,business_transfer_leg_id) VALUES(business,event_id,origin.account_id,outflow,-gross,leg) RETURNING id INTO movement;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,business_transfer_leg_id) VALUES(business,journal,origin.account_id,'transfer_origin_money',0,gross,movement,leg);
 END IF;
 IF inflow IS NOT NULL THEN
  INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents,business_transfer_leg_id) VALUES(business,event_id,CASE WHEN kind='return' THEN origin.account_id ELSE destination.account_id END,inflow,net,leg) RETURNING id INTO movement;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,business_transfer_leg_id) VALUES(business,journal,CASE WHEN kind='return' THEN origin.account_id ELSE destination.account_id END,CASE WHEN kind='return' THEN 'transfer_origin_money' ELSE 'transfer_destination_money' END,net,0,movement,leg);
 END IF;
 IF kind<>'same_day' THEN
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,business_transfer_leg_id) VALUES(business,journal,transit.account_id,'transfer_transit',CASE WHEN kind='dispatch' THEN gross ELSE 0 END,CASE WHEN kind='dispatch' THEN 0 ELSE gross END,transit.id,leg);
 END IF;
 IF fee>0 THEN
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,business_transfer_leg_id) VALUES(business,journal,fee_mapping.account_id,'transfer_fee',fee,0,fee_mapping.id,leg);
 END IF;
 receipt:=crest_private.business_transfer_receipt(retained);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(business,operation,actor,actor,'business_transfer_legs',leg,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_business_transfer(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Exact registered146 dispatcher extension; preserve all legacy branches.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'505ed7a5e9c073533aead84de5041fd44e214ac3041f33234e93fff23719aac6' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_TRANSFER_DISPATCH_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,' -- BEGIN OPENING DISPATCH',E' IF saved.business_transfer_leg_id IS NOT NULL THEN\n  PERFORM crest_private.verify_business_transfer(saved.business_id,saved.id);RETURN;\n END IF;\n -- BEGIN OPENING DISPATCH');
END $dispatch$;
CREATE FUNCTION crest_private.require_business_transfer_row_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $owner$
DECLARE expected uuid;BEGIN
 IF TG_TABLE_NAME='money_movements' THEN
  SELECT business_transfer_leg_id INTO expected FROM crest.financial_events WHERE(business_id,id)=(NEW.business_id,NEW.event_id);
 ELSE
  SELECT e.business_transfer_leg_id INTO expected FROM crest.journal_entries j JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);
 END IF;
 IF NEW.business_transfer_leg_id IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_ROW_OWNER_REQUIRED';END IF;
 RETURN NEW;
END $owner$;
REVOKE ALL ON FUNCTION crest_private.require_business_transfer_row_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.require_business_transfer_row_owner() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER business_transfer_row_owner BEFORE INSERT ON crest.money_movements FOR EACH ROW EXECUTE FUNCTION crest_private.require_business_transfer_row_owner();
CREATE TRIGGER business_transfer_row_owner BEFORE INSERT ON crest.journal_lines FOR EACH ROW EXECUTE FUNCTION crest_private.require_business_transfer_row_owner();
RESET ROLE;


RESET ROLE;
-- Held authenticated original-outcome lookup and immutable transfer history.
-- An absent original is not authorization to retry under another operation.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_business_transfer_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,transfer uuid,leg uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;l crest.business_transfer_legs;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR transfer IS NULL OR leg IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF saved.command_type<>'finance.business_transfer.record' OR saved.recovery_epoch<>original_epoch THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSE
  SELECT * INTO l FROM crest.business_transfer_legs WHERE(business_id,id,transfer_id,operation_id,created_by)=(business,leg,transfer,operation,actor);
  IF l.id IS NULL OR saved.result IS DISTINCT FROM crest_private.business_transfer_receipt(l) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','committed','receipt',saved.result);END IF;
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN result;
END $lookup$;
CREATE FUNCTION crest_commands.read_fictional_business_transfer_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,transfer uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE t crest.business_money_transfers;result jsonb;legs jsonb;total bigint;remaining numeric;initial_kind text;
BEGIN
 IF transfer IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_HISTORY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT * INTO t FROM crest.business_money_transfers WHERE(business_id,id)=(business,transfer);
 IF t.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_TRANSFER_SCOPE_REQUIRED';END IF;
 SELECT count(*) INTO total FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer);
 IF total>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;
 SELECT kind INTO initial_kind FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND kind IN('dispatch','same_day');
 SELECT CASE WHEN initial_kind='same_day' THEN 0 ELSE t.gross_cents::numeric-coalesce(sum(l.gross_cents::numeric) FILTER(WHERE l.kind IN('arrival','return')),0) END INTO remaining
 FROM crest.business_transfer_legs l WHERE(l.business_id,l.transfer_id)=(business,transfer);
 SELECT coalesce(jsonb_agg(jsonb_build_object('legId',l.id,'operationId',l.operation_id,'eventId',e.id,'commitSequence',g.commit_sequence::text,
  'kind',l.kind,'actualOn',l.actual_on,'grossCents',l.gross_cents::text,'netCents',l.net_cents::text,'feeState',l.fee_state,'feeCents',l.fee_cents::text,
  'feeConfirmation',l.fee_confirmation,'originVersionId',l.origin_version_id,'destinationVersionId',l.destination_version_id,
  'transitMappingId',l.transit_mapping_id,'feeMappingId',l.fee_mapping_id,'outflowEvidenceId',l.outflow_evidence_id,'inflowEvidenceId',l.inflow_evidence_id,
  'outflowConfirmation',l.outflow_confirmation,'inflowConfirmation',l.inflow_confirmation,
  'settlementEvidence',jsonb_build_object('reference',l.settlement_reference,'sha256',l.settlement_sha256),'reason',l.reason,
  'createdBy',l.created_by,'createdAt',to_char(l.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY g.commit_sequence),'[]'::jsonb) INTO legs
 FROM crest.business_transfer_legs l JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(l.business_id,l.id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(l.business_id,l.transfer_id)=(business,transfer);
 IF jsonb_array_length(legs)<>total OR remaining<0 OR initial_kind IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_HISTORY_SOURCE_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'transferId',t.id,'originChannelId',t.origin_channel_id,'destinationChannelId',t.destination_channel_id,
  'originAccountId',t.origin_account_id,'destinationAccountId',t.destination_account_id,'grossCents',t.gross_cents::text,'feeExpectationCents',t.fee_expectation_cents::text,
  'remainingTransitCents',remaining::text,'state',CASE WHEN remaining=0 THEN 'settled' ELSE 'in_transit' END,'legs',legs,'completeBooks',false);
 IF octet_length(result::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result||jsonb_build_object('sourceSha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $history$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_business_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid),crest_commands.read_fictional_business_transfer_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Held complete business transfer source vocabulary, not compatibility/adoption.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v8()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE source_name WHEN 'crest.financial_events' THEN fields||ARRAY['business_transfer_leg_id'] WHEN 'crest.journal_lines' THEN fields||ARRAY['business_transfer_leg_id'] WHEN 'crest.money_movements' THEN fields||ARRAY['business_transfer_leg_id'] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v7()
 UNION ALL SELECT * FROM(VALUES
 ('crest.business_money_transfers',ARRAY['id','business_id','origin_channel_id','destination_channel_id','origin_account_id','destination_account_id','gross_cents','fee_expectation_cents','operation_id','created_by','created_at'],'business_id'),
 ('crest.business_transfer_legs',ARRAY['id','business_id','transfer_id','kind','actual_on','gross_cents','net_cents','fee_state','fee_cents','fee_confirmation','origin_version_id','destination_version_id','transit_mapping_id','fee_mapping_id','outflow_evidence_id','inflow_evidence_id','outflow_confirmation','inflow_confirmation','settlement_reference','settlement_sha256','reason','operation_id','created_by','created_at'],'business_id')
 ) additions(source_name,fields,business_column);
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v8() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v8() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v8() WHERE source_name=ANY(ARRAY['crest.business_money_transfers','crest.business_transfer_legs','crest.financial_events','crest.journal_lines','crest.money_movements']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_TRANSFER_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.business_money_transfers','crest.business_transfer_legs']) THEN
   EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v8(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v8() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/business-transfers-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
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
 IF octet_length(data::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v8(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v8(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v8(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;


RESET ROLE;
-- Reviewed retirement claims the original operation UUID. It never removes or
-- changes a transfer, bank movement or posted event. No runtime grant here.
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY business_transfer_retire_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.business_transfer.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY business_transfer_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.business_transfer.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY business_transfer_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.business_transfer.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.business_transfer.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY business_transfer_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id AND o.id=audit_events.entity_id AND o.command_type='finance.business_transfer.retire' AND o.state='pending'));
CREATE POLICY business_transfer_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.business_transfer.retire');
CREATE POLICY business_transfer_retire_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.id=audit_events.entity_id AND o.command_type='finance.business_transfer.retire'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_business_transfer_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,transfer uuid,leg uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;l crest.business_transfer_legs;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR transfer IS NULL OR leg IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF saved.command_type='finance.business_transfer.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'transferId',saved.result->>'legId') IS DISTINCT FROM(original_epoch::text,transfer::text,leg::text) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','retired','receipt',saved.result);END IF;
 ELSIF saved.command_type<>'finance.business_transfer.record' OR saved.recovery_epoch<>original_epoch THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSE
  SELECT * INTO l FROM crest.business_transfer_legs WHERE(business_id,id,transfer_id,operation_id,created_by)=(business,leg,transfer,operation,actor);
  IF l.id IS NULL OR saved.result IS DISTINCT FROM crest_private.business_transfer_receipt(l) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','committed','receipt',saved.result);END IF;
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN result;
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_business_transfer_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,transfer uuid,leg uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid;event_id uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR transfer IS NULL OR leg IS NULL OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_ORIGINAL_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'transferId',transfer,'legId',leg,'auditEventId',event_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.business_transfer.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.business_transfer.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_commands.lookup_fictional_business_transfer_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_business_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_business_transfer_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved record;decision jsonb;
BEGIN
 SELECT o.id,o.business_id,o.operation_id,o.actor_id,o.command_type,o.schema_version,o.recovery_epoch,o.payload_hash,o.state,o.result_schema_version,o.result INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.business_transfer.retire' THEN RETURN NULL;END IF;
 decision:=saved.result;
 IF saved.state<>'committed' OR saved.schema_version<>1 OR saved.result_schema_version<>1
 OR decision->>'originalEpoch' IS NULL OR decision->>'transferId' IS NULL OR decision->>'legId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'transferId',(decision->>'transferId')::uuid,'legId',(decision->>'legId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.business_transfer_legs l WHERE(l.business_id,l.operation_id)=(saved.business_id,saved.operation_id))
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id) AND a.id::text=decision->>'auditEventId' AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL
  AND char_length(a.reason)>=1 AND char_length(a.reason)<=1000 AND a.reason=btrim(a.reason) AND a.reason!~'[[:cntrl:]]'
  AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision)
  AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.business_transfer.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_business_transfer_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_business_transfer_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER business_transfer_retire_operation_proof AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_business_transfer_retirement();
CREATE CONSTRAINT TRIGGER business_transfer_retire_audit_proof AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_business_transfer_retirement();
RESET ROLE;


RESET ROLE;
-- Held authenticated workspace reads. No bank credentials or personal balances.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_business_transfer_options(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE auth jsonb;business_date date;channels jsonb;period jsonb;result jsonb;transit uuid;fee uuid;total bigint;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 WITH eligible AS MATERIALIZED(
  SELECT v.*,a.code FROM(SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=actual_date ORDER BY c.channel_id,c.effective_from DESC)v
  JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id)
  WHERE v.id=crest_private.direct_receipt_channel(business,v.channel_id,actual_date,auth->>'timezone')
  ORDER BY v.label COLLATE "C",v.channel_id LIMIT 201
 ) SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('channelId',v.channel_id,'versionId',v.id,'version',v.version::text,'label',v.label,'kind',v.kind,'accountId',v.account_id,'accountCode',v.code,'maskedSuffix',v.masked_suffix) ORDER BY v.label COLLATE "C",v.channel_id),'[]'::jsonb) INTO total,channels FROM eligible v;
 IF total>200 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_OPTIONS_CAPACITY_REQUIRED';END IF;
 SELECT jsonb_build_object('id',p.id,'startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'generation',coalesce(l.generation,0)::text,'state',CASE WHEN l.state='locked' THEN 'locked' ELSE 'open' END) INTO period
 FROM crest.accounting_periods p LEFT JOIN LATERAL(SELECT k.generation,k.state FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id) ORDER BY k.generation DESC LIMIT 1)l ON true
 WHERE p.business_id=business AND p.time_zone=auth->>'timezone' AND actual_date BETWEEN p.starts_on AND p.through_on;
 transit:=crest_private.business_transfer_mapping(business,'transfer_transit',actual_date);fee:=crest_private.business_transfer_mapping(business,'fee',actual_date);
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',actual_date,'businessOn',business_date,'timeZone',auth->>'timezone','period',period,'channels',channels,'transitMappingId',transit,'feeMappingId',fee,'completeBooks',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $options$;
CREATE FUNCTION crest_commands.read_fictional_business_transfer_directory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,status text,after_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE result jsonb;data jsonb;next_cursor text;
BEGIN
 IF status IS NULL OR status NOT IN('all','in_transit','settled') OR(after_sequence IS NOT NULL AND after_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_DIRECTORY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 WITH candidates AS MATERIALIZED(
  SELECT t.*,initial.id AS initial_leg_id,initial.kind AS initial_kind,initial.actual_on,origin.label AS origin_label,destination.label AS destination_label,
   origin.version AS origin_version,destination.version AS destination_version,g.commit_sequence,
   CASE WHEN initial.kind='same_day' THEN 0 ELSE t.gross_cents::numeric-coalesce((SELECT sum(l.gross_cents::numeric) FROM crest.business_transfer_legs l WHERE(l.business_id,l.transfer_id)=(t.business_id,t.id) AND l.kind IN('arrival','return')),0) END AS remaining,
   (SELECT count(*) FROM crest.business_transfer_legs l WHERE(l.business_id,l.transfer_id)=(t.business_id,t.id)) AS leg_count
  FROM crest.business_money_transfers t JOIN crest.business_transfer_legs initial ON(initial.business_id,initial.transfer_id)=(t.business_id,t.id) AND initial.kind IN('dispatch','same_day')
  JOIN crest.money_channel_versions origin ON(origin.business_id,origin.id)=(initial.business_id,initial.origin_version_id)
  JOIN crest.money_channel_versions destination ON(destination.business_id,destination.id)=(initial.business_id,initial.destination_version_id)
  JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(initial.business_id,initial.id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE t.business_id=business AND(after_sequence IS NULL OR g.commit_sequence<after_sequence)
 ),bounded AS MATERIALIZED(
  SELECT * FROM candidates c WHERE status='all' OR(status='in_transit' AND c.remaining>0) OR(status='settled' AND c.remaining=0) ORDER BY commit_sequence DESC LIMIT 51
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('transferId',c.id,'initialLegId',c.initial_leg_id,'initialOperationId',c.operation_id,'initialKind',c.initial_kind,'dispatchedOn',c.actual_on,
  'originChannelId',c.origin_channel_id,'destinationChannelId',c.destination_channel_id,'originAccountId',c.origin_account_id,'destinationAccountId',c.destination_account_id,
  'originLabel',c.origin_label,'destinationLabel',c.destination_label,'originVersion',c.origin_version::text,'destinationVersion',c.destination_version::text,
  'grossCents',c.gross_cents::text,'remainingTransitCents',c.remaining::text,'feeExpectationCents',c.fee_expectation_cents::text,'commitSequence',c.commit_sequence::text,'legCount',c.leg_count::text,
  'state',CASE WHEN c.remaining=0 THEN 'settled' ELSE 'in_transit' END) ORDER BY c.commit_sequence DESC),'[]'::jsonb) INTO data FROM bounded c;
 IF jsonb_array_length(data)>50 THEN next_cursor:=data->49->>'commitSequence';data:=data-50;END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'status',status,'rows',data,'nextCursor',next_cursor,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_DIRECTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $directory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_business_transfer_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date),crest_commands.read_fictional_business_transfer_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- HELD147 transfer export delivery. Preserve every older request identity.
-- Explicit147 admission through v13; registration remains separate.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs DROP CONSTRAINT export_jobs_profile_schema_check;
ALTER TABLE crest_private.export_jobs ADD CONSTRAINT export_jobs_profile_schema_check CHECK((profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR(profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144,145,146,147)));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_source_schema_version_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144,145,146,147));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_request_text_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(octet_length(request_text) BETWEEN 1 AND (CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147) THEN 33554432 ELSE 1048576 END));
CREATE OR REPLACE FUNCTION crest_private.source_export_snapshot_plan(original text,j crest_private.export_jobs) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp AS $$
DECLARE maximum_bytes integer:=CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147) THEN 33554432 ELSE 1048576 END;r jsonb;p jsonb;f jsonb;names text[]:=ARRAY[]::text[];ids text[]:=ARRAY[]::text[];previous_name text;name text;n bigint:=0;position integer:=0;stamp timestamptz;plan_text text;
BEGIN
 IF original IS NULL OR octet_length(original) NOT BETWEEN 1 AND maximum_bytes OR NOT(original IS JSON OBJECT WITH UNIQUE KEYS) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 r:=original::jsonb;p:=r->'plan';plan_text:=(original::json->'plan')::text;
 IF NOT crest_private.export_json_object(r,ARRAY['plan','planSha256'])
 OR jsonb_typeof(r->'planSha256') IS DISTINCT FROM 'string' OR r->>'planSha256' IS DISTINCT FROM encode(sha256(convert_to(plan_text,'UTF8')),'hex')
 OR NOT crest_private.export_json_object(p,ARRAY['formatVersion','claim','generationId','observedAt','appReleaseId','sourceSchemaVersion','manifestSha256','parts','totalBytes','referenceClosureComplete','completePortableExport','completeBackup']||CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147) THEN ARRAY['originals'] ELSE ARRAY[]::text[] END)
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
 IF j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147) AND crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_ORIGINAL_INDEX_REQUIRED';END IF;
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
 IF o.command_type='export.request' AND r->'job'->>'profile'='crest.current-business-source-bundle.v1' AND r->'job'->'source_schema_version' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb,'145'::jsonb,'146'::jsonb,'147'::jsonb) THEN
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
 AND ((v->'reference'->>'profile'='crest.business-source-journal-bundle.v1' AND v->'reference'->'sourceSchemaVersion'='43'::jsonb) OR (v->'reference'->>'profile'='crest.current-business-source-bundle.v1' AND v->'reference'->'sourceSchemaVersion' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb,'145'::jsonb,'146'::jsonb,'147'::jsonb))),false);
END $$;
CREATE FUNCTION crest_commands.request_current_source_export_v13_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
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
 -- Retain the canonical request fields; bind the explicit147 source version into the payload hash.
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',147)::text,'UTF8')),'hex');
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
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,147,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','147'::jsonb),'job',after_state,'auditEventId',event);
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
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v13_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v13_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
ALTER FUNCTION crest_commands.request_current_source_export_v13_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) OWNER TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_source_export_original(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_job uuid,requested_generation uuid,requested_kind text,requested_attachment uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;original jsonb;original_index jsonb;matches jsonb;
BEGIN
 IF requested_attachment IS NULL OR requested_kind IS NULL OR requested_kind NOT IN('expense_receipt','supplier_document','condition_photo') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_ORIGINAL_FILE_REQUIRED';END IF;
 context:=crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF context->'header'->>'profile' IS DISTINCT FROM 'crest.current-business-source-bundle.v1'
 OR (context->'header'->>'sourceSchemaVersion')::integer NOT IN(136,137,138,140,141,142,143,144,145,146,147)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT request_text::jsonb->'plan'->'originals' INTO original_index FROM crest_private.export_job_snapshots WHERE business_id=requested_business AND export_job_id=requested_job AND generation_id=requested_generation;
 IF NOT FOUND OR original_index->>'profile' IS DISTINCT FROM 'crest.source-export-original-index.v1' OR jsonb_typeof(original_index->'files') IS DISTINCT FROM 'array'
 OR coalesce(original_index->>'inventorySha256','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT coalesce(jsonb_agg(value),'[]'::jsonb) INTO matches FROM jsonb_array_elements(original_index->'files') WHERE value->>'kind'=requested_kind AND value->>'attachmentId'=requested_attachment::text;
 IF jsonb_array_length(matches)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_OUTSIDE_SNAPSHOT';END IF;
 IF (context->'header'->>'sourceSchemaVersion')::integer IN(142,143,144,145,146,147) THEN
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

-- BEGIN REVIEWED FINANCIAL147 HANDOFF
-- HELD147: financial v25 adds transfer sources; v24 receipts keep their identity.
-- Existing v7-v23 receipts and authority checks are unchanged. No activation.
RESET ROLE;
DO $check$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('crest_commands.record_posted_finance_export_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)')
  AND p.proowner='crest_command_owner'::regrole AND p.prosecdef AND p.provolatile='v' AND NOT p.proleakproof
  AND lower(array_to_string(p.proconfig,','))='search_path=pg_catalog, pg_temp,row_security=on'
  AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='7261495c669b8f59d7880c28d3d37706706c4be22cff4dfc1c89ff1a8d350824') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_FINANCE147_SOURCE_REVIEW_REQUIRED';
 END IF;
END $check$;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.record_posted_finance_export_access(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version NOT BETWEEN 89 AND 999
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile',CASE WHEN source_version=147 THEN 'crest.posted-finance-source.v25' WHEN source_version IN(144,145,146) THEN 'crest.posted-finance-source.v24' WHEN source_version>=109 THEN 'crest.posted-finance-source.v23' WHEN source_version>=108 THEN 'crest.posted-finance-source.v22' WHEN source_version>=107 THEN 'crest.posted-finance-source.v21' WHEN source_version>=105 THEN 'crest.posted-finance-source.v20' WHEN source_version>=103 THEN 'crest.posted-finance-source.v19' WHEN source_version>=102 THEN 'crest.posted-finance-source.v18' WHEN source_version>=101 THEN 'crest.posted-finance-source.v17' WHEN source_version>=100 THEN 'crest.posted-finance-source.v16' WHEN source_version>=99 THEN 'crest.posted-finance-source.v15' WHEN source_version>=98 THEN 'crest.posted-finance-source.v14' WHEN source_version>=97 THEN 'crest.posted-finance-source.v13' WHEN source_version>=96 THEN 'crest.posted-finance-source.v12' WHEN source_version>=95 THEN 'crest.posted-finance-source.v11' WHEN source_version>=94 THEN 'crest.posted-finance-source.v10' WHEN source_version>=93 THEN 'crest.posted-finance-source.v9' WHEN source_version>=91 THEN 'crest.posted-finance-source.v8' ELSE 'crest.posted-finance-source.v7' END,'sourceSchemaVersion',source_version,
   'appReleaseId',app_release,'businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,
   'observedAt',observed_at,'manifestSha256',manifest_digest,'archiveSha256',archive_digest,'archiveBytes',archive_bytes);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.export_access',1,expected_epoch,
  encode(sha256(convert_to(scope::text,'UTF8')),'hex'),expected_actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'finance_export_accesses',operation,1,'authorized_handoff',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,
  'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=operation AND actor_id=expected_actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $handoff$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;

-- END REVIEWED FINANCIAL147 HANDOFF


RESET ROLE;
-- Exact transfer command surface for the existing restricted finance role.
-- Every function still resolves live owner/session/business/recovery authority.
-- Application production exposure additionally requires the registered147 build.
RESET ROLE;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_business_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text),crest_commands.read_fictional_business_transfer_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date),crest_commands.read_fictional_business_transfer_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint),crest_commands.record_fictional_business_transfer(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_business_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid),crest_commands.read_fictional_business_transfer_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;

