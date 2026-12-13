-- Held167: complete retained supplier cancellations for each relevant cost root.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regprocedure('crest_private.supplier_draft_cancellation_receipt(uuid,uuid)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_CANCELLED_COST_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v3(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $costs$
DECLARE inventory jsonb;cancellations jsonb;body jsonb;
BEGIN
 -- V2 takes UPDATE before reading opening status. Cancellation takes the same fence.
 inventory:=crest_commands.read_fictional_period_close_cost_inventory_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 SELECT coalesce(jsonb_agg(crest_private.supplier_draft_cancellation_receipt(business,o.operation_id) ORDER BY o.result->>'billId' COLLATE "C"),'[]'::jsonb) INTO cancellations
 FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND EXISTS(SELECT FROM jsonb_array_elements(inventory->'billRevisions')b WHERE b->>'billId'=o.result->>'billId');
 IF jsonb_array_length(cancellations)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CANCELLED_COST_CAPACITY_REQUIRED';END IF;
 body:=(inventory-'sourceSha256')||jsonb_build_object('profile','crest.period-close-cost-inventory.v3','supplierCancellations',cancellations);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CANCELLED_COST_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $costs$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
-- Upgrade the held review cohort atomically. Registered166 functions and cost v1/v2
-- collectors stay unchanged; their old wire formats do not claim this disposition.
DO $upgrade$
DECLARE item record;routine regprocedure;source text;definition text;
BEGIN
 FOR item IN SELECT * FROM(VALUES
 ('crest_private.close_cost_pending_items(jsonb)','a515cb0d2cd8eadc1221a4615fe68ed5ba4b90ad7c9308d45293dba8eaf4cfed','crest_schema_owner',false),
 ('crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','f982b6bdbc1bbcdd44e58a8825dd0a8458b6042b99acabcaddff61796692d57f','crest_finance_account_owner',true),
 ('crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','c277eeb42e660746042ede364f58f166bd6c1727075f0844344f71ec20c90e5a','crest_finance_account_owner',true),
 ('crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','3b0849d96138c1004939f4f365d6048b01424c8071895b4af5bd0b3b9aca911c','crest_finance_account_owner',true),
 ('crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','b0e3e325b03f8c4c8f2c42f196d0d965ce7e2ab4609fd752666cbdd58a3667d2','crest_finance_account_owner',true),
 ('crest_private.close_cost_duplicate_groups(jsonb,jsonb)','bcc2fe03f4f3585739e855a2a7e4ce6f712a35e69beb0adda6ff37cc33b037d7','crest_finance_account_owner',false)
 ) expected(signature,digest,owner_name,definer) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(p.prosrc,E'\r\n',E'\n'),pg_get_functiondef(p.oid) INTO STRICT source,definition FROM pg_proc p WHERE p.oid=routine AND p.proowner=item.owner_name::regrole AND p.prosecdef=item.definer;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_CANCELLED_COST_SOURCE_REQUIRED';END IF;
  IF item.signature='crest_private.close_cost_pending_items(jsonb)' THEN
   definition:=replace(definition,'FROM bills b WHERE','FROM bills b WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(wire->''supplierCancellations'',''[]''::jsonb)) c WHERE c->>''billId''=b.value->>''billId'') AND');
  ELSIF item.signature='crest_private.close_cost_duplicate_groups(jsonb,jsonb)' THEN
   definition:=replace(definition,'costs->>''profile'' IS DISTINCT FROM ''crest.period-close-cost-inventory.v2''','(coalesce(costs->>''profile'','''') NOT IN(''crest.period-close-cost-inventory.v2'',''crest.period-close-cost-inventory.v3'') OR (costs->>''profile''=''crest.period-close-cost-inventory.v3'' AND jsonb_typeof(costs->''supplierCancellations'') IS DISTINCT FROM ''array''))');
   definition:=replace(definition,'FROM jsonb_array_elements(costs->''billRevisions''))','FROM jsonb_array_elements(costs->''billRevisions'') bv WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(costs->''supplierCancellations'',''[]''::jsonb)) c WHERE c->>''billId''=bv.value->>''billId''))');
  ELSE
   definition:=replace(definition,'crest_commands.read_fictional_period_close_cost_inventory_v2(','crest_commands.read_fictional_period_close_cost_inventory_v3(');
  END IF;
  EXECUTE definition;
 END LOOP;
END $upgrade$;
