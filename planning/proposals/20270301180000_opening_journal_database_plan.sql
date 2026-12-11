-- HELD after opening_journal_source_closure. Derive the exact P27 preview and
-- its immutable plan hash on the server from freshly resolved retained sources.
-- No approval, journal posting, source adoption or production activation.
SET LOCAL ROLE crest_schema_owner;

-- Plan objects have contract-fixed ASCII keys, string cents and bounded integer
-- sequence/schema numbers. Serialize recursively without PostgreSQL JSON spaces
-- so the hash agrees with the existing Node canonical planner, including UTF-8
-- evidence text. No caller-controlled numeric arithmetic or object keys enter it.
CREATE FUNCTION crest_private.opening_journal_canonical_text(value jsonb)
RETURNS text LANGUAGE plpgsql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $canonical$
DECLARE result text;
BEGIN
 CASE jsonb_typeof(value)
 WHEN 'object' THEN
  SELECT '{'||coalesce(string_agg(to_jsonb(e.key)::text||':'||crest_private.opening_journal_canonical_text(e.value),',' ORDER BY e.key COLLATE "C"),'')||'}'
   INTO result FROM jsonb_each(value) e;
 WHEN 'array' THEN
  SELECT '['||coalesce(string_agg(crest_private.opening_journal_canonical_text(e.value),',' ORDER BY e.ordinality),'')||']'
   INTO result FROM jsonb_array_elements(value) WITH ORDINALITY e;
 ELSE result:=value::text;
 END CASE;
 RETURN result;
END $canonical$;

CREATE FUNCTION crest_private.opening_journal_plan_from_sources(closure jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $plan$
DECLARE basis jsonb:=closure->'material'->'basis'; source jsonb; account jsonb; equity jsonb;
 lines jsonb:='[]'; negatives jsonb:='[]'; plan jsonb; quantity numeric; signed_amount numeric;
 net numeric:=0; debit numeric:=0; credit numeric:=0; sequence integer:=0; bytes text;
BEGIN
 IF closure->>'profile' IS DISTINCT FROM 'crest.opening-source-closure.v1'
  OR closure->'fullSourceClosureVerified' IS DISTINCT FROM 'true'::jsonb OR basis IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_CLOSURE_REQUIRED'; END IF;
 SELECT a INTO equity FROM jsonb_array_elements(basis->'accounts') a WHERE a->>'id'=basis->>'openingEquityAccountId';
 FOR source IN SELECT value FROM jsonb_array_elements(basis->'sources') LOOP
  SELECT a INTO account FROM jsonb_array_elements(basis->'accounts') a WHERE a->>'id'=source->>'accountId';
  quantity:=(source->>'amountCents')::numeric;
  signed_amount:=quantity*CASE WHEN account->>'normalSide'='debit' THEN 1 ELSE -1 END;
  net:=net+signed_amount;sequence:=sequence+1;
  debit:=debit+greatest(signed_amount,0);credit:=credit+greatest(-signed_amount,0);
  lines:=lines||jsonb_build_array(jsonb_build_object('sequence',sequence,'sourceId',source->>'sourceId',
   'sourceVersion',source->>'sourceVersion','sourceSha256',source->>'sourceSha256','kind',source->>'kind',
   'accountId',source->>'accountId','accountVersion',source->>'accountVersion',
   'debitCents',greatest(signed_amount,0)::text,'creditCents',greatest(-signed_amount,0)::text));
  IF source->>'kind' IN('bank','wallet') AND quantity<0 THEN
   negatives:=negatives||jsonb_build_array(jsonb_build_object('sourceId',source->>'sourceId',
    'accountId',source->>'accountId','kind',source->>'kind','netDebitCents',quantity::text)); END IF;
 END LOOP;
 IF abs(net)>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_EQUITY_OVERFLOW'; END IF;
 IF net<>0 THEN
  sequence:=sequence+1;debit:=debit+greatest(-net,0);credit:=credit+greatest(net,0);
  lines:=lines||jsonb_build_array(jsonb_build_object('sequence',sequence,'sourceId',basis->>'cutoverId',
   'sourceVersion','1','sourceSha256',basis->'equityEvidence'->>'sha256','kind','opening_equity',
   'accountId',equity->>'id','accountVersion',equity->>'version',
   'debitCents',greatest(-net,0)::text,'creditCents',greatest(net,0)::text));
 END IF;
 IF debit<>credit THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_JOURNAL_BALANCE_REQUIRED'; END IF;
 plan:=jsonb_build_object('profile','crest.opening-journal-plan.v1','template','P27','basis',basis,'lines',lines,
  'totalDebitCents',debit::text,'totalCreditCents',credit::text,'profitAndLossCents','0',
  'openingBeforeOrdinary',true,'zeroEffect',sequence=0,'posted',false,'postingAuthorized',false,
  'sourceClosureVerified',false,'completeOpening',false);
 IF jsonb_array_length(negatives)>0 THEN plan:=plan||jsonb_build_object('negativeMoneyBalances',negatives); END IF;
 bytes:=crest_private.opening_journal_canonical_text(plan);
 IF octet_length(bytes)>33554432 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_CONTEXT_CAPACITY_REQUIRED'; END IF;
 RETURN plan||jsonb_build_object('planSha256',encode(sha256(convert_to(bytes,'UTF8')),'hex'));
END $plan$;

CREATE FUNCTION crest_commands.prepare_fictional_opening_journal(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint,receivables bigint,funds bigint,payables bigint,allocations bigint,details bigint,
 cutover_id uuid,reviews jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $prepare$
DECLARE closure jsonb; plan jsonb;
BEGIN
 closure:=crest_commands.resolve_fictional_opening_journal_sources($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17);
 plan:=crest_private.opening_journal_plan_from_sources(closure);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('profile','crest.opening-journal-preview.v1','businessId',business,
  'sourceMaterialSha256',closure->>'materialSha256','plan',plan,
  'fullSourceClosureVerified',true,'approvalRecorded',false,'postingAuthorized',false,'posted',false,'completeOpening',false);
END $prepare$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_journal_canonical_text(jsonb) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_journal_plan_from_sources(jsonb) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.prepare_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.opening_journal_canonical_text(jsonb),crest_private.opening_journal_plan_from_sources(jsonb),
 crest_commands.prepare_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.prepare_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) TO crest_finance_preview;
