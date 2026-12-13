-- HELD150. Confirmed separately debited fees; candidate has no runtime grant.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_money_account_fee(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE auth jsonb;digest text;claimed uuid;saved crest_private.operations;key text;fee jsonb;cents bigint;on_date date;v crest.money_channel_versions;m crest.account_mapping_versions;f crest.money_account_fees;period record;evidence uuid;group_id uuid;event_id uuid;journal uuid;movement uuid;line uuid;source_sha text;receipt jsonb;
BEGIN
 IF body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>12000 OR operation IS NULL
 OR NOT(body ?& ARRAY['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason']) OR(body-ARRAY['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'reason',1000) OR NOT crest_private.business_transfer_identity_valid(body->'debitEvidence')
 OR jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string' OR(body->>'actualOn')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;
 FOREACH key IN ARRAY ARRAY['feeId','componentId','channelId'] LOOP IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;END LOOP;
 FOREACH key IN ARRAY ARRAY['cents','channelVersion'] LOOP IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[1-9][0-9]{0,18}$' OR(body->>key)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;END LOOP;
 fee:=body->'economicFee';
 IF jsonb_typeof(fee) IS DISTINCT FROM 'object' OR NOT(fee ?& ARRAY['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule']) OR(fee-ARRAY['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule'])<>'{}'::jsonb
 OR fee->>'businessId' IS DISTINCT FROM business::text OR jsonb_typeof(fee->'providerNamespace') IS DISTINCT FROM 'string' OR(fee->>'providerNamespace')!~'^[a-z][a-z0-9_-]{0,63}$'
 OR jsonb_typeof(fee->'externalAccountId') IS DISTINCT FROM 'string' OR(fee->>'externalAccountId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR jsonb_typeof(fee->'namespace') IS DISTINCT FROM 'string' OR(fee->>'namespace')!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' OR NOT crest_private.business_transfer_text(fee->'id',200) OR fee->>'normalizationRule' IS DISTINCT FROM 'exact_case_v1'
 OR jsonb_typeof(body->'feeEvidence') IS DISTINCT FROM 'object' OR NOT(body->'feeEvidence' ?& ARRAY['reference','sha256']) OR((body->'feeEvidence')-ARRAY['reference','sha256'])<>'{}'::jsonb OR NOT crest_private.business_transfer_text(body->'feeEvidence'->'reference',200)
 OR jsonb_typeof(body->'feeEvidence'->'sha256') IS DISTINCT FROM 'string' OR(body->'feeEvidence'->>'sha256')!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.money_account_fee.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.money_account_fee.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.money_account_fee.record' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 on_date:=(body->>'actualOn')::date;cents:=(body->>'cents')::bigint;
 IF on_date<DATE '1900-01-01' OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=business AND id=crest_private.direct_receipt_channel(business,(body->>'channelId')::uuid,on_date,auth->>'timezone');
 IF v.id IS NULL OR v.version IS DISTINCT FROM(body->>'channelVersion')::bigint OR v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business' OR(v.provider_namespace,v.account_id::text) IS DISTINCT FROM(fee->>'providerNamespace',fee->>'externalAccountId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_CHANNEL_REQUIRED';END IF;
 SELECT * INTO m FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'fee',on_date);
 IF m.id IS NULL OR m.account_id=v.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_MAPPING_REQUIRED';END IF;
 IF crest_private.has_unattributed_embedded_fees(business) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_EXISTING_IDENTITIES_REQUIRED';END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(business,v.provider_namespace,v.account_id,body->'debitEvidence'->>'namespace',body->'debitEvidence'->>'id',body->'debitEvidence'->>'rawReference','exact_case_v1',on_date,-cents,'USD') RETURNING id INTO evidence;
 INSERT INTO crest.money_account_fees(id,business_id,actual_on,channel_version_id,fee_mapping_id,cents,debit_evidence_id,fee_component_id,debit_confirmation,operation_id,created_by) VALUES((body->>'feeId')::uuid,business,on_date,v.id,m.id,cents,evidence,(body->>'componentId')::uuid,body->'debitEvidence'->>'confirmation',operation,actor) RETURNING * INTO f;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,money_account_fee_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(business,group_id,1,f.id,period.period_id,period.generation,on_date,auth->>'timezone','P20',1) RETURNING id INTO event_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents,money_account_fee_id) VALUES(business,event_id,v.account_id,evidence,-cents,f.id) RETURNING id INTO movement;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,money_account_fee_id) VALUES(business,journal,v.account_id,'money_account_fee_money',0,cents,movement,f.id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_account_fee_id) VALUES(business,journal,m.account_id,'money_account_fee_expense',cents,0,m.id,f.id) RETURNING id INTO line;
 source_sha:=crest_private.money_account_fee_source_sha(f,fee,body->'feeEvidence',body->>'reason');
 INSERT INTO crest.fee_components(id,business_id,event_id,journal_line_id,cents,mode,provider_namespace,economic_account_id,id_namespace,external_id,normalization_rule,source_sha256,evidence_reference,evidence_sha256,reason,operation_id,created_by) VALUES(f.fee_component_id,business,event_id,line,cents,'standalone',v.provider_namespace,v.account_id,fee->>'namespace',fee->>'id','exact_case_v1',source_sha,body->'feeEvidence'->>'reference',body->'feeEvidence'->>'sha256',body->>'reason',operation,actor);
 receipt:=crest_private.money_account_fee_receipt(f);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'money_account_fees',f.id,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_money_account_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
