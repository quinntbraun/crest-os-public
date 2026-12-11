-- HELD ACCOUNTING12/26: derive spendable origins from approved named opening O.
-- No new journal, money, approval, arbitrary seed or historical mapping is created.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_obligations ADD COLUMN source_opening_component_id uuid;
ALTER TABLE crest.owner_obligations ADD FOREIGN KEY(business_id,source_opening_component_id) REFERENCES crest.opening_posted_components(business_id,id);
ALTER TABLE crest.owner_obligations ADD UNIQUE(business_id,source_opening_component_id);
DO $constructor$ DECLARE item record;n integer:=0;BEGIN
 FOR item IN SELECT conname FROM pg_constraint WHERE conrelid='crest.owner_obligations'::regclass AND contype='c'
 AND strpos(pg_get_expr(conbin,conrelid),'num_nonnulls')>0 AND strpos(pg_get_expr(conbin,conrelid),'source_funding_split_id')>0 AND strpos(pg_get_expr(conbin,conrelid),'source_correction_id')>0 LOOP
  EXECUTE format('ALTER TABLE crest.owner_obligations DROP CONSTRAINT %I',item.conname);n:=n+1;
 END LOOP;
 IF n<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_ORIGIN_BASELINE_REQUIRED';END IF;
END $constructor$;
ALTER TABLE crest.owner_obligations ADD CHECK(num_nonnulls(source_funding_split_id,source_correction_id,source_opening_component_id)=1);
GRANT INSERT ON crest.owner_obligations TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_opening_obligation_basis(business uuid,component uuid)
RETURNS TABLE(event_id uuid,owner_actor_id uuid,account_id uuid,cents bigint)
LANGUAGE sql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $basis$
 SELECT e.id,(c.basis->'source'->'detail'->>'ownerId')::uuid,c.account_id,c.credit_cents
 FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
 JOIN crest.financial_events e ON(e.business_id,e.id,e.opening_cutover_id)=(o.business_id,o.event_id,o.id)
 JOIN crest.accounts a ON(a.business_id,a.id)=(c.business_id,c.account_id)
 WHERE(c.business_id,c.id,c.source_kind)=(business,component,'due_owner') AND c.credit_cents>0 AND c.debit_cents=0
 AND(a.code,a.account_type,a.normal_side,a.control_kind,a.currency)=('2350','liability','credit','due_owner','USD')
 AND(e.template,e.template_version,e.effective_on,e.time_zone)=('P27',1,o.cutover_on,o.time_zone)
 AND c.basis->'source'->>'kind'='due_owner' AND c.basis->'source'->>'accountId'=c.account_id::text
 AND c.basis->'source'->>'amountCents'=c.credit_cents::text AND c.basis->'source'->>'accountVersion'=c.account_version::text
 AND jsonb_typeof(c.basis->'source'->'detail'->'ownerId')='string' AND c.basis->'source'->'detail'->>'ownerId'~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$basis$;
CREATE FUNCTION crest_private.capture_owner_opening_obligation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capture$
BEGIN
 INSERT INTO crest.owner_obligations(id,business_id,event_id,owner_actor_id,account_id,cents,source_opening_component_id)
 SELECT NEW.id,NEW.business_id,b.event_id,b.owner_actor_id,b.account_id,b.cents,NEW.id FROM crest_private.owner_opening_obligation_basis(NEW.business_id,NEW.id) b;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_OWNER_OBLIGATION_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $capture$;
