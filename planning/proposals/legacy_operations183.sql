RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.legacy_post183(tenant uuid,actor uuid,epoch uuid,operation uuid,zone text,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
 input jsonb:=body->'input';review jsonb;d crest.legacy_settlements;
 locked record;bundle uuid;journal uuid;evidence uuid;movement uuid;money jsonb;proof jsonb;
 line jsonb;ar uuid;lot uuid;
BEGIN
 review:=crest_private.legacy_plan183(tenant,actor,epoch,zone,input);
 IF body->>'reviewSha256' IS DISTINCT FROM review->>'sha256' THEN
   RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='LEGACY_REVIEW_CHANGED';
 END IF;
 d.business_id:=tenant;d.id:=(body->>'id')::uuid;d.operation_id:=operation;d.created_by:=actor;
 d.kind:=input->>'kind';d.cents:=(input->>'cents')::bigint;d.effective_on:=(input->>'effectiveOn')::date;
 d.customer_id:=(review->>'customerId')::uuid;d.cutover_id:=(review->>'cutoverId')::uuid;
 d.root_id:=coalesce((review->>'rootId')::uuid,d.id);d.target_id:=(review->>'targetId')::uuid;
 d.part:=(review->>'part')::integer;d.first_cent:=(review->>'firstCent')::bigint;d.last_cent:=(review->>'lastCent')::bigint;
 d.review:=review;d.request:=body;
 IF d.kind<>'register' THEN
  SELECT * INTO STRICT locked FROM crest_private.require_open_accounting_period(tenant,d.effective_on,zone);
  IF (locked.period_id::text,locked.generation::text) IS DISTINCT FROM (review->>'periodId',review->>'generation')
   THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='LEGACY_REVIEW_CHANGED'; END IF;
  d.event_id:=d.id;
 END IF;
 d.created_at:=clock_timestamp();
 IF EXISTS(SELECT FROM crest.legacy_settlements x WHERE x.business_id=tenant AND x.created_at>=d.created_at) THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='LEGACY_CLOCK_REQUIRED';
 END IF;
 d.source_sha256:=crest_private.legacy_digest183(d);
 INSERT INTO crest.legacy_settlements SELECT d.*;
 IF d.kind='register' THEN
  INSERT INTO crest.funding_origins(business_id,id,customer_id,cents,currency) VALUES(tenant,d.id,d.customer_id,d.cents,'USD');
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
   SELECT tenant,d.id,idx,(x->>'firstCent')::bigint,(x->>'lastCent')::bigint FROM jsonb_array_elements(review->'schedule') WITH ORDINALITY a(x,idx);
  RETURN crest_private.legacy_receipt183(d);
 END IF;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
   SELECT tenant,coalesce(max(commit_sequence),0)+1,epoch,actor,operation
   FROM crest.atomic_finance_groups WHERE business_id=tenant RETURNING id INTO bundle;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,
   effective_on,time_zone,template,template_version)
 VALUES(d.id,tenant,bundle,1,locked.period_id,locked.generation,d.effective_on,zone,review->>'template',1);

 IF d.kind IN ('charge_failure','charge_recovery') THEN
  ar:=CASE WHEN d.kind='charge_failure' THEN d.id ELSE d.target_id END;
  IF d.kind='charge_failure' THEN
   SELECT x INTO STRICT line FROM jsonb_array_elements(review->'lines') x WHERE x->>'purpose'='legacy_ar';
   INSERT INTO crest.receivable_items(id,business_id,account_id,customer_id,original_cents,due_on)
   VALUES(ar,tenant,(line->>'accountId')::uuid,d.customer_id,d.cents,(review->>'dueOn')::date);
  END IF;
 ELSIF d.kind IN ('service_credit','tip_to_funds','fund_recovery','payout_failed') THEN
  lot:=d.id;
  SELECT x INTO STRICT line FROM jsonb_array_elements(review->'lines') x WHERE x->>'purpose'='legacy_funds';
  INSERT INTO crest.customer_fund_lots(id,business_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents)
  VALUES(lot,tenant,d.root_id,(review->>'partitionId')::uuid,d.customer_id,(line->>'accountId')::uuid,(line->>'mappingId')::uuid,d.cents);
 ELSIF d.kind IN ('payout','fund_failure','credit_reversal','tip_restoration') THEN
  lot:=d.target_id;
  INSERT INTO crest.fund_lot_range_consumptions(id,business_id,fund_lot_id,first_cent,last_cent)
  VALUES(d.id,tenant,lot,d.first_cent,d.last_cent);
 END IF;
 money:=review->'money';proof:=input->'money';
 IF money<>'null' THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,
    external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
   VALUES(tenant,money->>'providerNamespace',(money->>'accountId')::uuid,proof->>'idNamespace',
    proof->>'externalId',proof->>'rawReference','exact_case_v1',d.effective_on,(money->>'signedCents')::bigint,'USD')
   RETURNING id INTO evidence;
  INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
   VALUES(tenant,d.id,(money->>'accountId')::uuid,evidence,(money->>'signedCents')::bigint) RETURNING id INTO movement;
 END IF;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(tenant,d.id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,
    fixed_mapping_id,money_movement_id,receivable_id,fund_lot_id)
   SELECT tenant,journal,(x->>'accountId')::uuid,x->>'purpose',(x->>'debitCents')::bigint,
    (x->>'creditCents')::bigint,(x->>'mappingId')::uuid,CASE WHEN x->>'purpose'='legacy_money' THEN movement END,
    CASE WHEN x->>'purpose'='legacy_ar' THEN ar END,CASE WHEN x->>'purpose'='legacy_funds' THEN lot END
    FROM jsonb_array_elements(review->'lines') x;
 RETURN crest_private.legacy_receipt183(d);
