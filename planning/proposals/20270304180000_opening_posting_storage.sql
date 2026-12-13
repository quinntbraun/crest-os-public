-- HELD shared-source storage for P27. Closed until the deferred verifier,
-- complete posting command, exports and recovery package are installed.
-- Existing invoice/payment/vendor sources retain their required origin fields.
SET LOCAL ROLE crest_schema_owner;

CREATE TABLE crest.opening_cutovers (
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),
 approval_id uuid NOT NULL,group_id uuid NOT NULL,event_id uuid NOT NULL,
 cutover_on date NOT NULL,cutover_at timestamptz NOT NULL CHECK(isfinite(cutover_at)),time_zone text NOT NULL,
 recovery_epoch uuid NOT NULL,operation_id uuid NOT NULL,audit_event_id uuid NOT NULL,posted_by uuid NOT NULL,
 posted_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(posted_at)),
 UNIQUE(business_id,id),UNIQUE(business_id),UNIQUE(business_id,approval_id),UNIQUE(business_id,operation_id),
 UNIQUE(business_id,group_id),UNIQUE(business_id,event_id),
 FOREIGN KEY(business_id,approval_id) REFERENCES crest.opening_journal_approvals(business_id,id),
 FOREIGN KEY(business_id,group_id) REFERENCES crest.atomic_finance_groups(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,posted_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 FOREIGN KEY(business_id,audit_event_id) REFERENCES crest_private.audit_events(business_id,id) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE crest.opening_posted_components (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,cutover_id uuid NOT NULL,
 plan_sequence integer NOT NULL CHECK(plan_sequence BETWEEN 1 AND 10000),
 component_sequence integer NOT NULL CHECK(component_sequence BETWEEN 1 AND 10000),
 source_kind text NOT NULL CHECK(source_kind IN('bank','wallet','cash','checks','transfer_transit','owner_custody',
  'receivable','customer_funds','supplier_payable','tax_liability','debt','due_owner','equipment_cost',
  'accumulated_depreciation','prepaid','other_asset','other_liability','opening_equity')),
 source_id uuid NOT NULL,account_id uuid NOT NULL,account_version bigint NOT NULL CHECK(account_version>0),
 fixed_mapping_id uuid,customer_id uuid,source_item_id uuid,
 debit_cents bigint NOT NULL CHECK(debit_cents>=0),credit_cents bigint NOT NULL CHECK(credit_cents>=0),
 receivable_id uuid,fund_lot_id uuid,supplier_payable_id uuid,basis jsonb NOT NULL,
 UNIQUE(business_id,id),UNIQUE(business_id,cutover_id,plan_sequence,component_sequence),
 FOREIGN KEY(business_id,cutover_id) REFERENCES crest.opening_cutovers(business_id,id),
 FOREIGN KEY(business_id,account_id,account_version) REFERENCES crest.account_versions(business_id,account_id,version),
 FOREIGN KEY(business_id,fixed_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,customer_id) REFERENCES crest.customers(business_id,id),
 FOREIGN KEY(business_id,receivable_id) REFERENCES crest.receivable_items(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,fund_lot_id) REFERENCES crest.customer_fund_lots(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,supplier_payable_id) REFERENCES crest.supplier_payables(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 CHECK((debit_cents>0)<>(credit_cents>0)),
 CHECK((source_kind='receivable')=(receivable_id IS NOT NULL)),
 CHECK((source_kind='customer_funds')=(fund_lot_id IS NOT NULL)),
 CHECK((source_kind='supplier_payable')=(supplier_payable_id IS NOT NULL)),
 CHECK((source_kind IN('receivable','customer_funds'))=(customer_id IS NOT NULL)),
 CHECK((jsonb_typeof(basis)='object' AND octet_length(basis::text)<=4194304
  AND basis->>'planSequence'=plan_sequence::text AND basis->>'componentSequence'=component_sequence::text
  AND basis->>'kind'=source_kind AND basis->>'sourceId'=source_id::text
  AND basis->>'accountId'=account_id::text AND basis->>'accountVersion'=account_version::text
  AND basis->>'debitCents'=debit_cents::text AND basis->>'creditCents'=credit_cents::text
  AND basis->'customerId'=coalesce(to_jsonb(customer_id),'null'::jsonb)
  AND basis->'sourceItemId'=coalesce(to_jsonb(source_item_id),'null'::jsonb)) IS TRUE)
);

-- External AR identity is independent of the selected customer, matching the
-- existing retained schedule rule. Internal UUIDs do not replace legacy refs.
CREATE TABLE crest.opening_receivable_origins (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,cutover_id uuid NOT NULL,
 component_id uuid NOT NULL,customer_id uuid NOT NULL,
 charge_evidence_sha256 text NOT NULL CHECK(charge_evidence_sha256~'^[a-f0-9]{64}$'),
 legacy_reference text NOT NULL CHECK(char_length(legacy_reference) BETWEEN 1 AND 200),
 UNIQUE(business_id,id),UNIQUE(business_id,component_id),UNIQUE(business_id,charge_evidence_sha256,legacy_reference),
 FOREIGN KEY(business_id,cutover_id) REFERENCES crest.opening_cutovers(business_id,id),
 FOREIGN KEY(business_id,component_id) REFERENCES crest.opening_posted_components(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,customer_id) REFERENCES crest.customers(business_id,id)
);
ALTER TABLE crest.receivable_items ALTER COLUMN invoice_id DROP NOT NULL;
ALTER TABLE crest.receivable_items ADD COLUMN opening_origin_id uuid;
ALTER TABLE crest.receivable_items ADD CONSTRAINT receivable_one_typed_origin CHECK(num_nonnulls(invoice_id,opening_origin_id)=1);
ALTER TABLE crest.receivable_items ADD CONSTRAINT opening_receivable_origin FOREIGN KEY(business_id,opening_origin_id)
 REFERENCES crest.opening_receivable_origins(business_id,id);
ALTER TABLE crest.receivable_items ADD UNIQUE(business_id,opening_origin_id);

-- An opening funding root contains the remaining held amount, not a new bank
-- receipt or the original historical receipt amount. A root may retain several
-- customer-owned items; only that branch permits an unassigned root customer.
ALTER TABLE crest.funding_origins ALTER COLUMN payment_id DROP NOT NULL;
ALTER TABLE crest.funding_origins ALTER COLUMN customer_id DROP NOT NULL;
ALTER TABLE crest.funding_origins ADD COLUMN opening_root_id uuid;
ALTER TABLE crest.funding_origins ADD COLUMN opening_cutover_id uuid;
ALTER TABLE crest.funding_origins ADD CONSTRAINT funding_one_typed_origin CHECK(
 (payment_id IS NOT NULL AND customer_id IS NOT NULL AND opening_root_id IS NULL AND opening_cutover_id IS NULL)
 OR(payment_id IS NULL AND opening_root_id IS NOT NULL AND opening_cutover_id IS NOT NULL));
ALTER TABLE crest.funding_origins ADD CONSTRAINT opening_funding_origin FOREIGN KEY(business_id,opening_root_id)
 REFERENCES crest.opening_funds_origins(business_id,id);
ALTER TABLE crest.funding_origins ADD CONSTRAINT opening_funding_cutover FOREIGN KEY(business_id,opening_cutover_id)
 REFERENCES crest.opening_cutovers(business_id,id);
ALTER TABLE crest.funding_origins ADD UNIQUE(business_id,opening_root_id);
ALTER TABLE crest.customer_fund_lots ADD COLUMN opening_cutover_id uuid;
ALTER TABLE crest.customer_fund_lots ADD COLUMN opening_item_id uuid;
ALTER TABLE crest.customer_fund_lots ADD COLUMN opening_refundable_cents bigint;
ALTER TABLE crest.customer_fund_lots ADD COLUMN opening_refund_evidence jsonb;
ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT opening_fund_lot_cutover FOREIGN KEY(business_id,opening_cutover_id)
 REFERENCES crest.opening_cutovers(business_id,id);
ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT opening_fund_lot_item FOREIGN KEY(business_id,opening_item_id)
 REFERENCES crest.opening_funds_items(business_id,id);
ALTER TABLE crest.customer_fund_lots ADD UNIQUE(business_id,opening_item_id);
DO $funds$
DECLARE previous text;
BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT previous FROM pg_constraint
  WHERE conrelid='crest.customer_fund_lots'::regclass AND conname='fund_lot_one_source';
 ALTER TABLE crest.customer_fund_lots DROP CONSTRAINT fund_lot_one_source;
 EXECUTE 'ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT fund_lot_one_source CHECK((
  (num_nonnulls(opening_cutover_id,opening_item_id,opening_refundable_cents,opening_refund_evidence)=0 AND ('||previous||'))
  OR(opening_cutover_id IS NOT NULL AND opening_item_id IS NOT NULL
   AND opening_refundable_cents BETWEEN 0 AND original_cents
   AND crest_private.opening_worksheet_document(opening_refund_evidence)
   AND num_nonnulls(unapplication_id,receipt_event_id,receipt_tip_event_id,
    collection_failure_recredit_event_id,collection_failure_settlement_component_id)=0)) IS TRUE)';
