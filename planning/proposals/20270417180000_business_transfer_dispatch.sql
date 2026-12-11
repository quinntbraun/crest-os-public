-- Exact registered146 dispatcher extension; preserve all legacy branches.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'505ed7a5e9c073533aead84de5041fd44e214ac3041f33234e93fff23719aac6' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_TRANSFER_DISPATCH_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,' -- BEGIN OPENING DISPATCH',E' IF saved.business_transfer_leg_id IS NOT NULL THEN\n  PERFORM crest_private.verify_business_transfer(saved.business_id,saved.id);RETURN;\n END IF;\n -- BEGIN OPENING DISPATCH');
END $dispatch$;
CREATE FUNCTION crest_private.require_business_transfer_row_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $owner$
DECLARE expected uuid;BEGIN
 IF TG_TABLE_NAME='money_movements' THEN
  SELECT business_transfer_leg_id INTO expected FROM crest.financial_events WHERE(business_id,id)=(NEW.business_id,NEW.event_id);
 ELSE
  SELECT e.business_transfer_leg_id INTO expected FROM crest.journal_entries j JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);
 END IF;
 IF NEW.business_transfer_leg_id IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_ROW_OWNER_REQUIRED';END IF;
 RETURN NEW;
END $owner$;
REVOKE ALL ON FUNCTION crest_private.require_business_transfer_row_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.require_business_transfer_row_owner() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER business_transfer_row_owner BEFORE INSERT ON crest.money_movements FOR EACH ROW EXECUTE FUNCTION crest_private.require_business_transfer_row_owner();
CREATE TRIGGER business_transfer_row_owner BEFORE INSERT ON crest.journal_lines FOR EACH ROW EXECUTE FUNCTION crest_private.require_business_transfer_row_owner();
RESET ROLE;
