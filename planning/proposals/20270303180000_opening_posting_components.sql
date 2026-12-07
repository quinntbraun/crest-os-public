-- HELD after source closure, database plan and immutable approval. Deterministic
-- per-customer/per-bill expansion for the shared ledger/subledger transaction.
-- Aggregate approved journal legs are never posted as anonymous control plugs.
SET LOCAL ROLE crest_schema_owner;

CREATE FUNCTION crest_private.opening_posting_component(line jsonb,item_position integer,quantity text,customer uuid,item uuid,source jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $component$
BEGIN
 IF item_position IS NULL OR item_position<1 OR quantity IS NULL OR quantity!~'^[1-9][0-9]{0,18}$'
  OR quantity::numeric>9223372036854775807 OR jsonb_typeof(source) IS DISTINCT FROM 'object'
  OR(line->>'kind' IN('receivable','customer_funds')) IS DISTINCT FROM(customer IS NOT NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_COMPONENT_SOURCE_REQUIRED'; END IF;
 RETURN jsonb_build_object('planSequence',line->'sequence','componentSequence',item_position,
  'sourceId',line->>'sourceId','sourceVersion',line->>'sourceVersion','sourceSha256',line->>'sourceSha256',
  'kind',line->>'kind','accountId',line->>'accountId','accountVersion',line->>'accountVersion',
  'debitCents',CASE WHEN line->>'debitCents'<>'0' THEN quantity ELSE '0' END,
  'creditCents',CASE WHEN line->>'creditCents'<>'0' THEN quantity ELSE '0' END,
  'customerId',customer,'sourceItemId',item,'source',source);
END $component$;

CREATE FUNCTION crest_private.opening_posting_components(closure jsonb,plan jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $components$
DECLARE context jsonb:=closure->'material'->'context'; line jsonb; source jsonb; root jsonb; item jsonb;
 result jsonb:='[]'; item_position integer; quantity numeric; debit numeric; credit numeric; leg_debit numeric; leg_credit numeric;
BEGIN
 IF closure->>'profile' IS DISTINCT FROM 'crest.opening-source-closure.v1'
  OR closure->'fullSourceClosureVerified' IS DISTINCT FROM 'true'::jsonb
  OR closure->'material'->'basis' IS DISTINCT FROM plan->'basis'
  OR plan->>'profile' IS DISTINCT FROM 'crest.opening-journal-plan.v1' THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_COMPONENT_PLAN_REQUIRED'; END IF;
 FOR line IN SELECT value FROM jsonb_array_elements(plan->'lines') LOOP
  item_position:=0;
  CASE line->>'kind'
  WHEN 'receivable' THEN
   FOR source IN SELECT value FROM jsonb_array_elements(context->'receivables'->'evidence'->'lines') LOOP
    item_position:=item_position+1;
    result:=result||jsonb_build_array(crest_private.opening_posting_component(line,item_position,source->>'remainingCents',
     (source->>'customerId')::uuid,NULL,source));
   END LOOP;
  WHEN 'customer_funds' THEN
   FOR root IN SELECT value FROM jsonb_array_elements(context->'customerFunds'->'evidence'->'roots') LOOP
    FOR item IN SELECT value FROM jsonb_array_elements(root->'items') LOOP
     item_position:=item_position+1;
     result:=result||jsonb_build_array(crest_private.opening_posting_component(line,item_position,item->>'heldCents',
      (item->>'customerId')::uuid,(item->>'itemId')::uuid,jsonb_build_object('root',root-'items','item',item)));
    END LOOP;
   END LOOP;
  WHEN 'supplier_payable' THEN
   FOR source IN SELECT value FROM jsonb_array_elements(context->'supplierPayables'->'evidence'->'bills') LOOP
    item_position:=item_position+1;
    result:=result||jsonb_build_array(crest_private.opening_posting_component(line,item_position,source->>'remainingCents',
     NULL,(source->>'billId')::uuid,source));
   END LOOP;
  ELSE
   IF line->>'kind'='bank' THEN
    SELECT b INTO source FROM jsonb_array_elements(context->'worksheet'->'banks') b WHERE b->>'channelVersionId'=line->>'sourceId';
   ELSIF line->>'kind'='opening_equity' THEN
    source:=jsonb_build_object('equityBasis',plan->'basis'->>'equityBasis','evidence',plan->'basis'->'equityEvidence');
   ELSE
    SELECT i INTO source FROM jsonb_array_elements(context->'balanceDetails'->'evidence'->'items') i WHERE i->>'itemId'=line->>'sourceId';
   END IF;
   IF source IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_COMPONENT_SOURCE_REQUIRED'; END IF;
   quantity:=(line->>'debitCents')::numeric+(line->>'creditCents')::numeric;
   result:=result||jsonb_build_array(crest_private.opening_posting_component(line,1,quantity::text,NULL,
    CASE WHEN line->>'kind' NOT IN('bank','opening_equity') THEN(line->>'sourceId')::uuid END,source));
  END CASE;
  SELECT coalesce(sum((c->>'debitCents')::numeric),0),coalesce(sum((c->>'creditCents')::numeric),0) INTO leg_debit,leg_credit
   FROM jsonb_array_elements(result) c WHERE c->'planSequence'=line->'sequence';
  IF leg_debit IS DISTINCT FROM(line->>'debitCents')::numeric OR leg_credit IS DISTINCT FROM(line->>'creditCents')::numeric THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_COMPONENT_CONTROL_REQUIRED'; END IF;
 END LOOP;
 SELECT coalesce(sum((c->>'debitCents')::numeric),0),coalesce(sum((c->>'creditCents')::numeric),0) INTO debit,credit FROM jsonb_array_elements(result) c;
 IF debit IS DISTINCT FROM credit OR debit IS DISTINCT FROM(plan->>'totalDebitCents')::numeric
  OR credit IS DISTINCT FROM(plan->>'totalCreditCents')::numeric OR jsonb_array_length(result)>10000
  OR octet_length(result::text)>33554432 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_COMPONENT_CONTROL_REQUIRED'; END IF;
 RETURN result;
END $components$;

CREATE FUNCTION crest_commands.prepare_fictional_opening_posting(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint,receivables bigint,funds bigint,payables bigint,allocations bigint,details bigint,
 cutover_id uuid,reviews jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $prepare$
DECLARE closure jsonb; plan jsonb; components jsonb;
BEGIN
 closure:=crest_commands.resolve_fictional_opening_journal_sources($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17);
 plan:=crest_private.opening_journal_plan_from_sources(closure);
 components:=crest_private.opening_posting_components(closure,plan);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('profile','crest.opening-posting-preview.v1','businessId',business,
  'sourceMaterialSha256',closure->>'materialSha256','plan',plan,'components',components,
  'componentsSha256',encode(sha256(convert_to(crest_private.opening_journal_canonical_text(components),'UTF8')),'hex'),
  'approvalRecorded',false,'postingAuthorized',false,'posted',false,'completeOpening',false);
END $prepare$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_posting_component(jsonb,integer,text,uuid,uuid,jsonb) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_posting_components(jsonb,jsonb) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.prepare_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.opening_posting_component(jsonb,integer,text,uuid,uuid,jsonb),crest_private.opening_posting_components(jsonb,jsonb),
 crest_commands.prepare_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_posting_component(jsonb,integer,text,uuid,uuid,jsonb),crest_private.opening_posting_components(jsonb,jsonb) TO crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_commands.prepare_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) TO crest_finance_preview;
