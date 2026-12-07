-- Held third fragment. Preserve prior readers; no normal runtime permission.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_interval_matching_inventory_data(business uuid,channel uuid,from_exclusive date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $matching$
DECLARE result jsonb;item jsonb;envelopes jsonb:='[]';receipt jsonb;slice jsonb;source jsonb;claims jsonb;parts jsonb;corrected int8multirange;overlap int8range;affected numeric;total numeric;start_at bigint;stop_at bigint;
BEGIN
 result:=crest_private.owner_custody_interval_inventory_data(business,channel,from_exclusive,through_on)-'sourceInventorySha256';
 result:=result||jsonb_build_object('schemaVersion',3,'boundaries',jsonb_build_object(
  'start',crest_private.owner_custody_interval_boundary_data(business,channel,(result->>'accountId')::uuid,from_exclusive),
  'end',crest_private.owner_custody_interval_boundary_data(business,channel,(result->>'accountId')::uuid,through_on)));
 FOR item IN SELECT value FROM jsonb_array_elements(result->'envelopes') LOOP
  receipt:=item->'activeMatch';claims:='[]';total:=0;
  IF receipt<>'null'::jsonb THEN
   FOR slice IN SELECT value FROM jsonb_array_elements(receipt->'body'->'slices') LOOP
    source:=crest_private.owner_external_match_component(business,slice->>'componentKind',(slice->>'componentId')::uuid);
    IF(source->>'channelId',source->>'ownerId',source->>'accountId') IS DISTINCT FROM(channel::text,result->>'ownerId',result->>'accountId')
     THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_MATCH_SCOPE_REQUIRED';END IF;
    start_at:=(slice->>'componentOffsetCents')::bigint;stop_at:=((slice->>'componentOffsetCents')::numeric+(slice->>'cents')::numeric)::bigint;
    corrected:='{}'::int8multirange;affected:=0;parts:='[]';
    IF slice->>'componentKind'='custody_movement' THEN corrected:=crest_private.owner_external_match_corrected_ranges(business,(slice->>'componentId')::uuid,NULL);END IF;
    FOR overlap IN SELECT selected*int8range(start_at,stop_at,'[)') FROM unnest(corrected) selected WHERE selected&&int8range(start_at,stop_at,'[)') ORDER BY lower(selected) LOOP
     affected:=affected+upper(overlap)::numeric-lower(overlap)::numeric;
     parts:=parts||jsonb_build_array(jsonb_build_object('offsetCents',lower(overlap)::text,'cents',(upper(overlap)::numeric-lower(overlap)::numeric)::text));
    END LOOP;
    total:=total+affected;
    claims:=claims||jsonb_build_array(jsonb_build_object('componentKind',slice->>'componentKind','componentId',slice->>'componentId','componentOffsetCents',start_at::text,'cents',slice->>'cents',
     'currentSourceSha256',encode(sha256(convert_to(source::text,'UTF8')),'hex'),'affectedCents',affected::text,'affectedRanges',parts));
   END LOOP;
  END IF;
  envelopes:=envelopes||jsonb_build_array(item||jsonb_build_object('correctionAffectedMatch',total>0,'affectedCents',total::text,'claims',claims,
   'matchingState',CASE WHEN receipt='null'::jsonb THEN 'unmatched' WHEN total>0 THEN 'source_changed' WHEN item->>'revisionMatchState'='stale' THEN 'stale' ELSE 'active' END));
 END LOOP;
 result:=result||jsonb_build_object('envelopes',envelopes);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $matching$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_interval_matching_inventory_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_interval_matching_inventory_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_matching_inventory(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,from_exclusive date,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_channel IS NULL OR from_exclusive IS NULL OR through_on IS NULL OR from_exclusive>=through_on OR from_exclusive<DATE '0001-01-01' OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INTERVAL_WINDOW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_custody_interval_matching_inventory_data(requested_business,requested_channel,from_exclusive,through_on);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_matching_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
