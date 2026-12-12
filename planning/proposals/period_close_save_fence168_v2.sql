-- Candidate168 save fence v2: retain the business finance fence before original
-- recovery and generation inspection; concurrent sessions get a usable conflict.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.lock_fictional_period_closing_save_v168(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE authority jsonb;
BEGIN
 authority:=crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSING_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 authority:=crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN authority;
END $fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_period_closing_save_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