END $sql$;
REVOKE ALL ON FUNCTION crest_private.legacy_post183(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_legacy183(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  retiring boolean:=body->>'mode'='retire';
  command_name text:=CASE WHEN retiring THEN 'finance.legacy.retire' ELSE 'finance.legacy.post' END;
  auth jsonb;digest text;claimed uuid;saved crest_private.operations;receipt jsonb;id_key uuid;reason_key text;fee_line uuid;fee jsonb;fee_result jsonb;
BEGIN
  IF operation IS NULL OR body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>65536
    OR NOT crest_private.unclassified_uuid(body->'id') OR body->>'id'=operation::text
    OR (body->>'approvedBy',body->>'businessId',body->'schemaVersion') IS DISTINCT FROM (actor::text,business::text,'1'::jsonb)
    OR (CASE WHEN retiring THEN
      body-ARRAY['schemaVersion','businessId','id','mode','approvedBy','originalEpoch','reason']<>'{}'::jsonb
      OR NOT crest_private.unclassified_uuid(body->'originalEpoch')
      OR NOT crest_private.business_transfer_text(body->'reason',1000)
    ELSE
      body-ARRAY['schemaVersion','businessId','id','mode','approvedBy','input','reviewSha256']<>'{}'::jsonb
      OR body->>'mode' IS DISTINCT FROM 'post' OR NOT crest_private.legacy_valid183(body->'input')
      OR (jsonb_typeof(body->'reviewSha256')='string' AND body->>'reviewSha256'~'^[a-f0-9]{64}$') IS NOT TRUE
    END)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_INPUT_REQUIRED'; END IF;
  id_key:=(body->>'id')::uuid;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
    set_config('crest.operation_id',operation::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='LEGACY_OWNER_REQUIRED'; END IF;
  digest:=crest_private.clearing_hash177(jsonb_build_array(command_name,1,business,actor,epoch,body));
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
  ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
    SELECT * INTO saved FROM crest_private.operations o WHERE (o.business_id,o.operation_id,o.actor_id)=(business,operation,actor)
      AND o.command_type IN ('finance.legacy.post','finance.legacy.retire') AND o.state='committed';
    IF NOT FOUND OR (saved.result->>'recoveryEpoch',saved.result->>'id') IS DISTINCT FROM
      (CASE WHEN retiring THEN body->>'originalEpoch' ELSE epoch::text END,id_key::text)
      OR (NOT retiring AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
  IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business
      AND o.command_type IN ('finance.legacy.post','finance.legacy.retire') AND o.state='committed'
      AND o.result->>'id'=id_key::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_REFERENCE_ALREADY_REVIEWED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  IF retiring THEN
    reason_key:=body->>'reason';
    receipt:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,
      'operationId',operation,'id',id_key,'recoveryEpoch',body->'originalEpoch','reviewEpoch',epoch);
  ELSE
    reason_key:=body#>>'{input,reason}';
    receipt:=crest_private.legacy_post183(business,actor,epoch,operation,auth->>'timezone',body);
  END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
    entity_version,action,reason,delta,origin)
  VALUES(business,operation,actor,actor,'legacy_settlements',id_key,1,
    CASE WHEN retiring THEN 'retire' WHEN receipt->>'state'='registered' THEN 'record' ELSE 'post' END,
    reason_key,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
    WHERE (business_id,operation_id)=(business,operation);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_COMMIT_REQUIRED'; END IF;
  -- Claim the exact provider fee with the normal P20 identity checks.
  -- This operation shares the transaction and is absent on exact replay.
  IF NOT retiring AND receipt#>>'{input,feeCents}'<>'0' THEN
    fee:=receipt#>'{input,feeIdentity}';
    SELECT l.id INTO STRICT fee_line FROM crest.journal_lines l
     JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
     WHERE (l.business_id,j.event_id,l.purpose)=(business,id_key,'legacy_fee');
    fee_result:=crest_commands.attribute_fictional_embedded_fee($1,$2,$3,$4,$5,$6,$7,$8,$9,gen_random_uuid(),
      jsonb_build_object('componentId',id_key,'eventId',id_key,'journalLineId',fee_line,
        'expectedRemainingCents',receipt#>'{input,feeCents}','cents',receipt#>'{input,feeCents}',
        'economicFee',jsonb_build_object('businessId',business,'providerNamespace',receipt#>'{review,money,providerNamespace}',
          'externalAccountId',receipt#>'{review,money,accountId}','namespace',fee->'namespace','id',fee->'id',
          'normalizationRule','exact_case_v1'),'feeEvidence',fee->'evidence','reason',reason_key));
    IF fee_result->>'state' IS DISTINCT FROM 'committed' THEN
      RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_FEE_REQUIRED'; END IF;
    PERFORM set_config('crest.operation_id',operation::text,true);
  END IF;
  RETURN jsonb_build_object('state','committed','receipt',receipt);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.save_legacy183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_legacy183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
