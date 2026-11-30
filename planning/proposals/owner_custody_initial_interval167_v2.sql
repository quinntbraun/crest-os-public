-- Held167 initial interval source on exact166 plus the held cutover prerequisite.
-- Read-only; no normal runtime grant, migration registration or close authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_initial_interval_v2(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,uuid_business uuid,requested_channel uuid,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE cutover jsonb;interval_source jsonb;result jsonb;cutover_on date;
BEGIN
 IF requested_channel IS NULL OR through_on IS NULL OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INITIAL_INTERVAL_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',uuid_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=uuid_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 cutover:=crest_private.owner_custody_cutover_boundary_data(uuid_business,requested_channel);
 cutover_on:=(cutover->>'cutoverOn')::date;
 -- Same-day source windows retain identical day-end controls. The outer
 -- approved cutover boundary supplies the real opening; intraday needs a roster.
 IF through_on<cutover_on OR ((cutover->>'cutoverAt')::timestamptz AT TIME ZONE (cutover->>'timeZone'))::time<>TIME '00:00:00'
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INITIAL_BOUNDARY_ROSTER_REQUIRED';END IF;
 interval_source:=crest_private.owner_custody_interval_alias_inventory_data(uuid_business,requested_channel,cutover_on,through_on);
 result:=jsonb_build_object('schemaVersion',6,'purpose','owner.custody.initial.interval.inventory','businessId',uuid_business,'channelId',requested_channel,'throughOn',through_on,'cutoverBoundary',cutover,'intervalSource',interval_source);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INITIAL_INTERVAL_SOURCE_LIMIT';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_initial_interval_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
