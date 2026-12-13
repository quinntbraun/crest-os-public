-- Intended161 permissions and authenticated original outcome reads. This is
-- source-only until migration/source-format/runtime adoption is complete.
RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $lookups$ DECLARE pin jsonb;signature text;definition text;changed text;needle text:='PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,''finance.post'',true);';BEGIN
 FOR pin IN SELECT value FROM jsonb_array_elements('__LOOKUP_PINS__'::jsonb) LOOP
  signature:='crest_commands.'||(pin->>'name')||'(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid)';
  IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=pin->>'sha256') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FEE161_LOOKUP_BASELINE_REQUIRED';END IF;
  SELECT replace(pg_get_functiondef(signature::regprocedure),E'\r\n',E'\n') INTO definition;
  IF length(definition)-length(replace(definition,needle,''))<>2*length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FEE161_LOOKUP_FENCE_BASELINE_REQUIRED';END IF;
  changed:=replace(definition,needle,'PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);');
  changed:=replace(changed,' SELECT * INTO saved FROM crest_private.operations o',E' IF NOT EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=business AND active_epoch=review_epoch) THEN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''OWNER_FEE_CURRENT_REVIEW_REQUIRED'';END IF;\n SELECT * INTO saved FROM crest_private.operations o');
  IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FEE161_LOOKUP_DISPATCH_REQUIRED';END IF;EXECUTE changed;
 END LOOP;
END $lookups$;
RESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_owner_custody_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.record_fictional_owner_mixed_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_custody_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid),crest_commands.lookup_fictional_owner_mixed_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_custody_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text),crest_commands.retire_fictional_owner_mixed_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v19(uuid,text,text,text[],integer) TO crest_export;
