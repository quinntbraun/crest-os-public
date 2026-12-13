-- Held authenticated transfer posting. Ordinary financial authority is mandatory.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_transfer_text(value jsonb,max_length integer)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $text$
 SELECT coalesce(jsonb_typeof(value)='string' AND char_length(value#>>'{}') BETWEEN 1 AND max_length
 AND value#>>'{}'=btrim(value#>>'{}') AND value#>>'{}'!~'[[:cntrl:]]',false);
$text$;
CREATE FUNCTION crest_private.business_transfer_identity_valid(value jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $identity$
 SELECT coalesce(jsonb_typeof(value)='object' AND value ?& ARRAY['namespace','id','rawReference','confirmation']
 AND(value-ARRAY['namespace','id','rawReference','confirmation'])='{}'::jsonb
 AND jsonb_typeof(value->'namespace')='string' AND(value->>'namespace')~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
 AND crest_private.business_transfer_text(value->'id',200) AND crest_private.business_transfer_text(value->'rawReference',1000)
 AND crest_private.business_transfer_text(value->'confirmation',1000),false);
$identity$;
REVOKE ALL ON FUNCTION crest_private.business_transfer_text(jsonb,integer),crest_private.business_transfer_identity_valid(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_transfer_text(jsonb,integer),crest_private.business_transfer_identity_valid(jsonb) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_business_transfer(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE auth jsonb;digest text;claimed uuid;saved crest_private.operations;key text;
 transfer uuid;leg uuid;kind text;on_date date;gross bigint;net bigint;fee bigint;
 origin crest.money_channel_versions;destination crest.money_channel_versions;initial crest.business_transfer_legs;t crest.business_money_transfers;
 period record;transit crest.account_mapping_versions;fee_mapping crest.account_mapping_versions;
 remaining numeric;outflow uuid;inflow uuid;group_id uuid;event_id uuid;journal uuid;movement uuid;receipt jsonb;retained crest.business_transfer_legs;
BEGIN
 IF body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>16000 OR operation IS NULL
 OR NOT(body ?& ARRAY['transferId','legId','kind','actualOn','originChannelId','destinationChannelId','originVersion','destinationVersion','grossCents','netCents','feeState','feeCents','feeConfirmation','feeExpectationCents','expectedRemainingCents','outflowEvidence','inflowEvidence','settlementEvidence','reason'])
 OR(body-ARRAY['transferId','legId','kind','actualOn','originChannelId','destinationChannelId','originVersion','destinationVersion','grossCents','netCents','feeState','feeCents','feeConfirmation','feeExpectationCents','expectedRemainingCents','outflowEvidence','inflowEvidence','settlementEvidence','reason'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'reason',1000)
 OR jsonb_typeof(body->'settlementEvidence') IS DISTINCT FROM 'object'
 OR NOT(body->'settlementEvidence' ?& ARRAY['reference','sha256']) OR((body->'settlementEvidence')-ARRAY['reference','sha256'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'settlementEvidence'->'reference',200)
 OR jsonb_typeof(body->'settlementEvidence'->'sha256') IS DISTINCT FROM 'string' OR(body->'settlementEvidence'->>'sha256')!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 FOREACH key IN ARRAY ARRAY['transferId','legId','originChannelId','destinationChannelId'] LOOP
  IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 END LOOP;
 FOREACH key IN ARRAY ARRAY['originVersion','destinationVersion','grossCents','netCents','feeCents','feeExpectationCents','expectedRemainingCents'] LOOP
  IF body->key<>'null'::jsonb AND(jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^(0|[1-9][0-9]{0,18})$') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
  IF body->key<>'null'::jsonb AND(body->>key)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 END LOOP;
 kind:=body->>'kind';transfer:=(body->>'transferId')::uuid;leg:=(body->>'legId')::uuid;
 IF kind IS NULL OR kind NOT IN('dispatch','arrival','return','same_day') OR jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string'
 OR(body->>'actualOn')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 on_date:=(body->>'actualOn')::date;gross:=(body->>'grossCents')::bigint;net:=(body->>'netCents')::bigint;fee:=(body->>'feeCents')::bigint;
 IF on_date<DATE '1900-01-01' OR gross IS NULL OR gross<=0 OR coalesce((body->>'originVersion')::bigint,0)<1 OR coalesce((body->>'destinationVersion')::bigint,0)<1
 OR(kind='dispatch' AND(net IS NOT NULL OR fee IS NOT NULL OR body->'feeState'<>'null'::jsonb OR body->'feeConfirmation'<>'null'::jsonb OR body->'inflowEvidence'<>'null'::jsonb))
 OR(kind<>'dispatch' AND(net IS NULL OR fee IS NULL OR gross::numeric<>net::numeric+fee::numeric OR body->'feeExpectationCents'<>'null'::jsonb
  OR(body->>'feeState') IS NULL OR(body->>'feeState') NOT IN('confirmed','unconfirmed')
  OR(body->>'feeState'='unconfirmed' AND(fee<>0 OR body->'feeConfirmation'<>'null'::jsonb))
  OR(body->>'feeState'='confirmed' AND NOT coalesce(crest_private.business_transfer_text(body->'feeConfirmation',1000),false))))
 OR(kind IN('dispatch','same_day') AND body->'expectedRemainingCents'<>'null'::jsonb)
 OR(kind IN('arrival','return') AND(body->>'expectedRemainingCents') IS NULL)
 OR(kind IN('dispatch','same_day') AND NOT crest_private.business_transfer_identity_valid(body->'outflowEvidence'))
 OR(kind IN('arrival','return') AND body->'outflowEvidence'<>'null'::jsonb)
 OR(coalesce(net,0)>0 AND NOT crest_private.business_transfer_identity_valid(body->'inflowEvidence'))
 OR(coalesce(net,0)=0 AND body->'inflowEvidence'<>'null'::jsonb)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.business_transfer.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.business_transfer.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.business_transfer.record' AND o.state='committed';
  IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 SELECT * INTO t FROM crest.business_money_transfers WHERE(business_id,id)=(business,transfer);
 IF kind IN('arrival','return') THEN
  IF t.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_LOT_REQUIRED';END IF;
  SELECT * INTO initial FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND business_transfer_legs.kind='dispatch';
  SELECT t.gross_cents::numeric-coalesce(sum(l.gross_cents::numeric),0) INTO remaining FROM crest.business_transfer_legs l WHERE(l.business_id,l.transfer_id)=(business,transfer) AND l.kind IN('arrival','return');
  IF initial.id IS NULL OR on_date<initial.actual_on OR remaining::text IS DISTINCT FROM body->>'expectedRemainingCents' OR gross>remaining THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='BUSINESS_TRANSFER_LOT_CONFLICT';END IF;
  IF(SELECT count(*) FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer))>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;
 ELSIF t.id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='BUSINESS_TRANSFER_ALREADY_RECORDED';END IF;
 SELECT * INTO origin FROM crest.money_channel_versions WHERE business_id=business AND id=CASE WHEN body->>'kind'='arrival' THEN initial.origin_version_id ELSE crest_private.direct_receipt_channel(business,(body->>'originChannelId')::uuid,on_date,auth->>'timezone') END;
 SELECT * INTO destination FROM crest.money_channel_versions WHERE business_id=business AND id=CASE WHEN body->>'kind'='return' THEN initial.destination_version_id ELSE crest_private.direct_receipt_channel(business,(body->>'destinationChannelId')::uuid,on_date,auth->>'timezone') END;
 IF origin.id IS NULL OR destination.id IS NULL OR origin.version IS DISTINCT FROM(body->>'originVersion')::bigint OR destination.version IS DISTINCT FROM(body->>'destinationVersion')::bigint
 OR origin.account_id=destination.account_id OR origin.channel_id=destination.channel_id
 OR(t.id IS NOT NULL AND(origin.channel_id,destination.channel_id,origin.account_id,destination.account_id) IS DISTINCT FROM(t.origin_channel_id,t.destination_channel_id,t.origin_account_id,t.destination_account_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_CHANNEL_REVIEW_REQUIRED';END IF;
 IF kind<>'same_day' THEN
  SELECT * INTO transit FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'transfer_transit',on_date);
  IF transit.id IS NULL OR transit.account_id IN(origin.account_id,destination.account_id)
  OR(initial.id IS NOT NULL AND transit.account_id IS DISTINCT FROM(SELECT account_id FROM crest.account_mapping_versions WHERE(business_id,id)=(business,initial.transit_mapping_id))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_MAPPING_REQUIRED';END IF;
 END IF;
 IF fee>0 THEN
  SELECT * INTO fee_mapping FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'fee',on_date);
  IF fee_mapping.id IS NULL OR fee_mapping.account_id IN(origin.account_id,destination.account_id,transit.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_MAPPING_REQUIRED';END IF;
 END IF;
 IF t.id IS NULL THEN
  INSERT INTO crest.business_money_transfers(id,business_id,origin_channel_id,destination_channel_id,origin_account_id,destination_account_id,gross_cents,fee_expectation_cents,operation_id,created_by)
  VALUES(transfer,business,origin.channel_id,destination.channel_id,origin.account_id,destination.account_id,gross,(body->>'feeExpectationCents')::bigint,operation,actor);
 END IF;
 IF kind IN('dispatch','same_day') THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
  VALUES(business,origin.provider_namespace,origin.account_id,body->'outflowEvidence'->>'namespace',body->'outflowEvidence'->>'id',body->'outflowEvidence'->>'rawReference','exact_case_v1',on_date,-gross,'USD') RETURNING id INTO outflow;
 END IF;
 IF net>0 THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
  VALUES(business,CASE WHEN kind='return' THEN origin.provider_namespace ELSE destination.provider_namespace END,CASE WHEN kind='return' THEN origin.account_id ELSE destination.account_id END,body->'inflowEvidence'->>'namespace',body->'inflowEvidence'->>'id',body->'inflowEvidence'->>'rawReference','exact_case_v1',on_date,net,'USD') RETURNING id INTO inflow;
 END IF;
 INSERT INTO crest.business_transfer_legs(id,business_id,transfer_id,kind,actual_on,gross_cents,net_cents,fee_state,fee_cents,fee_confirmation,origin_version_id,destination_version_id,transit_mapping_id,fee_mapping_id,outflow_evidence_id,inflow_evidence_id,outflow_confirmation,inflow_confirmation,settlement_reference,settlement_sha256,reason,operation_id,created_by)
 VALUES(leg,business,transfer,kind,on_date,gross,net,body->>'feeState',fee,body->>'feeConfirmation',origin.id,destination.id,transit.id,fee_mapping.id,outflow,inflow,body->'outflowEvidence'->>'confirmation',body->'inflowEvidence'->>'confirmation',body->'settlementEvidence'->>'reference',body->'settlementEvidence'->>'sha256',body->>'reason',operation,actor) RETURNING * INTO retained;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,business_transfer_leg_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(business,group_id,1,leg,period.period_id,period.generation,on_date,auth->>'timezone',CASE kind WHEN 'dispatch' THEN 'P17' WHEN 'same_day' THEN 'P19' ELSE 'P18' END,1) RETURNING id INTO event_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event_id,1) RETURNING id INTO journal;
 IF outflow IS NOT NULL THEN
  INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents,business_transfer_leg_id) VALUES(business,event_id,origin.account_id,outflow,-gross,leg) RETURNING id INTO movement;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,business_transfer_leg_id) VALUES(business,journal,origin.account_id,'transfer_origin_money',0,gross,movement,leg);
 END IF;
 IF inflow IS NOT NULL THEN
  INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents,business_transfer_leg_id) VALUES(business,event_id,CASE WHEN kind='return' THEN origin.account_id ELSE destination.account_id END,inflow,net,leg) RETURNING id INTO movement;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,business_transfer_leg_id) VALUES(business,journal,CASE WHEN kind='return' THEN origin.account_id ELSE destination.account_id END,CASE WHEN kind='return' THEN 'transfer_origin_money' ELSE 'transfer_destination_money' END,net,0,movement,leg);
 END IF;
 IF kind<>'same_day' THEN
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,business_transfer_leg_id) VALUES(business,journal,transit.account_id,'transfer_transit',CASE WHEN kind='dispatch' THEN gross ELSE 0 END,CASE WHEN kind='dispatch' THEN 0 ELSE gross END,transit.id,leg);
 END IF;
 IF fee>0 THEN
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,business_transfer_leg_id) VALUES(business,journal,fee_mapping.account_id,'transfer_fee',fee,0,fee_mapping.id,leg);
 END IF;
 receipt:=crest_private.business_transfer_receipt(retained);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(business,operation,actor,actor,'business_transfer_legs',leg,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_business_transfer(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
