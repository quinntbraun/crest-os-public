-- Typed non-cash events with an immutable posting plan. No changes to
-- retained sources, event identifiers or their evidence hashes.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.book_adjustments (
  id uuid PRIMARY KEY,
  business_id uuid NOT NULL REFERENCES crest.businesses(id),
  event_id uuid NOT NULL,
  operation_id uuid NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
  kind text NOT NULL CHECK(kind IN ('owner_deposit','owner_purchase','owner_ap_payment','reduce_supplier_bill',
    'split_purchase','short_count','excess_count','verify_loss','verify_gain','recover_cash','return_cash',
    'prior_charge','prior_relief','prior_reversal','reclassify',
    'borrow','debt_payment','tax_remittance','other_income','claim_settlement','cash_loss','cash_gain','owner_draw',
    'asset_purchase','prepayment','capitalize','depreciation','release','recognition_reversal','disposal','supplier_credit')),
  cents bigint NOT NULL CHECK(cents>0),
  effective_on date NOT NULL CHECK(effective_on>=DATE '1900-01-01' AND effective_on<=DATE '9999-12-31'),
  cost_line_id uuid,
  reverses_id uuid,
  schedule_sha256 text NOT NULL CHECK(schedule_sha256~'^[a-f0-9]{64}$'),
  item_reference text NOT NULL CHECK(char_length(item_reference)>0 AND char_length(item_reference)<=200),
  review jsonb NOT NULL CHECK(jsonb_typeof(review)='object' AND octet_length(review::text)<=8388608),
  request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=32768),
  source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
  UNIQUE(business_id,id), UNIQUE(business_id,event_id), UNIQUE(business_id,operation_id),
  UNIQUE(business_id,reverses_id),
  CHECK((kind IN ('reclassify','capitalize','reduce_supplier_bill'))=(cost_line_id IS NOT NULL)),
  CHECK((kind IN ('prior_reversal','recognition_reversal'))=(reverses_id IS NOT NULL) AND reverses_id IS DISTINCT FROM id),
  FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
  FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY(business_id,cost_line_id) REFERENCES crest.journal_lines(business_id,id),
  FOREIGN KEY(business_id,reverses_id) REFERENCES crest.book_adjustments(business_id,id)
);
CREATE UNIQUE INDEX book_item_reference ON crest.book_adjustments(business_id,schedule_sha256,lower(item_reference));
CREATE INDEX book_cost_portions ON crest.book_adjustments(business_id,cost_line_id) WHERE cost_line_id IS NOT NULL;
CREATE INDEX book_target_history ON crest.book_adjustments(business_id,((request#>>'{input,targetId}')::uuid),effective_on)
  WHERE request#>>'{input,targetId}' IS NOT NULL;
CREATE UNIQUE INDEX book_capital_identity ON crest.book_adjustments(business_id,((request#>>'{input,detail,subjectId}')::uuid))
  WHERE kind IN ('asset_purchase','capitalize','prepayment');
CREATE UNIQUE INDEX book_asset_disposal ON crest.book_adjustments(business_id,((request#>>'{input,targetId}')::uuid))
  WHERE kind='disposal';
CREATE INDEX book_history ON crest.book_adjustments(business_id,effective_on,id);
ALTER TABLE crest.book_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.book_adjustments FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.book_adjustments FROM PUBLIC;
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.book_adjustments FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.book_adjustments FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.book_adjustments FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.book_adjustments TO crest_finance_account_owner;
GRANT SELECT ON crest.book_adjustments TO crest_finance_integrity_owner;
CREATE POLICY decision_read ON crest.book_adjustments FOR SELECT TO crest_finance_account_owner
  USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY decision_integrity ON crest.book_adjustments FOR SELECT TO crest_finance_integrity_owner USING(true);

-- A new owner lot can point directly to its one and only reviewed event.
-- Existing split, correction, opening and return identities stay exclusive.
ALTER TABLE crest.owner_contribution_lots DROP CONSTRAINT owner_contribution_lots_check;
ALTER TABLE crest.owner_contribution_lots ADD CONSTRAINT owner_contribution_lots_check CHECK(
  num_nonnulls(source_funding_split_id,source_correction_id,source_actual_return_id,clearing_decision_id)=1
  OR (id=event_id AND num_nonnulls(source_funding_split_id,source_correction_id,source_actual_return_id,clearing_decision_id)=0));
ALTER TABLE crest.owner_obligations DROP CONSTRAINT owner_obligations_check;
ALTER TABLE crest.owner_obligations ADD CONSTRAINT owner_obligations_check CHECK(
  num_nonnulls(source_funding_split_id,source_correction_id,source_opening_component_id)=1
  OR (id=event_id AND num_nonnulls(source_funding_split_id,source_correction_id,source_opening_component_id)=0));
CREATE UNIQUE INDEX book_paid_by_owner ON crest.book_adjustments(business_id,created_by,
  (request#>>'{input,detail,payment,idNamespace}'),(request#>>'{input,detail,payment,externalId}'))
  WHERE kind IN ('owner_purchase','owner_ap_payment');

-- The event-to-source link is a deferred one-to-one, just like P16.
-- A book line is never also a money, customer or supplier movement.
DO $exclusive$
DECLARE predecessor text;others text;
BEGIN
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
   WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
  SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
   WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped
    AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id');
  ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
  EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK(
    ((%s) OR (template IN (''P36'',''P29'',''P30'',''P28'',''P37'',''P16'',''P38'',''P22'',''P23'',''P24'',''P25'',''P26'',''P12'',''P32'',''P13'',''P15'',''P21'') AND template_version=1 AND num_nonnulls(%s)=0 AND zero_effect_reason IS NULL))
    IS TRUE)',predecessor,others);
  SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
   WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
  SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
   WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped
    AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id');
  ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
  EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(
    ((%s) OR (num_nonnulls(%s)=0 AND ((purpose=''book_money'')=(money_movement_id IS NOT NULL)) AND (
       (purpose IN (''book_prior'',''book_advised'',''book_money'',''book_interest'',''book_tax'',''book_shortage'') AND fixed_mapping_id IS NULL)
       OR (purpose IN (''book_cost_from'',''book_cost_to'',''book_split'',''book_principal'',''book_income'',''book_claim'',''book_draw'',
          ''book_basis'',''book_accumulated'',''book_depreciation'',''book_release'',''book_prepaid'',''book_tax_asset'',
          ''book_gain'',''book_loss'',''book_recovery'',''book_variance'',''book_contribution'',''book_obligation'',''book_supplier'') AND fixed_mapping_id IS NOT NULL)
    ) AND ((debit_cents>0 AND credit_cents=0) OR (credit_cents>0 AND debit_cents=0)))) IS TRUE)',predecessor,others);
END $exclusive$;

DO $append$
DECLARE source text;
BEGIN
  FOREACH source IN ARRAY ARRAY['book_adjustments','owner_contribution_lots','owner_obligations','posted_expenses','money_movements','external_money_evidence',
      'atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
    EXECUTE format($policy$CREATE POLICY book_append ON crest.%I FOR INSERT TO crest_finance_account_owner
      WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
        SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting('crest.business_id',true),'')::uuid
          AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
          AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
          AND o.command_type='finance.books.post' AND o.state='pending'))$policy$,source);
  END LOOP;
END $append$;
CREATE POLICY book_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(
  command_type IN ('finance.books.post','finance.books.retire') AND schema_version=1 AND state='pending'
  AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY book_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(
  command_type IN ('finance.books.post','finance.books.retire') AND state='pending'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid)
  WITH CHECK(command_type IN ('finance.books.post','finance.books.retire') AND state='committed'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY book_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(
  command_type IN ('finance.books.post','finance.books.retire')
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
-- A resolved or retired reference is single use even when a different
-- operation ID is supplied. This also protects two concurrent retirements.
CREATE UNIQUE INDEX book_reference181 ON crest_private.operations(business_id,(result->>'id'))
  WHERE command_type IN ('finance.books.post','finance.books.retire') AND state='committed';
CREATE POLICY book_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner
  USING(command_type IN ('finance.books.post','finance.books.retire'));
CREATE POLICY book_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
  USING(entity_kind='book_adjustments');
CREATE POLICY book_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(
  entity_kind='book_adjustments' AND entity_version=1 AND action IN ('post','retire')
  AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
