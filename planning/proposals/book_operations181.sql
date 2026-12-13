-- A plan is never an authorization. Require a fresh owner, an unchanged
-- review after acquiring the posting lock, and one atomic audit receipt.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.book_receipt181(d crest.book_adjustments)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $sql$
  SELECT jsonb_build_object('schemaVersion',1,'state','posted','businessId',d.business_id,
    'actorId',d.created_by,'recoveryEpoch',d.review->'recoveryEpoch','operationId',d.operation_id,
    'id',d.id,'eventId',d.event_id,'kind',d.kind,'template',d.review->>'template',
    'costLineId',d.cost_line_id,'reversesId',d.reverses_id,'cents',d.cents::text,
    'effectiveOn',d.effective_on,'sourceSha256',d.source_sha256)
$sql$;
REVOKE ALL ON FUNCTION crest_private.book_receipt181(crest.book_adjustments) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.book_receipt181(crest.book_adjustments)
  TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

CREATE FUNCTION crest_private.book_post181(
  tenant uuid,actor uuid,epoch uuid,operation uuid,zone text,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  input jsonb:=body->'input'; review jsonb; d crest.book_adjustments;
  locked record; bundle uuid; journal uuid; evidence uuid; movement uuid; money jsonb; proof jsonb;
BEGIN
  IF input->>'kind'='split_purchase' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(tenant::text||(input->>'targetId'),0));
  END IF;
  SELECT * INTO STRICT locked FROM crest_private.require_open_accounting_period(tenant,(input->>'effectiveOn')::date,zone);
  review:=crest_private.book_prepare181(tenant,actor,epoch,zone,input);
  IF (body->>'reviewSha256',locked.period_id::text,locked.generation::text)
     IS DISTINCT FROM (review->>'sha256',review->>'periodId',review->>'generation')
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='BOOK_REVIEW_CHANGED'; END IF;
  d.business_id:=tenant;d.id:=(body->>'id')::uuid;d.operation_id:=operation;d.created_by:=actor;
  d.event_id:=gen_random_uuid();d.kind:=input->>'kind';
  d.cost_line_id:=(input->>'costLineId')::uuid;d.reverses_id:=(input->>'reversesId')::uuid;
  d.cents:=(input->>'cents')::bigint;d.effective_on:=(input->>'effectiveOn')::date;
  d.schedule_sha256:=input#>>'{schedule,sha256}';d.item_reference:=input->>'itemReference';
  d.review:=review;d.request:=body;
  d.created_at:=clock_timestamp();d.source_sha256:=crest_private.book_digest181(d);
  INSERT INTO crest.book_adjustments SELECT d.*;
  INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
    SELECT tenant,coalesce(max(commit_sequence),0)+1,epoch,actor,operation
    FROM crest.atomic_finance_groups WHERE business_id=tenant RETURNING id INTO bundle;
  money:=review->'money';
  IF money IS NOT NULL AND money<>'null'::jsonb THEN
    proof:=input#>'{detail,money}';
    INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,
      external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
    VALUES(tenant,money->>'providerNamespace',(money->>'accountId')::uuid,proof->>'idNamespace',
      proof->>'externalId',proof->>'rawReference','exact_case_v1',d.effective_on,(money->>'signedCents')::bigint,'USD')
      RETURNING id INTO evidence;
  END IF;
  IF d.kind='split_purchase' THEN
    INSERT INTO crest.posted_expenses(id,business_id,expense_id,expense_revision,incurred_on,paid_on,gross_cents,purchase_tax_cents,
      purchase_tax_treatment,mapping_id,expense_account_id,channel_version_id,money_account_id,evidence_id,receipt_id,receipt_revision,
      missing_receipt_reason,unknown_vendor_reason,review_reason,operation_id,created_by)
    VALUES(d.id,tenant,(input->>'targetId')::uuid,(input#>>'{detail,revision}')::bigint,d.effective_on,d.effective_on,d.cents,
      (input#>>'{detail,taxCents}')::bigint,input#>>'{detail,taxTreatment}',(review#>>'{lines,0,mappingId}')::uuid,
      (review#>>'{lines,0,accountId}')::uuid,(money->>'versionId')::uuid,(money->>'accountId')::uuid,evidence,
      (input#>>'{detail,receiptId}')::uuid,CASE WHEN input#>>'{detail,receiptId}' IS NOT NULL THEN 2 END,
      input#>>'{detail,missingReceiptReason}',input#>>'{detail,unknownVendorReason}',input->>'reason',operation,actor);
  END IF;
  INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,
    effective_on,time_zone,template,template_version,posted_expense_id)
  VALUES(d.event_id,tenant,bundle,1,locked.period_id,locked.generation,d.effective_on,zone,review->>'template',1,
    CASE WHEN d.kind='split_purchase' THEN d.id END);
  IF review->>'funding'='contribution' THEN
    INSERT INTO crest.owner_contribution_lots(id,business_id,event_id,owner_actor_id,account_id,cents)
    VALUES(d.event_id,tenant,d.event_id,actor,(review#>>'{lines,1,accountId}')::uuid,d.cents);
  ELSIF review->>'funding'='reimbursement_due' THEN
    INSERT INTO crest.owner_obligations(id,business_id,event_id,owner_actor_id,account_id,cents)
    VALUES(d.event_id,tenant,d.event_id,actor,(review#>>'{lines,1,accountId}')::uuid,d.cents);
  END IF;
  IF d.kind IN ('owner_ap_payment','reduce_supplier_bill') THEN
    PERFORM crest_private.verify_supplier_payable_capacity(tenant,(input->>'targetId')::uuid);
  END IF;
  IF evidence IS NOT NULL THEN
    INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
    VALUES(tenant,d.event_id,(money->>'accountId')::uuid,evidence,(money->>'signedCents')::bigint)
    RETURNING id INTO movement;
  END IF;
  INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(tenant,d.event_id,1) RETURNING id INTO journal;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id)
  SELECT tenant,journal,(x->>'accountId')::uuid,x->>'purpose',(x->>'debitCents')::bigint,
    (x->>'creditCents')::bigint,(x->>'mappingId')::uuid,CASE WHEN x->>'purpose'='book_money' THEN movement END
    FROM jsonb_array_elements(review->'lines') x;
  RETURN crest_private.book_receipt181(d);
END $sql$;
REVOKE ALL ON FUNCTION crest_private.book_post181(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.save_book181(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  retiring boolean:=body->>'mode'='retire';
  command_name text:=CASE WHEN retiring THEN 'finance.books.retire' ELSE 'finance.books.post' END;
  auth jsonb;digest text;claimed uuid;saved crest_private.operations;receipt jsonb;id_key uuid;reason_key text;
BEGIN
  IF operation IS NULL OR body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>32768
    OR NOT crest_private.unclassified_uuid(body->'id') OR body->>'id'=operation::text
    OR (body->>'approvedBy',body->>'businessId',body->'schemaVersion') IS DISTINCT FROM (actor::text,business::text,'1'::jsonb)
    OR (CASE WHEN retiring THEN
      body-ARRAY['schemaVersion','businessId','id','mode','approvedBy','originalEpoch','reason']<>'{}'::jsonb
      OR NOT crest_private.unclassified_uuid(body->'originalEpoch')
      OR NOT crest_private.business_transfer_text(body->'reason',1000)
    ELSE
      body-ARRAY['schemaVersion','businessId','id','mode','approvedBy','input','reviewSha256']<>'{}'::jsonb
      OR body->>'mode' IS DISTINCT FROM 'post' OR NOT crest_private.book_valid181(body->'input')
      OR (jsonb_typeof(body->'reviewSha256')='string' AND body->>'reviewSha256'~'^[a-f0-9]{64}$') IS NOT TRUE
    END)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_INPUT_REQUIRED'; END IF;
  id_key:=(body->>'id')::uuid;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
    set_config('crest.operation_id',operation::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BOOK_OWNER_REQUIRED'; END IF;
  digest:=crest_private.clearing_hash177(jsonb_build_array(command_name,1,business,actor,epoch,body));
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
  ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
    SELECT * INTO saved FROM crest_private.operations o WHERE (o.business_id,o.operation_id,o.actor_id)=(business,operation,actor)
      AND o.command_type IN ('finance.books.post','finance.books.retire') AND o.state='committed';
    IF NOT FOUND OR (saved.result->>'recoveryEpoch',saved.result->>'id') IS DISTINCT FROM
      (CASE WHEN retiring THEN body->>'originalEpoch' ELSE epoch::text END,id_key::text)
      OR (NOT retiring AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
  IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business
      AND o.command_type IN ('finance.books.post','finance.books.retire') AND o.state='committed'
      AND o.result->>'id'=id_key::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_REFERENCE_ALREADY_REVIEWED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  IF retiring THEN
    reason_key:=body->>'reason';
    receipt:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,
      'operationId',operation,'id',id_key,'recoveryEpoch',body->'originalEpoch','reviewEpoch',epoch);
  ELSE
    reason_key:=body#>>'{input,reason}';
    receipt:=crest_private.book_post181(business,actor,epoch,operation,auth->>'timezone',body);
  END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
    entity_version,action,reason,delta,origin)
  VALUES(business,operation,actor,actor,'book_adjustments',id_key,1,
    CASE WHEN retiring THEN 'retire' ELSE 'post' END,
    reason_key,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
    WHERE (business_id,operation_id)=(business,operation);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_COMMIT_REQUIRED'; END IF;
  RETURN jsonb_build_object('state','committed','receipt',receipt);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.save_book181(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_book181(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
