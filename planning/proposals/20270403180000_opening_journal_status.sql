-- HELD next-schema read. No browser reference is needed to discover the primary
-- opening. Historical receipt epochs are preserved across business recovery.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_opening_journal_status(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $status$
DECLARE auth jsonb; saved crest.opening_cutovers; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 -- A concurrent primary posting cannot split the existence and receipt reads.
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 SELECT * INTO saved FROM crest.opening_cutovers c WHERE c.business_id=business;
 IF NOT FOUND THEN
  result:=jsonb_build_object('schemaVersion',1,'businessId',business,'state','not_recorded');
 ELSE
  -- Reuse the registered opening-history verifier, including retained audit,
  -- original command, source hashes, journal and subledger proofs.
  PERFORM crest_private.verify_opening_report_sources(business,saved.cutover_on);
  result:=jsonb_build_object('schemaVersion',1,'businessId',business,'state','recorded','receipt',crest_private.opening_cutover_receipt(saved));
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $status$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_journal_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_journal_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid) TO crest_finance_preview;
