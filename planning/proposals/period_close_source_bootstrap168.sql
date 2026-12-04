-- Candidate168: new finance setups must have their prospective empty evidence
-- order anchor even when the business never needs a custody review.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167 OR to_regclass('crest.accounting_period_closes') IS NULL OR to_regprocedure('crest_private.custody_evidence_order_head(uuid)') IS NULL
 OR EXISTS(SELECT FROM crest_private.finance_controls c LEFT JOIN crest.owner_external_evidence_order_heads h USING(business_id) WHERE h.business_id IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_ORDER_BOOTSTRAP_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.initialize_finance_evidence_order_v168() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $initialize$
DECLARE prior_business text:=current_setting('crest.business_id',true);
BEGIN
 IF TG_OP<>'INSERT' OR TG_TABLE_SCHEMA<>'crest_private' OR TG_TABLE_NAME<>'finance_controls' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCE_EVIDENCE_ORDER_TRIGGER_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',NEW.business_id::text,true);
 PERFORM crest_private.custody_evidence_order_head(NEW.business_id);
 PERFORM set_config('crest.business_id',coalesce(prior_business,''),true);
 RETURN NEW;
END $initialize$;
REVOKE ALL ON FUNCTION crest_private.initialize_finance_evidence_order_v168() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.initialize_finance_evidence_order_v168() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER finance_controls_evidence_order_v168 AFTER INSERT ON crest_private.finance_controls FOR EACH ROW EXECUTE FUNCTION crest_private.initialize_finance_evidence_order_v168();
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