END $funds$;
-- Opening roots admit200 retained items. Existing ordinary receipt validators
-- retain their original180-partition command/effect checks.
ALTER TABLE crest.funding_partitions DROP CONSTRAINT funding_partitions_position_check;
ALTER TABLE crest.funding_partitions ADD CONSTRAINT funding_partitions_position_check CHECK(position BETWEEN 1 AND 200);

ALTER TABLE crest.supplier_payables ALTER COLUMN bill_id DROP NOT NULL;
ALTER TABLE crest.supplier_payables ALTER COLUMN bill_revision DROP NOT NULL;
ALTER TABLE crest.supplier_payables ALTER COLUMN original_id DROP NOT NULL;
ALTER TABLE crest.supplier_payables ADD COLUMN opening_bill_id uuid;
ALTER TABLE crest.supplier_payables ADD COLUMN opening_cutover_id uuid;
ALTER TABLE crest.supplier_payables ADD CONSTRAINT supplier_payable_one_typed_origin CHECK(
 (num_nonnulls(bill_id,bill_revision,original_id)=3 AND opening_bill_id IS NULL AND opening_cutover_id IS NULL)
 OR(num_nonnulls(bill_id,bill_revision,original_id)=0 AND opening_bill_id IS NOT NULL AND opening_cutover_id IS NOT NULL));
ALTER TABLE crest.supplier_payables ADD CONSTRAINT opening_supplier_bill FOREIGN KEY(business_id,opening_bill_id)
 REFERENCES crest.opening_payables_origins(business_id,id);
ALTER TABLE crest.supplier_payables ADD CONSTRAINT opening_supplier_cutover FOREIGN KEY(business_id,opening_cutover_id)
 REFERENCES crest.opening_cutovers(business_id,id);
ALTER TABLE crest.supplier_payables ADD UNIQUE(business_id,opening_bill_id);
ALTER TABLE crest.supplier_payables DROP CONSTRAINT supplier_payables_business_id_operation_id_key;
CREATE UNIQUE INDEX ordinary_supplier_payable_operation ON crest.supplier_payables(business_id,operation_id) WHERE opening_bill_id IS NULL;

DO $closed$
DECLARE relation text;
BEGIN
 FOREACH relation IN ARRAY ARRAY['opening_cutovers','opening_posted_components','opening_receivable_origins'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation||'_retained',relation);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation||'_integrity',relation);
 END LOOP;
END $closed$;
RESET ROLE;
