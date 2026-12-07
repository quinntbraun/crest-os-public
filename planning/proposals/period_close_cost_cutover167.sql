-- Held167: approved opening cutoff applies to costs in every month.
-- Retain original v1 collectors/receipts. No normal runtime grants or posting authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v2(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $costs$
DECLARE inventory jsonb;opening jsonb;receipt jsonb;body jsonb;
 saved_actor text:=current_setting('crest.actor_id',true);saved_operation text:=current_setting('crest.operation_id',true);
BEGIN
 -- Take UPDATE finance fence first; opening status takes SHARE on the same row.
 inventory:=crest_commands.read_fictional_period_close_cost_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 opening:=crest_commands.read_fictional_opening_journal_status($1,$2,$3,$4,$5,$6,$7,$8);
 -- The status reader clears mutation context; an enclosing review writer still
 -- needs its original actor/operation binding for immutable operation/audit RLS.
 PERFORM set_config('crest.actor_id',coalesce(saved_actor,''),true),set_config('crest.operation_id',coalesce(saved_operation,''),true);
 IF opening->>'state' IS DISTINCT FROM 'recorded' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_OPENING_REQUIRED';END IF;
 receipt:=opening->'receipt';
 IF (receipt->>'cutoverOn')::date>(inventory->>'startsOn')::date OR receipt->>'timeZone' IS DISTINCT FROM inventory->>'timeZone' OR ((inventory->>'openingBoundary')::boolean AND receipt->>'cutoverOn' IS DISTINCT FROM inventory->>'startsOn') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_OPENING_SCOPE_REQUIRED';END IF;
 body:=(inventory-'sourceSha256')||jsonb_build_object('profile','crest.period-close-cost-inventory.v2','approvedCutover',jsonb_build_object('cutoverId',receipt->>'cutoverId','approvalId',receipt->>'approvalId','cutoverOn',receipt->>'cutoverOn','timeZone',receipt->>'timeZone'));
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $costs$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
-- Exact body guards retain owners, ACLs, original receipt interpretation and lineage.
DO $upgrade$
DECLARE item record;routine regprocedure;definition text;source text;
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_CUTOVER_BASE_REQUIRED';END IF;
 FOR item IN SELECT * FROM(VALUES
 ('crest_private.close_cost_pending_items(jsonb)','22a7a96f1b95256d9df42aa9c968cd21e91c1b9b0963852f428fb879b9d055af'),
 ('crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','fbd3a5ef0680aa5d02e922dc06d9c7991fbc9b9f208047436a935bd2719f5d92'),
 ('crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','a31d760717f57129b874604900b34d22230b4b0d683ad6c09beac91fb5e30ab7')
 ) expected(signature,digest) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(prosrc,E'\r\n',E'\n'),pg_get_functiondef(oid) INTO STRICT source,definition FROM pg_proc WHERE oid=routine;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_CUTOVER_SOURCE_REQUIRED';END IF;
  IF item.signature='crest_private.close_cost_pending_items(jsonb)' THEN
   definition:=replace(definition,'NOT(wire->>''openingBoundary'')::boolean OR e.value->''payload''->>''paidOn''>=wire->>''startsOn''','e.value->''payload''->>''paidOn''>=coalesce(wire->''approvedCutover''->>''cutoverOn'',CASE WHEN(wire->>''openingBoundary'')::boolean THEN wire->>''startsOn'' ELSE ''0001-01-01'' END)');
   definition:=replace(definition,'NOT(wire->>''openingBoundary'')::boolean OR b.value->''payload''->>''incurredOn''>=wire->>''startsOn''','b.value->''payload''->>''incurredOn''>=coalesce(wire->''approvedCutover''->>''cutoverOn'',CASE WHEN(wire->>''openingBoundary'')::boolean THEN wire->>''startsOn'' ELSE ''0001-01-01'' END)');
  ELSE
   definition:=replace(definition,'crest_commands.read_fictional_period_close_cost_inventory(','crest_commands.read_fictional_period_close_cost_inventory_v2(');
  END IF;
  EXECUTE definition;
 END LOOP;
END $upgrade$;
