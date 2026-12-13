-- Exact held176 source-review wrapper; underlying readers remain closed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_unclassified_resolution_source176(
 cookie_hash bytea, session_key uuid, actor_key uuid, provider_issuer text,
 provider_subject uuid, provider_session uuid, provider_expiry timestamptz,
 requested_business uuid, expected_epoch uuid, source_kind text, target_id uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $function$
BEGIN
 PERFORM crest_commands.read_unclassified_report_history176();
 IF source_kind='payable' THEN
  RETURN crest_commands.read_fictional_supplier_payable_capacity(cookie_hash,session_key,actor_key,provider_issuer,provider_subject,provider_session,provider_expiry,requested_business,expected_epoch,target_id);
 ELSIF source_kind='capital_recognition' THEN
  RETURN crest_commands.read_fictional_capital_recognition_history(cookie_hash,session_key,actor_key,provider_issuer,provider_subject,provider_session,provider_expiry,requested_business,expected_epoch,target_id);
 END IF;
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_REQUIRED';
END $function$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_resolution_source176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_unclassified_resolution_source176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid) TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
