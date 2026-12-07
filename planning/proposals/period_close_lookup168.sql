-- Candidate168 close save fence and original-result lookup; no runtime grants.
RESET ROLE;
DO $base$ BEGIN
 IF to_regprocedure('crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_COMMAND_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_period_closing_save_v168(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
 SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true)
$fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_period_closing_save_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_period_closing_v168(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,original_operation uuid,original_closing uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;result jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_closing IS NULL OR original_operation IN(original_epoch,original_closing) OR original_epoch=original_closing THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSING_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=business AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=business AND active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF(saved.command_type,saved.state,saved.recovery_epoch) IS DISTINCT FROM('finance.period.close'::text,'committed'::text,original_epoch) OR saved.result->>'closingId' IS DISTINCT FROM original_closing::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 result:=crest_private.period_closing_receipt(business,original_closing);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('state','committed','receipt',result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_period_closing_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
