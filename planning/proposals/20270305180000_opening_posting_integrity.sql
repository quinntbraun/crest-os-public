-- HELD P27 ledger/effect integrity after typed shared-source storage.
-- Preserve every existing ordinary typed-source predicate as a disjoint branch.
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.financial_events ADD COLUMN opening_cutover_id uuid;
ALTER TABLE crest.financial_events ADD CONSTRAINT opening_event_source FOREIGN KEY(business_id,opening_cutover_id)
 REFERENCES crest.opening_cutovers(business_id,id);
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,opening_cutover_id);
ALTER TABLE crest.journal_lines ADD COLUMN opening_component_id uuid;
ALTER TABLE crest.journal_lines ADD CONSTRAINT opening_journal_component FOREIGN KEY(business_id,opening_component_id)
 REFERENCES crest.opening_posted_components(business_id,id);
ALTER TABLE crest.journal_lines ADD UNIQUE(business_id,opening_component_id);
DO $sources$
DECLARE previous text;
BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT previous FROM pg_constraint
  WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE 'ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((
  (opening_cutover_id IS NULL AND ('||previous||')) OR(opening_cutover_id IS NOT NULL AND template=''P27'' AND template_version=1
   AND num_nonnulls(invoice_id,payment_id,posted_expense_id,unapplication_id,fund_application_id,tip_realization_id,
    invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,refund_transfer_adjustment_id,
    collection_failure_recredit_id,collection_failure_settlement_id,supplier_payable_id,supplier_payable_settlement_id)=0)) IS TRUE)';
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT previous FROM pg_constraint
  WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE 'ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((
  (opening_component_id IS NULL AND ('||previous||')) OR(opening_component_id IS NOT NULL
   AND purpose LIKE ''opening_%'' AND num_nonnulls(invoice_item_id,tax_payable_movement_id,money_movement_id,
    allocation_event_id,unapplication_id,fund_application_id,tip_realization_id,invoice_credit_id,service_refund_id,
    excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id,refund_transfer_adjustment_id,
    collection_failure_recredit_id,collection_failure_settlement_id,collection_failure_settlement_component_id,
    supplier_payable_settlement_id)=0)) IS TRUE)';
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_zero_effect_reason_check;
 ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_zero_effect_reason_check CHECK(
  zero_effect_reason IS NULL OR(opening_cutover_id IS NULL AND zero_effect_reason='literal_zero_charge')
   OR(opening_cutover_id IS NOT NULL AND zero_effect_reason='verified_zero_opening'));
END $sources$;

