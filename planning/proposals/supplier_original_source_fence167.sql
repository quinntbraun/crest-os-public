-- Held167: supplier originals use the finance fence before the bill advisory lock.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regprocedure('crest_private.supplier_draft_cancellation_receipt(uuid,uuid)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_supplier_original_source(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lock$
BEGIN
 IF business IS NULL OR business::text IS DISTINCT FROM current_setting('crest.business_id',true) OR nullif(current_setting('crest.actor_id',true),'') IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_ORIGINAL_FENCE_SCOPE_REQUIRED';END IF;
 -- No close/cancellation exists before finance setup; preserve that preparation path.
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
END $lock$;
REVOKE ALL ON FUNCTION crest_private.lock_supplier_original_source(uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.require_supplier_original_source_writable(business uuid,bill uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $writable$
BEGIN
 IF bill IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_ORIGINAL_INPUT_REQUIRED';END IF;
 PERFORM crest_private.lock_supplier_original_source(business);
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId'=bill::text) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_BILL_DRAFT_CANCELLED';END IF;
 IF EXISTS(SELECT FROM crest.supplier_bill_draft_revisions d JOIN crest.accounting_periods p ON p.business_id=d.business_id AND(d.payload->>'incurredOn')::date BETWEEN p.starts_on AND p.through_on JOIN LATERAL(SELECT l.state FROM crest.accounting_period_locks l WHERE l.business_id=p.business_id AND l.period_id=p.id ORDER BY l.generation DESC LIMIT 1)latest ON true WHERE d.business_id=business AND d.bill_id=bill AND latest.state='locked') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_PERIOD_LOCKED';END IF;
END $writable$;
REVOKE ALL ON FUNCTION crest_private.require_supplier_original_source_writable(uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
DO $upgrade$
DECLARE item record;routine regprocedure;source text;definition text;anchor text;
BEGIN
 FOR item IN SELECT * FROM(VALUES
 ('crest_commands.change_fictional_supplier_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text,integer,jsonb)','8a41fc71a615cbd122865795cfaed222c111e157a92e27844e3fbbb3c94dbe22'),
 ('crest_commands.authorize_fictional_supplier_original_write(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)','0f43d38191d4cece98679f63c28a80e9e8cc0657e66056f29e695df7ed6ac9af')
 ) expected(signature,digest) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(p.prosrc,E'\r\n',E'\n'),pg_get_functiondef(p.oid) INTO STRICT source,definition FROM pg_proc p WHERE p.oid=routine AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_SOURCE_REQUIRED';END IF;
  IF item.signature LIKE 'crest_commands.change_fictional_supplier_original(%' THEN
   anchor:=' PERFORM pg_advisory_xact_lock';
   IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_ANCHOR_REQUIRED';END IF;
   definition:=replace(definition,anchor,' PERFORM crest_private.lock_supplier_original_source(requested_business);'||E'\n'||anchor);
   -- A completed original request still replays after cancellation/locking.
   anchor:=' SELECT * INTO draft FROM crest.supplier_bill_draft_revisions d';
   IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_ANCHOR_REQUIRED';END IF;
   definition:=replace(definition,anchor,' PERFORM crest_private.require_supplier_original_source_writable(requested_business,requested_bill);'||E'\n'||anchor);
  ELSE
   anchor:=' PERFORM set_config(''crest.business_id'',requested_business::text,true);';
   IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_ANCHOR_REQUIRED';END IF;
   definition:=replace(definition,anchor,anchor||E'\n'||' PERFORM set_config(''crest.actor_id'',expected_actor::text,true); PERFORM crest_private.lock_supplier_original_source(requested_business);');
   anchor:=' PERFORM pg_advisory_xact_lock';
   IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_ANCHOR_REQUIRED';END IF;
   definition:=replace(definition,anchor,' PERFORM crest_private.require_supplier_original_source_writable(requested_business,intent.bill_id);'||E'\n'||anchor);
  END IF;
  EXECUTE definition;
 END LOOP;
END $upgrade$;
