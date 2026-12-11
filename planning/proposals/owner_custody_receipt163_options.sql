-- Held163 fee-bearing custody receipt choices. No bank/cash ownership fallback.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_receipt_fee_channels(business uuid,on_date date,zone text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $channels$
DECLARE selected record;result jsonb:='[]';
BEGIN
 FOR selected IN SELECT v.*,a.code AS account_code FROM(
  SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=on_date ORDER BY c.channel_id,c.effective_from DESC,c.version DESC
 )v JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id)
 WHERE v.kind IN('bank','wallet') AND v.ownership_scope='mixed_personal' AND v.id=crest_private.owner_custody_receipt_channel(business,v.channel_id,on_date,zone)
 ORDER BY v.channel_id LIMIT 181 LOOP
  IF jsonb_array_length(result)>=180 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CUSTODY_RECEIPT_OPTIONS_LIMIT';END IF;
  result:=result||jsonb_build_array(jsonb_build_object('channelId',selected.channel_id,'channelVersionId',selected.id,'version',selected.version::text,'accountId',selected.account_id,'label',selected.label,'kind',selected.kind,
   'ownerId',selected.owner_actor_id,'providerNamespace',selected.provider_namespace,'maskedSuffix',selected.masked_suffix,'accountCode',selected.account_code));
 END LOOP;
 RETURN result;
END $channels$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_receipt_fee_channels(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_receipt_fee_channels(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_receipt_fee_options(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_customer uuid,requested_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE core jsonb;meta jsonb;channels jsonb;plain jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 core:=crest_commands.read_direct_fictional_receipt_funds_options($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF core->>'state'='absent' THEN RETURN core;END IF;
 meta:=crest_commands.read_fictional_money_account_fee_options($1,$2,$3,$4,$5,$6,$7,$8,(core->>'actualOn')::date);
 channels:=crest_private.owner_custody_receipt_fee_channels(requested_business,(core->>'actualOn')::date,meta->>'timeZone');
 SELECT coalesce(jsonb_agg(value-'ownerId'-'providerNamespace'-'maskedSuffix'-'accountCode' ORDER BY value->>'channelId'),'[]'::jsonb) INTO plain FROM jsonb_array_elements(channels);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'purpose','owner.custody.receipt.fee.options','state','ready','businessId',requested_business,'customerId',requested_customer,
  'actualOn',core->>'actualOn','core',core||jsonb_build_object('channels',plain),'feeOptions',meta||jsonb_build_object('channels','[]'::jsonb),'channels',channels,'completeBooks',false);
END $options$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_receipt_fee_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_receipt_fee_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
