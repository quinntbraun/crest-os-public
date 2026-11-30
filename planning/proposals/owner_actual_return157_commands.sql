SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.validate_owner_actual_return_input(body jsonb) RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $input$
DECLARE ref jsonb;external jsonb;proof jsonb;item jsonb;BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','originalSettlementId','actualOn','expectedFinanceSequence','channelId','channelVersion','custodySlices','contributionSlices','fundingElection','externalIdentity','receivedCents','evidence','reason','confirmedReceived','confirmedContribution'] OR body-ARRAY['reference','originalSettlementId','actualOn','expectedFinanceSequence','channelId','channelVersion','custodySlices','contributionSlices','fundingElection','externalIdentity','receivedCents','evidence','reason','confirmedReceived','confirmedContribution']<>'{}'::jsonb OR octet_length(body::text)>131072 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 ref:=body->'reference';external:=body->'externalIdentity';proof:=body->'evidence';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','receiptId','contributionLotId','custodyLotId'] OR ref-ARRAY['operationId','recoveryEpoch','receiptId','contributionLotId','custodyLotId']<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 FOR item IN SELECT value FROM jsonb_each(ref) UNION ALL SELECT body->'originalSettlementId' UNION ALL SELECT body->'channelId' LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'string' OR item#>>'{}'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 END LOOP;
 IF(SELECT count(DISTINCT value) FROM jsonb_each(ref))<>5 OR EXISTS(SELECT FROM jsonb_each(ref) WHERE value=body->'originalSettlementId')
 OR jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string' OR body->>'actualOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(body->>'actualOn')::date NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'
 OR body->'fundingElection' IS DISTINCT FROM '"contribution"'::jsonb OR body->'confirmedReceived' IS DISTINCT FROM 'true'::jsonb OR body->'confirmedContribution' IS DISTINCT FROM 'true'::jsonb
 OR jsonb_typeof(body->'receivedCents') IS DISTINCT FROM 'string' OR body->>'receivedCents'!~'^[1-9][0-9]{0,18}$' OR(body->>'receivedCents')::numeric>9223372036854775807
 OR jsonb_typeof(body->'expectedFinanceSequence') IS DISTINCT FROM 'string' OR body->>'expectedFinanceSequence'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'expectedFinanceSequence')::numeric>9223372036854775806
 OR jsonb_typeof(body->'channelVersion') IS DISTINCT FROM 'string' OR body->>'channelVersion'!~'^[1-9][0-9]{0,18}$' OR(body->>'channelVersion')::numeric>9223372036854775807
 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 IF crest_private.owner_return_reversal_slices(body->'custodySlices')<>(body->>'receivedCents')::numeric OR crest_private.owner_return_reversal_slices(body->'contributionSlices')<>(body->>'receivedCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_SELECTION_REQUIRED';END IF;
 IF jsonb_typeof(external) IS DISTINCT FROM 'object' OR NOT external?&ARRAY['namespace','id','rawReference'] OR external-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
 OR jsonb_typeof(external->'namespace') IS DISTINCT FROM 'string' OR external->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
 OR jsonb_typeof(external->'id') IS DISTINCT FROM 'string' OR char_length(external->>'id') NOT BETWEEN 1 AND 200 OR external->>'id'<>btrim(external->>'id') OR external->>'id'~'[[:cntrl:]]'
 OR jsonb_typeof(external->'rawReference') IS DISTINCT FROM 'string' OR char_length(external->>'rawReference') NOT BETWEEN 1 AND 1000 OR external->>'rawReference'<>btrim(external->>'rawReference') OR external->>'rawReference'~'[[:cntrl:]]'
 OR jsonb_typeof(proof) IS DISTINCT FROM 'object' OR NOT proof?&ARRAY['reference','sha256'] OR proof-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(proof->'reference') IS DISTINCT FROM 'string' OR char_length(proof->>'reference') NOT BETWEEN 1 AND 1000 OR proof->>'reference'<>btrim(proof->>'reference') OR proof->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(proof->'sha256') IS DISTINCT FROM 'string' OR proof->>'sha256'!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
END $input$;
CREATE FUNCTION crest_commands.record_fictional_owner_actual_capital_return(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;ref jsonb;operation uuid;digest text;claimed uuid;saved record;s crest.owner_settlements;v crest.money_channel_versions;mapping crest.account_mapping_versions;period record;c crest.owner_actual_capital_returns;post_group uuid;post_event uuid;post_movement uuid;post_journal uuid;external_id uuid;gross bigint;actual_on date;receipt jsonb;BEGIN
 PERFORM crest_private.validate_owner_actual_return_input(body);ref:=body->'reference';operation:=(ref->>'operationId')::uuid;gross:=(body->>'receivedCents')::bigint;actual_on:=(body->>'actualOn')::date;
 IF expected_epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.actual_capital_return',1,business,actor,expected_epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=business AND operation_id=operation;
 IF FOUND THEN
  IF(saved.actor_id,saved.command_type,saved.schema_version,saved.recovery_epoch,saved.payload_hash,saved.state) IS NOT DISTINCT FROM(actor,'finance.owner.actual_capital_return'::text,1,expected_epoch,digest,'committed'::text) THEN RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
  RETURN jsonb_build_object('state','conflict','reason','operation');
 END IF;
 IF(SELECT coalesce(max(g.commit_sequence),0) FROM crest.atomic_finance_groups g WHERE g.business_id=business)<>(body->>'expectedFinanceSequence')::bigint THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_ACTUAL_RETURN_SOURCE_CHANGED';END IF;
 SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=business AND id=(body->>'originalSettlementId')::uuid;
 IF s.kind<>'capital_return' OR s.flow<>'external' OR actual_on<s.actual_on OR actual_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_ORIGINAL_REQUIRED';END IF;
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=business AND id=crest_private.owner_custody_receipt_channel(business,(body->>'channelId')::uuid,actual_on,auth->>'timezone');
 IF v.id IS NULL OR v.owner_actor_id<>s.owner_actor_id OR v.version<>(body->>'channelVersion')::bigint THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_CHANNEL_REQUIRED';END IF;
 SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.owner_funding_mapping(business,'owner_contribution',actual_on);
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,actual_on,auth->>'timezone');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.owner.actual_capital_return',1,expected_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_ACTUAL_RETURN_OPERATION_CHANGED';END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(business,v.provider_namespace,v.account_id,body->'externalIdentity'->>'namespace',body->'externalIdentity'->>'id',body->'externalIdentity'->>'rawReference','exact_case_v1',actual_on,gross,'USD') RETURNING id INTO external_id;
 INSERT INTO crest.owner_actual_capital_returns(id,business_id,original_settlement_id,channel_version_id,owner_actor_id,contribution_mapping_id,contribution_account_id,actual_on,cents,expected_finance_sequence,custody_slices,contribution_slices,contribution_lot_id,custody_lot_id,external_evidence_id,evidence,reason,confirmed_received,confirmed_contribution,operation_id,created_by)
 VALUES((ref->>'receiptId')::uuid,business,s.id,v.id,s.owner_actor_id,mapping.id,mapping.account_id,actual_on,gross,(body->>'expectedFinanceSequence')::bigint,body->'custodySlices',body->'contributionSlices',(ref->>'contributionLotId')::uuid,(ref->>'custodyLotId')::uuid,external_id,body->'evidence',body->>'reason',true,true,operation,actor) RETURNING * INTO c;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) VALUES(business,c.expected_finance_sequence+1,expected_epoch,actor,operation) RETURNING id INTO post_group;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_actual_capital_return_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(business,post_group,1,c.id,period.period_id,period.generation,actual_on,auth->>'timezone','P21',5) RETURNING id INTO post_event;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id) VALUES(business,post_event,v.channel_id,v.id,v.account_id,s.owner_actor_id,'increase','contribution','external',gross,external_id) RETURNING id INTO post_movement;
 INSERT INTO crest.owner_custody_lots(id,business_id,movement_id,cents) VALUES(c.custody_lot_id,business,post_movement,gross);
 INSERT INTO crest.owner_contribution_lots(id,business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id,source_correction_id,source_actual_return_id) VALUES(c.contribution_lot_id,business,post_event,s.owner_actor_id,mapping.account_id,gross,NULL,NULL,c.id);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,post_event,1) RETURNING id INTO post_journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(business,post_journal,mapping.account_id,mapping.id,'owner_actual_return_capital',0,gross);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents) VALUES(business,post_journal,v.account_id,post_movement,'owner_actual_return_custody',gross,0);
 receipt:=crest_private.owner_actual_return_snapshot(c);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'owner_actual_capital_returns',c.id,1,'record',c.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_actual_capital_return(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,original_operation uuid,original_receipt uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_actual_capital_returns;receipt jsonb;event uuid;BEGIN
 IF review_epoch IS NULL OR original_epoch IS NULL OR original_operation IS NULL OR original_receipt IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=business AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.actor_id=actor AND saved.command_type='finance.owner.actual_capital_return.retire' AND saved.state='committed' AND saved.result->>'receiptId'=original_receipt::text AND saved.result->>'originalEpoch'=original_epoch::text THEN
  IF saved.schema_version<>1 OR saved.result_schema_version<>1 OR saved.result->>'businessId' IS DISTINCT FROM business::text OR saved.result->>'operationId' IS DISTINCT FROM original_operation::text OR saved.result->>'reviewEpoch' IS DISTINCT FROM saved.recovery_epoch::text
  OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.owner.actual_capital_return.retire',1,business,actor,saved.recovery_epoch,original_epoch,original_operation,original_receipt,saved.result->>'reason')::text,'UTF8')),'hex')
  OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=((saved.result->>'auditEventId')::uuid,business,original_operation,actor,actor,'owner_actual_capital_returns'::text,original_receipt,1,'retire'::text,saved.result->>'reason') AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result) AND a.origin='manual' AND a.import_row_id IS NULL)
  OR EXISTS(SELECT FROM crest.owner_actual_capital_returns stored_receipt WHERE(stored_receipt.business_id,stored_receipt.operation_id)=(business,original_operation))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_RETIREMENT_REQUIRED';END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
 IF saved.actor_id<>actor OR saved.command_type<>'finance.owner.actual_capital_return' OR saved.recovery_epoch<>original_epoch OR saved.state<>'committed' THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT * INTO c FROM crest.owner_actual_capital_returns WHERE business_id=business AND id=original_receipt AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT e.id INTO STRICT event FROM crest.financial_events e WHERE(e.business_id,e.owner_actual_capital_return_id)=(business,c.id);
 PERFORM crest_private.verify_owner_actual_capital_return(business,event);receipt:=crest_private.owner_actual_return_snapshot(c);
 IF receipt IS DISTINCT FROM saved.result THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_ORIGINAL_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_owner_actual_capital_return(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,original_operation uuid,original_receipt uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;claimed uuid;digest text;audit uuid:=gen_random_uuid();BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_owner_actual_capital_return($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
 IF original->>'state'<>'absent' THEN RETURN original;END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 original:=crest_commands.lookup_fictional_owner_actual_capital_return($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
 IF original->>'state'<>'absent' THEN RETURN original;END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',original_operation,'receiptId',original_receipt,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.actual_capital_return.retire',1,business,actor,review_epoch,original_epoch,original_operation,original_receipt,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,original_operation,actor,'finance.owner.actual_capital_return.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,original_operation,actor,actor,'owner_actual_capital_returns',original_receipt,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=original_operation;
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
RESET ROLE;