CREATE FUNCTION crest_private.opening_cutover_receipt(saved crest.opening_cutovers)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',saved.business_id,'cutoverId',saved.id,
  'approvalId',saved.approval_id,'operationId',saved.operation_id,'auditEventId',saved.audit_event_id,
  'recoveryEpoch',saved.recovery_epoch,'groupId',saved.group_id,'eventId',saved.event_id,
  'cutoverOn',to_char(saved.cutover_on,'YYYY-MM-DD'),
  'cutoverAt',to_char(saved.cutover_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'timeZone',saved.time_zone,
  'postedBy',saved.posted_by,'postedAt',to_char(saved.posted_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'sourceMaterialSha256',a.source_material_sha256,'planSha256',a.plan_sha256,
  'totalDebitCents',a.plan->>'totalDebitCents','totalCreditCents',a.plan->>'totalCreditCents','profitAndLossCents','0',
  'componentCount',(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=saved.business_id AND c.cutover_id=saved.id),
  'posted',true,'primaryCutoverRecorded',true,'productionActivated',false,'completeOpening',false)
 FROM crest.opening_journal_approvals a WHERE a.business_id=saved.business_id AND a.id=saved.approval_id
$receipt$;

CREATE FUNCTION crest_private.verify_opening_posting(business uuid,cutover uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE saved crest.opening_cutovers; approved crest.opening_journal_approvals; event crest.financial_events;
 journal crest.journal_entries; operation record; audit record; expected jsonb; actual jsonb; row crest.opening_posted_components;
 ar record; lot record; payable record; root jsonb; funding crest.funding_origins; expected_customer uuid;
 quantity numeric; n bigint; root_items bigint; period crest.accounting_periods;
BEGIN
 SELECT * INTO saved FROM crest.opening_cutovers c WHERE c.business_id=business AND c.id=cutover;
 IF saved.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_SOURCE_REQUIRED'; END IF;
 SELECT * INTO approved FROM crest.opening_journal_approvals a WHERE a.business_id=business AND a.id=saved.approval_id;
 SELECT * INTO event FROM crest.financial_events e WHERE e.business_id=business AND e.id=saved.event_id;
 SELECT * INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=event.period_id;
 IF approved.id IS NULL OR event.id IS NULL OR period.id IS NULL
  OR(approved.cutover_id,approved.recovery_epoch) IS DISTINCT FROM(saved.id,saved.recovery_epoch)
  OR(saved.cutover_on::text,saved.cutover_at,saved.time_zone) IS DISTINCT FROM
   (approved.source_material->'basis'->>'cutoverOn',(approved.source_material->'basis'->>'cutoverAt')::timestamptz,approved.source_material->'basis'->>'timeZone')
  OR(event.opening_cutover_id,event.group_id,event.event_sequence,event.template,event.template_version,event.effective_on,event.time_zone)
   IS DISTINCT FROM(saved.id,saved.group_id,1,'P27',1,saved.cutover_on,saved.time_zone)
  OR period.starts_on<>saved.cutover_on OR NOT period.opening_boundary OR period.time_zone<>saved.time_zone
  OR event.effective_on>period.through_on OR event.period_generation<>coalesce((SELECT max(l.generation)
   FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id),0)
  OR event.period_generation%2<>0 OR event.posted_at<saved.cutover_at OR event.posted_at<saved.posted_at
  OR EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=business AND e.effective_on<saved.cutover_on)
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.id=saved.group_id
   AND(g.operation_id,g.created_by,g.recovery_epoch)=(saved.operation_id,saved.posted_by,saved.recovery_epoch))
  OR(SELECT count(*) FROM crest.financial_events e WHERE e.business_id=business AND e.group_id=saved.group_id)<>1 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_EVENT_REQUIRED'; END IF;
 SELECT o.id,o.actor_id,o.created_by,o.command_type,o.state,o.recovery_epoch,o.result_schema_version,o.result INTO operation
  FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=saved.operation_id;
 SELECT a.id,a.actor_id,a.created_by,a.operation_id,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.delta,a.origin INTO audit
  FROM crest_private.audit_events a WHERE a.business_id=business AND a.id=saved.audit_event_id;
 IF operation.id IS NULL OR audit.id IS NULL OR(operation.actor_id,operation.created_by,operation.command_type,operation.state,operation.recovery_epoch,operation.result_schema_version)
   IS DISTINCT FROM(saved.posted_by,saved.posted_by,'finance.opening.post','committed',saved.recovery_epoch,1)
  OR operation.result IS DISTINCT FROM crest_private.opening_cutover_receipt(saved)
  OR(audit.actor_id,audit.created_by,audit.operation_id,audit.entity_kind,audit.entity_id,audit.entity_version,audit.action,audit.origin)
   IS DISTINCT FROM(saved.posted_by,saved.posted_by,saved.operation_id,'opening_cutovers',saved.id,1::bigint,'post','manual')
  OR audit.reason IS NULL OR audit.delta IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',crest_private.opening_cutover_receipt(saved)) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_AUDIT_REQUIRED'; END IF;
 expected:=crest_private.opening_posting_components(jsonb_build_object('profile','crest.opening-source-closure.v1',
  'fullSourceClosureVerified',true,'material',approved.source_material),approved.plan);
 SELECT coalesce(jsonb_agg(c.basis ORDER BY c.plan_sequence,c.component_sequence),'[]') INTO actual
  FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover;
 IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_COMPONENTS_REQUIRED'; END IF;
 n:=jsonb_array_length(expected);
 SELECT * INTO journal FROM crest.journal_entries j WHERE j.business_id=business AND j.event_id=event.id AND j.entry_sequence=1;
 IF(n=0 AND(event.zero_effect_reason IS DISTINCT FROM 'verified_zero_opening' OR journal.id IS NOT NULL))
  OR(n>0 AND(event.zero_effect_reason IS NOT NULL OR journal.id IS NULL))
  OR(SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=business AND j.event_id=event.id)<>(CASE WHEN n=0 THEN 0 ELSE 1 END)
  OR(SELECT count(*) FROM crest.journal_lines l WHERE l.business_id=business AND l.entry_id=journal.id)<>n
  OR EXISTS(SELECT FROM crest.opening_posted_components c LEFT JOIN crest.journal_lines l
   ON l.business_id=c.business_id AND l.opening_component_id=c.id
   WHERE c.business_id=business AND c.cutover_id=cutover AND(l.id IS NULL OR
    (l.entry_id,l.account_id,l.fixed_mapping_id,l.receivable_id,l.fund_lot_id,l.supplier_payable_id,l.debit_cents,l.credit_cents,l.purpose)
    IS DISTINCT FROM(journal.id,c.account_id,c.fixed_mapping_id,c.receivable_id,c.fund_lot_id,c.supplier_payable_id,c.debit_cents,c.credit_cents,'opening_'||c.source_kind))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_JOURNAL_REQUIRED'; END IF;
 FOR row IN SELECT * FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover LOOP
  IF row.source_kind IN('receivable','customer_funds','supplier_payable','opening_equity') THEN
   IF row.fixed_mapping_id IS NULL OR NOT EXISTS(SELECT FROM jsonb_array_elements(approved.source_material->'context'->'mappings') m
    WHERE m->>'id'=row.fixed_mapping_id::text AND m->>'accountId'=row.account_id::text
     AND m->>'purpose'=CASE row.source_kind WHEN 'receivable' THEN 'ar' WHEN 'supplier_payable' THEN 'payable' ELSE row.source_kind END) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_MAPPING_REQUIRED'; END IF;
  ELSIF row.fixed_mapping_id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_MAPPING_REQUIRED'; END IF;
  IF row.source_kind='receivable' THEN
   SELECT r.*,o.cutover_id,o.component_id,o.customer_id AS origin_customer,o.charge_evidence_sha256,o.legacy_reference INTO ar
    FROM crest.receivable_items r JOIN crest.opening_receivable_origins o ON o.business_id=r.business_id AND o.id=r.opening_origin_id
    WHERE r.business_id=business AND r.id=row.receivable_id;
   IF ar.id IS NULL OR ar.invoice_id IS NOT NULL
    OR(ar.cutover_id,ar.component_id,ar.customer_id,ar.origin_customer,ar.account_id,ar.original_cents,ar.due_on,ar.charge_evidence_sha256,ar.legacy_reference)
    IS DISTINCT FROM(cutover,row.id,row.customer_id,row.customer_id,row.account_id,(row.basis->'source'->>'remainingCents')::bigint,
     (row.basis->'source'->>'originalDueOn')::date,row.basis->'source'->'chargeEvidence'->>'sha256',row.basis->'source'->>'legacyReference') THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_RECEIVABLE_REQUIRED'; END IF;
  ELSIF row.source_kind='customer_funds' THEN
   SELECT l.*,o.opening_root_id,o.opening_cutover_id AS root_cutover,o.payment_id,p.origin_id AS partition_origin,
    p.first_cent,p.last_cent INTO lot FROM crest.customer_fund_lots l
    JOIN crest.funding_origins o ON o.business_id=l.business_id AND o.id=l.origin_id
    JOIN crest.funding_partitions p ON p.business_id=l.business_id AND p.id=l.parent_partition_id
    WHERE l.business_id=business AND l.id=row.fund_lot_id;
   IF lot.id IS NULL OR lot.payment_id IS NOT NULL
    OR(lot.opening_cutover_id,lot.root_cutover,lot.opening_root_id,lot.opening_item_id,lot.customer_id,lot.account_id,lot.mapping_id,
     lot.original_cents,lot.opening_refundable_cents,lot.opening_refund_evidence,lot.partition_origin,lot.last_cent-lot.first_cent+1)
    IS DISTINCT FROM(cutover,cutover,(row.basis->'source'->'root'->>'rootId')::uuid,row.source_item_id,row.customer_id,row.account_id,row.fixed_mapping_id,
     (row.basis->'source'->'item'->>'heldCents')::bigint,(row.basis->'source'->'item'->>'refundableCeilingCents')::bigint,
     row.basis->'source'->'item'->'refundEvidence',lot.origin_id,(row.basis->'source'->'item'->>'heldCents')::bigint) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_FUNDS_REQUIRED'; END IF;
  ELSIF row.source_kind='supplier_payable' THEN
   SELECT * INTO payable FROM crest.supplier_payables p WHERE p.business_id=business AND p.id=row.supplier_payable_id;
   IF payable.id IS NULL OR num_nonnulls(payable.bill_id,payable.bill_revision,payable.original_id)<>0
    OR(payable.opening_cutover_id,payable.opening_bill_id,payable.payable_account_id,payable.payable_mapping_id,payable.gross_cents,payable.operation_id,payable.created_by)
    IS DISTINCT FROM(cutover,row.source_item_id,row.account_id,row.fixed_mapping_id,(row.basis->'source'->>'remainingCents')::bigint,saved.operation_id,saved.posted_by)
    OR payable.review IS DISTINCT FROM jsonb_build_object('profile','crest.opening-payable-reference.v1','cutoverId',cutover,'billId',row.source_item_id)
    OR cardinality(payable.duplicate_payable_ids)<>0 OR payable.distinct_reason IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_PAYABLE_REQUIRED'; END IF;
  END IF;
 END LOOP;
 -- Reject orphan shared rows and preserve the exact retained root inventory.
 IF(SELECT count(*) FROM crest.opening_receivable_origins o WHERE o.business_id=business AND o.cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='receivable')
  OR(SELECT count(*) FROM crest.customer_fund_lots l WHERE l.business_id=business AND l.opening_cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='customer_funds')
  OR(SELECT count(*) FROM crest.supplier_payables p WHERE p.business_id=business AND p.opening_cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='supplier_payable')
  OR(SELECT count(*) FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_cutover_id=cutover)
   <>coalesce(jsonb_array_length(approved.source_material->'context'->'customerFunds'->'evidence'->'roots'),0) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_ORIGIN_INVENTORY_REQUIRED'; END IF;
 FOR root IN SELECT value FROM jsonb_array_elements(approved.source_material->'context'->'customerFunds'->'evidence'->'roots') LOOP
  SELECT * INTO funding FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_root_id=(root->>'rootId')::uuid AND o.opening_cutover_id=cutover;
  SELECT CASE WHEN count(DISTINCT i->>'customerId')=1 THEN min(i->>'customerId')::uuid END INTO expected_customer FROM jsonb_array_elements(root->'items') i;
  IF funding.id IS NULL OR(funding.cents,funding.currency,funding.customer_id) IS DISTINCT FROM((root->>'heldCents')::bigint,'USD',expected_customer)
   OR(SELECT count(*) FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=funding.id)<>jsonb_array_length(root->'items')
   OR EXISTS(SELECT FROM(SELECT p.position,p.first_cent,p.last_cent,row_number() OVER(ORDER BY p.position) AS expected_position,
     coalesce(lag(p.last_cent) OVER(ORDER BY p.position),0)+1 AS expected_first FROM crest.funding_partitions p
     WHERE p.business_id=business AND p.origin_id=funding.id) p WHERE p.position<>p.expected_position OR p.first_cent<>p.expected_first)
   OR EXISTS(SELECT FROM crest.funding_partitions p LEFT JOIN crest.customer_fund_lots l
     ON l.business_id=p.business_id AND l.parent_partition_id=p.id AND l.opening_cutover_id=cutover
     WHERE p.business_id=business AND p.origin_id=funding.id
      AND(l.id IS NULL OR l.opening_item_id::text IS DISTINCT FROM root->'items'->(p.position-1)->>'itemId'))
   OR(SELECT max(p.last_cent) FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=funding.id) IS DISTINCT FROM funding.cents THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_ROOT_COVERAGE_REQUIRED'; END IF;
 END LOOP;
END $verify$;

CREATE FUNCTION crest_private.check_opening_posting_row()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE cutover uuid;
BEGIN
 IF TG_TABLE_NAME='opening_cutovers' THEN cutover:=NEW.id;
 ELSIF TG_TABLE_NAME IN('operations','audit_events') THEN
  SELECT c.id INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=NEW.business_id AND c.operation_id=NEW.operation_id;
 ELSE cutover:=NEW.cutover_id;
 END IF;
 PERFORM crest_private.verify_opening_posting(NEW.business_id,cutover);RETURN NULL;
END $row$;
CREATE CONSTRAINT TRIGGER opening_cutover_complete AFTER INSERT ON crest.opening_cutovers DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE CONSTRAINT TRIGGER opening_component_complete AFTER INSERT ON crest.opening_posted_components DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE CONSTRAINT TRIGGER opening_ar_origin_complete AFTER INSERT ON crest.opening_receivable_origins DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE CONSTRAINT TRIGGER opening_operation_complete AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.opening.post') EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE CONSTRAINT TRIGGER opening_audit_complete AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='opening_cutovers') EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE POLICY opening_post_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.opening.post');
CREATE POLICY opening_post_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='opening_cutovers');
GRANT SELECT(created_by) ON crest_private.operations TO crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner,crest_finance_integrity_owner;
ALTER FUNCTION crest_private.opening_cutover_receipt(crest.opening_cutovers) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_private.verify_opening_posting(uuid,uuid) OWNER TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.check_opening_posting_row() OWNER TO crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner,crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.opening_cutover_receipt(crest.opening_cutovers),crest_private.verify_opening_posting(uuid,uuid),crest_private.check_opening_posting_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_cutover_receipt(crest.opening_cutovers),crest_private.verify_opening_posting(uuid,uuid) TO crest_finance_integrity_owner;
