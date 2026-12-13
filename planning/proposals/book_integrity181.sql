-- Independently reconstruct the reviewed accounts, periods, source ranges
-- and exact multiset of posted lines. Also used when replaying a backup.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_book181(tenant uuid,event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  d crest.book_adjustments; e crest.financial_events; g crest.atomic_finance_groups;
  o crest_private.operations; input jsonb; review jsonb; receipt jsonb; journal uuid;
  money jsonb; proof jsonb; movement uuid;
BEGIN
  SELECT * INTO d FROM crest.book_adjustments x WHERE (x.business_id,x.event_id)=(tenant,event);
  IF d.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_SOURCE_REQUIRED'; END IF;
  SELECT * INTO STRICT e FROM crest.financial_events x WHERE (x.business_id,x.id)=(tenant,event);
  SELECT * INTO STRICT g FROM crest.atomic_finance_groups x WHERE (x.business_id,x.id)=(tenant,e.group_id);
  SELECT * INTO STRICT o FROM crest_private.operations x WHERE (x.business_id,x.operation_id)=(tenant,d.operation_id);
  input:=d.request->'input';review:=d.review;receipt:=crest_private.book_receipt181(d);
  IF NOT crest_private.book_valid181(input) OR d.source_sha256<>crest_private.book_digest181(d)
    OR d.request IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',tenant,'id',d.id,
      'mode','post','input',input,'approvedBy',d.created_by,'reviewSha256',crest_private.clearing_hash177(review-'sha256'))
    OR (d.kind,d.cost_line_id::text,d.reverses_id::text,d.cents::text,d.effective_on::text,d.item_reference,d.schedule_sha256)
      IS DISTINCT FROM (input->>'kind',input->>'costLineId',input->>'reversesId',input->>'cents',input->>'effectiveOn',
        input->>'itemReference',input#>>'{schedule,sha256}')
    OR (e.event_sequence,e.template,e.template_version,e.effective_on,e.period_id::text,e.period_generation::text)
      IS DISTINCT FROM (1,review->>'template',1,d.effective_on,review->>'periodId',review->>'generation')
    OR d.created_at>g.created_at OR g.created_at>e.posted_at
    OR (g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM (d.operation_id,d.created_by,o.recovery_epoch)
    OR (o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.result,o.payload_hash)
       IS DISTINCT FROM ('finance.books.post','committed',1,1,d.created_by,receipt,
         crest_private.clearing_hash177(jsonb_build_array('finance.books.post',1,tenant,d.created_by,o.recovery_epoch,d.request)))
    OR (SELECT count(*) FROM crest.financial_events x WHERE (x.business_id,x.group_id)=(tenant,g.id))<>1
    OR (SELECT count(*) FROM crest_private.audit_events a WHERE
      (a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)
      =(tenant,d.operation_id,d.created_by,d.created_by,'book_adjustments',d.id,1,'post',input->>'reason')
      AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REVIEW_PROOF_REQUIRED'; END IF;
  IF review IS DISTINCT FROM crest_private.book_prepare181(tenant,d.created_by,g.recovery_epoch,e.time_zone,
    input,g.created_at,g.commit_sequence)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_PLAN_PROOF_REQUIRED'; END IF;
  money:=review->'money';
  IF money IS NOT NULL AND money<>'null'::jsonb THEN
    proof:=input#>'{detail,money}';
    SELECT m.id INTO STRICT movement FROM crest.money_movements m
    JOIN crest.external_money_evidence x ON (x.business_id,x.id)=(m.business_id,m.evidence_id)
    WHERE (m.business_id,m.event_id,m.account_id,m.signed_cents)=
      (tenant,event,(money->>'accountId')::uuid,(money->>'signedCents')::bigint)
      AND (x.provider_namespace,x.external_account_id,x.id_namespace,x.external_id,x.raw_reference,x.normalization_rule,
         x.confirmed_on,x.signed_cents,x.currency)=
        (money->>'providerNamespace',m.account_id,proof->>'idNamespace',proof->>'externalId',proof->>'rawReference',
         'exact_case_v1',d.effective_on,m.signed_cents,'USD')
      AND num_nonnulls(m.business_transfer_leg_id,m.opening_transfer_settlement_id,m.money_account_fee_id,
        m.unclassified_money_item_id,x.zero_net_receipt_payment_id)=0;
  END IF;
  IF (review->>'funding' IS NOT DISTINCT FROM 'contribution') IS DISTINCT FROM EXISTS(
    SELECT FROM crest.owner_contribution_lots l WHERE (l.business_id,l.id,l.event_id,l.owner_actor_id,l.account_id,l.cents)=
      (tenant,event,event,d.created_by,(review#>>'{lines,1,accountId}')::uuid,d.cents)
      AND num_nonnulls(l.source_funding_split_id,l.source_correction_id,l.source_actual_return_id,l.clearing_decision_id)=0)
    OR (review->>'funding' IS NOT DISTINCT FROM 'reimbursement_due') IS DISTINCT FROM EXISTS(
    SELECT FROM crest.owner_obligations o2 WHERE (o2.business_id,o2.id,o2.event_id,o2.owner_actor_id,o2.account_id,o2.cents)=
      (tenant,event,event,d.created_by,(review#>>'{lines,1,accountId}')::uuid,d.cents)
      AND num_nonnulls(o2.source_funding_split_id,o2.source_correction_id,o2.source_opening_component_id)=0)
    OR (SELECT count(*) FROM crest.owner_contribution_lots l WHERE (l.business_id,l.event_id)=(tenant,event))
       + (SELECT count(*) FROM crest.owner_obligations x WHERE (x.business_id,x.event_id)=(tenant,event))
       <>(CASE WHEN review->>'funding' IS NULL THEN 0 ELSE 1 END)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_OWNER_FUNDING_REQUIRED'; END IF;
  IF e.posted_expense_id IS DISTINCT FROM (CASE WHEN d.kind='split_purchase' THEN d.id ELSE NULL::uuid END)
    OR (d.kind='split_purchase' AND NOT EXISTS(
      SELECT FROM crest.posted_expenses p JOIN crest.money_movements m ON (m.business_id,m.evidence_id)=(p.business_id,p.evidence_id)
      WHERE (p.business_id,p.id,m.id)=(tenant,d.id,movement)
        AND (p.expense_id,p.expense_revision,p.incurred_on,p.paid_on,p.gross_cents,p.purchase_tax_cents,p.purchase_tax_treatment,
          p.mapping_id,p.expense_account_id,p.channel_version_id,p.money_account_id,p.receipt_id,p.receipt_revision,
          p.missing_receipt_reason,p.unknown_vendor_reason,p.review_reason,p.operation_id,p.created_by)
        IS NOT DISTINCT FROM ((input->>'targetId')::uuid,(input#>>'{detail,revision}')::bigint,d.effective_on,d.effective_on,d.cents,
          (input#>>'{detail,taxCents}')::bigint,input#>>'{detail,taxTreatment}',(review#>>'{lines,0,mappingId}')::uuid,
          (review#>>'{lines,0,accountId}')::uuid,(money->>'versionId')::uuid,(money->>'accountId')::uuid,
          (input#>>'{detail,receiptId}')::uuid,CASE WHEN input#>>'{detail,receiptId}' IS NOT NULL THEN 2 END,
          input#>>'{detail,missingReceiptReason}',input#>>'{detail,unknownVendorReason}',input->>'reason',d.operation_id,d.created_by)))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_EXPENSE_PROOF_REQUIRED'; END IF;
  IF EXISTS(SELECT FROM crest.money_movements x WHERE (x.business_id,x.event_id)=(tenant,event)
      AND x.id IS DISTINCT FROM movement) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_MOVEMENT_REQUIRED'; END IF;
  SELECT j.id INTO STRICT journal FROM crest.journal_entries j
    WHERE (j.business_id,j.event_id)=(tenant,event) AND j.entry_sequence=1;
  IF EXISTS(SELECT FROM crest.journal_entries j WHERE (j.business_id,j.event_id)=(tenant,event) AND j.id<>journal)
    OR EXISTS(WITH expected AS (
        SELECT (x->>'accountId')::uuid,(x->>'mappingId')::uuid,x->>'purpose',(x->>'debitCents')::bigint,(x->>'creditCents')::bigint,
          CASE WHEN x->>'purpose'='book_money' THEN movement END
        FROM jsonb_array_elements(review->'lines') x
      ), actual AS (
        SELECT l.account_id,l.fixed_mapping_id,l.purpose,l.debit_cents,l.credit_cents,l.money_movement_id
        FROM crest.journal_lines l WHERE (l.business_id,l.entry_id)=(tenant,journal)
      )
      (TABLE expected EXCEPT ALL TABLE actual) UNION ALL (TABLE actual EXCEPT ALL TABLE expected))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_JOURNAL_REQUIRED'; END IF;
END $sql$;

CREATE FUNCTION crest_private.check_book181() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
BEGIN
  PERFORM crest_private.verify_book181(NEW.business_id,NEW.event_id);
  RETURN NULL;
END $sql$;
-- The original suspense commands and the unified register share the same
-- finance lock. A later legacy command must not release a disposed or reassigned basis.
CREATE FUNCTION crest_private.check_register181() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE focus uuid; event uuid;
BEGIN
  IF TG_TABLE_NAME='unclassified_capital_resolutions' THEN
    IF EXISTS(SELECT FROM crest.book_adjustments b WHERE b.business_id=NEW.business_id AND b.kind IN ('asset_purchase','capitalize','prepayment')
        AND (b.request#>>'{input,detail,subjectId}')::uuid=(NEW.schedule->>'subjectId')::uuid)
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REGISTER_DISTINCT_SUBJECT_REQUIRED'; END IF;
    RETURN NULL;
  ELSIF TG_TABLE_NAME='capital_recognition_events' THEN focus:=NEW.origin_id;event:=NEW.event_id;
  ELSE focus:=NEW.reverses_id;event:=NEW.event_id; END IF;
  IF EXISTS(SELECT FROM crest.book_adjustments b JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    JOIN crest.financial_events h ON (h.business_id,h.id)=(NEW.business_id,event)
    JOIN crest.atomic_finance_groups gh ON (gh.business_id,gh.id)=(h.business_id,h.group_id)
    WHERE b.business_id=NEW.business_id AND (b.request#>>'{input,targetId}')::uuid=focus
      AND b.kind IN ('disposal','supplier_credit','depreciation','release') AND g.commit_sequence<=gh.commit_sequence)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REGISTER_REVIEW_REQUIRED'; END IF;
  RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.check_register181() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_register181() TO crest_schema_owner;
REVOKE ALL ON FUNCTION crest_private.verify_book181(uuid,uuid),crest_private.check_book181() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_book181() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER book_capital_subject AFTER INSERT ON crest.unclassified_capital_resolutions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_register181();
CREATE CONSTRAINT TRIGGER book_capital_owner AFTER INSERT ON crest.capital_recognition_events
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_register181();
CREATE CONSTRAINT TRIGGER book_capital_reversal AFTER INSERT ON crest.unclassified_outflow_resolutions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.action='reverse' AND NEW.cause IN ('fixed_asset','prepaid'))
  EXECUTE FUNCTION crest_private.check_register181();
CREATE CONSTRAINT TRIGGER book_proof AFTER INSERT ON crest.book_adjustments
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_book181();
RESET ROLE;
