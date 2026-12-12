-- Held148 trusted writer. No browser/runtime execution grant or activation.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_opening_transfer_settlement(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE auth jsonb;key text;digest text;claimed uuid;saved record;settlement uuid;component uuid;kind text;on_date date;
 gross bigint;net bigint;fee bigint;remaining numeric;target crest.money_channel_versions;fee_mapping crest.account_mapping_versions;
 c crest.opening_posted_components;cutover crest.opening_cutovers;period record;inflow uuid;group_id uuid;event_id uuid;entry uuid;movement uuid;
 retained crest.opening_transfer_settlements;receipt jsonb;
BEGIN
 IF operation IS NULL OR body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>16000
 OR NOT(body ?& ARRAY['settlementId','componentId','kind','actualOn','targetChannelId','targetVersion','expectedRemainingCents','grossCents','netCents','feeState','feeCents','feeConfirmation','inflowEvidence','settlementEvidence','reason'])
 OR(body-ARRAY['settlementId','componentId','kind','actualOn','targetChannelId','targetVersion','expectedRemainingCents','grossCents','netCents','feeState','feeCents','feeConfirmation','inflowEvidence','settlementEvidence','reason'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'reason',1000)
 OR jsonb_typeof(body->'settlementEvidence') IS DISTINCT FROM 'object'
 OR NOT(body->'settlementEvidence' ?& ARRAY['reference','sha256']) OR((body->'settlementEvidence')-ARRAY['reference','sha256'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'settlementEvidence'->'reference',200)
 OR jsonb_typeof(body->'settlementEvidence'->'sha256') IS DISTINCT FROM 'string' OR(body->'settlementEvidence'->>'sha256')!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 FOREACH key IN ARRAY ARRAY['settlementId','componentId','targetChannelId'] LOOP
  IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 END LOOP;
 FOREACH key IN ARRAY ARRAY['targetVersion','expectedRemainingCents','grossCents','netCents','feeCents'] LOOP
  IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^(0|[1-9][0-9]{0,18})$' OR(body->>key)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 END LOOP;
 IF jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string' OR(body->>'actualOn')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 OR(body->>'kind') IS NULL OR(body->>'kind') NOT IN('arrival','return')
 OR(body->>'feeState') IS NULL OR(body->>'feeState') NOT IN('confirmed','unconfirmed')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 settlement:=(body->>'settlementId')::uuid;component:=(body->>'componentId')::uuid;kind:=body->>'kind';on_date:=(body->>'actualOn')::date;
 gross:=(body->>'grossCents')::bigint;net:=(body->>'netCents')::bigint;fee:=(body->>'feeCents')::bigint;
 IF on_date<DATE '1900-01-01' OR gross<=0 OR(body->>'targetVersion')::bigint<1 OR(body->>'expectedRemainingCents')::bigint<1 OR gross::numeric<>net::numeric+fee::numeric
 OR(body->>'feeState'='unconfirmed' AND(fee<>0 OR body->'feeConfirmation'<>'null'::jsonb))
 OR(body->>'feeState'='confirmed' AND NOT crest_private.business_transfer_text(body->'feeConfirmation',1000))
 OR(net>0 AND NOT crest_private.business_transfer_identity_valid(body->'inflowEvidence')) OR(net=0 AND body->'inflowEvidence'<>'null'::jsonb)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_transfer.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_transfer.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT payload_hash,recovery_epoch,state,result,command_type,actor_id INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(business,operation);
  IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch,saved.state,saved.command_type,saved.actor_id) IS DISTINCT FROM(digest,epoch,'committed','finance.opening_transfer.record',actor) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO c FROM crest.opening_posted_components WHERE(business_id,id)=(business,component) AND source_kind='transfer_transit' AND debit_cents>0 AND credit_cents=0;
 IF c.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_LOT_REQUIRED';END IF;
 SELECT * INTO STRICT cutover FROM crest.opening_cutovers WHERE(business_id,id)=(business,c.cutover_id);
 IF cutover.time_zone<>auth->>'timezone' OR on_date<cutover.cutover_on OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 SELECT c.debit_cents::numeric-coalesce(sum(s.gross_cents::numeric),0) INTO remaining FROM crest.opening_transfer_settlements s WHERE(s.business_id,s.component_id)=(business,component);
 IF remaining IS DISTINCT FROM(body->>'expectedRemainingCents')::numeric OR gross::numeric>remaining THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_TRANSFER_REMAINING_REVIEW_REQUIRED';END IF;
 IF(SELECT count(*) FROM crest.opening_transfer_settlements s WHERE(s.business_id,s.component_id)=(business,component))>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_TRANSFER_CAPACITY_REQUIRED';END IF;
 SELECT * INTO target FROM crest.money_channel_versions v WHERE(v.business_id,v.channel_id,v.version)=(business,(body->>'targetChannelId')::uuid,(body->>'targetVersion')::bigint)
 AND v.id=crest_private.direct_receipt_channel(business,v.channel_id,on_date,auth->>'timezone');
 IF target.id IS NULL OR target.account_id IS DISTINCT FROM(c.basis->'source'->'detail'->>CASE WHEN kind='return' THEN 'originAccountId' ELSE 'destinationAccountId' END)::uuid OR target.account_id=c.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_TARGET_REQUIRED';END IF;
 IF fee>0 THEN
  SELECT * INTO fee_mapping FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'fee',on_date);
  IF fee_mapping.id IS NULL OR fee_mapping.account_id IN(c.account_id,target.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_FEE_MAPPING_REQUIRED';END IF;
 END IF;
 IF net>0 THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
  VALUES(business,target.provider_namespace,target.account_id,body->'inflowEvidence'->>'namespace',body->'inflowEvidence'->>'id',body->'inflowEvidence'->>'rawReference','exact_case_v1',on_date,net,'USD') RETURNING id INTO inflow;
 END IF;
 INSERT INTO crest.opening_transfer_settlements(id,business_id,component_id,kind,actual_on,expected_remaining_cents,gross_cents,net_cents,fee_state,fee_cents,fee_confirmation,target_version_id,fee_mapping_id,inflow_evidence_id,inflow_confirmation,settlement_reference,settlement_sha256,reason,operation_id,created_by)
 VALUES(settlement,business,component,kind,on_date,(body->>'expectedRemainingCents')::bigint,gross,net,body->>'feeState',fee,body->>'feeConfirmation',target.id,fee_mapping.id,inflow,body->'inflowEvidence'->>'confirmation',body->'settlementEvidence'->>'reference',body->'settlementEvidence'->>'sha256',body->>'reason',operation,actor) RETURNING * INTO retained;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,opening_transfer_settlement_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(business,group_id,1,settlement,period.period_id,period.generation,on_date,auth->>'timezone','P18',1) RETURNING id INTO event_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event_id,1) RETURNING id INTO entry;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,opening_transfer_settlement_id) VALUES(business,entry,c.account_id,'opening_transfer_transit',0,gross,settlement);
 IF net>0 THEN
  INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents,opening_transfer_settlement_id) VALUES(business,event_id,target.account_id,inflow,net,settlement) RETURNING id INTO movement;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,opening_transfer_settlement_id) VALUES(business,entry,target.account_id,'opening_transfer_money',net,0,movement,settlement);
 END IF;
 IF fee>0 THEN INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,opening_transfer_settlement_id) VALUES(business,entry,fee_mapping.account_id,'opening_transfer_fee',fee,0,fee_mapping.id,settlement);END IF;
 receipt:=crest_private.opening_transfer_receipt(retained);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'opening_transfer_settlements',settlement,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
 EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='OPENING_TRANSFER_IDENTITY_REVIEW_REQUIRED';
 WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_opening_transfer_settlement(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
