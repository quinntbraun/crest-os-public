RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $baseline$ DECLARE pin jsonb;p oid;definition text;changed text;BEGIN
 FOR pin IN SELECT value FROM jsonb_array_elements('__FEE_PINS__'::jsonb) LOOP
  p:=to_regprocedure(pin->>'signature');
  IF p IS NULL OR NOT EXISTS(SELECT FROM pg_proc WHERE oid=p AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=pin->>'sha256') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_ROUTINE_BASELINE_REQUIRED',CONSTRAINT=pin->>'signature';END IF;
 END LOOP;
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"signature":"crest_private.verify_money_account_fee(uuid,uuid)","target":"verify_owner_custody_money_account_fee"},{"signature":"crest_private.verify_money_account_fee_history(uuid,uuid)","target":"verify_owner_custody_money_account_fee_history"}]'::jsonb) LOOP
  SELECT replace(pg_get_functiondef(to_regprocedure(pin->>'signature')),E'\r\n',E'\n') INTO definition;
  changed:=replace(definition,E'BEGIN\n SELECT * INTO STRICT e',E'BEGIN\n IF EXISTS(SELECT FROM crest.financial_events event_source JOIN crest.money_account_fees fee_source ON(fee_source.business_id,fee_source.id)=(event_source.business_id,event_source.money_account_fee_id) JOIN crest.money_channel_versions channel_source ON(channel_source.business_id,channel_source.id)=(fee_source.business_id,fee_source.channel_version_id) WHERE(event_source.business_id,event_source.id)=(business,event) AND channel_source.ownership_scope=''mixed_personal'') THEN PERFORM crest_private.'||(pin->>'target')||E'(business,event);RETURN;END IF;\n SELECT * INTO STRICT e');
  IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_DISPATCH_BASELINE_REQUIRED';END IF;EXECUTE changed;
 END LOOP;
 SELECT replace(pg_get_functiondef('crest_private.verify_owner_custody_sources(uuid)'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,'''capital_return_reversal'',''contribution'')','''capital_return_reversal'',''contribution'',''fee'')');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_SOURCE_BASELINE_REQUIRED';END IF;
 definition:=changed;
 changed:=replace(definition,'PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP;','PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP; FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''fee'' LOOP PERFORM crest_private.verify_owner_custody_money_account_fee_history(business,receipt_event);END LOOP;');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_SOURCE_BASELINE_REQUIRED';END IF;EXECUTE changed;
END $baseline$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
