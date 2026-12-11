-- HELD150. Every NEW typed fee line must be attributed in the same transaction.
-- Historical rows are not rewritten; their explicit review remains a separate gate.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.require_posted_fee_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $gate$
DECLARE purpose text;event uuid;template text;claimed numeric;
BEGIN
 IF NEW.fixed_mapping_id IS NULL OR NEW.debit_cents<=0 OR NEW.credit_cents<>0 THEN RETURN NULL;END IF;
 SELECT m.purpose INTO purpose FROM crest.account_mapping_versions m WHERE(m.business_id,m.id)=(NEW.business_id,NEW.fixed_mapping_id);
 IF purpose IS DISTINCT FROM 'fee' THEN RETURN NULL;END IF;
 SELECT e.id,e.template INTO STRICT event,template FROM crest.journal_entries j JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);
 SELECT coalesce(sum(c.cents::numeric),0) INTO claimed FROM crest.fee_components c WHERE(c.business_id,c.event_id,c.journal_line_id,c.mode)=(NEW.business_id,event,NEW.id,CASE WHEN template='P20' THEN 'standalone' ELSE 'embedded' END);
 IF claimed<>NEW.debit_cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EMBEDDED_FEE_IDENTITY_REQUIRED';END IF;
 RETURN NULL;
END $gate$;
REVOKE ALL ON FUNCTION crest_private.require_posted_fee_identity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.require_posted_fee_identity() TO crest_schema_owner;
CREATE FUNCTION crest_private.embedded_fee_sources(business uuid,event uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
DECLARE lines jsonb;total bigint;
BEGIN
 IF NOT EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id)=(business,event) AND e.template<>'P20') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='EMBEDDED_FEE_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT count(*) INTO total FROM crest.journal_entries j JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(l.business_id,l.fixed_mapping_id) WHERE(j.business_id,j.event_id)=(business,event) AND m.purpose='fee' AND l.debit_cents>0;
 IF total>64 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='EMBEDDED_FEE_SOURCE_CAPACITY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(crest_private.embedded_fee_line(business,event,l.id) ORDER BY l.id),'[]'::jsonb) INTO lines FROM crest.journal_entries j JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(l.business_id,l.fixed_mapping_id) WHERE(j.business_id,j.event_id)=(business,event) AND m.purpose='fee' AND l.debit_cents>0;
 IF EXISTS(SELECT FROM jsonb_array_elements(lines) item WHERE item='null'::jsonb) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EMBEDDED_FEE_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'eventId',event,'lines',lines);
END $sources$;
REVOKE ALL ON FUNCTION crest_private.embedded_fee_sources(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.embedded_fee_sources(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER posted_fee_identity_required AFTER INSERT ON crest.journal_lines DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.require_posted_fee_identity();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_embedded_fee_sources(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,event uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='EMBEDDED_FEE_SOURCE_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.embedded_fee_sources(business,event);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_embedded_fee_sources(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
