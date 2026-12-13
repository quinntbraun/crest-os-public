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
