-- Write a decision under the finance lock and commit its audit and receipt
-- in the same transaction. A retired operation cannot reappear after a retry.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_receipt177(d crest.clearing_decisions)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $sql$
  SELECT jsonb_build_object('schemaVersion',1,'state','posted','businessId',d.business_id,
    'actorId',d.created_by,'recoveryEpoch',d.review->'recoveryEpoch','operationId',d.operation_id,
    'id',d.id,'eventId',d.event_id,'kind',d.kind,'action',d.action,'cause',d.cause,
    'itemId',d.item_id,'targetId',d.target_id,'reversesId',d.reverses_id,'cents',d.cents::text,
    'effectiveOn',d.effective_on,'remainingCents',d.review->'remainingCents','sourceSha256',d.source_sha256)
$sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_receipt177(crest.clearing_decisions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_receipt177(crest.clearing_decisions)
  TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

CREATE FUNCTION crest_private.clearing_outflow177(d crest.clearing_decisions,group_sequence bigint)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE prior text:=d.review->>'historySha256'; entry jsonb;
BEGIN
  entry:=jsonb_build_object('id',d.id,'businessId',d.business_id,'itemId',d.item_id,'operationId',d.operation_id,
    'eventId',d.event_id,'groupSequence',group_sequence::text,'eventSequence',1,'componentSequence',1,
    'action',d.action,'cause',d.cause,'cents',d.cents::text,'effectiveOn',d.effective_on,'economicOn',d.review->'actualOn',
    'reversesId',d.reverses_id,'originalSourceSha256',d.review->'originalSourceSha256','sourceSha256',d.source_sha256,
    'moneyEvidence',NULL);
  INSERT INTO crest.unclassified_outflow_resolutions(id,business_id,item_id,event_id,component_sequence,action,cause,
    cents,economic_on,reverses_id,original_source_sha256,source_sha256,operation_id,created_by,revision,unresolved_after,
    previous_history_sha256,history_sha256) VALUES(d.id,d.business_id,d.item_id,d.event_id,1,d.action,d.cause,
    d.cents,(d.review->>'actualOn')::date,d.reverses_id,d.review->>'originalSourceSha256',d.source_sha256,
    d.operation_id,d.created_by,d.revision,(d.review->>'remainingCents')::bigint,prior,
    crest_private.unclassified_resolution_extend_sha(prior,entry));
  PERFORM crest_private.unclassified_outflow_resolution_capacity(d.business_id,d.item_id);
END $sql$;

CREATE FUNCTION crest_private.clearing_lots177(d crest.clearing_decisions)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE account uuid:=(d.review#>>'{target,id}')::uuid; origin uuid:=(d.review->>'fundingOriginId')::uuid;
BEGIN
  IF d.cause='customer_payment' AND d.action='classify' THEN
    INSERT INTO crest.customer_fund_lots(id,business_id,clearing_decision_id,origin_id,parent_partition_id,
      customer_id,account_id,mapping_id,original_cents)
    VALUES(d.id,d.business_id,d.id,origin,(SELECT p.id FROM crest.funding_partitions p
      WHERE (p.business_id,p.origin_id,p.position)=(d.business_id,origin,1)),d.target_id,account,d.target_mapping_id,d.cents);
  ELSIF d.cause='customer_payment' THEN
    INSERT INTO crest.fund_lot_range_consumptions(business_id,fund_lot_id,first_cent,last_cent,clearing_decision_id)
    SELECT d.business_id,d.reverses_id,(value->>'offsetCents')::bigint+1,
      (value->>'offsetCents')::bigint+(value->>'cents')::bigint,d.id FROM jsonb_array_elements(d.lot_ranges);
  ELSIF d.cause='owner_contribution' AND d.action='classify' THEN
    INSERT INTO crest.owner_contribution_lots(id,business_id,event_id,owner_actor_id,account_id,cents,clearing_decision_id)
    VALUES(d.id,d.business_id,d.event_id,d.target_id,account,d.cents,d.id);
  ELSIF d.cause='owner_contribution' THEN
    INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,
      account_id,kind,offset_cents,cents,clearing_decision_id)
    SELECT d.business_id,d.reverses_id,d.event_id,d.target_id,account,'identification_reverse',
      (value->>'offsetCents')::bigint,(value->>'cents')::bigint,d.id FROM jsonb_array_elements(d.lot_ranges);
  END IF;
END $sql$;

CREATE FUNCTION crest_private.clearing_post177(
  tenant uuid,actor uuid,epoch uuid,operation uuid,zone text,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  input jsonb:=body->'input'; review jsonb; d crest.clearing_decisions;
  locked record; bundle uuid; ordinal bigint; journal uuid; holding_debit boolean;
BEGIN
  SELECT * INTO STRICT locked FROM crest_private.require_open_accounting_period(tenant,(input->>'effectiveOn')::date,zone);
  review:=crest_private.clearing_prepare177(tenant,actor,epoch,zone,input);
  IF (body->>'reviewSha256',locked.period_id::text,locked.generation::text)
     IS DISTINCT FROM (review->>'sha256',review->>'periodId',review->>'generation')
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLEARING_REVIEW_CHANGED'; END IF;
  d.business_id:=tenant;d.id:=(body->>'id')::uuid;d.operation_id:=operation;d.created_by:=actor;
  d.event_id:=gen_random_uuid();d.kind:=input->>'kind';d.cause:=input->>'cause';d.action:=input->>'action';
  d.item_id:=(input->>'itemId')::uuid;d.target_id:=(input->>'targetId')::uuid;
  d.cents:=(input->>'cents')::bigint;d.effective_on:=(input->>'effectiveOn')::date;
  d.holding_mapping_id:=(review#>>'{holding,mappingId}')::uuid;
  IF d.cause='tax_payable_settlement' THEN d.jurisdiction_mapping_id:=(review#>>'{target,mappingId}')::uuid;
  ELSE d.target_mapping_id:=(review#>>'{target,mappingId}')::uuid; END IF;
  d.reverses_id:=(input->>'reversesId')::uuid;d.revision:=(review->>'itemRevision')::bigint+1;
  d.ranges:=review->'ranges';d.lot_ranges:=review->'lotRanges';d.review:=review;d.request:=body;
  d.created_at:=clock_timestamp();d.source_sha256:=crest_private.clearing_digest177(d);
  INSERT INTO crest.clearing_decisions SELECT d.*;
  INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
    SELECT tenant,coalesce(max(commit_sequence),0)+1,epoch,actor,operation
    FROM crest.atomic_finance_groups WHERE business_id=tenant RETURNING id,commit_sequence INTO bundle,ordinal;
  INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,period_id,period_generation,
    effective_on,time_zone,template,template_version,unclassified_money_item_id)
  VALUES(d.event_id,tenant,bundle,1,locked.period_id,locked.generation,d.effective_on,zone,
    CASE d.kind WHEN 'inflow' THEN 'P35' WHEN 'claim' THEN 'P16' ELSE 'P34' END,1,
    CASE WHEN d.kind='inflow' THEN d.item_id END);
  IF d.kind='outflow' THEN PERFORM crest_private.clearing_outflow177(d,ordinal);
  ELSIF d.cause IN ('customer_payment','owner_contribution') THEN PERFORM crest_private.clearing_lots177(d); END IF;

  holding_debit:=(d.kind<>'outflow')=(d.action='classify');
  INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(tenant,d.event_id,1) RETURNING id INTO journal;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,
    fixed_mapping_id,clearing_decision_id,unclassified_money_item_id,fund_lot_id)
  VALUES(tenant,journal,(review#>>'{holding,id}')::uuid,'clearing_holding',
    CASE WHEN holding_debit THEN d.cents ELSE 0 END,CASE WHEN holding_debit THEN 0 ELSE d.cents END,
    d.holding_mapping_id,d.id,CASE WHEN d.kind='inflow' THEN d.item_id END,NULL),
    (tenant,journal,(review#>>'{target,id}')::uuid,'clearing_target',
    CASE WHEN holding_debit THEN 0 ELSE d.cents END,CASE WHEN holding_debit THEN d.cents ELSE 0 END,
    d.target_mapping_id,d.id,CASE WHEN d.kind='inflow' THEN d.item_id END,
    CASE WHEN d.cause='customer_payment' THEN coalesce(d.reverses_id,d.id) END);
  RETURN crest_private.clearing_receipt177(d);
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_outflow177(crest.clearing_decisions,bigint),
  crest_private.clearing_lots177(crest.clearing_decisions),
  crest_private.clearing_post177(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.save_clearing177(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  retiring boolean:=body->>'mode'='retire';
  command_name text:=CASE WHEN retiring THEN 'finance.clearing.retire' ELSE 'finance.clearing.resolve' END;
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
      OR body->>'mode' IS DISTINCT FROM 'post' OR NOT crest_private.clearing_valid177(body->'input')
      OR (jsonb_typeof(body->'reviewSha256')='string' AND body->>'reviewSha256'~'^[a-f0-9]{64}$') IS NOT TRUE
    END)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_INPUT_REQUIRED'; END IF;
  id_key:=(body->>'id')::uuid;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
    set_config('crest.operation_id',operation::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLEARING_OWNER_REQUIRED'; END IF;
  digest:=crest_private.clearing_hash177(jsonb_build_array(command_name,1,business,actor,epoch,body));
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
  ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
    SELECT * INTO saved FROM crest_private.operations o WHERE (o.business_id,o.operation_id,o.actor_id)=(business,operation,actor)
      AND o.command_type IN ('finance.clearing.resolve','finance.clearing.retire') AND o.state='committed';
    IF NOT FOUND OR (saved.result->>'recoveryEpoch',saved.result->>'id') IS DISTINCT FROM
      (CASE WHEN retiring THEN body->>'originalEpoch' ELSE epoch::text END,id_key::text)
      OR (NOT retiring AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
  IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business
      AND o.command_type IN ('finance.clearing.resolve','finance.clearing.retire') AND o.state='committed'
      AND o.result->>'id'=id_key::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_REFERENCE_ALREADY_REVIEWED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  IF retiring THEN
    reason_key:=body->>'reason';
    receipt:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'actorId',actor,
      'operationId',operation,'id',id_key,'recoveryEpoch',body->'originalEpoch','reviewEpoch',epoch);
  ELSE
    reason_key:=body#>>'{input,reason}';
    receipt:=crest_private.clearing_post177(business,actor,epoch,operation,auth->>'timezone',body);
  END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
    entity_version,action,reason,delta,origin)
  VALUES(business,operation,actor,actor,'clearing_decisions',id_key,1,
    CASE WHEN retiring THEN 'retire' ELSE body#>>'{input,action}' END,
    reason_key,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
    WHERE (business_id,operation_id)=(business,operation);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_COMMIT_REQUIRED'; END IF;
  RETURN jsonb_build_object('state','committed','receipt',receipt);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.save_clearing177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_clearing177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
