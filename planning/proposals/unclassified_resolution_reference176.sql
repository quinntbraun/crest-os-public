-- Held successor: retain only opaque IDs when a classification reply is lost.
-- Existing unique-operation retirement and typed financial source proof remain authoritative.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $reference_contract$
DECLARE definition text;needle text:='keys:=CASE kind';branches text:='';kind text;
BEGIN
 SELECT pg_get_functiondef('crest_private.original_operation_reference_valid(jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_BASE_REQUIRED';END IF;
 FOREACH kind IN ARRAY ARRAY['finance.unclassified_outflow.distribution','finance.unclassified_outflow.expense','finance.unclassified_outflow.capital','finance.unclassified_outflow.bank_return','finance.unclassified_outflow.payable','finance.unclassified_outflow.transfer'] LOOP
  branches:=branches||format(' WHEN %L THEN ARRAY[''itemId'',''resolutionId'']',kind);
 END LOOP;
 EXECUTE replace(definition,needle,needle||branches);
END $reference_contract$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
DO $financial_retirement$
DECLARE definition text;needle text:='financial:=original->>''commandType'' IN(';addition text:='''finance.unclassified_outflow.distribution'',''finance.unclassified_outflow.expense'',''finance.unclassified_outflow.capital'',''finance.unclassified_outflow.bank_return'',''finance.unclassified_outflow.payable'',''finance.unclassified_outflow.transfer'',';
BEGIN
 SELECT pg_get_functiondef('crest_commands.retire_original_operation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_RETIRE_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,needle||addition);
END $financial_retirement$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_original_operation_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.retire_original_operation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,text) TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $read_originals$
DECLARE signature text;definition text;needle text:='PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,''finance.post'',true);';replacement text:='PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);';
BEGIN
 FOREACH signature IN ARRAY ARRAY[
 'crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_bank_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_payable_resolution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
 'crest_commands.lookup_fictional_unclassified_transfer_dispatch(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'] LOOP
  IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_LOOKUP_BASE_REQUIRED';END IF;
  SELECT pg_get_functiondef(signature::regprocedure) INTO definition;
  IF (length(definition)-length(replace(definition,needle,'')))<>2*length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_LOOKUP_BASE_REQUIRED';END IF;
  EXECUTE replace(definition,needle,replacement);
 END LOOP;
END $read_originals$;
CREATE FUNCTION crest_commands.lookup_unclassified_resolution_reference(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,family text,operation uuid,original_epoch uuid,item uuid,resolution uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE original jsonb;observed jsonb;saved crest_private.operations;body jsonb;
BEGIN
 IF family IS NULL OR family NOT IN('distribution','expense','capital','bank_return','payable','transfer') OR review_epoch IS NULL OR operation IS NULL OR original_epoch IS NULL OR item IS NULL OR resolution IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_REFERENCE_INPUT_REQUIRED';END IF;
 original:=jsonb_build_object('schemaVersion',1,'businessId',business,'commandType','finance.unclassified_outflow.'||family,'reference',jsonb_build_object('operationId',operation,'recoveryEpoch',original_epoch,'itemId',item,'resolutionId',resolution));
 observed:=crest_commands.lookup_original_operation_resolution($1,$2,$3,$4,$5,$6,$7,$8,original);
 IF observed->>'state'='retired' OR observed->>'state'='conflict' THEN RETURN observed;END IF;
 IF observed->>'state'='absent' THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 IF observed->>'state' IS DISTINCT FROM 'original_recorded' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RESOLUTION_REFERENCE_SOURCE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 body:=saved.result->'body';
 IF crest_private.valid_unclassified_resolution_attempt(family,body) IS NOT TRUE OR body->>'businessId' IS DISTINCT FROM business::text OR body->>'itemId' IS DISTINCT FROM item::text OR body->'reference'->>'operationId' IS DISTINCT FROM operation::text OR body->'reference'->>'recoveryEpoch' IS DISTINCT FROM original_epoch::text OR body->'reference'->>'resolutionId' IS DISTINCT FROM resolution::text THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 RETURN crest_commands.review_fictional_unclassified_resolution_attempt($1,$2,$3,$4,$5,$6,$7,$8,$9,family,body);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_unclassified_resolution_reference(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,family text,operation uuid,original_epoch uuid,item uuid,resolution uuid,reason text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;decision jsonb;
BEGIN
 IF family IS NULL OR family NOT IN('distribution','expense','capital','bank_return','payable','transfer') OR review_epoch IS NULL OR operation IS NULL OR original_epoch IS NULL OR item IS NULL OR resolution IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_REFERENCE_INPUT_REQUIRED';END IF;
 original:=jsonb_build_object('schemaVersion',1,'businessId',business,'commandType','finance.unclassified_outflow.'||family,'reference',jsonb_build_object('operationId',operation,'recoveryEpoch',original_epoch,'itemId',item,'resolutionId',resolution));
 decision:=crest_commands.retire_original_operation($1,$2,$3,$4,$5,$6,$7,$8,$9,original,reason);
 IF decision->>'state'='original_recorded' THEN RETURN crest_commands.lookup_unclassified_resolution_reference($1,$2,$3,$4,$5,$6,$7,$8,$9,family,operation,original_epoch,item,resolution);END IF;
 RETURN decision;
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_unclassified_resolution_period(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,item uuid,effective_on date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $period$
DECLARE auth jsonb;original crest.unclassified_money_items;period record;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 SELECT * INTO original FROM crest.unclassified_money_items i WHERE(i.business_id,i.id,i.kind)=(business,item,'outflow');
 IF original.id IS NULL OR effective_on IS NULL OR NOT isfinite(effective_on) OR effective_on<original.actual_on OR effective_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RESOLUTION_PERIOD_INPUT_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,effective_on,auth->>'timezone');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'itemId',item,'effectiveOn',to_char(effective_on,'YYYY-MM-DD'),'periodId',period.period_id,'expectedGeneration',period.generation::text);
END $period$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_resolution_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_unclassified_resolution_reference(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_unclassified_resolution_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date) TO crest_finance_preview;
GRANT CREATE ON SCHEMA crest_commands TO crest_auth_reader;
SET LOCAL ROLE crest_auth_reader;
DO $bounded_history$
DECLARE definition text;needle text:='LIMIT 176';
BEGIN
 SELECT pg_get_functiondef('crest_commands.read_unclassified_outflow_runtime_history()'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_REFERENCE_HISTORY_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'LIMIT 177');
END $bounded_history$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_auth_reader;
