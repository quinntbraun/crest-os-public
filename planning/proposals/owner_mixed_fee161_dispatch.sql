RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE definition text;changed text;signature text;target text;BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_owner_funding_row()'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='__FUNDING_ROW_PIN__') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_FUNDING_BASELINE_REQUIRED';END IF;
 SELECT replace(pg_get_functiondef('crest_private.verify_owner_funding_row()'::regprocedure),E'\r\n',E'\n') INTO definition;
 changed:=replace(definition,'BEGIN IF nullif(to_jsonb(NEW)',E'BEGIN IF EXISTS(SELECT FROM crest.owner_funding_splits s WHERE(s.business_id,s.event_id)=(NEW.business_id,NEW.event_id) AND s.money_account_fee_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_mixed_money_account_fee(NEW.business_id,NEW.event_id);RETURN NULL;END IF; IF nullif(to_jsonb(NEW)');
 IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_FUNDING_DISPATCH_REQUIRED';END IF;EXECUTE changed;
 FOREACH signature IN ARRAY ARRAY['verify_owner_custody_money_account_fee','verify_owner_custody_money_account_fee_history'] LOOP
  target:=replace(signature,'owner_custody','owner_mixed');
  SELECT replace(pg_get_functiondef(('crest_private.'||signature||'(uuid,uuid)')::regprocedure),E'\r\n',E'\n') INTO definition;
  changed:=replace(definition,E'BEGIN\n SELECT * INTO STRICT e',E'BEGIN\n IF EXISTS(SELECT FROM crest.owner_funding_splits s WHERE(s.business_id,s.event_id)=(business,event) AND s.money_account_fee_id IS NOT NULL) THEN PERFORM crest_private.'||target||E'(business,event);RETURN;END IF;\n SELECT * INTO STRICT e');
  IF changed=definition THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_DISPATCH_REQUIRED';END IF;EXECUTE changed;
 END LOOP;
END $dispatch$;
-- An entirely personal fee has neither bank nor custody movement. Its external
-- debit is still a real typed source, resolved through the fee and funding row.
DO $evidence$ DECLARE definition text;changed text;needle text:='IF source_event IS NULL THEN SELECT e.id INTO source_event FROM crest.financial_events e JOIN crest.posted_expenses p ON p.business_id=e.business_id AND p.id=e.posted_expense_id JOIN crest.owner_funding_splits f ON f.business_id=e.business_id AND f.event_id=e.id WHERE p.business_id=NEW.business_id AND p.evidence_id=NEW.id;END IF;';BEGIN
 SELECT replace(pg_get_functiondef(p.oid),E'\r\n',E'\n') INTO STRICT definition FROM pg_proc p WHERE p.oid='crest_private.verify_direct_receipt_rows()'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF length(definition)-length(replace(definition,needle,''))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_EVIDENCE_BASELINE_REQUIRED';END IF;
 changed:=replace(definition,needle,needle||' IF source_event IS NULL THEN SELECT e.id INTO source_event FROM crest.financial_events e JOIN crest.money_account_fees fee ON(fee.business_id,fee.id)=(e.business_id,e.money_account_fee_id) JOIN crest.owner_funding_splits s ON(s.business_id,s.event_id,s.money_account_fee_id)=(e.business_id,e.id,fee.id) WHERE(fee.business_id,fee.debit_evidence_id)=(NEW.business_id,NEW.id) AND e.template=''P20'';END IF;');
 EXECUTE changed;
END $evidence$;
-- Reserve absent standalone fee identities across all three funding commands.
-- Existing record paths cannot bypass a mixed-fee retirement by changing the
-- command kind. All normal finance writes already share the finance fence.
CREATE FUNCTION crest_private.check_owner_fee_reserved_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $reserved$
DECLARE fee uuid;component uuid;BEGIN
 IF TG_TABLE_NAME='money_account_fees' THEN fee:=NEW.id;component:=NEW.fee_component_id;ELSE component:=NEW.id;END IF;
 IF crest_private.owner_mixed_fee_ids_retired(NEW.business_id,fee,component,NULL) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FEE_IDS_RETIRED';END IF;
 RETURN NEW;
END $reserved$;
REVOKE ALL ON FUNCTION crest_private.check_owner_fee_reserved_identity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_fee_reserved_identity() TO crest_schema_owner;
RESET ROLE;SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_fee_reserved_identity BEFORE INSERT ON crest.money_account_fees FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_fee_reserved_identity();
CREATE TRIGGER owner_fee_component_reserved_identity BEFORE INSERT ON crest.fee_components FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_fee_reserved_identity();
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
