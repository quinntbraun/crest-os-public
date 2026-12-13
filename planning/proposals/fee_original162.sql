-- Authenticated original outcome review only. No write epoch or mutation authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_fee_original_current(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 funding_mode text,original_operation uuid,original_epoch uuid,original_fee uuid,original_component uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $original$
DECLARE review_epoch uuid;outcome jsonb;
BEGIN
 IF funding_mode IS NULL OR funding_mode NOT IN('dedicated','custody','mixed') OR original_operation IS NULL OR original_epoch IS NULL OR original_fee IS NULL OR original_component IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_ORIGINAL_REFERENCE_REQUIRED';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 -- The authorized read already holds actor, business, authority and session.
 -- Keep the epoch stable through the delegated lookup and final auth check.
 -- Do not request a second row lock as the finance owner: that would require
 -- UPDATE permission. The authorized read holds it under its security owner.
 SELECT active_epoch INTO review_epoch FROM crest_private.business_recovery_authorities WHERE business_id=business;
 IF review_epoch IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_ORIGINAL_REVIEW_REQUIRED';END IF;
 CASE funding_mode
  WHEN 'dedicated' THEN outcome:=crest_commands.lookup_fictional_money_account_fee_original($1,$2,$3,$4,$5,$6,$7,$8,review_epoch,original_operation,original_epoch,original_fee,original_component);
  WHEN 'custody' THEN outcome:=crest_commands.lookup_fictional_owner_custody_fee_original($1,$2,$3,$4,$5,$6,$7,$8,review_epoch,original_operation,original_epoch,original_fee,original_component);
  WHEN 'mixed' THEN outcome:=crest_commands.lookup_fictional_owner_mixed_fee_original($1,$2,$3,$4,$5,$6,$7,$8,review_epoch,original_operation,original_epoch,original_fee,original_component);
 END CASE;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'purpose','fee.original.read','businessId',business,'fundingMode',funding_mode,
  'operationId',original_operation,'originalEpoch',original_epoch,'feeId',original_fee,'componentId',original_component,'reviewEpoch',review_epoch,'outcome',outcome);
END $original$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_fee_original_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_fee_original_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,uuid,uuid,uuid) TO crest_finance_preview;
