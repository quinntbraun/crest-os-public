-- A registration has a funding origin and no journal. Every later adjustment
-- has exactly one event and the original receipt, component and coordinates.
-- Matching IDs bind the typed branches without changing historical row images.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.legacy_settlements(
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL REFERENCES crest.businesses(id),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL CHECK(isfinite(created_at)),
 customer_id uuid NOT NULL,
 cutover_id uuid NOT NULL,
 root_id uuid NOT NULL,
 part integer,
 target_id uuid,
 event_id uuid,
 kind text NOT NULL CHECK(kind IN ('register','service_credit','charge_failure','tip_return','tip_failure','tip_to_funds','payout','fund_failure','payout_failed','charge_recovery','fund_recovery','tip_recovery','credit_reversal','tip_restoration')),
 effective_on date NOT NULL CHECK(effective_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 cents bigint NOT NULL CHECK(cents>0),
 first_cent bigint NOT NULL CHECK(first_cent>0),
 last_cent bigint NOT NULL CHECK(last_cent>=first_cent AND last_cent-first_cent=cents-1),
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=65536),
 review jsonb NOT NULL CHECK(jsonb_typeof(review)='object' AND octet_length(review::text)<=262144),
 source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 UNIQUE(business_id,id),
 UNIQUE(business_id,operation_id),
 UNIQUE(business_id,event_id),
 CHECK(((kind='register' AND id=root_id AND part IS NULL AND event_id IS NULL AND target_id IS NULL AND first_cent=1)
   OR (kind<>'register' AND id<>root_id AND id=event_id AND part BETWEEN 1 AND 200 AND target_id IS DISTINCT FROM id)) IS TRUE),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,customer_id) REFERENCES crest.customers(business_id,id),
 FOREIGN KEY(business_id,cutover_id) REFERENCES crest.opening_cutovers(business_id,id),
 FOREIGN KEY(business_id,root_id) REFERENCES crest.legacy_settlements(business_id,id),
 FOREIGN KEY(business_id,target_id) REFERENCES crest.legacy_settlements(business_id,id),
 FOREIGN KEY(business_id,root_id) REFERENCES crest.funding_origins(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,root_id,part) REFERENCES crest.funding_partitions(business_id,origin_id,position)
);
CREATE UNIQUE INDEX legacy_receipt183 ON crest.legacy_settlements
 (business_id,lower(request#>>'{input,detail,source}'),lower(request#>>'{input,detail,receipt}')) WHERE kind='register';
CREATE UNIQUE INDEX legacy_reference183 ON crest.legacy_settlements
 (business_id,lower(request#>>'{input,caseReference}'));
CREATE INDEX legacy_scope183 ON crest.legacy_settlements(business_id,root_id,part,effective_on,id);
CREATE INDEX legacy_link183 ON crest.legacy_settlements(business_id,target_id) WHERE target_id IS NOT NULL;
CREATE INDEX legacy_customer183 ON crest.legacy_settlements(business_id,customer_id,created_at DESC,id);
ALTER TABLE crest.legacy_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.legacy_settlements FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.legacy_settlements FROM PUBLIC;
CREATE TRIGGER retain_legacy BEFORE DELETE OR UPDATE OR TRUNCATE ON crest.legacy_settlements
 FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.legacy_settlements TO crest_finance_account_owner;
GRANT SELECT ON crest.legacy_settlements TO crest_finance_integrity_owner;
CREATE POLICY legacy_read ON crest.legacy_settlements FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY legacy_integrity ON crest.legacy_settlements FOR SELECT TO crest_finance_integrity_owner USING(true);

-- Keep the original exclusive alternatives. The otherwise empty shapes must
-- pass the deferred typed-source checks, including the exact source ID.
ALTER TABLE crest.receivable_items DROP CONSTRAINT receivable_one_typed_origin;
ALTER TABLE crest.receivable_items ADD CONSTRAINT receivable_one_typed_origin
 CHECK(num_nonnulls(invoice_id,opening_origin_id)<=1);
ALTER TABLE crest.fund_lot_range_consumptions DROP CONSTRAINT fund_lot_range_consumption_kind;
ALTER TABLE crest.fund_lot_range_consumptions ADD CONSTRAINT fund_lot_range_consumption_kind
 CHECK(num_nonnulls(fund_application_id,tip_realization_id,service_refund_id,excess_return_id,collection_failure_component_id,clearing_decision_id)<=1);

DO $exclusive$
DECLARE predecessor text; others text;
BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
  WHERE conrelid='crest.funding_origins'::regclass AND conname='funding_one_typed_origin';
 ALTER TABLE crest.funding_origins DROP CONSTRAINT funding_one_typed_origin;
 EXECUTE format('ALTER TABLE crest.funding_origins ADD CONSTRAINT funding_one_typed_origin CHECK(
  ((%s) OR (customer_id IS NOT NULL AND num_nonnulls(payment_id,opening_root_id,opening_cutover_id)=0)) IS TRUE)',predecessor);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
  WHERE conrelid='crest.customer_fund_lots'::regclass AND conname='fund_lot_one_source';
 ALTER TABLE crest.customer_fund_lots DROP CONSTRAINT fund_lot_one_source;
 EXECUTE format('ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT fund_lot_one_source CHECK(
  ((%s) OR num_nonnulls(unapplication_id,receipt_event_id,receipt_tip_event_id,
   collection_failure_recredit_event_id,collection_failure_settlement_component_id,
   opening_cutover_id,opening_item_id,opening_refundable_cents,opening_refund_evidence,clearing_decision_id)=0) IS TRUE)',predecessor);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
  WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
  WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped
   AND right(attname,3)='_id' AND attname NOT IN('business_id','group_id','period_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK(
   ((%s) OR (template IN (''P07'',''P08'',''P10'',''P11'') AND template_version=1 AND num_nonnulls(%s)=0 AND zero_effect_reason IS NULL))
   IS TRUE)',predecessor,others);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT predecessor FROM pg_constraint
  WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO others FROM pg_attribute
  WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped
   AND right(attname,3)='_id' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','receivable_id','fund_lot_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(
   ((%s) OR (num_nonnulls(%s)=0 AND purpose IN(''legacy_money'',''legacy_funds'',''legacy_ar'',''legacy_returns'',''legacy_discount'',''legacy_tips'',''legacy_tax'',''legacy_fee'')
    AND (purpose=''legacy_money'')=(money_movement_id IS NOT NULL)
    AND (purpose=''legacy_ar'')=(receivable_id IS NOT NULL) AND (purpose=''legacy_funds'')=(fund_lot_id IS NOT NULL)
    AND (purpose IN(''legacy_money'',''legacy_tax''))=(fixed_mapping_id IS NULL)
    AND ((debit_cents>0 AND credit_cents=0) OR (credit_cents>0 AND debit_cents=0)))) IS TRUE)',predecessor,others);
END $exclusive$;

DO $append$
DECLARE source text;
BEGIN
 FOREACH source IN ARRAY ARRAY['legacy_settlements','funding_origins','funding_partitions','customer_fund_lots',
   'fund_lot_range_consumptions','receivable_items','money_movements','external_money_evidence',
   'atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
   EXECUTE format($policy$CREATE POLICY legacy_append ON crest.%I FOR INSERT TO crest_finance_account_owner
     WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
       SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting('crest.business_id',true),'')::uuid
        AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
        AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
        AND o.command_type='finance.legacy.post' AND o.state='pending'))$policy$,source);
 END LOOP;
END $append$;
CREATE POLICY legacy_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(
  command_type IN ('finance.legacy.post','finance.legacy.retire') AND schema_version=1 AND state='pending'
  AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY legacy_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(
  command_type IN ('finance.legacy.post','finance.legacy.retire') AND state='pending'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid)
  WITH CHECK(command_type IN ('finance.legacy.post','finance.legacy.retire') AND state='committed'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY legacy_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(
  command_type IN ('finance.legacy.post','finance.legacy.retire')
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
-- A resolved or retired reference is single use even when a different
-- operation ID is supplied. This also protects two concurrent retirements.
CREATE UNIQUE INDEX legacy_operation183 ON crest_private.operations(business_id,(result->>'id'))
  WHERE command_type IN ('finance.legacy.post','finance.legacy.retire') AND state='committed';
CREATE POLICY legacy_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner
  USING(command_type IN ('finance.legacy.post','finance.legacy.retire'));
CREATE POLICY legacy_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
  USING(entity_kind='legacy_settlements');
CREATE POLICY legacy_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(
  entity_kind='legacy_settlements' AND entity_version=1 AND action IN ('post','record','retire')
  AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
