-- Prepared continuation; not a registered migration or production admission.
-- Existing recognition posting, source proofs and period controls stay intact.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $recognition_reference_contract$
DECLARE definition text;needle text:='keys:=CASE kind';
BEGIN
 SELECT pg_get_functiondef('crest_private.original_operation_reference_valid(jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_REFERENCE_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,needle||' WHEN ''finance.capital.recognize'' THEN ARRAY[''originId'',''recognitionId'']');
END $recognition_reference_contract$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
DO $recognition_reference_retirement$
DECLARE definition text;needle text:='financial:=original->>''commandType'' IN(';
BEGIN
 SELECT pg_get_functiondef('crest_commands.retire_original_operation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_REFERENCE_RETIRE_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,needle||'''finance.capital.recognize'',');
END $recognition_reference_retirement$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $recognition_reference_read$
DECLARE definition text;signature text:='crest_commands.lookup_fictional_capital_recognition(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)';needle text:='PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,''finance.post'',true);';replacement text:='PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);';
BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_REFERENCE_LOOKUP_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef(signature::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>2*length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_REFERENCE_LOOKUP_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,replacement);
END $recognition_reference_read$;
CREATE FUNCTION crest_commands.lookup_capital_recognition_reference176(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid,origin uuid,recognition uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE original jsonb;observed jsonb;saved crest_private.operations;body jsonb;
BEGIN
 IF review_epoch IS NULL OR operation IS NULL OR original_epoch IS NULL OR origin IS NULL OR recognition IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CAPITAL_REFERENCE_INPUT_REQUIRED';END IF;
 original:=jsonb_build_object('schemaVersion',1,'businessId',business,'commandType','finance.capital.recognize','reference',jsonb_build_object('operationId',operation,'recoveryEpoch',original_epoch,'originId',origin,'recognitionId',recognition));
 observed:=crest_commands.lookup_original_operation_resolution($1,$2,$3,$4,$5,$6,$7,$8,original);
 IF observed->>'state'='retired' OR observed->>'state'='conflict' THEN RETURN observed;END IF;
 IF observed->>'state'='absent' THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 IF observed->>'state' IS DISTINCT FROM 'original_recorded' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CAPITAL_REFERENCE_SOURCE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 body:=saved.result->'body';
 IF crest_private.valid_capital_recognition_request(body) IS NOT TRUE OR body->>'businessId' IS DISTINCT FROM business::text OR body->>'originId' IS DISTINCT FROM origin::text OR body->'reference'->>'operationId' IS DISTINCT FROM operation::text OR body->'reference'->>'recoveryEpoch' IS DISTINCT FROM original_epoch::text OR body->'reference'->>'recognitionId' IS DISTINCT FROM recognition::text THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN crest_commands.lookup_fictional_capital_recognition($1,$2,$3,$4,$5,$6,$7,$8,$9,body);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_capital_recognition_reference176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_capital_recognition_reference176(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid,origin uuid,recognition uuid,reason text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;decision jsonb;
BEGIN
 IF review_epoch IS NULL OR operation IS NULL OR original_epoch IS NULL OR origin IS NULL OR recognition IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CAPITAL_REFERENCE_INPUT_REQUIRED';END IF;
 original:=jsonb_build_object('schemaVersion',1,'businessId',business,'commandType','finance.capital.recognize','reference',jsonb_build_object('operationId',operation,'recoveryEpoch',original_epoch,'originId',origin,'recognitionId',recognition));
 decision:=crest_commands.retire_original_operation($1,$2,$3,$4,$5,$6,$7,$8,$9,original,reason);
 IF decision->>'state'='original_recorded' THEN RETURN crest_commands.lookup_capital_recognition_reference176($1,$2,$3,$4,$5,$6,$7,$8,$9,operation,original_epoch,origin,recognition);END IF;
 RETURN decision;
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_capital_recognition_reference176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_capital_recognition_reference176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid),crest_commands.retire_capital_recognition_reference176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
