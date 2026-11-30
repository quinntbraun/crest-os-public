-- Held wire5 includes every retained alias action in the source fingerprint.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_interval_alias_inventory_data(business uuid,channel uuid,from_exclusive date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $aliases$
DECLARE result jsonb;selected record;actions jsonb:='[]';alias_sequence bigint;
BEGIN
 result:=crest_private.owner_custody_interval_opening_inventory_data(business,channel,from_exclusive,through_on)-'sourceInventorySha256';
 SELECT coalesce(max(sequence),0) INTO alias_sequence FROM crest.owner_external_alias_actions WHERE business_id=business;
 FOR selected IN SELECT a.id FROM crest.owner_external_alias_actions a JOIN crest.owner_external_envelopes e ON(e.business_id,e.id)=(a.business_id,a.alias_envelope_id)
 WHERE a.business_id=business AND e.channel_id=channel ORDER BY a.sequence LIMIT 10001 LOOP
  IF jsonb_array_length(actions)>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
  actions:=actions||jsonb_build_array(crest_private.owner_external_alias_action_receipt(business,selected.id));
 END LOOP;
 result:=result||jsonb_build_object('schemaVersion',5,'aliasActions',actions,'aliasSequence',alias_sequence::text,'aliasSourceRead',true);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $aliases$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_interval_alias_inventory_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_interval_alias_inventory_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_alias_inventory(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,from_exclusive date,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_channel IS NULL OR from_exclusive IS NULL OR through_on IS NULL OR from_exclusive>=through_on OR from_exclusive<DATE '0001-01-01' OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INTERVAL_WINDOW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_custody_interval_alias_inventory_data(requested_business,requested_channel,from_exclusive,through_on);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_alias_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
