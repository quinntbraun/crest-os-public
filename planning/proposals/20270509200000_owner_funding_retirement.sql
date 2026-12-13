-- HELD original-outcome review for both owner-funding correction directions.
-- An absent save may be retired under fresh finance/recovery authority. Its
-- original operation ID is claimed permanently; no financial source is created.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY owner_funding_retirement_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_funding_retirement_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_funding_retirement_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire') AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_funding_retirement_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire'));
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lookup_owner_funding_request(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_correction uuid,family text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_funding_corrections;receipt jsonb;retained jsonb;base_type text;leaf_key text;keys text[];BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_correction IS NULL OR family IS NULL OR family NOT IN('contribution_to_obligation','obligation_to_contribution') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_ORIGINAL_REVIEW_REQUIRED';END IF;
 base_type:=CASE family WHEN 'contribution_to_obligation' THEN 'finance.owner.funding_correct' ELSE 'finance.owner.funding_restore' END;
 leaf_key:=CASE family WHEN 'contribution_to_obligation' THEN 'obligationId' ELSE 'contributionId' END;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=original_operation AND op.actor_id=expected_actor AND op.command_type IN(base_type,base_type||'.retire') AND op.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 IF saved.command_type=base_type||'.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'correctionId',saved.result->>'kind') IS DISTINCT FROM(original_epoch::text,original_correction::text,family) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  keys:=ARRAY['schemaVersion','kind','businessId','operationId','correctionId',leaf_key,'originalEpoch','reviewEpoch','reason'];
  SELECT a.delta INTO retained FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.action,a.reason)=(requested_business,original_operation,expected_actor,'operations',saved.id,'retire',saved.result->>'reason');
  IF jsonb_typeof(saved.result) IS DISTINCT FROM 'object' OR NOT saved.result?&keys OR saved.result-keys<>'{}'::jsonb OR saved.result->'schemaVersion' IS DISTINCT FROM '1'::jsonb
  OR(saved.result->>'businessId',saved.result->>'operationId',saved.result->>'reviewEpoch') IS DISTINCT FROM(requested_business::text,original_operation::text,saved.recovery_epoch::text)
  OR jsonb_typeof(saved.result->'reason') IS DISTINCT FROM 'string' OR char_length(saved.result->>'reason') NOT BETWEEN 1 AND 1000 OR saved.result->>'reason'<>btrim(saved.result->>'reason') OR saved.result->>'reason'~'[[:cntrl:]]'
  OR NOT((jsonb_typeof(saved.result->leaf_key)='string' AND saved.result->>leaf_key~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') OR(family='obligation_to_contribution' AND saved.result->leaf_key='null'::jsonb))
  OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to((saved.result||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex') OR retained IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result)
  OR EXISTS(SELECT FROM crest.owner_funding_corrections WHERE business_id=requested_business AND operation_id=original_operation)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RETIREMENT_SOURCE_REQUIRED';END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
 SELECT * INTO c FROM crest.owner_funding_corrections WHERE business_id=requested_business AND id=original_correction AND operation_id=original_operation AND kind=family;
 IF c.id IS NULL OR saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_ORIGINAL_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_owner_funding_correction(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,original_epoch uuid,original_operation uuid,original_correction uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
 SELECT crest_private.lookup_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'contribution_to_obligation');
$lookup$;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_owner_funding_restoration(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,original_epoch uuid,original_operation uuid,original_correction uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
 SELECT crest_private.lookup_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'obligation_to_contribution');
$lookup$;
CREATE FUNCTION crest_private.retire_owner_funding_request(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 review_epoch uuid,original_operation uuid,original_epoch uuid,original_correction uuid,original_origin uuid,family text,review_reason text
) RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE existing jsonb;receipt jsonb;digest text;claimed uuid;base_type text;leaf_key text;attempt integer;BEGIN
 IF review_epoch IS NULL OR original_operation IS NULL OR original_epoch IS NULL OR original_correction IS NULL OR family IS NULL OR family NOT IN('contribution_to_obligation','obligation_to_contribution') OR(family='contribution_to_obligation' AND original_origin IS NULL)
 OR review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RETIREMENT_REVIEW_REQUIRED';END IF;
 base_type:=CASE family WHEN 'contribution_to_obligation' THEN 'finance.owner.funding_correct' ELSE 'finance.owner.funding_restore' END;
 leaf_key:=CASE family WHEN 'contribution_to_obligation' THEN 'obligationId' ELSE 'contributionId' END;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 FOR attempt IN 1..2 LOOP
  existing:=crest_private.lookup_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12,family);
  IF existing->>'state'<>'absent' THEN
   IF existing->>'state' IN('committed','retired') AND existing->'receipt'->leaf_key IS DISTINCT FROM coalesce(to_jsonb(original_origin),'null'::jsonb) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN existing;
  END IF;
  IF attempt=2 THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  receipt:=jsonb_build_object('schemaVersion',1,'kind',family,'businessId',requested_business,'operationId',original_operation,'correctionId',original_correction,leaf_key,original_origin,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',review_reason);
  digest:=encode(sha256(convert_to((receipt||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex');
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,original_operation,expected_actor,base_type||'.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);CONTINUE;END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,original_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',review_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=original_operation;
  RETURN jsonb_build_object('state','retired','receipt',receipt);
 END LOOP;
 RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RETIREMENT_REVIEW_REQUIRED';
END $retire$;
CREATE FUNCTION crest_commands.retire_fictional_owner_funding_correction(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,original_operation uuid,original_epoch uuid,original_correction uuid,original_obligation uuid,review_reason text
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
 SELECT crest_private.retire_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'contribution_to_obligation',$14);
$retire$;
CREATE FUNCTION crest_commands.retire_fictional_owner_funding_restoration(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,original_operation uuid,original_epoch uuid,original_correction uuid,original_contribution uuid,review_reason text
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
 SELECT crest_private.retire_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'obligation_to_contribution',$14);
$retire$;
REVOKE ALL ON FUNCTION crest_private.lookup_owner_funding_request(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text),crest_private.retire_owner_funding_request(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text,text),crest_commands.retire_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text),crest_commands.retire_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
RESET ROLE;
