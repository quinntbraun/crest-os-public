-- Held163 cash/no-fee custody receipt choices; registered migrations stay unchanged.
RESET ROLE;
DO $pin$
DECLARE routine oid:=to_regprocedure('crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)');
BEGIN
 IF routine IS NULL OR NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=routine AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef AND p.prokind='f'
  AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND cardinality(p.proconfig)=2
  AND encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='d4103ee4d7933a31ca93a598d214f47edfd3e01c08f98683c3f5bdb9b7e61d9d')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270522185000' AND name='fee_original_current')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
END $pin$;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_receipt_plain_channels(business uuid,on_date date,zone text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $channels$
DECLARE selected record;result jsonb:='[]';
BEGIN
 FOR selected IN SELECT v.* FROM(
  SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=on_date ORDER BY c.channel_id,c.effective_from DESC,c.version DESC
 )v WHERE v.id=crest_private.owner_custody_receipt_channel(business,v.channel_id,on_date,zone)
 ORDER BY v.channel_id LIMIT 181 LOOP
  IF jsonb_array_length(result)>=180 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CUSTODY_RECEIPT_OPTIONS_LIMIT';END IF;
  result:=result||jsonb_build_array(jsonb_build_object('channelId',selected.channel_id,'channelVersionId',selected.id,'version',selected.version::text,'accountId',selected.account_id,'label',selected.label,'kind',selected.kind));
 END LOOP;
 RETURN result;
END $channels$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_receipt_plain_channels(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_receipt_plain_channels(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_receipt_options(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_customer uuid,requested_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE core jsonb;zone text;channels jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 core:=crest_commands.read_direct_fictional_receipt_funds_options($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF core->>'state'='absent' THEN RETURN core;END IF;
 zone:=crest_commands.read_fictional_money_account_fee_options($1,$2,$3,$4,$5,$6,$7,$8,(core->>'actualOn')::date)->>'timeZone';
 channels:=crest_private.owner_custody_receipt_plain_channels(requested_business,(core->>'actualOn')::date,zone);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN core||jsonb_build_object('channels',channels);
END $options$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_receipt_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_receipt_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;
REVOKE ALL ON FUNCTION crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb) FROM PUBLIC,crest_web,crest_export,crest_backup_reader;
GRANT EXECUTE ON FUNCTION crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
