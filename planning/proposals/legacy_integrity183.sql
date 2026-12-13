-- Recompute from the original input and the records visible at posting.
-- Trigger dispatch also checks the child rows so an anonymous source, an
-- extra partition or a later journal line cannot impersonate this workflow.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_legacy183(tenant uuid,ref uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
 d crest.legacy_settlements; o crest_private.operations; e crest.financial_events; g crest.atomic_finance_groups;
 input jsonb; review jsonb; receipt jsonb; zone text; money jsonb; proof jsonb; line jsonb;
 lot uuid; ar uuid; movement uuid; journal uuid; creates_lot boolean; uses_lot boolean;
BEGIN
 SELECT * INTO d FROM crest.legacy_settlements x WHERE (x.business_id,x.id)=(tenant,ref);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_SOURCE_REQUIRED'; END IF;
 SELECT * INTO STRICT o FROM crest_private.operations x WHERE (x.business_id,x.operation_id)=(tenant,d.operation_id);
 SELECT c.time_zone INTO STRICT zone FROM crest.opening_cutovers c WHERE (c.business_id,c.id)=(tenant,d.cutover_id);
 input:=d.request->'input';
 review:=crest_private.legacy_plan183(tenant,d.created_by,o.recovery_epoch,zone,input,d.created_at);
 receipt:=crest_private.legacy_receipt183(d);
 IF d.review IS DISTINCT FROM review OR d.source_sha256<>crest_private.legacy_digest183(d)
  OR d.request IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',tenant,'id',ref,
    'mode','post','input',input,'approvedBy',d.created_by,'reviewSha256',review->>'sha256')
  OR (d.kind,d.effective_on::text,d.cents::text,d.customer_id::text,d.cutover_id::text,
        d.root_id::text,d.part::text,d.target_id::text,d.first_cent::text,d.last_cent::text)
    IS DISTINCT FROM (input->>'kind',input->>'effectiveOn',input->>'cents',review->>'customerId',review->>'cutoverId',
        coalesce(review->>'rootId',ref::text),review->>'part',review->>'targetId',review->>'firstCent',review->>'lastCent')
  OR (o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.created_by,o.origin,o.result,o.payload_hash)
    IS DISTINCT FROM ('finance.legacy.post','committed',1,1,d.created_by,d.created_by,'manual',receipt,
      crest_private.clearing_hash177(jsonb_build_array('finance.legacy.post',1,tenant,d.created_by,o.recovery_epoch,d.request)))
  OR (SELECT count(*) FROM crest_private.audit_events a WHERE
     (a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)
       =(tenant,d.operation_id,d.created_by,d.created_by,'legacy_settlements',ref,1,
         CASE WHEN d.kind='register' THEN 'record' ELSE 'post' END,input->>'reason','manual')
     AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_PROOF_REQUIRED'; END IF;

 creates_lot:=d.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery');
 uses_lot:=d.kind IN ('payout','fund_failure','credit_reversal','tip_restoration');
 IF creates_lot IS DISTINCT FROM EXISTS(SELECT FROM crest.customer_fund_lots x WHERE (x.business_id,x.id)=(tenant,ref))
  OR uses_lot IS DISTINCT FROM EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.id)=(tenant,ref))
  OR (d.kind='charge_failure') IS DISTINCT FROM EXISTS(SELECT FROM crest.receivable_items x WHERE (x.business_id,x.id)=(tenant,ref))
  OR (d.kind='register') IS DISTINCT FROM EXISTS(SELECT FROM crest.funding_origins x WHERE (x.business_id,x.id)=(tenant,ref))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_KIND_REQUIRED'; END IF;
 IF d.kind='register' THEN
  IF EXISTS(SELECT FROM crest.atomic_finance_groups x WHERE (x.business_id,x.operation_id)=(tenant,d.operation_id))
   OR EXISTS(SELECT FROM crest.financial_events x WHERE (x.business_id,x.id)=(tenant,ref))
   OR NOT EXISTS(SELECT FROM crest.funding_origins x
      WHERE (x.business_id,x.id,x.customer_id,x.currency,x.cents)=(tenant,ref,d.customer_id,'USD',d.cents)
       AND num_nonnulls(x.payment_id,x.opening_root_id,x.opening_cutover_id)=0)
   OR EXISTS(WITH expected AS (
       SELECT idx,(x->>'firstCent')::bigint,(x->>'lastCent')::bigint FROM jsonb_array_elements(review->'schedule') WITH ORDINALITY a(x,idx)
      ), actual AS (
       SELECT x.position,x.first_cent,x.last_cent FROM crest.funding_partitions x WHERE (x.business_id,x.origin_id)=(tenant,ref)
      ) (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_PARTITIONS_REQUIRED'; END IF;
  RETURN;
 END IF;

 SELECT * INTO STRICT e FROM crest.financial_events x WHERE (x.business_id,x.id)=(tenant,d.event_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups x WHERE (x.business_id,x.id)=(tenant,e.group_id);
 IF (e.event_sequence,e.template,e.template_version,e.time_zone,e.effective_on,e.period_id::text,e.period_generation::text)
    IS DISTINCT FROM (1,review->>'template',1,zone,d.effective_on,review->>'periodId',review->>'generation')
  OR d.created_at>g.created_at OR g.created_at>e.posted_at
  OR (g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM (d.operation_id,d.created_by,o.recovery_epoch)
  OR (SELECT count(*) FROM crest.financial_events x WHERE (x.business_id,x.group_id)=(tenant,g.id))<>1
  OR EXISTS(SELECT FROM jsonb_each(to_jsonb(e)) z WHERE right(z.key,3)='_id' AND z.value<>'null'
             AND z.key NOT IN ('business_id','period_id','group_id'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_EVENT_REQUIRED'; END IF;

 IF d.kind IN ('charge_failure','charge_recovery') THEN
  ar:=coalesce(d.target_id,ref);
  SELECT x INTO STRICT line FROM jsonb_array_elements(review->'lines') x WHERE x->>'purpose'='legacy_ar';
  IF NOT EXISTS(SELECT FROM crest.receivable_items x WHERE
    (x.business_id,x.id,x.customer_id,x.account_id,x.due_on)=(tenant,ar,d.customer_id,(line->>'accountId')::uuid,(review->>'dueOn')::date)
    AND x.invoice_id IS NULL AND x.opening_origin_id IS NULL AND (ar<>ref OR x.original_cents=d.cents))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_AR_REQUIRED';END IF;
 ELSIF creates_lot OR uses_lot THEN
  lot:=CASE WHEN creates_lot THEN ref ELSE d.target_id END;
  SELECT x INTO STRICT line FROM jsonb_array_elements(review->'lines') x WHERE x->>'purpose'='legacy_funds';
  IF NOT EXISTS(SELECT FROM crest.customer_fund_lots x WHERE
     (x.business_id,x.id,x.customer_id,x.origin_id,x.parent_partition_id,x.account_id,x.mapping_id)=
     (tenant,lot,d.customer_id,d.root_id,(review->>'partitionId')::uuid,(line->>'accountId')::uuid,(line->>'mappingId')::uuid)
     AND (NOT creates_lot OR x.original_cents=d.cents)
     AND num_nonnulls(x.unapplication_id,x.receipt_event_id,x.receipt_tip_event_id,x.collection_failure_recredit_event_id,
       x.collection_failure_settlement_component_id,x.opening_cutover_id,x.opening_item_id,x.opening_refundable_cents,
       x.opening_refund_evidence,x.clearing_decision_id)=0)
    OR (uses_lot AND NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE
       (x.business_id,x.id,x.fund_lot_id,x.first_cent,x.last_cent)=(tenant,ref,lot,d.first_cent,d.last_cent)
       AND num_nonnulls(x.fund_application_id,x.tip_realization_id,x.service_refund_id,x.excess_return_id,
         x.collection_failure_component_id,x.clearing_decision_id)=0))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_FUNDS_REQUIRED';END IF;
 END IF;

 money:=review->'money';
 IF money<>'null'::jsonb THEN
  proof:=input->'money';
  SELECT m.id INTO STRICT movement FROM crest.money_movements m
   JOIN crest.external_money_evidence x ON (x.business_id,x.id)=(m.business_id,m.evidence_id)
   WHERE (m.business_id,m.event_id,m.account_id,m.signed_cents)=
    (tenant,ref,(money->>'accountId')::uuid,(money->>'signedCents')::bigint)
    AND (x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,
      x.confirmed_on,x.signed_cents,x.currency)=
      (money->>'providerNamespace',m.account_id,proof->>'idNamespace',proof->>'externalId',proof->>'rawReference',
       'exact_case_v1',d.effective_on,m.signed_cents,'USD')
    AND num_nonnulls(m.business_transfer_leg_id,m.opening_transfer_settlement_id,m.money_account_fee_id,
      m.unclassified_money_item_id,x.zero_net_receipt_payment_id)=0;
 END IF;
 IF input->>'feeCents'<>'0' AND NOT EXISTS(SELECT FROM crest.fee_components c WHERE
    (c.business_id,c.id,c.event_id,c.created_by,c.cents::text,c.mode,c.id_namespace,c.external_id,c.evidence_reference,c.evidence_sha256)
     =(tenant,ref,ref,d.created_by,input->>'feeCents','embedded',input#>>'{feeIdentity,namespace}',input#>>'{feeIdentity,id}',
       input#>>'{feeIdentity,evidence,reference}',input#>>'{feeIdentity,evidence,sha256}'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_FEE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.money_movements x WHERE (x.business_id,x.event_id)=(tenant,ref) AND x.id IS DISTINCT FROM movement)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_MOVEMENT_REQUIRED'; END IF;
 SELECT j.id INTO STRICT journal FROM crest.journal_entries j
   WHERE (j.business_id,j.event_id)=(tenant,ref) AND j.entry_sequence=1;
 IF EXISTS(SELECT FROM crest.journal_entries x WHERE (x.business_id,x.event_id)=(tenant,ref) AND x.id<>journal)
   OR EXISTS(WITH expected AS (
     SELECT (x->>'accountId')::uuid,(x->>'mappingId')::uuid,x->>'purpose',(x->>'debitCents')::bigint,(x->>'creditCents')::bigint,
       CASE WHEN x->>'purpose'='legacy_money' THEN movement END,
       CASE WHEN x->>'purpose'='legacy_ar' THEN ar END,CASE WHEN x->>'purpose'='legacy_funds' THEN lot END
     FROM jsonb_array_elements(review->'lines') x
    ), actual AS (
     SELECT x.account_id,x.fixed_mapping_id,x.purpose,x.debit_cents,x.credit_cents,x.money_movement_id,x.receivable_id,x.fund_lot_id
      FROM crest.journal_lines x WHERE (x.business_id,x.entry_id)=(tenant,journal)
    ) (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_JOURNAL_REQUIRED'; END IF;
END $sql$;
CREATE FUNCTION crest_private.check_legacy183() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
BEGIN
 PERFORM crest_private.verify_legacy183(NEW.business_id,NEW.id);
 RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.verify_legacy183(uuid,uuid),crest_private.check_legacy183() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_legacy183() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER legacy_proof183 AFTER INSERT ON crest.legacy_settlements
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_legacy183();
CREATE CONSTRAINT TRIGGER legacy_range183 AFTER INSERT ON crest.fund_lot_range_consumptions
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
 WHEN (num_nonnulls(NEW.fund_application_id,NEW.tip_realization_id,NEW.service_refund_id,NEW.excess_return_id,
   NEW.collection_failure_component_id,NEW.clearing_decision_id)=0)
 EXECUTE FUNCTION crest_private.check_legacy183();
RESET ROLE;