-- The old complete opening verifier remains the authority for approval, source
-- revisions, financial lines, operation, audit and retained historical period.
ALTER FUNCTION crest_private.verify_opening_posting(uuid,uuid) RENAME TO verify_opening_posting_before_owner_obligations;
CREATE FUNCTION crest_private.verify_owner_opening_obligations(business uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE cutover uuid;BEGIN
 FOR cutover IN SELECT DISTINCT c.cutover_id FROM crest.opening_posted_components c WHERE c.business_id=business AND c.source_kind='due_owner' LOOP
  PERFORM crest_private.verify_opening_posting_before_owner_obligations(business,cutover);
 END LOOP;
 IF EXISTS(SELECT FROM crest.owner_obligations r LEFT JOIN LATERAL crest_private.owner_opening_obligation_basis(r.business_id,r.source_opening_component_id) b ON true
 WHERE r.business_id=business AND r.source_opening_component_id IS NOT NULL AND(b.event_id IS NULL
 OR(r.id,r.event_id,r.owner_actor_id,r.account_id,r.cents) IS DISTINCT FROM(r.source_opening_component_id,b.event_id,b.owner_actor_id,b.account_id,b.cents)
 OR r.source_funding_split_id IS NOT NULL OR r.source_correction_id IS NOT NULL))
 OR EXISTS(SELECT FROM crest.opening_posted_components c LEFT JOIN crest.owner_obligations r ON(r.business_id,r.source_opening_component_id)=(c.business_id,c.id)
 WHERE c.business_id=business AND c.source_kind='due_owner' AND r.id IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_OWNER_OBLIGATION_SOURCE_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.verify_opening_posting(business uuid,cutover uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.verify_opening_posting_before_owner_obligations(business,cutover);PERFORM crest_private.verify_owner_opening_obligations(business);END $verify$;
CREATE FUNCTION crest_private.check_owner_opening_obligation_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_owner_opening_obligations(NEW.business_id);RETURN NULL;END $row$;
DO $row$ DECLARE definition text;needle text:=' IF correction IS NULL THEN';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_funding_row()'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_ROW_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,' IF TG_TABLE_NAME=''owner_obligations'' AND to_jsonb(NEW)->>''source_opening_component_id'' IS NOT NULL THEN PERFORM crest_private.verify_owner_opening_obligations(NEW.business_id);RETURN NULL;END IF;'||needle);
END $row$;
DO $order$ DECLARE routine text;definition text;needle text:='(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)';BEGIN
 FOREACH routine IN ARRAY ARRAY['crest_private.verify_owner_obligation_capacity(uuid)','crest_private.verify_owner_reimbursement_only(uuid,uuid)'] LOOP
  SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid=routine::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
  IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_ORDER_BASELINE_REQUIRED';END IF;
  EXECUTE replace(definition,needle,'(oe.effective_on,CASE WHEN oe.template=''P27'' THEN 0 ELSE 1 END,og.commit_sequence,oe.event_sequence)>=(e.effective_on,1,g.commit_sequence,e.event_sequence)');
 END LOOP;
END $order$;
REVOKE ALL ON FUNCTION crest_private.owner_opening_obligation_basis(uuid,uuid),crest_private.capture_owner_opening_obligation(),crest_private.verify_owner_opening_obligations(uuid),crest_private.verify_opening_posting(uuid,uuid),crest_private.check_owner_opening_obligation_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.capture_owner_opening_obligation(),crest_private.check_owner_opening_obligation_row(),crest_private.owner_opening_obligation_basis(uuid,uuid) TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY owner_opening_derived_append ON crest.owner_obligations FOR INSERT TO crest_finance_integrity_owner WITH CHECK(source_funding_split_id IS NULL AND source_correction_id IS NULL AND id=source_opening_component_id AND EXISTS(
 SELECT FROM crest_private.owner_opening_obligation_basis(owner_obligations.business_id,owner_obligations.source_opening_component_id) b
 WHERE(owner_obligations.event_id,owner_obligations.owner_actor_id,owner_obligations.account_id,owner_obligations.cents)=(b.event_id,b.owner_actor_id,b.account_id,b.cents)));
CREATE TRIGGER owner_opening_obligation_capture AFTER INSERT ON crest.opening_posted_components FOR EACH ROW WHEN(NEW.source_kind='due_owner') EXECUTE FUNCTION crest_private.capture_owner_opening_obligation();
CREATE CONSTRAINT TRIGGER owner_opening_obligation_complete AFTER INSERT ON crest.owner_obligations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.source_opening_component_id IS NOT NULL) EXECUTE FUNCTION crest_private.check_owner_opening_obligation_row();
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
-- Exact immutable existing sources only, through the same constrained insert
-- policy as the future hook. No generic or surviving migration seed capability.
INSERT INTO crest.owner_obligations(id,business_id,event_id,owner_actor_id,account_id,cents,source_opening_component_id)
 SELECT c.id,c.business_id,b.event_id,b.owner_actor_id,b.account_id,b.cents,c.id FROM crest.opening_posted_components c CROSS JOIN LATERAL crest_private.owner_opening_obligation_basis(c.business_id,c.id) b WHERE c.source_kind='due_owner';
DO $coverage$ DECLARE business uuid;BEGIN
 FOR business IN SELECT DISTINCT business_id FROM crest.opening_posted_components WHERE source_kind='due_owner' LOOP PERFORM crest_private.verify_owner_opening_obligations(business);END LOOP;
END $coverage$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;
