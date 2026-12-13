-- Held167 known cost duplicate sources and receipt/close serialization.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_period_close_receipt_source(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
BEGIN
 IF business IS NULL OR business::text IS DISTINCT FROM current_setting('crest.business_id',true) OR nullif(current_setting('crest.actor_id',true),'') IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_RECEIPT_SCOPE_REQUIRED';END IF;
 -- Pre-finance recording remains possible with no control row.
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.lock_period_close_receipt_source(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_period_close_receipt_source(uuid) TO crest_expense_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
DO $upgrade$
DECLARE item record;routine regprocedure;source text;definition text;anchor text;
BEGIN
 FOR item IN SELECT * FROM(VALUES
 ('crest_commands.reserve_expense_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text,integer)','1852190ca87d6dde1a6fe84c360e9a9014955c839fc847a1e1d73e90e13a7117'),
 ('crest_commands.check_expense_receipt_writable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)','4c95ab354845b9fa1f2c090a3aa57e4755207ec0632b6729363611943e97edbd')
 ) expected(signature,digest) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(prosrc,E'\r\n',E'\n'),pg_get_functiondef(oid) INTO STRICT source,definition FROM pg_proc WHERE oid=routine;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_RECEIPT_SOURCE_REQUIRED';END IF;
  IF item.signature LIKE 'crest_commands.reserve_expense_receipt(%' THEN anchor:=' body:=jsonb_build_object(''expenseId''';
  ELSE anchor:=' SELECT * INTO r FROM crest.expense_receipt_revisions';END IF;
  IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_RECEIPT_ANCHOR_REQUIRED';END IF;
  EXECUTE replace(definition,anchor,' PERFORM crest_private.lock_period_close_receipt_source(requested_business);'||E'\n'||anchor);
 END LOOP;
END $upgrade$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_duplicates(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $duplicates$
DECLARE costs jsonb;receipts jsonb;body jsonb;
BEGIN
 costs:=crest_commands.read_fictional_period_close_cost_inventory_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 SELECT coalesce(jsonb_agg(jsonb_build_object('receiptVersion',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'reservation',r.reservation,'candidate',r.candidate) ORDER BY r.receipt_id,r.revision),'[]'::jsonb) INTO receipts FROM crest.expense_receipt_revisions r WHERE r.business_id=business AND EXISTS(SELECT FROM jsonb_array_elements(costs->'expenseRevisions')e WHERE e->>'expenseId'=r.expense_id::text);
 IF jsonb_array_length(receipts)>2000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-cost-duplicates.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,'costSourceSha256',costs->>'sourceSha256','receiptRevisions',receipts,'knownCostDuplicateSourcesRead',true,'completeDuplicateInventory',false,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $duplicates$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
