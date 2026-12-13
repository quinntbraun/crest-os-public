-- Held candidate144 posted opening and statement reconciliation; no activation.

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270228180000_opening_journal_source_closure.sql
-- HELD after registered143. Complete stored-source resolution for P27 review.
-- No approval, operation, journal, schema registration or production activation.
SET LOCAL ROLE crest_schema_owner;

CREATE FUNCTION crest_private.recheck_opening_details_for_journal(business uuid,worksheet uuid,evidence jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $recheck$
BEGIN PERFORM crest_private.resolve_opening_balance_details(business,worksheet,evidence); END $recheck$;

CREATE FUNCTION crest_private.opening_journal_source_descriptor(
 context jsonb,source_kind text,source_id uuid,source_version text,source_hash text,
 account_id uuid,expected_account_version text,amount text,evidence jsonb
) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $descriptor$
DECLARE account jsonb; expected_type text; expected_side text; expected_control text; quantity numeric;
BEGIN
 SELECT r.account_type,r.side,r.control INTO expected_type,expected_side,expected_control FROM(VALUES
  ('bank','asset','debit','bank'),('wallet','asset','debit','wallet'),('cash','asset','debit','cash'),
  ('checks','asset','debit','checks'),('transfer_transit','asset','debit','transfer_transit'),
  ('owner_custody','asset','debit','owner_custody'),('receivable','asset','debit','ar'),
  ('customer_funds','liability','credit','customer_funds'),('supplier_payable','liability','credit','payable'),
  ('tax_liability','liability','credit','tax_payable'),('debt','liability','credit','debt'),
  ('due_owner','liability','credit','due_owner'),('equipment_cost','asset','debit','fixed_asset'),
  ('accumulated_depreciation','asset','credit','accumulated_depreciation'),('prepaid','asset','debit','prepaid'),
  ('other_asset','asset','debit',NULL),('other_liability','liability','credit',NULL)
 )r(kind,account_type,side,control) WHERE r.kind=source_kind;
 SELECT value INTO account FROM jsonb_array_elements(context->'accounts') WHERE value->>'id'=account_id::text;
 IF expected_type IS NULL OR account IS NULL OR account->>'currency'<>'USD' OR account->>'active'<>'true'
  OR account->>'accountType'<>expected_type OR account->>'normalSide'<>expected_side
  OR account->>'controlKind' IS DISTINCT FROM expected_control
  OR(expected_account_version IS NOT NULL AND account->>'version' IS DISTINCT FROM expected_account_version)
  OR source_id IS NULL OR source_version IS NULL OR source_version!~'^[1-9][0-9]{0,18}$'
  OR source_hash IS NULL OR source_hash!~'^[a-f0-9]{64}$'
  OR amount IS NULL OR amount!~'^(0|-?[1-9][0-9]{0,18})$'
  OR crest_private.opening_worksheet_document(evidence) IS NOT TRUE THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_ACCOUNT_REQUIRED';
 END IF;
 quantity:=amount::numeric;
 IF quantity=0 OR abs(quantity)>9223372036854775807 OR(source_kind NOT IN('bank','wallet') AND quantity<0) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_AMOUNT_REQUIRED';
 END IF;
 RETURN jsonb_build_object('sourceId',source_id,'sourceVersion',source_version,'sourceSha256',source_hash,
  'kind',source_kind,'accountId',account_id,'accountVersion',account->>'version','amountCents',amount,'evidence',evidence);
END $descriptor$;

CREATE FUNCTION crest_commands.review_fictional_opening_journal_context_v5(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint,receivables bigint,funds bigint,payables bigint,allocations bigint,details bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE context jsonb; saved crest.opening_balance_details_schedule_revisions; body jsonb;
 bank jsonb; receipt jsonb; item jsonb; account jsonb; descriptor jsonb; sources jsonb:='[]'; links jsonb:='[]';
 summaries jsonb:='[]'; channels jsonb; mapping_id uuid; kind text; receipt_key text;
 quantity numeric; signed_total numeric; source_count integer; result jsonb;
BEGIN
 context:=crest_commands.review_fictional_opening_journal_context_v4($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14);
 -- Recheck current authority/expiry after the finance fence wait.
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF details IS NULL OR details<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_CONTEXT_INPUT_REQUIRED'; END IF;
 SELECT * INTO saved FROM crest.opening_balance_details_schedule_revisions s WHERE s.business_id=business
  AND s.worksheet_revision_id=(context->>'worksheetRevisionId')::uuid ORDER BY s.revision DESC LIMIT 1;
 IF coalesce(saved.revision,0) IS DISTINCT FROM details THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_BALANCE_DETAILS_REVISION_CONFLICT'; END IF;
 IF saved.id IS NOT NULL THEN
  PERFORM crest_private.recheck_opening_details_for_journal(business,saved.worksheet_revision_id,saved.evidence);
 END IF;
 SELECT w.evidence INTO body FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.id=(context->>'worksheetRevisionId')::uuid;
 IF encode(sha256(convert_to(body::text,'UTF8')),'hex') IS DISTINCT FROM context->>'worksheetEvidenceSha256' THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_HASH_REQUIRED'; END IF;
 FOR bank IN SELECT value FROM jsonb_array_elements(context->'worksheet'->'banks') LOOP
  IF bank->>'bookCents' IS NOT NULL AND(bank->>'bookCents')::numeric<>0 THEN
   descriptor:=crest_private.opening_journal_source_descriptor(context,'bank',(bank->>'channelVersionId')::uuid,
    context->>'worksheetRevision',context->>'worksheetEvidenceSha256',(bank->>'accountId')::uuid,NULL,bank->>'bookCents',bank->'evidence');
   sources:=sources||jsonb_build_array(descriptor);
   links:=links||jsonb_build_array(jsonb_build_object('kind','bank','sourceId',descriptor->>'sourceId','receiptId',context->>'worksheetRevisionId'));
  END IF;
 END LOOP;
 -- AR/funds/AP journal legs use each immutable schedule as the source. All
 -- original customers, funding roots/items and bills remain in the material;
 -- aggregation never erases the typed subledger records required at posting.
 FOR kind,receipt_key IN SELECT * FROM(VALUES('receivable','receivables'),('customer_funds','customerFunds'),('supplier_payable','supplierPayables'))r(kind,key) LOOP
  receipt:=context->receipt_key;
  IF receipt IS NULL OR receipt='null'::jsonb THEN CONTINUE; END IF;
  IF encode(sha256(convert_to((receipt->'evidence')::text,'UTF8')),'hex') IS DISTINCT FROM receipt->>'evidenceSha256' THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_HASH_REQUIRED'; END IF;
  quantity:=CASE WHEN kind='customer_funds' THEN(receipt->'evidence'->'totals'->>'heldCents')::numeric
   ELSE(receipt->'evidence'->'totals'->>'remainingCents')::numeric END;
  IF quantity=0 THEN CONTINUE; END IF;
  SELECT(value->>'accountId')::uuid INTO mapping_id FROM jsonb_array_elements(context->'mappings') WHERE value->>'purpose'=
   CASE kind WHEN 'receivable' THEN 'ar' WHEN 'customer_funds' THEN 'customer_funds' ELSE 'payable' END;
  descriptor:=crest_private.opening_journal_source_descriptor(context,kind,(receipt->>'scheduleRevisionId')::uuid,
   receipt->>'revision',receipt->>'evidenceSha256',mapping_id,NULL,quantity::text,context->'worksheet'->'source');
  sources:=sources||jsonb_build_array(descriptor);
  links:=links||jsonb_build_array(jsonb_build_object('kind',kind,'sourceId',descriptor->>'sourceId','receiptId',receipt->>'scheduleRevisionId'));
 END LOOP;
 IF saved.id IS NOT NULL THEN
  IF encode(sha256(convert_to(saved.evidence::text,'UTF8')),'hex') IS DISTINCT FROM saved.evidence_sha256 THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_HASH_REQUIRED'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(saved.evidence->'items') LOOP
   descriptor:=crest_private.opening_journal_source_descriptor(context,item->>'kind',(item->>'itemId')::uuid,
    saved.revision::text,saved.evidence_sha256,(item->>'accountId')::uuid,item->>'accountVersion',item->>'amountCents',item->'evidence');
   sources:=sources||jsonb_build_array(descriptor);
   links:=links||jsonb_build_array(jsonb_build_object('kind',item->>'kind','sourceId',descriptor->>'sourceId','receiptId',saved.id));
  END LOOP;
 END IF;
 IF jsonb_array_length(sources)>10000 OR(SELECT count(DISTINCT value->>'sourceId') FROM jsonb_array_elements(sources))<>jsonb_array_length(sources) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_IDENTITY_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(sources) s WHERE s->>'kind' IN('bank','wallet')
  GROUP BY s->>'accountId' HAVING count(*)>1) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_MONEY_DUPLICATE'; END IF;
 FOR account IN SELECT value FROM jsonb_array_elements(context->'accounts') LOOP
  SELECT coalesce(sum((value->>'amountCents')::numeric*CASE WHEN account->>'normalSide'='debit' THEN 1 ELSE -1 END),0),count(*)
   INTO signed_total,source_count FROM jsonb_array_elements(sources) WHERE value->>'accountId'=account->>'id';
  IF abs(signed_total)>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_AMOUNT_REQUIRED'; END IF;
  summaries:=summaries||jsonb_build_array(jsonb_build_object('accountId',account->>'id','sourceCount',source_count,'netDebitCents',signed_total::text));
 END LOOP;
 -- Include the complete known channel-version inventory at cutover, including
 -- inactive records. Never silently drop an unrepresented wallet or cash account.
 IF(SELECT count(DISTINCT channel_id) FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=(context->>'cutoverOn')::date)>2048 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_CONTEXT_CAPACITY_REQUIRED'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('channelId',c.channel_id,'version',c.version::text,'accountId',c.account_id,
  'kind',c.kind,'ownershipScope',c.ownership_scope,'ownerId',c.owner_actor_id,'active',c.active) ORDER BY c.channel_id),'[]') INTO channels
 FROM(SELECT DISTINCT ON(channel_id)* FROM crest.money_channel_versions c WHERE c.business_id=business
  AND c.effective_from<=(context->>'cutoverOn')::date ORDER BY channel_id,effective_from DESC,version DESC)c;
 result:=context||jsonb_build_object('profile','crest.opening-journal-context-candidate.v5',
  'balanceDetailsRevision',coalesce(saved.revision,0)::text,'balanceDetails',CASE WHEN saved.id IS NOT NULL THEN crest_private.opening_balance_details_view(saved) END,
  'sourceDescriptors',sources,'sourceLinks',links,'accountSummaries',summaries,'channelInventory',channels,'sourceInventoryClosed',false);
 IF octet_length(result::text)>33554432 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_CONTEXT_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN result;
END $review$;

CREATE FUNCTION crest_commands.resolve_fictional_opening_journal_sources(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint,receivables bigint,funds bigint,payables bigint,allocations bigint,details bigint,
 cutover_id uuid,reviews jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $resolve$
DECLARE context jsonb; row jsonb; account jsonb; summary jsonb; state text; amount numeric; equity uuid;
 ordered_reviews jsonb:='[]'; material jsonb; basis jsonb; group_key text; kinds text[]; has_sources boolean;
BEGIN
 context:=crest_commands.review_fictional_opening_journal_context_v5($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15);
 IF cutover_id IS NULL OR jsonb_typeof(reviews) IS DISTINCT FROM 'array' OR jsonb_array_length(reviews)<>jsonb_array_length(context->'accounts')-1
  OR(SELECT count(DISTINCT value->>'accountId') FROM jsonb_array_elements(reviews))<>jsonb_array_length(reviews) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_SOURCE_REVIEW_REQUIRED'; END IF;
 SELECT(value->>'accountId')::uuid INTO equity FROM jsonb_array_elements(context->'mappings') WHERE value->>'purpose'='opening_equity';
 IF equity IS NULL OR NOT EXISTS(SELECT FROM jsonb_array_elements(context->'accounts') a WHERE a->>'id'=equity::text
  AND a->>'code'='3000' AND a->>'accountType'='equity' AND a->>'normalSide'='credit' AND a->>'controlKind' IS NULL AND a->>'active'='true') THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_EQUITY_MAPPING_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(context->'sourceDescriptors') s WHERE s->>'sourceId'=cutover_id::text OR s->>'accountId'=equity::text)
  OR EXISTS(SELECT FROM jsonb_array_elements(context->'worksheet'->'banks') b WHERE b->>'state'='unknown')
  OR context->'balanceDetails' IS NULL OR context->'balanceDetails'='null'::jsonb
  OR EXISTS(SELECT FROM jsonb_array_elements(context->'balanceDetails'->'evidence'->'reviews') r WHERE r->>'state'='unknown') THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_CLOSURE_REQUIRED'; END IF;
 -- Every coarse worksheet control must agree with the retained itemized source.
 -- Nonzero schedules replace its old unknown placeholder, never a verified zero.
 FOR group_key,kinds IN SELECT * FROM(VALUES
  ('receivables',ARRAY['receivable']),('customerFunds',ARRAY['customer_funds']),('supplierPayables',ARRAY['supplier_payable']),
  ('taxLiabilities',ARRAY['tax_liability']),('otherLiabilities',ARRAY['debt','due_owner','other_liability']),
  ('cashAndChecks',ARRAY['cash','checks']),('wallets',ARRAY['wallet']),
  ('otherAssets',ARRAY['equipment_cost','accumulated_depreciation','prepaid','other_asset'])
 )r(key,kinds) LOOP
  SELECT EXISTS(SELECT FROM jsonb_array_elements(context->'sourceDescriptors') s WHERE s->>'kind'=ANY(kinds)) INTO has_sources;
  state:=context->'worksheet'->'controls'->group_key->>'state';
  IF(has_sources AND state IS DISTINCT FROM 'unknown') OR(NOT has_sources AND (state IS NULL OR state NOT IN('verified_zero','not_applicable'))) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_CONTROL_CONFLICT'; END IF;
 END LOOP;
 IF context->'customerFunds'<>'null'::jsonb AND context->'customerFunds'->'evidence'->'totals'->>'allItemRefundCeilingsKnown'<>'true' THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_REFUND_REVIEW_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(context->'balanceDetails'->'evidence'->'warnings') w
  WHERE w->>'code' IN('tax_classification_unresolved','asset_classification_unresolved','expired_prepaid')) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_CLASSIFICATION_REQUIRED'; END IF;
 IF context->'supplierPayables'<>'null'::jsonb AND EXISTS(SELECT FROM jsonb_array_elements(context->'supplierPayables'->'evidence'->'bills') b
  WHERE jsonb_array_length(b->'reductions')>0) AND context->'supplierAllocations'='null'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_ALLOCATION_REQUIRED'; END IF;
 IF context->'supplierAllocations'<>'null'::jsonb THEN
  IF encode(sha256(convert_to((context->'supplierAllocations'->'evidence')::text,'UTF8')),'hex') IS DISTINCT FROM context->'supplierAllocations'->>'evidenceSha256'
   OR EXISTS(SELECT FROM jsonb_array_elements(context->'supplierAllocations'->'evidence'->'roots') r WHERE(r->>'unallocatedCents')::numeric<>0) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_ALLOCATION_REQUIRED'; END IF;
 END IF;
 FOR account IN SELECT value FROM jsonb_array_elements(context->'accounts') LOOP
  IF account->>'id'=equity::text THEN CONTINUE; END IF;
  SELECT value INTO row FROM jsonb_array_elements(reviews) r WHERE r->>'accountId'=account->>'id';
  SELECT value INTO summary FROM jsonb_array_elements(context->'accountSummaries') s WHERE s->>'accountId'=account->>'id';
  IF row IS NULL OR jsonb_typeof(row)<>'object' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_SOURCE_REVIEW_REQUIRED'; END IF;
  IF(SELECT array_agg(key ORDER BY key) FROM jsonb_object_keys(row)key) IS DISTINCT FROM ARRAY['accountId','evidence','netDebitCents','state']::text[]
   OR row->>'state' IS NULL OR row->>'state' NOT IN('verified','verified_zero','not_applicable') OR row->>'netDebitCents' IS NULL
   OR jsonb_typeof(row->'netDebitCents') IS DISTINCT FROM 'string'
   OR row->>'netDebitCents'!~'^(0|-?[1-9][0-9]{0,18})$' OR crest_private.opening_worksheet_document(row->'evidence') IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_SOURCE_REVIEW_REQUIRED'; END IF;
  amount:=(row->>'netDebitCents')::numeric;
  IF abs(amount)>9223372036854775807 OR amount<>(summary->>'netDebitCents')::numeric
   OR(row->>'state'='verified' AND amount=0) OR(row->>'state'<>'verified' AND(amount<>0 OR(summary->>'sourceCount')::integer<>0)) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_REVIEW_CONFLICT'; END IF;
  ordered_reviews:=ordered_reviews||jsonb_build_array(row);
 END LOOP;
 SELECT coalesce(sum((s->>'netDebitCents')::numeric),0) INTO amount FROM jsonb_array_elements(context->'accountSummaries') s;
 IF abs(amount)>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_SOURCE_EQUITY_OVERFLOW'; END IF;
 basis:=jsonb_build_object('businessId',business,'cutoverId',cutover_id,'worksheetRevisionId',context->>'worksheetRevisionId',
  'cutoverOn',context->>'cutoverOn','cutoverAt',context->>'cutoverAt','timeZone',context->>'timeZone',
  'equityBasis',context->'worksheet'->>'equityBasis','equityEvidence',context->'worksheet'->'source',
  'openingEquityAccountId',equity,'accounts',context->'accounts','reviews',ordered_reviews,'sources',context->'sourceDescriptors');
 -- Exclude only the read clock. All retained receipts, account/mapping/channel
 -- versions, finance sequence, epoch and explicit reviews remain hash-bound.
 material:=jsonb_build_object('profile','crest.opening-source-material.v1','context',context-'capturedAt','basis',basis);
 IF octet_length(material::text)>33554432 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_CONTEXT_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('profile','crest.opening-source-closure.v1','businessId',business,
  'material',material,'materialSha256',encode(sha256(convert_to(material::text,'UTF8')),'hex'),
  'fullSourceClosureVerified',true,'approvalRecorded',false,'postingAuthorized',false,'posted',false,'completeOpening',false);
END $resolve$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner,crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_private.recheck_opening_details_for_journal(uuid,uuid,jsonb) OWNER TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.opening_journal_source_descriptor(jsonb,text,uuid,text,text,uuid,text,text,jsonb) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.review_fictional_opening_journal_context_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.resolve_fictional_opening_journal_sources(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner,crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.recheck_opening_details_for_journal(uuid,uuid,jsonb),
 crest_private.opening_journal_source_descriptor(jsonb,text,uuid,text,text,uuid,text,text,jsonb),
 crest_commands.review_fictional_opening_journal_context_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint),
 crest_commands.resolve_fictional_opening_journal_sources(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.recheck_opening_details_for_journal(uuid,uuid,jsonb) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.review_fictional_opening_journal_context_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint),
 crest_commands.resolve_fictional_opening_journal_sources(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270228180000_opening_journal_source_closure.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270301180000_opening_journal_database_plan.sql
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

RESET ROLE;
-- END REVIEWED planning/proposals/20270301180000_opening_journal_database_plan.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270302180000_opening_journal_approval.sql
-- HELD nonposting D02/D12 approval. Apply after source closure and database plan.
-- Approval binds both exact server-derived hashes, not caller-supplied journal
-- lines. Posting must re-resolve under the exclusive finance fence separately.
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.opening_journal_approvals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL REFERENCES crest.businesses(id),
 cutover_id uuid NOT NULL,worksheet_revision_id uuid NOT NULL,recovery_epoch uuid NOT NULL,
 source_material jsonb NOT NULL,source_material_sha256 text NOT NULL CHECK(source_material_sha256~'^[a-f0-9]{64}$'),
 plan jsonb NOT NULL,plan_sha256 text NOT NULL CHECK(plan_sha256~'^[a-f0-9]{64}$'),
 decision jsonb NOT NULL,
 operation_id uuid NOT NULL,audit_event_id uuid NOT NULL,
 approved_by uuid NOT NULL,approved_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(approved_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,worksheet_revision_id) REFERENCES crest.opening_worksheet_revisions(business_id,id),
 FOREIGN KEY(business_id,operation_id,approved_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 FOREIGN KEY(business_id,audit_event_id) REFERENCES crest_private.audit_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 CHECK(octet_length(source_material::text)<=33554432 AND octet_length(plan::text)<=33554432),
 CHECK((jsonb_typeof(decision)='object' AND decision?&ARRAY['d02','d12','evidence','reason']
  AND decision-ARRAY['d02','d12','evidence','reason']='{}' AND decision->'d02'='true' AND decision->'d12'='true'
  AND crest_private.opening_worksheet_document(decision->'evidence')
  AND jsonb_typeof(decision->'reason')='string' AND crest_private.opening_worksheet_note(decision->'reason')) IS TRUE),
 CHECK((source_material->>'profile'='crest.opening-source-material.v1'
  AND source_material->'basis'->>'businessId'=business_id::text
  AND source_material->'basis'->>'cutoverId'=cutover_id::text
  AND source_material->'basis'->>'worksheetRevisionId'=worksheet_revision_id::text
  AND source_material->'context'->>'recoveryEpoch'=recovery_epoch::text
  AND source_material->'basis'=plan->'basis' AND plan->>'profile'='crest.opening-journal-plan.v1'
  AND plan->>'template'='P27' AND plan->'posted'='false' AND plan->'postingAuthorized'='false'
  AND plan->'completeOpening'='false' AND plan->>'profitAndLossCents'='0') IS TRUE)
);
ALTER TABLE crest.opening_journal_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.opening_journal_approvals FORCE ROW LEVEL SECURITY;
CREATE TRIGGER opening_journal_approvals_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.opening_journal_approvals
 FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.opening_journal_approvals TO crest_finance_account_owner;
GRANT SELECT ON crest.opening_journal_approvals TO crest_finance_integrity_owner;
CREATE POLICY opening_journal_approval_read ON crest.opening_journal_approvals FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY opening_journal_approval_append ON crest.opening_journal_approvals FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND approved_by=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY opening_journal_approval_integrity ON crest.opening_journal_approvals FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY opening_journal_approval_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND command_type='finance.opening_journal.approve');
CREATE POLICY opening_journal_approval_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening_journal.approve'
  AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_journal_approval_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening_journal.approve' AND state='pending')
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening_journal.approve' AND state='committed');
CREATE POLICY opening_journal_approval_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND entity_kind='opening_journal_approvals'
  AND entity_version=1 AND action='approve' AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_journal_approval_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner
 USING(command_type='finance.opening_journal.approve');
CREATE POLICY opening_journal_approval_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='opening_journal_approvals');
GRANT SELECT(id,recovery_epoch,result_schema_version) ON crest_private.operations TO crest_finance_integrity_owner;
GRANT SELECT(created_by) ON crest_private.audit_events TO crest_finance_integrity_owner;

CREATE FUNCTION crest_private.opening_journal_approval_receipt(saved crest.opening_journal_approvals)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',saved.business_id,'approvalId',saved.id,
  'cutoverId',saved.cutover_id,'worksheetRevisionId',saved.worksheet_revision_id,'recoveryEpoch',saved.recovery_epoch,
  'sourceMaterialSha256',saved.source_material_sha256,'planSha256',saved.plan_sha256,'decision',saved.decision,
  'operationId',saved.operation_id,'auditEventId',saved.audit_event_id,'approvedBy',saved.approved_by,
  'approvedAt',to_char(saved.approved_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'approvalRecorded',true,'postingAuthorized',false,'posted',false,'completeOpening',false)
$receipt$;

CREATE FUNCTION crest_private.check_opening_journal_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $integrity$
DECLARE saved crest.opening_journal_approvals; operation record; audit record;
BEGIN
 IF TG_TABLE_NAME='opening_journal_approvals' THEN saved:=NEW;
 ELSE SELECT * INTO saved FROM crest.opening_journal_approvals a WHERE a.business_id=NEW.business_id AND a.operation_id=NEW.operation_id;
 END IF;
 IF saved.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_APPROVAL_AUDIT_REQUIRED'; END IF;
 SELECT o.id,o.command_type,o.state,o.actor_id,o.recovery_epoch,o.result_schema_version,o.result INTO operation
  FROM crest_private.operations o WHERE o.business_id=saved.business_id AND o.operation_id=saved.operation_id;
 SELECT a.id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin,a.delta INTO audit
  FROM crest_private.audit_events a WHERE a.business_id=saved.business_id AND a.id=saved.audit_event_id;
 IF operation.id IS NULL OR audit.id IS NULL OR(operation.command_type,operation.state,operation.actor_id,operation.recovery_epoch,operation.result_schema_version)
  IS DISTINCT FROM('finance.opening_journal.approve','committed',saved.approved_by,saved.recovery_epoch,1)
  OR operation.result IS DISTINCT FROM crest_private.opening_journal_approval_receipt(saved)
  OR(audit.operation_id,audit.actor_id,audit.created_by,audit.entity_kind,audit.entity_id,audit.entity_version,audit.action,audit.reason,audit.origin)
   IS DISTINCT FROM(saved.operation_id,saved.approved_by,saved.approved_by,'opening_journal_approvals',saved.id,1::bigint,'approve',saved.decision->>'reason','manual')
  OR audit.delta IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',crest_private.opening_journal_approval_receipt(saved))
  OR saved.source_material_sha256 IS DISTINCT FROM encode(sha256(convert_to(saved.source_material::text,'UTF8')),'hex')
  OR saved.plan IS DISTINCT FROM crest_private.opening_journal_plan_from_sources(jsonb_build_object(
   'profile','crest.opening-source-closure.v1','fullSourceClosureVerified',true,'material',saved.source_material))
  OR saved.plan_sha256 IS DISTINCT FROM saved.plan->>'planSha256' THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_APPROVAL_AUDIT_REQUIRED'; END IF;
 RETURN NULL;
END $integrity$;
CREATE CONSTRAINT TRIGGER opening_journal_approval_integrity AFTER INSERT ON crest.opening_journal_approvals
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_journal_approval();
CREATE CONSTRAINT TRIGGER opening_journal_approval_operation_integrity AFTER INSERT OR UPDATE ON crest_private.operations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.opening_journal.approve') EXECUTE FUNCTION crest_private.check_opening_journal_approval();
CREATE CONSTRAINT TRIGGER opening_journal_approval_audit_integrity AFTER INSERT ON crest_private.audit_events
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='opening_journal_approvals') EXECUTE FUNCTION crest_private.check_opening_journal_approval();

CREATE FUNCTION crest_commands.approve_fictional_opening_journal(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,worksheet bigint,receivables bigint,funds bigint,payables bigint,allocations bigint,details bigint,
 cutover_id uuid,reviews jsonb,source_hash text,plan_hash text,decision jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $approve$
DECLARE digest text; claimed uuid; existing crest_private.operations; closure jsonb; plan jsonb;
 saved crest.opening_journal_approvals; receipt jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_CONTEXT_FRESH_READ_REQUIRED'; END IF;
 IF operation IS NULL OR source_hash IS NULL OR source_hash!~'^[a-f0-9]{64}$' OR plan_hash IS NULL OR plan_hash!~'^[a-f0-9]{64}$'
  OR(jsonb_typeof(decision)='object' AND decision?&ARRAY['d02','d12','evidence','reason'] AND decision-ARRAY['d02','d12','evidence','reason']='{}'
   AND decision->'d02'='true' AND decision->'d12'='true' AND crest_private.opening_worksheet_document(decision->'evidence')
   AND jsonb_typeof(decision->'reason')='string' AND crest_private.opening_worksheet_note(decision->'reason')) IS NOT TRUE
  OR octet_length(coalesce(reviews::text,''))>4194304 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_APPROVAL_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_journal.approve',1,business,actor,epoch,
  worksheet,receivables,funds,payables,allocations,details,cutover_id,reviews,source_hash,plan_hash,decision)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_journal.approve',1,epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor;
  IF existing.id IS NULL OR(existing.command_type,existing.state,existing.recovery_epoch,existing.payload_hash)
   IS DISTINCT FROM('finance.opening_journal.approve','committed',epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 -- Take UPDATE before calling the SHARE reader. Concurrent approvals/postings
 -- cannot deadlock by upgrading a previously acquired shared finance lock.
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 closure:=crest_commands.resolve_fictional_opening_journal_sources($1,$2,$3,$4,$5,$6,$7,$8,$9,$11,$12,$13,$14,$15,$16,$17,$18);
 plan:=crest_private.opening_journal_plan_from_sources(closure);
 IF closure->>'materialSha256' IS DISTINCT FROM source_hash OR plan->>'planSha256' IS DISTINCT FROM plan_hash THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_APPROVAL_PREVIEW_CHANGED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.opening_journal_approvals(business_id,cutover_id,worksheet_revision_id,recovery_epoch,
  source_material,source_material_sha256,plan,plan_sha256,decision,operation_id,audit_event_id,approved_by)
 VALUES(business,cutover_id,(closure->'material'->'basis'->>'worksheetRevisionId')::uuid,epoch,
  closure->'material',source_hash,plan,plan_hash,decision,operation,gen_random_uuid(),actor) RETURNING * INTO saved;
 receipt:=crest_private.opening_journal_approval_receipt(saved);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(saved.audit_event_id,business,operation,actor,actor,'opening_journal_approvals',saved.id,1,'approve',decision->>'reason',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $approve$;

CREATE FUNCTION crest_commands.read_fictional_opening_journal_approval(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE existing crest_private.operations;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR original_epoch IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_APPROVAL_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation
  AND o.actor_id=actor AND o.command_type='finance.opening_journal.approve' AND o.state='committed';
 IF existing.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF existing.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 RETURN jsonb_build_object('state','committed','receipt',existing.result);
END $read$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner,crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_journal_approval_receipt(crest.opening_journal_approvals) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_private.check_opening_journal_approval() OWNER TO crest_finance_integrity_owner;
ALTER FUNCTION crest_commands.approve_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb,text,text,jsonb) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.read_fictional_opening_journal_approval(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner,crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.opening_journal_approval_receipt(crest.opening_journal_approvals),crest_private.check_opening_journal_approval(),
 crest_commands.approve_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb,text,text,jsonb),
 crest_commands.read_fictional_opening_journal_approval(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_journal_approval_receipt(crest.opening_journal_approvals),
 crest_private.opening_journal_plan_from_sources(jsonb),crest_private.opening_journal_canonical_text(jsonb) TO crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_commands.approve_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,bigint,bigint,bigint,bigint,uuid,jsonb,text,text,jsonb),
 crest_commands.read_fictional_opening_journal_approval(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270302180000_opening_journal_approval.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270303180000_opening_posting_components.sql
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

RESET ROLE;
-- END REVIEWED planning/proposals/20270303180000_opening_posting_components.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270304180000_opening_posting_storage.sql
-- HELD shared-source storage for P27. Closed until the deferred verifier,
-- complete posting command, exports and recovery package are installed.
-- Existing invoice/payment/vendor sources retain their required origin fields.
SET LOCAL ROLE crest_schema_owner;

CREATE TABLE crest.opening_cutovers (
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),
 approval_id uuid NOT NULL,group_id uuid NOT NULL,event_id uuid NOT NULL,
 cutover_on date NOT NULL,cutover_at timestamptz NOT NULL CHECK(isfinite(cutover_at)),time_zone text NOT NULL,
 recovery_epoch uuid NOT NULL,operation_id uuid NOT NULL,audit_event_id uuid NOT NULL,posted_by uuid NOT NULL,
 posted_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(posted_at)),
 UNIQUE(business_id,id),UNIQUE(business_id),UNIQUE(business_id,approval_id),UNIQUE(business_id,operation_id),
 UNIQUE(business_id,group_id),UNIQUE(business_id,event_id),
 FOREIGN KEY(business_id,approval_id) REFERENCES crest.opening_journal_approvals(business_id,id),
 FOREIGN KEY(business_id,group_id) REFERENCES crest.atomic_finance_groups(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,posted_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 FOREIGN KEY(business_id,audit_event_id) REFERENCES crest_private.audit_events(business_id,id) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE crest.opening_posted_components (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,cutover_id uuid NOT NULL,
 plan_sequence integer NOT NULL CHECK(plan_sequence BETWEEN 1 AND 10000),
 component_sequence integer NOT NULL CHECK(component_sequence BETWEEN 1 AND 10000),
 source_kind text NOT NULL CHECK(source_kind IN('bank','wallet','cash','checks','transfer_transit','owner_custody',
  'receivable','customer_funds','supplier_payable','tax_liability','debt','due_owner','equipment_cost',
  'accumulated_depreciation','prepaid','other_asset','other_liability','opening_equity')),
 source_id uuid NOT NULL,account_id uuid NOT NULL,account_version bigint NOT NULL CHECK(account_version>0),
 fixed_mapping_id uuid,customer_id uuid,source_item_id uuid,
 debit_cents bigint NOT NULL CHECK(debit_cents>=0),credit_cents bigint NOT NULL CHECK(credit_cents>=0),
 receivable_id uuid,fund_lot_id uuid,supplier_payable_id uuid,basis jsonb NOT NULL,
 UNIQUE(business_id,id),UNIQUE(business_id,cutover_id,plan_sequence,component_sequence),
 FOREIGN KEY(business_id,cutover_id) REFERENCES crest.opening_cutovers(business_id,id),
 FOREIGN KEY(business_id,account_id,account_version) REFERENCES crest.account_versions(business_id,account_id,version),
 FOREIGN KEY(business_id,fixed_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,customer_id) REFERENCES crest.customers(business_id,id),
 FOREIGN KEY(business_id,receivable_id) REFERENCES crest.receivable_items(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,fund_lot_id) REFERENCES crest.customer_fund_lots(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,supplier_payable_id) REFERENCES crest.supplier_payables(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 CHECK((debit_cents>0)<>(credit_cents>0)),
 CHECK((source_kind='receivable')=(receivable_id IS NOT NULL)),
 CHECK((source_kind='customer_funds')=(fund_lot_id IS NOT NULL)),
 CHECK((source_kind='supplier_payable')=(supplier_payable_id IS NOT NULL)),
 CHECK((source_kind IN('receivable','customer_funds'))=(customer_id IS NOT NULL)),
 CHECK((jsonb_typeof(basis)='object' AND octet_length(basis::text)<=4194304
  AND basis->>'planSequence'=plan_sequence::text AND basis->>'componentSequence'=component_sequence::text
  AND basis->>'kind'=source_kind AND basis->>'sourceId'=source_id::text
  AND basis->>'accountId'=account_id::text AND basis->>'accountVersion'=account_version::text
  AND basis->>'debitCents'=debit_cents::text AND basis->>'creditCents'=credit_cents::text
  AND basis->'customerId'=coalesce(to_jsonb(customer_id),'null'::jsonb)
  AND basis->'sourceItemId'=coalesce(to_jsonb(source_item_id),'null'::jsonb)) IS TRUE)
);

-- External AR identity is independent of the selected customer, matching the
-- existing retained schedule rule. Internal UUIDs do not replace legacy refs.
CREATE TABLE crest.opening_receivable_origins (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,cutover_id uuid NOT NULL,
 component_id uuid NOT NULL,customer_id uuid NOT NULL,
 charge_evidence_sha256 text NOT NULL CHECK(charge_evidence_sha256~'^[a-f0-9]{64}$'),
 legacy_reference text NOT NULL CHECK(char_length(legacy_reference) BETWEEN 1 AND 200),
 UNIQUE(business_id,id),UNIQUE(business_id,component_id),UNIQUE(business_id,charge_evidence_sha256,legacy_reference),
 FOREIGN KEY(business_id,cutover_id) REFERENCES crest.opening_cutovers(business_id,id),
 FOREIGN KEY(business_id,component_id) REFERENCES crest.opening_posted_components(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,customer_id) REFERENCES crest.customers(business_id,id)
);
ALTER TABLE crest.receivable_items ALTER COLUMN invoice_id DROP NOT NULL;
ALTER TABLE crest.receivable_items ADD COLUMN opening_origin_id uuid;
ALTER TABLE crest.receivable_items ADD CONSTRAINT receivable_one_typed_origin CHECK(num_nonnulls(invoice_id,opening_origin_id)=1);
ALTER TABLE crest.receivable_items ADD CONSTRAINT opening_receivable_origin FOREIGN KEY(business_id,opening_origin_id)
 REFERENCES crest.opening_receivable_origins(business_id,id);
ALTER TABLE crest.receivable_items ADD UNIQUE(business_id,opening_origin_id);

-- An opening funding root contains the remaining held amount, not a new bank
-- receipt or the original historical receipt amount. A root may retain several
-- customer-owned items; only that branch permits an unassigned root customer.
ALTER TABLE crest.funding_origins ALTER COLUMN payment_id DROP NOT NULL;
ALTER TABLE crest.funding_origins ALTER COLUMN customer_id DROP NOT NULL;
ALTER TABLE crest.funding_origins ADD COLUMN opening_root_id uuid;
ALTER TABLE crest.funding_origins ADD COLUMN opening_cutover_id uuid;
ALTER TABLE crest.funding_origins ADD CONSTRAINT funding_one_typed_origin CHECK(
 (payment_id IS NOT NULL AND customer_id IS NOT NULL AND opening_root_id IS NULL AND opening_cutover_id IS NULL)
 OR(payment_id IS NULL AND opening_root_id IS NOT NULL AND opening_cutover_id IS NOT NULL));
ALTER TABLE crest.funding_origins ADD CONSTRAINT opening_funding_origin FOREIGN KEY(business_id,opening_root_id)
 REFERENCES crest.opening_funds_origins(business_id,id);
ALTER TABLE crest.funding_origins ADD CONSTRAINT opening_funding_cutover FOREIGN KEY(business_id,opening_cutover_id)
 REFERENCES crest.opening_cutovers(business_id,id);
ALTER TABLE crest.funding_origins ADD UNIQUE(business_id,opening_root_id);
ALTER TABLE crest.customer_fund_lots ADD COLUMN opening_cutover_id uuid;
ALTER TABLE crest.customer_fund_lots ADD COLUMN opening_item_id uuid;
ALTER TABLE crest.customer_fund_lots ADD COLUMN opening_refundable_cents bigint;
ALTER TABLE crest.customer_fund_lots ADD COLUMN opening_refund_evidence jsonb;
ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT opening_fund_lot_cutover FOREIGN KEY(business_id,opening_cutover_id)
 REFERENCES crest.opening_cutovers(business_id,id);
ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT opening_fund_lot_item FOREIGN KEY(business_id,opening_item_id)
 REFERENCES crest.opening_funds_items(business_id,id);
ALTER TABLE crest.customer_fund_lots ADD UNIQUE(business_id,opening_item_id);
DO $funds$
DECLARE previous text;
BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT previous FROM pg_constraint
  WHERE conrelid='crest.customer_fund_lots'::regclass AND conname='fund_lot_one_source';
 ALTER TABLE crest.customer_fund_lots DROP CONSTRAINT fund_lot_one_source;
 EXECUTE 'ALTER TABLE crest.customer_fund_lots ADD CONSTRAINT fund_lot_one_source CHECK((
  (num_nonnulls(opening_cutover_id,opening_item_id,opening_refundable_cents,opening_refund_evidence)=0 AND ('||previous||'))
  OR(opening_cutover_id IS NOT NULL AND opening_item_id IS NOT NULL
   AND opening_refundable_cents BETWEEN 0 AND original_cents
   AND crest_private.opening_worksheet_document(opening_refund_evidence)
   AND num_nonnulls(unapplication_id,receipt_event_id,receipt_tip_event_id,
    collection_failure_recredit_event_id,collection_failure_settlement_component_id)=0)) IS TRUE)';
END $funds$;
-- Opening roots admit200 retained items. Existing ordinary receipt validators
-- retain their original180-partition command/effect checks.
ALTER TABLE crest.funding_partitions DROP CONSTRAINT funding_partitions_position_check;
ALTER TABLE crest.funding_partitions ADD CONSTRAINT funding_partitions_position_check CHECK(position BETWEEN 1 AND 200);

ALTER TABLE crest.supplier_payables ALTER COLUMN bill_id DROP NOT NULL;
ALTER TABLE crest.supplier_payables ALTER COLUMN bill_revision DROP NOT NULL;
ALTER TABLE crest.supplier_payables ALTER COLUMN original_id DROP NOT NULL;
ALTER TABLE crest.supplier_payables ADD COLUMN opening_bill_id uuid;
ALTER TABLE crest.supplier_payables ADD COLUMN opening_cutover_id uuid;
ALTER TABLE crest.supplier_payables ADD CONSTRAINT supplier_payable_one_typed_origin CHECK(
 (num_nonnulls(bill_id,bill_revision,original_id)=3 AND opening_bill_id IS NULL AND opening_cutover_id IS NULL)
 OR(num_nonnulls(bill_id,bill_revision,original_id)=0 AND opening_bill_id IS NOT NULL AND opening_cutover_id IS NOT NULL));
ALTER TABLE crest.supplier_payables ADD CONSTRAINT opening_supplier_bill FOREIGN KEY(business_id,opening_bill_id)
 REFERENCES crest.opening_payables_origins(business_id,id);
ALTER TABLE crest.supplier_payables ADD CONSTRAINT opening_supplier_cutover FOREIGN KEY(business_id,opening_cutover_id)
 REFERENCES crest.opening_cutovers(business_id,id);
ALTER TABLE crest.supplier_payables ADD UNIQUE(business_id,opening_bill_id);
ALTER TABLE crest.supplier_payables DROP CONSTRAINT supplier_payables_business_id_operation_id_key;
CREATE UNIQUE INDEX ordinary_supplier_payable_operation ON crest.supplier_payables(business_id,operation_id) WHERE opening_bill_id IS NULL;

DO $closed$
DECLARE relation text;
BEGIN
 FOREACH relation IN ARRAY ARRAY['opening_cutovers','opening_posted_components','opening_receivable_origins'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation||'_retained',relation);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation||'_integrity',relation);
 END LOOP;
END $closed$;
RESET ROLE;

RESET ROLE;
-- END REVIEWED planning/proposals/20270304180000_opening_posting_storage.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270305180000_opening_posting_integrity.sql
-- HELD P27 ledger/effect integrity after typed shared-source storage.
-- Preserve every existing ordinary typed-source predicate as a disjoint branch.
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.financial_events ADD COLUMN opening_cutover_id uuid;
ALTER TABLE crest.financial_events ADD CONSTRAINT opening_event_source FOREIGN KEY(business_id,opening_cutover_id)
 REFERENCES crest.opening_cutovers(business_id,id);
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,opening_cutover_id);
ALTER TABLE crest.journal_lines ADD COLUMN opening_component_id uuid;
ALTER TABLE crest.journal_lines ADD CONSTRAINT opening_journal_component FOREIGN KEY(business_id,opening_component_id)
 REFERENCES crest.opening_posted_components(business_id,id);
ALTER TABLE crest.journal_lines ADD UNIQUE(business_id,opening_component_id);
DO $sources$
DECLARE previous text;
BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT previous FROM pg_constraint
  WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE 'ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((
  (opening_cutover_id IS NULL AND ('||previous||')) OR(opening_cutover_id IS NOT NULL AND template=''P27'' AND template_version=1
   AND num_nonnulls(invoice_id,payment_id,posted_expense_id,unapplication_id,fund_application_id,tip_realization_id,
    invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,refund_transfer_adjustment_id,
    collection_failure_recredit_id,collection_failure_settlement_id,supplier_payable_id,supplier_payable_settlement_id)=0)) IS TRUE)';
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT previous FROM pg_constraint
  WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE 'ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((
  (opening_component_id IS NULL AND ('||previous||')) OR(opening_component_id IS NOT NULL
   AND purpose LIKE ''opening_%'' AND num_nonnulls(invoice_item_id,tax_payable_movement_id,money_movement_id,
    allocation_event_id,unapplication_id,fund_application_id,tip_realization_id,invoice_credit_id,service_refund_id,
    excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id,refund_transfer_adjustment_id,
    collection_failure_recredit_id,collection_failure_settlement_id,collection_failure_settlement_component_id,
    supplier_payable_settlement_id)=0)) IS TRUE)';
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_zero_effect_reason_check;
 ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_zero_effect_reason_check CHECK(
  zero_effect_reason IS NULL OR(opening_cutover_id IS NULL AND zero_effect_reason='literal_zero_charge')
   OR(opening_cutover_id IS NOT NULL AND zero_effect_reason='verified_zero_opening'));
END $sources$;

CREATE FUNCTION crest_private.opening_cutover_receipt(saved crest.opening_cutovers)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',saved.business_id,'cutoverId',saved.id,
  'approvalId',saved.approval_id,'operationId',saved.operation_id,'auditEventId',saved.audit_event_id,
  'recoveryEpoch',saved.recovery_epoch,'groupId',saved.group_id,'eventId',saved.event_id,
  'cutoverOn',to_char(saved.cutover_on,'YYYY-MM-DD'),
  'cutoverAt',to_char(saved.cutover_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'timeZone',saved.time_zone,
  'postedBy',saved.posted_by,'postedAt',to_char(saved.posted_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'sourceMaterialSha256',a.source_material_sha256,'planSha256',a.plan_sha256,
  'totalDebitCents',a.plan->>'totalDebitCents','totalCreditCents',a.plan->>'totalCreditCents','profitAndLossCents','0',
  'componentCount',(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=saved.business_id AND c.cutover_id=saved.id),
  'posted',true,'primaryCutoverRecorded',true,'productionActivated',false,'completeOpening',false)
 FROM crest.opening_journal_approvals a WHERE a.business_id=saved.business_id AND a.id=saved.approval_id
$receipt$;

CREATE FUNCTION crest_private.verify_opening_posting(business uuid,cutover uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE saved crest.opening_cutovers; approved crest.opening_journal_approvals; event crest.financial_events;
 journal crest.journal_entries; operation record; audit record; expected jsonb; actual jsonb; row crest.opening_posted_components;
 ar record; lot record; payable record; root jsonb; funding crest.funding_origins; expected_customer uuid;
 quantity numeric; n bigint; root_items bigint; period crest.accounting_periods;
BEGIN
 SELECT * INTO saved FROM crest.opening_cutovers c WHERE c.business_id=business AND c.id=cutover;
 IF saved.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_SOURCE_REQUIRED'; END IF;
 SELECT * INTO approved FROM crest.opening_journal_approvals a WHERE a.business_id=business AND a.id=saved.approval_id;
 SELECT * INTO event FROM crest.financial_events e WHERE e.business_id=business AND e.id=saved.event_id;
 SELECT * INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=event.period_id;
 IF approved.id IS NULL OR event.id IS NULL OR period.id IS NULL
  OR(approved.cutover_id,approved.recovery_epoch) IS DISTINCT FROM(saved.id,saved.recovery_epoch)
  OR(saved.cutover_on::text,saved.cutover_at,saved.time_zone) IS DISTINCT FROM
   (approved.source_material->'basis'->>'cutoverOn',(approved.source_material->'basis'->>'cutoverAt')::timestamptz,approved.source_material->'basis'->>'timeZone')
  OR(event.opening_cutover_id,event.group_id,event.event_sequence,event.template,event.template_version,event.effective_on,event.time_zone)
   IS DISTINCT FROM(saved.id,saved.group_id,1,'P27',1,saved.cutover_on,saved.time_zone)
  OR period.starts_on<>saved.cutover_on OR NOT period.opening_boundary OR period.time_zone<>saved.time_zone
  OR event.effective_on>period.through_on OR event.period_generation<>coalesce((SELECT max(l.generation)
   FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id),0)
  OR event.period_generation%2<>0 OR event.posted_at<saved.cutover_at OR event.posted_at<saved.posted_at
  OR EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=business AND e.effective_on<saved.cutover_on)
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.id=saved.group_id
   AND(g.operation_id,g.created_by,g.recovery_epoch)=(saved.operation_id,saved.posted_by,saved.recovery_epoch))
  OR(SELECT count(*) FROM crest.financial_events e WHERE e.business_id=business AND e.group_id=saved.group_id)<>1 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_EVENT_REQUIRED'; END IF;
 SELECT o.id,o.actor_id,o.created_by,o.command_type,o.state,o.recovery_epoch,o.result_schema_version,o.result INTO operation
  FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=saved.operation_id;
 SELECT a.id,a.actor_id,a.created_by,a.operation_id,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.delta,a.origin INTO audit
  FROM crest_private.audit_events a WHERE a.business_id=business AND a.id=saved.audit_event_id;
 IF operation.id IS NULL OR audit.id IS NULL OR(operation.actor_id,operation.created_by,operation.command_type,operation.state,operation.recovery_epoch,operation.result_schema_version)
   IS DISTINCT FROM(saved.posted_by,saved.posted_by,'finance.opening.post','committed',saved.recovery_epoch,1)
  OR operation.result IS DISTINCT FROM crest_private.opening_cutover_receipt(saved)
  OR(audit.actor_id,audit.created_by,audit.operation_id,audit.entity_kind,audit.entity_id,audit.entity_version,audit.action,audit.origin)
   IS DISTINCT FROM(saved.posted_by,saved.posted_by,saved.operation_id,'opening_cutovers',saved.id,1::bigint,'post','manual')
  OR audit.reason IS NULL OR audit.delta IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',crest_private.opening_cutover_receipt(saved)) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_AUDIT_REQUIRED'; END IF;
 expected:=crest_private.opening_posting_components(jsonb_build_object('profile','crest.opening-source-closure.v1',
  'fullSourceClosureVerified',true,'material',approved.source_material),approved.plan);
 SELECT coalesce(jsonb_agg(c.basis ORDER BY c.plan_sequence,c.component_sequence),'[]') INTO actual
  FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover;
 IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_COMPONENTS_REQUIRED'; END IF;
 n:=jsonb_array_length(expected);
 SELECT * INTO journal FROM crest.journal_entries j WHERE j.business_id=business AND j.event_id=event.id AND j.entry_sequence=1;
 IF(n=0 AND(event.zero_effect_reason IS DISTINCT FROM 'verified_zero_opening' OR journal.id IS NOT NULL))
  OR(n>0 AND(event.zero_effect_reason IS NOT NULL OR journal.id IS NULL))
  OR(SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=business AND j.event_id=event.id)<>(CASE WHEN n=0 THEN 0 ELSE 1 END)
  OR(SELECT count(*) FROM crest.journal_lines l WHERE l.business_id=business AND l.entry_id=journal.id)<>n
  OR EXISTS(SELECT FROM crest.opening_posted_components c LEFT JOIN crest.journal_lines l
   ON l.business_id=c.business_id AND l.opening_component_id=c.id
   WHERE c.business_id=business AND c.cutover_id=cutover AND(l.id IS NULL OR
    (l.entry_id,l.account_id,l.fixed_mapping_id,l.receivable_id,l.fund_lot_id,l.supplier_payable_id,l.debit_cents,l.credit_cents,l.purpose)
    IS DISTINCT FROM(journal.id,c.account_id,c.fixed_mapping_id,c.receivable_id,c.fund_lot_id,c.supplier_payable_id,c.debit_cents,c.credit_cents,'opening_'||c.source_kind))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_JOURNAL_REQUIRED'; END IF;
 FOR row IN SELECT * FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover LOOP
  IF row.source_kind IN('receivable','customer_funds','supplier_payable','opening_equity') THEN
   IF row.fixed_mapping_id IS NULL OR NOT EXISTS(SELECT FROM jsonb_array_elements(approved.source_material->'context'->'mappings') m
    WHERE m->>'id'=row.fixed_mapping_id::text AND m->>'accountId'=row.account_id::text
     AND m->>'purpose'=CASE row.source_kind WHEN 'receivable' THEN 'ar' WHEN 'supplier_payable' THEN 'payable' ELSE row.source_kind END) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_MAPPING_REQUIRED'; END IF;
  ELSIF row.fixed_mapping_id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_MAPPING_REQUIRED'; END IF;
  IF row.source_kind='receivable' THEN
   SELECT r.*,o.cutover_id,o.component_id,o.customer_id AS origin_customer,o.charge_evidence_sha256,o.legacy_reference INTO ar
    FROM crest.receivable_items r JOIN crest.opening_receivable_origins o ON o.business_id=r.business_id AND o.id=r.opening_origin_id
    WHERE r.business_id=business AND r.id=row.receivable_id;
   IF ar.id IS NULL OR ar.invoice_id IS NOT NULL
    OR(ar.cutover_id,ar.component_id,ar.customer_id,ar.origin_customer,ar.account_id,ar.original_cents,ar.due_on,ar.charge_evidence_sha256,ar.legacy_reference)
    IS DISTINCT FROM(cutover,row.id,row.customer_id,row.customer_id,row.account_id,(row.basis->'source'->>'remainingCents')::bigint,
     (row.basis->'source'->>'originalDueOn')::date,row.basis->'source'->'chargeEvidence'->>'sha256',row.basis->'source'->>'legacyReference') THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_RECEIVABLE_REQUIRED'; END IF;
  ELSIF row.source_kind='customer_funds' THEN
   SELECT l.*,o.opening_root_id,o.opening_cutover_id AS root_cutover,o.payment_id,p.origin_id AS partition_origin,
    p.first_cent,p.last_cent INTO lot FROM crest.customer_fund_lots l
    JOIN crest.funding_origins o ON o.business_id=l.business_id AND o.id=l.origin_id
    JOIN crest.funding_partitions p ON p.business_id=l.business_id AND p.id=l.parent_partition_id
    WHERE l.business_id=business AND l.id=row.fund_lot_id;
   IF lot.id IS NULL OR lot.payment_id IS NOT NULL
    OR(lot.opening_cutover_id,lot.root_cutover,lot.opening_root_id,lot.opening_item_id,lot.customer_id,lot.account_id,lot.mapping_id,
     lot.original_cents,lot.opening_refundable_cents,lot.opening_refund_evidence,lot.partition_origin,lot.last_cent-lot.first_cent+1)
    IS DISTINCT FROM(cutover,cutover,(row.basis->'source'->'root'->>'rootId')::uuid,row.source_item_id,row.customer_id,row.account_id,row.fixed_mapping_id,
     (row.basis->'source'->'item'->>'heldCents')::bigint,(row.basis->'source'->'item'->>'refundableCeilingCents')::bigint,
     row.basis->'source'->'item'->'refundEvidence',lot.origin_id,(row.basis->'source'->'item'->>'heldCents')::bigint) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_FUNDS_REQUIRED'; END IF;
  ELSIF row.source_kind='supplier_payable' THEN
   SELECT * INTO payable FROM crest.supplier_payables p WHERE p.business_id=business AND p.id=row.supplier_payable_id;
   IF payable.id IS NULL OR num_nonnulls(payable.bill_id,payable.bill_revision,payable.original_id)<>0
    OR(payable.opening_cutover_id,payable.opening_bill_id,payable.payable_account_id,payable.payable_mapping_id,payable.gross_cents,payable.operation_id,payable.created_by)
    IS DISTINCT FROM(cutover,row.source_item_id,row.account_id,row.fixed_mapping_id,(row.basis->'source'->>'remainingCents')::bigint,saved.operation_id,saved.posted_by)
    OR payable.review IS DISTINCT FROM jsonb_build_object('profile','crest.opening-payable-reference.v1','cutoverId',cutover,'billId',row.source_item_id)
    OR cardinality(payable.duplicate_payable_ids)<>0 OR payable.distinct_reason IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_PAYABLE_REQUIRED'; END IF;
  END IF;
 END LOOP;
 -- Reject orphan shared rows and preserve the exact retained root inventory.
 IF(SELECT count(*) FROM crest.opening_receivable_origins o WHERE o.business_id=business AND o.cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='receivable')
  OR(SELECT count(*) FROM crest.customer_fund_lots l WHERE l.business_id=business AND l.opening_cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='customer_funds')
  OR(SELECT count(*) FROM crest.supplier_payables p WHERE p.business_id=business AND p.opening_cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='supplier_payable')
  OR(SELECT count(*) FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_cutover_id=cutover)
   <>coalesce(jsonb_array_length(approved.source_material->'context'->'customerFunds'->'evidence'->'roots'),0) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_ORIGIN_INVENTORY_REQUIRED'; END IF;
 FOR root IN SELECT value FROM jsonb_array_elements(approved.source_material->'context'->'customerFunds'->'evidence'->'roots') LOOP
  SELECT * INTO funding FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_root_id=(root->>'rootId')::uuid AND o.opening_cutover_id=cutover;
  SELECT CASE WHEN count(DISTINCT i->>'customerId')=1 THEN min(i->>'customerId')::uuid END INTO expected_customer FROM jsonb_array_elements(root->'items') i;
  IF funding.id IS NULL OR(funding.cents,funding.currency,funding.customer_id) IS DISTINCT FROM((root->>'heldCents')::bigint,'USD',expected_customer)
   OR(SELECT count(*) FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=funding.id)<>jsonb_array_length(root->'items')
   OR EXISTS(SELECT FROM(SELECT p.position,p.first_cent,p.last_cent,row_number() OVER(ORDER BY p.position) AS expected_position,
     coalesce(lag(p.last_cent) OVER(ORDER BY p.position),0)+1 AS expected_first FROM crest.funding_partitions p
     WHERE p.business_id=business AND p.origin_id=funding.id) p WHERE p.position<>p.expected_position OR p.first_cent<>p.expected_first)
   OR EXISTS(SELECT FROM crest.funding_partitions p LEFT JOIN crest.customer_fund_lots l
     ON l.business_id=p.business_id AND l.parent_partition_id=p.id AND l.opening_cutover_id=cutover
     WHERE p.business_id=business AND p.origin_id=funding.id
      AND(l.id IS NULL OR l.opening_item_id::text IS DISTINCT FROM root->'items'->(p.position-1)->>'itemId'))
   OR(SELECT max(p.last_cent) FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=funding.id) IS DISTINCT FROM funding.cents THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_ROOT_COVERAGE_REQUIRED'; END IF;
 END LOOP;
END $verify$;

CREATE FUNCTION crest_private.check_opening_posting_row()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE cutover uuid;
BEGIN
 IF TG_TABLE_NAME='opening_cutovers' THEN cutover:=NEW.id;
 ELSIF TG_TABLE_NAME IN('operations','audit_events') THEN
  SELECT c.id INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=NEW.business_id AND c.operation_id=NEW.operation_id;
 ELSE cutover:=NEW.cutover_id;
 END IF;
 PERFORM crest_private.verify_opening_posting(NEW.business_id,cutover);RETURN NULL;
END $row$;
CREATE CONSTRAINT TRIGGER opening_cutover_complete AFTER INSERT ON crest.opening_cutovers DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE CONSTRAINT TRIGGER opening_component_complete AFTER INSERT ON crest.opening_posted_components DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE CONSTRAINT TRIGGER opening_ar_origin_complete AFTER INSERT ON crest.opening_receivable_origins DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE CONSTRAINT TRIGGER opening_operation_complete AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.opening.post') EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE CONSTRAINT TRIGGER opening_audit_complete AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.entity_kind='opening_cutovers') EXECUTE FUNCTION crest_private.check_opening_posting_row();
CREATE POLICY opening_post_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.opening.post');
CREATE POLICY opening_post_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='opening_cutovers');
GRANT SELECT(created_by) ON crest_private.operations TO crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner,crest_finance_integrity_owner;
ALTER FUNCTION crest_private.opening_cutover_receipt(crest.opening_cutovers) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_private.verify_opening_posting(uuid,uuid) OWNER TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.check_opening_posting_row() OWNER TO crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner,crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.opening_cutover_receipt(crest.opening_cutovers),crest_private.verify_opening_posting(uuid,uuid),crest_private.check_opening_posting_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_cutover_receipt(crest.opening_cutovers),crest_private.verify_opening_posting(uuid,uuid) TO crest_finance_integrity_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270305180000_opening_posting_integrity.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270306180000_opening_posting_command.sql
-- HELD complete synthetic P27 writer. No HTTP/runtime activation or migration
-- registration. Export/recovery, ordinary consumers, reports and corrections
-- must be completed before adoption and real business use.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.opening_post_write_context(business uuid)
RETURNS boolean LANGUAGE sql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
 SELECT business=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
  SELECT FROM crest_private.operations o WHERE o.business_id=business
   AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
   AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
   AND o.command_type='finance.opening.post' AND o.state='pending')
$context$;
CREATE POLICY opening_post_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND command_type='finance.opening.post');
CREATE POLICY opening_post_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening.post'
  AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_post_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening.post' AND state='pending')
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND command_type='finance.opening.post' AND state='committed');
CREATE POLICY opening_post_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND entity_kind='opening_cutovers' AND entity_version=1 AND action='post' AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL);
DO $writes$
DECLARE relation text;
BEGIN
 FOREACH relation IN ARRAY ARRAY['opening_cutovers','opening_posted_components','opening_receivable_origins'] LOOP
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
  EXECUTE format('CREATE POLICY opening_post_read ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation);
  EXECUTE format('CREATE POLICY opening_post_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(crest_private.opening_post_write_context(business_id))',relation);
 END LOOP;
 FOREACH relation IN ARRAY ARRAY['atomic_finance_groups','financial_events','journal_entries','journal_lines','receivable_items',
  'funding_origins','funding_partitions','customer_fund_lots','supplier_payables'] LOOP
  EXECUTE format('GRANT INSERT ON crest.%I TO crest_finance_account_owner',relation);
  EXECUTE format('CREATE POLICY opening_post_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(crest_private.opening_post_write_context(business_id))',relation);
 END LOOP;
END $writes$;

CREATE FUNCTION crest_commands.post_fictional_opening_journal(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,approval uuid,source_hash text,plan_hash text,
 period_id uuid,period_generation bigint,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE digest text; claimed uuid; existing crest_private.operations; approved crest.opening_journal_approvals;
 context jsonb; closure jsonb; plan jsonb; components jsonb; component jsonb; root jsonb;
 saved crest.opening_cutovers; period crest.accounting_periods; current_generation bigint;
 cutover uuid; group_uuid uuid:=gen_random_uuid(); event_uuid uuid:=gen_random_uuid(); entry_uuid uuid:=gen_random_uuid();
 new_component uuid; new_ar uuid; new_lot uuid; new_payable uuid; new_origin uuid; root_uuid uuid; partition_uuid uuid;
 root_customer uuid; mapping_uuid uuid; partition_position integer; first_cent bigint; last_cent bigint; receipt jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_CONTEXT_FRESH_READ_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR approval IS NULL OR source_hash IS NULL OR source_hash!~'^[a-f0-9]{64}$'
  OR plan_hash IS NULL OR plan_hash!~'^[a-f0-9]{64}$' OR period_id IS NULL OR period_generation IS NULL OR period_generation<0 OR period_generation%2<>0
  OR reason IS NULL OR crest_private.opening_worksheet_note(to_jsonb(reason)) IS NOT TRUE THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_POSTING_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening.post',1,business,actor,epoch,approval,source_hash,plan_hash,period_id,period_generation,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening.post',1,epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor;
  IF existing.id IS NULL OR(existing.command_type,existing.state,existing.recovery_epoch,existing.payload_hash)
   IS DISTINCT FROM('finance.opening.post','committed',epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF EXISTS(SELECT FROM crest.opening_cutovers c WHERE c.business_id=business) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_PRIMARY_ALREADY_RECORDED'; END IF;
 SELECT * INTO approved FROM crest.opening_journal_approvals a WHERE a.business_id=business AND a.id=approval;
 IF approved.id IS NULL OR(approved.recovery_epoch,approved.source_material_sha256,approved.plan_sha256) IS DISTINCT FROM(epoch,source_hash,plan_hash) THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_APPROVAL_PREVIEW_CHANGED'; END IF;
 context:=approved.source_material->'context';cutover:=approved.cutover_id;
 closure:=crest_commands.resolve_fictional_opening_journal_sources($1,$2,$3,$4,$5,$6,$7,$8,$9,
  (context->>'worksheetRevision')::bigint,coalesce((context->'receivables'->>'revision')::bigint,0),
  (context->>'customerFundsRevision')::bigint,(context->>'supplierPayablesRevision')::bigint,
  (context->>'supplierAllocationsRevision')::bigint,(context->>'balanceDetailsRevision')::bigint,cutover,approved.plan->'basis'->'reviews');
 plan:=crest_private.opening_journal_plan_from_sources(closure);
 IF closure->>'materialSha256' IS DISTINCT FROM source_hash OR plan IS DISTINCT FROM approved.plan THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_APPROVAL_PREVIEW_CHANGED'; END IF;
 components:=crest_private.opening_posting_components(closure,plan);
 SELECT * INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=post_fictional_opening_journal.period_id;
 SELECT coalesce(max(l.generation),0) INTO current_generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id;
 IF period.id IS NULL OR NOT period.opening_boundary OR period.starts_on::text IS DISTINCT FROM context->>'cutoverOn'
  OR period.time_zone IS DISTINCT FROM context->>'timeZone' OR current_generation IS DISTINCT FROM period_generation OR current_generation%2<>0
  OR(context->>'cutoverAt')::timestamptz>clock_timestamp()
  OR EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=business AND e.effective_on<(context->>'cutoverOn')::date) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_PERIOD_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.opening_cutovers(id,business_id,approval_id,group_id,event_id,cutover_on,cutover_at,time_zone,recovery_epoch,operation_id,audit_event_id,posted_by)
 VALUES(cutover,business,approval,group_uuid,event_uuid,(context->>'cutoverOn')::date,(context->>'cutoverAt')::timestamptz,context->>'timeZone',epoch,operation,gen_random_uuid(),actor) RETURNING * INTO saved;
 INSERT INTO crest.atomic_finance_groups(id,business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT group_uuid,business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business;
 INSERT INTO crest.financial_events(id,business_id,group_id,event_sequence,opening_cutover_id,period_id,period_generation,effective_on,time_zone,template,template_version,zero_effect_reason)
 VALUES(event_uuid,business,group_uuid,1,cutover,period.id,current_generation,saved.cutover_on,saved.time_zone,'P27',1,CASE WHEN jsonb_array_length(components)=0 THEN 'verified_zero_opening' END);
 IF jsonb_array_length(components)>0 THEN INSERT INTO crest.journal_entries(id,business_id,event_id,entry_sequence) VALUES(entry_uuid,business,event_uuid,1); END IF;
 FOR root IN SELECT value FROM jsonb_array_elements(context->'customerFunds'->'evidence'->'roots') LOOP
  SELECT CASE WHEN count(DISTINCT i->>'customerId')=1 THEN min(i->>'customerId')::uuid END INTO root_customer FROM jsonb_array_elements(root->'items') i;
  INSERT INTO crest.funding_origins(id,business_id,customer_id,cents,currency,opening_root_id,opening_cutover_id)
  VALUES(gen_random_uuid(),business,root_customer,(root->>'heldCents')::bigint,'USD',(root->>'rootId')::uuid,cutover);
 END LOOP;
 FOR component IN SELECT value FROM jsonb_array_elements(components) LOOP
  new_component:=gen_random_uuid();new_ar:=NULL;new_lot:=NULL;new_payable:=NULL;mapping_uuid:=NULL;
  IF component->>'kind' IN('receivable','customer_funds','supplier_payable','opening_equity') THEN
   SELECT(m->>'id')::uuid INTO mapping_uuid FROM jsonb_array_elements(context->'mappings') m
    WHERE m->>'purpose'=CASE component->>'kind' WHEN 'receivable' THEN 'ar' WHEN 'supplier_payable' THEN 'payable' ELSE component->>'kind' END;
  END IF;
  IF component->>'kind'='receivable' THEN
   new_ar:=gen_random_uuid();new_origin:=gen_random_uuid();
   INSERT INTO crest.opening_receivable_origins(id,business_id,cutover_id,component_id,customer_id,charge_evidence_sha256,legacy_reference)
   VALUES(new_origin,business,cutover,new_component,(component->>'customerId')::uuid,component->'source'->'chargeEvidence'->>'sha256',component->'source'->>'legacyReference');
   INSERT INTO crest.receivable_items(id,business_id,opening_origin_id,account_id,customer_id,original_cents,due_on)
   VALUES(new_ar,business,new_origin,(component->>'accountId')::uuid,(component->>'customerId')::uuid,
    (component->'source'->>'remainingCents')::bigint,(component->'source'->>'originalDueOn')::date);
  ELSIF component->>'kind'='customer_funds' THEN
   new_lot:=gen_random_uuid();partition_uuid:=gen_random_uuid();
   SELECT o.id INTO STRICT root_uuid FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_cutover_id=cutover AND o.opening_root_id=(component->'source'->'root'->>'rootId')::uuid;
   SELECT count(*)+1,coalesce(max(p.last_cent),0)+1 INTO partition_position,first_cent FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=root_uuid;
   last_cent:=first_cent+(component->'source'->'item'->>'heldCents')::bigint-1;
   INSERT INTO crest.funding_partitions(id,business_id,origin_id,position,first_cent,last_cent) VALUES(partition_uuid,business,root_uuid,partition_position,first_cent,last_cent);
   INSERT INTO crest.customer_fund_lots(id,business_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents,opening_cutover_id,opening_item_id,opening_refundable_cents,opening_refund_evidence)
   VALUES(new_lot,business,root_uuid,partition_uuid,(component->>'customerId')::uuid,(component->>'accountId')::uuid,mapping_uuid,
    (component->'source'->'item'->>'heldCents')::bigint,cutover,(component->>'sourceItemId')::uuid,
    (component->'source'->'item'->>'refundableCeilingCents')::bigint,component->'source'->'item'->'refundEvidence');
  ELSIF component->>'kind'='supplier_payable' THEN
   new_payable:=gen_random_uuid();
   INSERT INTO crest.supplier_payables(id,business_id,opening_bill_id,opening_cutover_id,payable_account_id,payable_mapping_id,gross_cents,review,duplicate_payable_ids,distinct_reason,operation_id,created_by)
   VALUES(new_payable,business,(component->>'sourceItemId')::uuid,cutover,(component->>'accountId')::uuid,mapping_uuid,
    (component->'source'->>'remainingCents')::bigint,jsonb_build_object('profile','crest.opening-payable-reference.v1','cutoverId',cutover,'billId',component->>'sourceItemId'),ARRAY[]::uuid[],NULL,operation,actor);
  END IF;
  INSERT INTO crest.opening_posted_components(id,business_id,cutover_id,plan_sequence,component_sequence,source_kind,source_id,account_id,account_version,
   fixed_mapping_id,customer_id,source_item_id,debit_cents,credit_cents,receivable_id,fund_lot_id,supplier_payable_id,basis)
  VALUES(new_component,business,cutover,(component->>'planSequence')::integer,(component->>'componentSequence')::integer,component->>'kind',
   (component->>'sourceId')::uuid,(component->>'accountId')::uuid,(component->>'accountVersion')::bigint,mapping_uuid,
   (component->>'customerId')::uuid,(component->>'sourceItemId')::uuid,(component->>'debitCents')::bigint,(component->>'creditCents')::bigint,new_ar,new_lot,new_payable,component);
  INSERT INTO crest.journal_lines(business_id,entry_id,opening_component_id,account_id,fixed_mapping_id,receivable_id,fund_lot_id,supplier_payable_id,purpose,debit_cents,credit_cents)
  VALUES(business,entry_uuid,new_component,(component->>'accountId')::uuid,mapping_uuid,new_ar,new_lot,new_payable,'opening_'||(component->>'kind'),(component->>'debitCents')::bigint,(component->>'creditCents')::bigint);
 END LOOP;
 receipt:=crest_private.opening_cutover_receipt(saved);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(saved.audit_event_id,business,operation,actor,actor,'opening_cutovers',cutover,1,'post',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;

CREATE FUNCTION crest_commands.lookup_fictional_opening_posting(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE existing crest_private.operations;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR original_epoch IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_POSTING_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor AND o.command_type='finance.opening.post' AND o.state='committed';
 IF existing.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF existing.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 RETURN jsonb_build_object('state','committed','receipt',existing.result);
END $lookup$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_post_write_context(uuid) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.post_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,text,uuid,bigint,text) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.lookup_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.opening_post_write_context(uuid),
 crest_commands.post_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,text,uuid,bigint,text),
 crest_commands.lookup_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.post_fictional_opening_journal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,text,uuid,bigint,text),
 crest_commands.lookup_fictional_opening_posting(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270306180000_opening_posting_command.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270307180000_opening_posting_dispatch.sql
-- HELD source dispatch. Ordinary143 bodies below are retained verbatim,
-- with only the disjoint opening branch inserted. No existing branch is removed.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;

CREATE OR REPLACE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE saved crest.financial_events;
BEGIN
 SELECT e.* INTO saved FROM crest.financial_events e WHERE e.business_id=requested_business AND e.id=requested_event;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_POSTING_EVENT_REQUIRED'; END IF;
 -- BEGIN OPENING DISPATCH
 IF saved.opening_cutover_id IS NOT NULL THEN
  PERFORM crest_private.verify_opening_posting(saved.business_id,saved.opening_cutover_id);RETURN;
 END IF;
 -- END OPENING DISPATCH
 IF saved.collection_failure_settlement_id IS NOT NULL THEN
  PERFORM crest_private.verify_collection_failure_settlement(saved.business_id,saved.id);
  RETURN;
 END IF;
 IF saved.collection_failure_recredit_id IS NOT NULL THEN
  PERFORM crest_private.verify_collection_failure_held_recredit(saved.business_id,saved.id);
  RETURN;
 END IF;
 IF saved.refund_transfer_adjustment_id IS NOT NULL THEN
  PERFORM crest_private.verify_fictional_refund_transfer_adjustment(saved.business_id,saved.id);
  RETURN;
 END IF;
 CASE saved.template
  WHEN 'P01','P02' THEN PERFORM crest_private.verify_invoice_posting(saved.business_id,saved.invoice_id);
  WHEN 'P03' THEN PERFORM crest_private.verify_direct_receipt(saved.business_id,saved.id);
  WHEN 'P04' THEN PERFORM crest_private.verify_fictional_fund_application(saved.business_id,saved.id);
  WHEN 'P05' THEN PERFORM crest_private.verify_fictional_unapplication(saved.business_id,saved.id);
  WHEN 'P06' THEN PERFORM crest_private.verify_fictional_tip_realization(saved.business_id,saved.id);
  WHEN 'P07' THEN PERFORM crest_private.verify_fictional_invoice_credit(saved.business_id,saved.id);
  WHEN 'P08' THEN PERFORM crest_private.verify_fictional_service_refund(saved.business_id,saved.id);
  WHEN 'P09' THEN PERFORM crest_private.verify_fictional_excess_return(saved.business_id,saved.id);
  WHEN 'P10' THEN PERFORM crest_private.verify_fictional_tip_return(saved.business_id,saved.id);
  WHEN 'P11' THEN PERFORM crest_private.verify_fictional_collection_failure(saved.business_id,saved.id);
  WHEN 'P12' THEN PERFORM crest_private.verify_same_day_expense(saved.business_id,saved.id);
  WHEN 'P14' THEN PERFORM crest_private.verify_supplier_payable_accrual(saved.business_id,saved.id);
  WHEN 'P15' THEN PERFORM crest_private.verify_supplier_payable_settlement(saved.business_id,saved.id);
  ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_POSTING_TEMPLATE_NOT_SUPPORTED';
 END CASE;
END $function$;


CREATE OR REPLACE FUNCTION crest_private.verify_finance_posting_rows()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE source_event uuid;
BEGIN
 -- BEGIN OPENING DISPATCH
 IF TG_TABLE_NAME='receivable_items' THEN
  IF NEW.opening_origin_id IS NOT NULL THEN
   PERFORM crest_private.verify_opening_posting(NEW.business_id,(SELECT o.cutover_id FROM crest.opening_receivable_origins o WHERE o.business_id=NEW.business_id AND o.id=NEW.opening_origin_id));RETURN NULL;
  END IF;
 END IF;
 -- END OPENING DISPATCH
 CASE TG_TABLE_NAME
  WHEN 'invoices' THEN
   SELECT e.id INTO source_event FROM crest.financial_events e
   WHERE e.business_id=NEW.business_id AND e.invoice_id=NEW.id;
  WHEN 'receivable_items' THEN
   SELECT e.id INTO source_event FROM crest.financial_events e
   WHERE e.business_id=NEW.business_id AND e.invoice_id=NEW.invoice_id;
  WHEN 'financial_events' THEN
   source_event:=NEW.id;
  WHEN 'invoice_tax_payable_movements','journal_entries' THEN
   source_event:=NEW.event_id;
  WHEN 'journal_lines' THEN
   SELECT e.event_id INTO source_event FROM crest.journal_entries e
   WHERE e.business_id=NEW.business_id AND e.id=NEW.entry_id;
  ELSE
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_POSTING_SOURCE_NOT_SUPPORTED';
 END CASE;
 -- Keep the original deferred diagnostic for invoice-only callers.
 IF source_event IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='INVOICE_POSTING_EVENT_REQUIRED';
 END IF;
 PERFORM crest_private.verify_finance_event_posting(NEW.business_id,source_event);
 RETURN NULL;
END $function$;


CREATE OR REPLACE FUNCTION crest_private.verify_direct_receipt_rows()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE source_event uuid;
BEGIN
 -- BEGIN OPENING DISPATCH
 IF TG_TABLE_NAME='funding_origins' THEN
  IF NEW.opening_cutover_id IS NOT NULL THEN PERFORM crest_private.verify_opening_posting(NEW.business_id,NEW.opening_cutover_id);RETURN NULL; END IF;
 ELSIF TG_TABLE_NAME='funding_partitions' THEN
  IF EXISTS(SELECT FROM crest.funding_origins o WHERE o.business_id=NEW.business_id AND o.id=NEW.origin_id AND o.opening_cutover_id IS NOT NULL) THEN
   PERFORM crest_private.verify_opening_posting(NEW.business_id,(SELECT o.opening_cutover_id FROM crest.funding_origins o WHERE o.business_id=NEW.business_id AND o.id=NEW.origin_id));RETURN NULL;
  END IF;
 END IF;
 -- END OPENING DISPATCH
 CASE TG_TABLE_NAME
  WHEN 'payments' THEN SELECT id INTO source_event FROM crest.financial_events WHERE business_id=NEW.business_id AND payment_id=NEW.id;
  WHEN 'external_money_evidence' THEN
   SELECT event_id INTO source_event FROM crest.money_movements WHERE business_id=NEW.business_id AND evidence_id=NEW.id;
   IF source_event IS NULL THEN
    SELECT e.id INTO source_event FROM crest.refund_transfer_embedded_fees f
    JOIN crest.financial_events e ON (e.business_id,e.refund_transfer_adjustment_id)=(f.business_id,f.adjustment_id)
    WHERE (f.business_id,f.component_evidence_id)=(NEW.business_id,NEW.id);
   ELSIF EXISTS(SELECT FROM crest.refund_transfer_embedded_fees f WHERE (f.business_id,f.component_evidence_id)=(NEW.business_id,NEW.id)) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='REFUND_TRANSFER_FEE_EVIDENCE_REQUIRED';
   END IF;
  WHEN 'money_movements' THEN
   IF EXISTS(SELECT FROM crest.refund_transfer_embedded_fees f WHERE (f.business_id,f.component_evidence_id)=(NEW.business_id,NEW.evidence_id)) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='REFUND_TRANSFER_FEE_EVIDENCE_REQUIRED';
   END IF;
   source_event:=NEW.event_id;
  WHEN 'funding_origins' THEN SELECT id INTO source_event FROM crest.financial_events WHERE business_id=NEW.business_id AND payment_id=NEW.payment_id;
  WHEN 'funding_partitions' THEN
   SELECT e.id INTO source_event FROM crest.funding_origins root JOIN crest.financial_events e
    ON (e.business_id,e.payment_id)=(root.business_id,root.payment_id)
   WHERE (root.business_id,root.id)=(NEW.business_id,NEW.origin_id);
  WHEN 'allocation_events' THEN
   SELECT id INTO source_event FROM crest.financial_events WHERE business_id=NEW.business_id AND id=NEW.event_id AND template='P03';
  ELSE source_event:=NEW.event_id;
 END CASE;
 IF source_event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_finance_event_posting(NEW.business_id,source_event);
 RETURN NULL;
END $function$;


CREATE OR REPLACE FUNCTION crest_private.verify_fictional_unapplication_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE source uuid; event_id uuid;
BEGIN
 -- BEGIN OPENING DISPATCH
 IF TG_TABLE_NAME='customer_fund_lots' THEN
  IF NEW.opening_cutover_id IS NOT NULL THEN PERFORM crest_private.verify_opening_posting(NEW.business_id,NEW.opening_cutover_id);RETURN NULL; END IF;
 END IF;
 -- END OPENING DISPATCH
 IF TG_TABLE_NAME='allocation_unapplications' THEN
  source:=NEW.id;
 ELSIF NEW.collection_failure_settlement_component_id IS NOT NULL THEN
  SELECT e.id INTO event_id FROM crest.collection_failure_settlement_components c JOIN crest.financial_events e
   ON (e.business_id,e.collection_failure_settlement_id)=(c.business_id,c.settlement_id)
  WHERE (c.business_id,c.id)=(NEW.business_id,NEW.collection_failure_settlement_component_id);
  PERFORM crest_private.verify_collection_failure_settlement(NEW.business_id,event_id);
  RETURN NULL;
 ELSIF NEW.collection_failure_recredit_event_id IS NOT NULL THEN
  PERFORM crest_private.verify_collection_failure_held_recredit(NEW.business_id,NEW.collection_failure_recredit_event_id);
  RETURN NULL;
 ELSIF NEW.receipt_event_id IS NOT NULL OR NEW.receipt_tip_event_id IS NOT NULL THEN
  PERFORM crest_private.verify_direct_receipt(NEW.business_id,coalesce(NEW.receipt_event_id,NEW.receipt_tip_event_id));
  RETURN NULL;
 ELSE
  source:=NEW.unapplication_id;
 END IF;
 SELECT e.id INTO event_id FROM crest.financial_events e WHERE e.business_id=NEW.business_id AND e.unapplication_id=source;
 IF event_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNAPPLICATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_fictional_unapplication(NEW.business_id,event_id);
 RETURN NULL;
END $verify$;

CREATE OR REPLACE FUNCTION crest_private.verify_supplier_payable_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $require$
DECLARE event uuid;
BEGIN
 -- BEGIN OPENING DISPATCH
 IF NEW.opening_cutover_id IS NOT NULL THEN PERFORM crest_private.verify_opening_posting(NEW.business_id,NEW.opening_cutover_id);RETURN NULL; END IF;
 -- END OPENING DISPATCH
 SELECT f.id INTO event FROM crest.financial_events f WHERE (f.business_id,f.supplier_payable_id)=(NEW.business_id,NEW.id);
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_EVENT_REQUIRED'; END IF;
 PERFORM crest_private.verify_supplier_payable_accrual(NEW.business_id,event);
 RETURN NULL;
END $require$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270307180000_opening_posting_dispatch.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270308170000_opening_source_origins.sql
-- HELD shared origin resolution. Opening balances are neither new invoices nor
-- new payments. Existing ordinary source branches remain separately typed.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.receivable_origin(r crest.receivable_items)
RETURNS TABLE(event_id uuid,effective_on date,source_kind text,invoice_number text,
 opening_origin_id uuid,cutover_id uuid,legacy_reference text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $origin$
 SELECT e.id,e.effective_on,'invoice'::text,i.invoice_number,NULL::uuid,NULL::uuid,NULL::text
 FROM crest.invoices i JOIN crest.financial_events e ON e.business_id=i.business_id AND e.invoice_id=i.id
 WHERE i.business_id=r.business_id AND i.id=r.invoice_id AND i.customer_id=r.customer_id AND e.template IN('P01','P02')
 UNION ALL
 SELECT e.id,e.effective_on,'opening'::text,NULL::text,o.id,c.id,o.legacy_reference
 FROM crest.opening_receivable_origins o
 JOIN crest.opening_posted_components p ON p.business_id=o.business_id AND p.id=o.component_id AND p.source_kind='receivable'
 JOIN crest.opening_cutovers c ON c.business_id=o.business_id AND c.id=o.cutover_id
 JOIN crest.financial_events e ON e.business_id=c.business_id AND e.id=c.event_id AND e.opening_cutover_id=c.id AND e.template='P27'
 WHERE o.business_id=r.business_id AND o.id=r.opening_origin_id AND o.customer_id=r.customer_id
  AND p.receivable_id=r.id AND p.account_id=r.account_id
$origin$;

CREATE FUNCTION crest_private.opening_channel_approved(v crest.money_channel_versions,on_date date,zone text)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $channel$
 SELECT EXISTS(SELECT FROM crest.opening_cutovers c JOIN crest.opening_journal_approvals a ON a.business_id=c.business_id AND a.id=c.approval_id
  CROSS JOIN LATERAL jsonb_array_elements(a.source_material->'context'->'channelInventory') i
  WHERE c.business_id=v.business_id AND c.cutover_on<=on_date AND c.time_zone=zone
   AND i->>'channelId'=v.channel_id::text AND i->>'accountId'=v.account_id::text
   AND i->>'ownerId'=v.owner_actor_id::text AND i->>'kind'=v.kind AND i->>'ownershipScope'=v.ownership_scope AND i->'active'='true'
   AND EXISTS(SELECT FROM jsonb_array_elements(a.plan->'basis'->'reviews') r WHERE r->>'accountId'=v.account_id::text
    AND r->>'state' IN('verified','verified_zero','not_applicable')))
$channel$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
ALTER FUNCTION crest_private.receivable_origin(crest.receivable_items) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_channel_approved(crest.money_channel_versions,date,text) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.receivable_origin(crest.receivable_items),crest_private.opening_channel_approved(crest.money_channel_versions,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.receivable_origin(crest.receivable_items),crest_private.opening_channel_approved(crest.money_channel_versions,date,text)
 TO crest_finance_integrity_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270308170000_opening_source_origins.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270308180000_opening_receivable_collection.sql
-- HELD opening AR collection using the existing P03 payment path.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands,crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

CREATE OR REPLACE FUNCTION crest_commands.read_direct_fictional_receipt_options(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, requested_customer uuid, requested_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; channels jsonb; receivables jsonb; selected date; today date;
BEGIN
 IF requested_customer IS NULL OR (requested_date IS NOT NULL AND
  (requested_date<DATE '0001-01-01' OR requested_date>DATE '9999-12-31')) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_INPUT_REQUIRED';
 END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 today:=(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
 selected:=coalesce(requested_date,today);
 IF selected>today THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 IF NOT EXISTS(SELECT FROM crest.customers c WHERE c.business_id=requested_business AND c.id=requested_customer) THEN
  RETURN jsonb_build_object('state','absent');
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('channelId',c.channel_id,'channelVersionId',c.id,'version',c.version::text,
  'accountId',c.account_id,'label',c.label,'kind',c.kind) ORDER BY c.label,c.id),'[]'::jsonb)
 INTO channels FROM (
  SELECT v.* FROM crest.money_channel_versions v WHERE v.business_id=requested_business
   AND v.id=crest_private.direct_receipt_channel(requested_business,v.channel_id,selected,auth->>'timezone')
  ORDER BY v.label,v.id LIMIT 181
 ) c;
 SELECT coalesce(jsonb_agg(jsonb_build_object('receivableId',x.id,'invoiceId',x.invoice_id,'invoiceNumber',x.invoice_number,
  'issuedOn',to_char(x.issued_on,'YYYY-MM-DD'),'dueOn',to_char(x.due_on,'YYYY-MM-DD'),
  'remainingCents',x.remaining::text)||CASE WHEN x.opening IS NOT NULL THEN jsonb_build_object('opening',x.opening) ELSE '{}'::jsonb END ORDER BY x.due_on,x.id),'[]'::jsonb)
 INTO receivables FROM (
  SELECT available.* FROM (
  SELECT r.id,r.invoice_id,r.due_on,i.invoice_number,
   CASE WHEN i.source_kind='invoice' THEN i.effective_on END AS issued_on,
   CASE WHEN i.source_kind='opening' THEN jsonb_build_object('originId',i.opening_origin_id,'cutoverId',i.cutover_id,
    'legacyReference',i.legacy_reference,'openedOn',to_char(i.effective_on,'YYYY-MM-DD')) END AS opening,r.original_cents+coalesce(
   (SELECT sum(d.signed_cents) FROM crest_private.receivable_posted_deltas(r.business_id,r.id) d WHERE d.effective_on<=selected),0) AS remaining
  FROM crest.receivable_items r CROSS JOIN LATERAL crest_private.receivable_origin(r) i
  WHERE r.business_id=requested_business AND r.customer_id=requested_customer AND i.effective_on<=selected
  ) available WHERE available.remaining>0 ORDER BY available.due_on,available.id LIMIT 181
 ) x;
 IF jsonb_array_length(channels)>180 OR jsonb_array_length(receivables)>180 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='DIRECT_RECEIPT_OPTIONS_LIMIT';
 END IF;
 RETURN jsonb_build_object('state','ready','schemaVersion',CASE WHEN EXISTS(SELECT FROM jsonb_array_elements(receivables) r WHERE r->'invoiceId'='null') THEN 2 ELSE 1 END,'businessId',requested_business,'customerId',requested_customer,
  'actualOn',to_char(selected,'YYYY-MM-DD'),'channels',channels,'receivables',receivables);
END $function$;

CREATE OR REPLACE FUNCTION crest_commands.record_direct_fictional_receipt_with_tip(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, expected_epoch uuid, requested_operation uuid, requested_payment uuid, requested_customer uuid, requested_channel uuid, expected_channel_version bigint, actual_on date, gross_cents bigint, confirmation text, distinct_reason text, external_identity jsonb, applications jsonb, requested_funds_mapping uuid, requested_tip jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE
 auth jsonb; digest text; saved record; channel crest.money_channel_versions; period record; allocation record;
 receivable crest.receivable_items; group_id uuid; event_id uuid; journal_id uuid; origin_id uuid; partition_id uuid;
 application_id uuid; evidence_id uuid; movement_id uuid; claimed uuid; position integer:=0; used bigint:=0;
 outstanding numeric; allocated numeric; held_cents bigint; funds_account uuid; lot_id uuid;
 tip_cents bigint:=0; tip_id uuid; tip_lot crest.customer_fund_lots; saved_tip crest.tip_realizations; basis record; charge jsonb; digest_fields jsonb; receipt jsonb; output_applications jsonb:='[]'::jsonb;
BEGIN
 IF requested_operation IS NULL OR requested_payment IS NULL OR requested_customer IS NULL OR requested_channel IS NULL
  OR expected_channel_version IS NULL OR expected_channel_version<1
  OR actual_on IS NULL OR actual_on<DATE '0001-01-01' OR actual_on>DATE '9999-12-31'
  OR gross_cents IS NULL OR gross_cents<=0 OR confirmation IS NULL OR char_length(confirmation) NOT BETWEEN 1 AND 1000
  OR confirmation<>btrim(confirmation) OR confirmation~'[[:cntrl:]]'
  OR (distinct_reason IS NOT NULL AND (char_length(distinct_reason) NOT BETWEEN 1 AND 1000
    OR distinct_reason<>btrim(distinct_reason) OR distinct_reason~'[[:cntrl:]]'))
  OR jsonb_typeof(applications) IS DISTINCT FROM 'object' OR octet_length(applications::text)>20000
  OR (external_identity IS NOT NULL AND (jsonb_typeof(external_identity) IS DISTINCT FROM 'object'
    OR NOT external_identity?&ARRAY['namespace','id','rawReference']
    OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
    OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string'
    OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string'
    OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string'
    OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
    OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200
    OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
    OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000)) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_INPUT_REQUIRED';
 END IF;
 IF (SELECT count(*) FROM jsonb_each(applications)) NOT BETWEEN 0 AND 180
  OR EXISTS(SELECT FROM jsonb_each(applications) a
   WHERE a.key!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR jsonb_typeof(a.value) IS DISTINCT FROM 'string' OR a.value#>>'{}'!~'^[1-9][0-9]{0,18}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_INPUT_REQUIRED';END IF;
 IF requested_tip IS NOT NULL THEN
  IF jsonb_typeof(requested_tip) IS DISTINCT FROM 'object' OR octet_length(requested_tip::text)>8192 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_TIP_INPUT_REQUIRED';END IF;
  IF NOT requested_tip?&ARRAY['tipRealizationId','cents','jurisdiction','taxProfileId','revenueMappingId','taxMappingId','confirmation']
   OR requested_tip-ARRAY['tipRealizationId','cents','jurisdiction','taxProfileId','revenueMappingId','taxMappingId','confirmation']<>'{}'::jsonb
   OR EXISTS(SELECT FROM unnest(ARRAY['tipRealizationId','taxProfileId','revenueMappingId','taxMappingId']) f(name)
    WHERE NOT (f.name='taxMappingId' AND requested_tip->f.name='null'::jsonb)
     AND (jsonb_typeof(requested_tip->f.name) IS DISTINCT FROM 'string'
      OR requested_tip->>f.name!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
   OR jsonb_typeof(requested_tip->'cents') IS DISTINCT FROM 'string' OR requested_tip->>'cents'!~'^[1-9][0-9]{0,18}$'
   OR jsonb_typeof(requested_tip->'jurisdiction') IS DISTINCT FROM 'string'
   OR char_length(requested_tip->>'jurisdiction') NOT BETWEEN 1 AND 200
   OR requested_tip->>'jurisdiction'<>btrim(requested_tip->>'jurisdiction') OR requested_tip->>'jurisdiction'~'[[:cntrl:]]'
   OR jsonb_typeof(requested_tip->'confirmation') IS DISTINCT FROM 'string'
   OR char_length(requested_tip->>'confirmation') NOT BETWEEN 1 AND 1000
   OR requested_tip->>'confirmation'<>btrim(requested_tip->>'confirmation') OR requested_tip->>'confirmation'~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_TIP_INPUT_REQUIRED';END IF;
  IF (requested_tip->>'cents')::numeric>gross_cents THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_AMOUNT_REQUIRED';END IF;
  tip_cents:=(requested_tip->>'cents')::bigint;
  tip_id:=(requested_tip->>'tipRealizationId')::uuid;
 END IF;
 SELECT coalesce(sum((a.value#>>'{}')::numeric),0) INTO allocated FROM jsonb_each(applications) a;
 IF allocated+tip_cents>gross_cents OR (allocated<gross_cents OR tip_cents>0)<>(requested_funds_mapping IS NOT NULL)
  OR (SELECT count(*) FROM jsonb_each(applications))+(tip_cents>0)::int+(allocated+tip_cents<gross_cents)::int>180
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FULL_ALLOCATION_REQUIRED';END IF;
 held_cents:=gross_cents-allocated-tip_cents;

 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest_fields:=jsonb_build_array('finance.receipt.record',1,requested_business,expected_actor,
  expected_epoch,requested_payment,requested_customer,requested_channel,expected_channel_version,actual_on,gross_cents::text,
  confirmation,distinct_reason,external_identity,applications);
 IF requested_tip IS NOT NULL THEN
  digest_fields:=jsonb_set(digest_fields,'{1}','3'::jsonb)||jsonb_build_array(requested_funds_mapping,requested_tip);
 ELSIF requested_funds_mapping IS NOT NULL THEN
  digest_fields:=jsonb_set(digest_fields,'{1}','2'::jsonb)||jsonb_build_array(requested_funds_mapping);
 END IF;
 digest:=encode(sha256(convert_to(digest_fields::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.receipt.record',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o
  WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor
   AND o.command_type='finance.receipt.record' AND o.state='committed';
  IF NOT FOUND OR (saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM (digest,expected_epoch) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF actual_on>(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DATE_REQUIRED';
 END IF;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business
  AND v.id=crest_private.direct_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF NOT FOUND OR channel.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF requested_funds_mapping IS NOT NULL THEN
  SELECT m.account_id INTO funds_account FROM crest.account_mapping_versions m
  WHERE (m.business_id,m.id)=(requested_business,requested_funds_mapping)
    AND m.id=crest_private.unapplication_funds_mapping(requested_business,actual_on);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED';END IF;
 END IF;

 IF requested_tip IS NOT NULL THEN
  SELECT * INTO basis FROM crest_private.fictional_tip_posting_basis(requested_business,funds_account,requested_funds_mapping,
   requested_tip->>'jurisdiction',actual_on);
  IF NOT FOUND OR (basis.profile_id,basis.revenue_mapping_id,basis.tax_mapping_id) IS DISTINCT FROM (
   (requested_tip->>'taxProfileId')::uuid,(requested_tip->>'revenueMappingId')::uuid,(requested_tip->>'taxMappingId')::uuid)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_BASIS_REQUIRED';END IF;
  IF EXISTS(SELECT FROM crest.tip_realizations t WHERE t.business_id=requested_business AND t.id=tip_id) THEN
   RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='TIP_REALIZATION_ALREADY_RECORDED';END IF;
  charge:=crest_private.finance_tax_charge(tip_cents,0,coalesce(basis.rate,0));
 END IF;

 IF EXISTS(SELECT FROM crest.payments p WHERE p.business_id=requested_business AND p.id=requested_payment) THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='DIRECT_RECEIPT_ALREADY_RECORDED';
 END IF;
 IF external_identity IS NOT NULL AND EXISTS(SELECT FROM crest.external_money_evidence ev
  WHERE ev.business_id=requested_business AND ev.provider_namespace=channel.provider_namespace
   AND ev.external_account_id=channel.account_id AND ev.id_namespace=external_identity->>'namespace'
   AND ev.external_id=external_identity->>'id') THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='DIRECT_RECEIPT_EXTERNAL_ID_ALREADY_RECORDED';
 END IF;
 -- An ID on only one side cannot establish that two similar payments differ.
 IF distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments p
   JOIN crest.money_channel_versions v ON v.business_id=p.business_id AND v.id=p.channel_version_id
   JOIN crest.financial_events e ON e.business_id=p.business_id AND e.payment_id=p.id
   JOIN crest.money_movements m ON m.business_id=e.business_id AND m.event_id=e.id
   WHERE p.business_id=requested_business AND p.customer_id=requested_customer
    AND p.gross_cents=record_direct_fictional_receipt_with_tip.gross_cents
    AND p.actual_on BETWEEN record_direct_fictional_receipt_with_tip.actual_on-1 AND record_direct_fictional_receipt_with_tip.actual_on+1
    AND v.kind=channel.kind AND (external_identity IS NULL OR m.evidence_id IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DUPLICATE_REVIEW_REQUIRED';END IF;

 FOR allocation IN SELECT a.key::uuid AS receivable_id,(a.value#>>'{}')::bigint AS cents FROM jsonb_each(applications) a ORDER BY a.key LOOP
  SELECT r.* INTO receivable FROM crest.receivable_items r CROSS JOIN LATERAL crest_private.receivable_origin(r) i
   WHERE r.business_id=requested_business AND r.id=allocation.receivable_id AND r.customer_id=requested_customer
    AND i.effective_on<=record_direct_fictional_receipt_with_tip.actual_on;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_RECEIVABLE_REQUIRED';END IF;
  SELECT min(remaining) INTO outstanding FROM (
   SELECT receivable.original_cents+coalesce(sum(d.signed_cents)
    FILTER(WHERE d.effective_on<=record_direct_fictional_receipt_with_tip.actual_on),0) AS remaining
   FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   UNION ALL
   SELECT receivable.original_cents+dated.running FROM (
    SELECT d.effective_on,sum(d.signed_cents) OVER(ORDER BY d.effective_on,d.commit_sequence,d.event_sequence) AS running
    FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   ) dated WHERE dated.effective_on>record_direct_fictional_receipt_with_tip.actual_on
  ) capacity;
  IF allocation.cents>outstanding THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_ALLOCATION_EXCEEDS_BALANCE';
  END IF;
 END LOOP;

 INSERT INTO crest.payments(id,business_id,customer_id,channel_version_id,account_id,actual_on,gross_cents,confirmation,distinct_reason,operation_id,created_by)
 VALUES(requested_payment,requested_business,requested_customer,channel.id,channel.account_id,actual_on,gross_cents,
  confirmation,distinct_reason,requested_operation,expected_actor);
 IF external_identity IS NOT NULL THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
   normalization_rule,confirmed_on,signed_cents,currency)
  VALUES(requested_business,channel.provider_namespace,channel.account_id,external_identity->>'namespace',external_identity->>'id',
   external_identity->>'rawReference','exact_case_v1',actual_on,gross_cents,'USD') RETURNING id INTO evidence_id;
 END IF;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,payment_id,tip_realization_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_payment,tip_id,period.period_id,period.generation,actual_on,auth->>'timezone','P03',1)
 RETURNING id INTO event_id;
 INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
 VALUES(requested_business,event_id,channel.account_id,evidence_id,gross_cents) RETURNING id INTO movement_id;
 INSERT INTO crest.funding_origins(business_id,payment_id,customer_id,cents,currency)
 VALUES(requested_business,requested_payment,requested_customer,gross_cents,'USD') RETURNING id INTO origin_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,money_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'receipt_money',gross_cents,0);
 FOR allocation IN SELECT a.key::uuid AS receivable_id,(a.value#>>'{}')::bigint AS cents FROM jsonb_each(applications) a ORDER BY a.key LOOP
  position:=position+1;
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position,used+1,used+allocation.cents) RETURNING id INTO partition_id;
  used:=used+allocation.cents;
  INSERT INTO crest.allocation_events(business_id,event_id,partition_id,receivable_id,cents)
  VALUES(requested_business,event_id,partition_id,allocation.receivable_id,allocation.cents) RETURNING id INTO application_id;
  INSERT INTO crest.journal_lines(business_id,entry_id,receivable_id,account_id,allocation_event_id,purpose,debit_cents,credit_cents)
  SELECT requested_business,journal_id,r.id,r.account_id,application_id,'receipt_ar',0,allocation.cents
  FROM crest.receivable_items r WHERE r.business_id=requested_business AND r.id=allocation.receivable_id;
  output_applications:=output_applications||jsonb_build_object('id',application_id,'receivableId',allocation.receivable_id,
   'fundingPartitionId',partition_id,'cents',allocation.cents::text);
 END LOOP;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'paymentId',requested_payment,'eventId',event_id,
  'customerId',requested_customer,'channelVersionId',channel.id,'accountId',channel.account_id,'actualOn',to_char(actual_on,'YYYY-MM-DD'),
  'grossCents',gross_cents::text,'fundingOriginId',origin_id,'moneyMovementId',movement_id,'externalEvidenceId',evidence_id,
  'applications',output_applications);
 IF tip_cents>0 THEN
  position:=position+1;
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position,used+1,used+tip_cents) RETURNING id INTO partition_id;
  INSERT INTO crest.customer_fund_lots(business_id,receipt_tip_event_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents)
  VALUES(requested_business,event_id,origin_id,partition_id,requested_customer,funds_account,requested_funds_mapping,tip_cents)
  RETURNING * INTO tip_lot;
  INSERT INTO crest.tip_realizations(id,business_id,fund_lot_id,first_cent,last_cent,net_cents,tax_cents,jurisdiction,tax_profile_id,
   revenue_mapping_id,revenue_account_id,tax_mapping_id,tax_account_id,customer_intent_evidence,reason,operation_id,created_by)
  VALUES(tip_id,requested_business,tip_lot.id,used+1,used+tip_cents,(charge->>'netCents')::bigint,(charge->>'taxCents')::bigint,
   requested_tip->>'jurisdiction',basis.profile_id,basis.revenue_mapping_id,basis.revenue_account_id,basis.tax_mapping_id,basis.tax_account_id,
   requested_tip->>'confirmation',confirmation,requested_operation,expected_actor) RETURNING * INTO saved_tip;
  used:=used+tip_cents;
  IF saved_tip.net_cents>0 THEN
   INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,tip_realization_id,purpose,debit_cents,credit_cents)
   VALUES(requested_business,journal_id,saved_tip.revenue_account_id,saved_tip.revenue_mapping_id,tip_id,'tip_revenue',0,saved_tip.net_cents);
  END IF;
  IF saved_tip.tax_cents>0 THEN
   INSERT INTO crest.journal_lines(business_id,entry_id,account_id,tip_realization_id,purpose,debit_cents,credit_cents)
   VALUES(requested_business,journal_id,saved_tip.tax_account_id,tip_id,'tip_tax',0,saved_tip.tax_cents);
  END IF;
 END IF;
 IF held_cents>0 THEN
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position+1,used+1,gross_cents) RETURNING id INTO partition_id;
  INSERT INTO crest.customer_fund_lots(business_id,receipt_event_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents)
  VALUES(requested_business,event_id,origin_id,partition_id,requested_customer,funds_account,requested_funds_mapping,held_cents) RETURNING id INTO lot_id;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,fund_lot_id,purpose,debit_cents,credit_cents)
  VALUES(requested_business,journal_id,funds_account,requested_funds_mapping,lot_id,'receipt_funds',0,held_cents);
  receipt:=receipt||jsonb_build_object('schemaVersion',2,'heldFunds',jsonb_build_object(
   'lotId',lot_id,'fundingPartitionId',partition_id,'mappingId',requested_funds_mapping,'cents',held_cents::text));
 END IF;
 IF tip_cents>0 THEN
  receipt:=receipt||jsonb_build_object('schemaVersion',3,'heldFunds',receipt->'heldFunds',
    'tip',crest_private.direct_receipt_tip_snapshot(saved_tip,tip_lot));
 END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'payments',requested_payment,1,'record',confirmation,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $function$;

SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.direct_receipt_channel(requested_business uuid,requested_channel uuid,actual_date date,requested_zone text)
RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $channel$
 SELECT v.id FROM (
   SELECT c.* FROM crest.money_channel_versions c WHERE c.business_id=requested_business AND c.channel_id=requested_channel
    AND c.effective_from<=actual_date ORDER BY c.effective_from DESC LIMIT 1
 ) v JOIN crest.accounts a ON a.business_id=v.business_id AND a.id=v.account_id
 WHERE v.active AND v.ownership_scope='dedicated_business' AND v.kind IN('bank','wallet')
  AND ((v.opening_state='verified_zero' AND v.opening_on<=actual_date) OR crest_private.opening_channel_approved(v,actual_date,requested_zone))
  AND crest_private.money_channel_account_matches(v.kind,v.ownership_scope,a)
  AND (SELECT av.active FROM crest.account_versions av WHERE av.business_id=a.business_id AND av.account_id=a.id
   ORDER BY av.version DESC LIMIT 1)
  AND (SELECT current_channel.active FROM crest.money_channel_versions current_channel
   WHERE current_channel.business_id=v.business_id AND current_channel.channel_id=v.channel_id
    AND current_channel.effective_from<=(statement_timestamp() AT TIME ZONE requested_zone)::date
   ORDER BY current_channel.effective_from DESC LIMIT 1);
$channel$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands,crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_direct_receipt(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.money_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.money_movements WHERE business_id=requested_business AND event_id=e.id;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 IF movement.evidence_id IS NOT NULL THEN
  SELECT * INTO money FROM crest.external_money_evidence WHERE business_id=requested_business AND id=movement.evidence_id;
 END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=requested_business AND event_id=e.id AND entry_sequence=1;
 IF (e.template,e.event_sequence,e.effective_on) IS DISTINCT FROM ('P03'::text,1,p.actual_on)
  OR e.posted_at<p.created_at OR p.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
   JOIN crest.accounting_periods ap ON ap.business_id=e.business_id AND ap.id=e.period_id
   JOIN crest_private.audit_events a ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
   WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=p.operation_id AND g.created_by=p.created_by
    AND g.recovery_epoch=o.recovery_epoch AND o.command_type='finance.receipt.record' AND o.state='committed'
    AND a.entity_kind='payments' AND a.entity_id=p.id AND a.entity_version=1 AND a.action='record'
    AND a.reason=p.confirmation AND a.delta->'after'=o.result AND o.result->>'paymentId'=p.id::text
    AND o.result->>'eventId'=e.id::text AND o.result->>'grossCents'=p.gross_cents::text
    AND e.time_zone=ap.time_zone AND p.actual_on>=ap.starts_on AND p.actual_on<=ap.through_on
    AND e.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
     WHERE l.business_id=ap.business_id AND l.period_id=ap.id),0))
  OR root.id IS NULL OR (root.customer_id,root.cents) IS DISTINCT FROM (p.customer_id,p.gross_cents)
  OR movement.id IS NULL OR (movement.account_id,movement.signed_cents) IS DISTINCT FROM (p.account_id,p.gross_cents)
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.direct_receipt_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR movement.evidence_id IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,p.gross_cents)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (movement.evidence_id IS NULL OR movement_before.evidence_id IS NULL))
  OR journal IS NULL OR EXISTS(SELECT FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence<>1)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED'; END IF;

 SELECT * INTO held FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_event_id=e.id;
 SELECT * INTO tip_lot FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_tip_event_id=e.id;
 IF (e.tip_realization_id IS NULL)<>(tip_lot.id IS NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  SELECT * INTO STRICT tip FROM crest.tip_realizations WHERE (business_id,id)=(e.business_id,e.tip_realization_id);
  SELECT * INTO basis FROM crest_private.fictional_tip_posting_basis(tip_lot,tip.jurisdiction,e.effective_on);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_BASIS_REQUIRED';END IF;
  charge:=crest_private.finance_tax_charge(tip.inclusive_cents,0,coalesce(basis.rate,0));
  IF (tip.fund_lot_id,tip.operation_id,tip.created_by,tip.reason) IS DISTINCT FROM (tip_lot.id,p.operation_id,p.created_by,p.confirmation)
   OR tip.created_at<e.posted_at
   OR (tip_lot.origin_id,tip_lot.customer_id,tip_lot.original_cents) IS DISTINCT FROM (root.id,p.customer_id,tip.inclusive_cents)
   OR tip_lot.mapping_id IS DISTINCT FROM crest_private.unapplication_funds_mapping(e.business_id,e.effective_on)
   OR (tip.tax_profile_id,tip.revenue_mapping_id,tip.revenue_account_id,tip.tax_mapping_id,tip.tax_account_id,tip.net_cents,tip.tax_cents)
    IS DISTINCT FROM (basis.profile_id,basis.revenue_mapping_id,basis.revenue_account_id,basis.tax_mapping_id,basis.tax_account_id,
     (charge->>'netCents')::bigint,(charge->>'taxCents')::bigint)
   OR NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.parent_partition_id,root.id,tip.first_cent,tip.last_cent))
   OR NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.fund_lot_id,x.tip_realization_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.id,tip.id,tip.first_cent,tip.last_cent))
   OR (tip.net_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.fixed_mapping_id,x.credit_cents)=(e.business_id,journal,'tip_revenue',tip.id,tip.revenue_account_id,tip.revenue_mapping_id,tip.net_cents)))
   OR (tip.tax_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.credit_cents)=(e.business_id,journal,'tip_tax',tip.id,tip.tax_account_id,tip.tax_cents)))
   OR EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id)=(e.business_id,journal,tip_lot.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';END IF;
 END IF;
 IF held.id IS NOT NULL AND ((held.origin_id,held.customer_id) IS DISTINCT FROM (root.id,p.customer_id)
  OR held.mapping_id IS DISTINCT FROM crest_private.unapplication_funds_mapping(e.business_id,e.effective_on)
  OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE (m.business_id,m.id,m.account_id)=(e.business_id,held.mapping_id,held.account_id))
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id,x.account_id,x.fixed_mapping_id,x.credit_cents)
   =(e.business_id,journal,held.id,held.account_id,held.mapping_id,held.original_cents) AND x.purpose='receipt_funds'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)
  OR EXISTS(SELECT FROM (
    SELECT x.*,lag(x.last_cent::numeric,1,0::numeric) OVER(ORDER BY x.position) AS prior,
     row_number() OVER(ORDER BY x.position) AS ordinal
    FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id
   ) x LEFT JOIN crest.allocation_events a ON a.business_id=x.business_id AND a.partition_id=x.id
   LEFT JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
   LEFT JOIN LATERAL crest_private.receivable_origin(r) i ON true
   LEFT JOIN crest.financial_events invoice_event ON invoice_event.business_id=r.business_id AND invoice_event.id=i.event_id
   LEFT JOIN crest.atomic_finance_groups original_group ON original_group.business_id=invoice_event.business_id
    AND original_group.id=invoice_event.group_id
   LEFT JOIN crest.atomic_finance_groups receipt_group ON receipt_group.business_id=e.business_id AND receipt_group.id=e.group_id
   LEFT JOIN crest.journal_lines line ON line.business_id=a.business_id AND line.allocation_event_id=a.id
   WHERE x.position<>x.ordinal OR x.first_cent::numeric<>x.prior+1 OR x.last_cent>root.cents
    OR CASE WHEN x.id=held.parent_partition_id THEN a.id IS NOT NULL OR x.last_cent<>root.cents
       OR held.original_cents<>x.last_cent-x.first_cent+1
      WHEN x.id=tip_lot.parent_partition_id THEN a.id IS NOT NULL
       OR x.last_cent<>root.cents-coalesce(held.original_cents,0)
      ELSE (a.event_id,a.cents,r.customer_id) IS DISTINCT FROM (e.id,x.last_cent-x.first_cent+1,p.customer_id)
    OR i.effective_on>p.actual_on OR original_group.id IS NULL OR receipt_group.id IS NULL
    OR original_group.commit_sequence>=receipt_group.commit_sequence
    OR (line.entry_id,line.account_id,line.receivable_id,line.credit_cents) IS DISTINCT FROM (journal,r.account_id,r.id,a.cents)
    OR NOT crest_private.receivable_has_nonnegative_history(r.business_id,r.id,r.original_cents) END)
  OR (SELECT max(x.last_cent) FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)<>root.cents
  OR EXISTS(SELECT FROM crest.allocation_events a JOIN crest.funding_partitions x
    ON x.business_id=a.business_id AND x.id=a.partition_id WHERE a.business_id=e.business_id AND a.event_id=e.id AND x.origin_id<>root.id)
  OR NOT EXISTS(SELECT FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal
    AND line.money_movement_id=movement.id AND line.account_id=movement.account_id AND line.debit_cents=movement.signed_cents)
  OR (SELECT count(*) FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal)
   <>1+(held.id IS NOT NULL)::int+coalesce((tip.net_cents>0)::int,0)+coalesce((tip.tax_cents>0)::int,0)+(SELECT count(*) FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
 SELECT o.result INTO STRICT operation_result FROM crest_private.operations o
 WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id AND o.actor_id=p.created_by;
 SELECT jsonb_agg(jsonb_build_object('id',a.id,'receivableId',a.receivable_id,
  'fundingPartitionId',x.id,'cents',a.cents::text) ORDER BY x.position) INTO expected_applications
 FROM crest.allocation_events a JOIN crest.funding_partitions x ON x.business_id=a.business_id AND x.id=a.partition_id
 WHERE a.business_id=e.business_id AND a.event_id=e.id;
 expected_receipt:=jsonb_build_object('schemaVersion',1,'businessId',p.business_id,'paymentId',p.id,'eventId',e.id,
  'customerId',p.customer_id,'channelVersionId',p.channel_version_id,'accountId',p.account_id,'actualOn',to_char(p.actual_on,'YYYY-MM-DD'),
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',movement.id,'externalEvidenceId',movement.evidence_id,
  'applications',coalesce(expected_applications,'[]'::jsonb));
 IF held.id IS NOT NULL THEN
  IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id)=(e.business_id,held.parent_partition_id,root.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',2,'heldFunds',jsonb_build_object(
   'lotId',held.id,'fundingPartitionId',held.parent_partition_id,'mappingId',held.mapping_id,'cents',held.original_cents::text));
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',3,'heldFunds',expected_receipt->'heldFunds',
   'tip',crest_private.direct_receipt_tip_snapshot(tip,tip_lot));
 END IF;
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $function$;

RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270308180000_opening_receivable_collection.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270309180000_opening_funds_application.sql
-- HELD P04 consumption of typed opening funds and opening receivables.
-- Opening origins are not fake cash receipts or invoices. Ordinary P03/P05/P11
-- source branches and the original historical/range/authority checks remain.
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.customer_fund_lot_origin(l crest.customer_fund_lots)
 RETURNS TABLE(event_id uuid, first_cent bigint, last_cent bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
 SELECT e.id,u.first_cent,u.last_cent FROM crest.allocation_unapplications u
 JOIN crest.financial_events e ON (e.business_id,e.unapplication_id)=(u.business_id,u.id) AND e.template='P05'
 WHERE (u.business_id,u.id)=(l.business_id,l.unapplication_id)
 UNION ALL
 SELECT e.id,p.first_cent,p.last_cent FROM crest.financial_events e
 JOIN crest.funding_origins o ON (o.business_id,o.payment_id,o.id)=(e.business_id,e.payment_id,l.origin_id)
 JOIN crest.funding_partitions p ON (p.business_id,p.origin_id,p.id)=(o.business_id,o.id,l.parent_partition_id)
 WHERE (e.business_id,e.id)=(l.business_id,l.receipt_event_id) AND e.template='P03'
   AND o.customer_id=l.customer_id AND p.last_cent-p.first_cent+1=l.original_cents
 UNION ALL
 SELECT e.id,r.first_cent,r.last_cent
 FROM crest.financial_events e
 JOIN crest.collection_failure_recredits r ON (r.business_id,r.id)=(e.business_id,e.collection_failure_recredit_id)
 JOIN crest.collection_failures f ON (f.business_id,f.id)=(r.business_id,r.failure_id)
 JOIN crest.funding_origins o ON (o.business_id,o.id,o.payment_id,o.customer_id)=(f.business_id,l.origin_id,f.payment_id,l.customer_id)
 WHERE (e.business_id,e.id)=(l.business_id,l.collection_failure_recredit_event_id) AND e.template='P11'
   AND r.last_cent-r.first_cent+1=l.original_cents
 UNION ALL
 SELECT e.id,c.first_cent,c.last_cent
 FROM crest.collection_failure_settlement_components c
 JOIN crest.collection_failure_settlements s ON (s.business_id,s.id)=(c.business_id,c.settlement_id)
 JOIN crest.financial_events e ON (e.business_id,e.collection_failure_settlement_id)=(s.business_id,s.id) AND e.template='P11'
 JOIN crest.collection_failures f ON (f.business_id,f.id)=(s.business_id,s.failure_id)
 JOIN crest.funding_origins o ON (o.business_id,o.id,o.payment_id,o.customer_id)=(f.business_id,l.origin_id,f.payment_id,l.customer_id)
 WHERE (c.business_id,c.id,c.parent_partition_id)=(l.business_id,l.collection_failure_settlement_component_id,l.parent_partition_id)
  AND c.receivable_id IS NULL AND c.last_cent-c.first_cent+1=l.original_cents
 UNION ALL
 SELECT e.id,p.first_cent,p.last_cent
 FROM crest.opening_cutovers cutover
 JOIN crest.financial_events e ON e.business_id=cutover.business_id AND e.id=cutover.event_id AND e.template='P27' AND e.opening_cutover_id=cutover.id
 JOIN crest.funding_origins root ON root.business_id=cutover.business_id AND root.opening_cutover_id=cutover.id AND root.id=l.origin_id
 JOIN crest.funding_partitions p ON p.business_id=root.business_id AND p.origin_id=root.id AND p.id=l.parent_partition_id
 JOIN crest.opening_funds_items item ON item.business_id=root.business_id AND item.id=l.opening_item_id AND item.origin_id=root.opening_root_id AND item.customer_id=l.customer_id
 WHERE cutover.business_id=l.business_id AND cutover.id=l.opening_cutover_id
  AND p.last_cent-p.first_cent+1=l.original_cents;
$function$;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.apply_fictional_customer_funds(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, expected_epoch uuid, requested_operation uuid, requested_application uuid, requested_fund_lot uuid, requested_receivable uuid, requested_customer uuid, reviewed_on date, requested_first_cent bigint, requested_last_cent bigint, review_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; digest text; saved record; l crest.customer_fund_lots; source_lot record;
 held crest.financial_events; issued crest.financial_events; r crest.receivable_items; a crest.customer_fund_applications;
 e crest.financial_events; period record; claimed uuid; group_id uuid; journal_id uuid; cents bigint; outstanding numeric; receipt jsonb;
BEGIN
 IF requested_operation IS NULL OR requested_application IS NULL OR requested_fund_lot IS NULL OR requested_receivable IS NULL
  OR requested_customer IS NULL OR reviewed_on IS NULL OR reviewed_on<DATE '1900-01-01' OR reviewed_on>DATE '9999-12-31'
  OR requested_first_cent IS NULL OR requested_last_cent IS NULL OR requested_first_cent<1 OR requested_last_cent<requested_first_cent
  OR review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason)
  OR review_reason~'[[:cntrl:]]' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FUND_APPLICATION_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.funds.apply',1,requested_business,expected_actor,expected_epoch,
  requested_application,requested_fund_lot,requested_receivable,requested_customer,reviewed_on,requested_first_cent::text,
  requested_last_cent::text,review_reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.funds.apply',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o
  WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor
   AND o.command_type='finance.funds.apply' AND o.state='committed';
  IF NOT FOUND OR (saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM (digest,expected_epoch) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_fund_lot AND customer_id=requested_customer;
 IF NOT FOUND OR l.receipt_tip_event_id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_LOT_REQUIRED';END IF;
 SELECT * INTO r FROM crest.receivable_items WHERE business_id=requested_business AND id=requested_receivable AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_RECEIVABLE_REQUIRED';END IF;
 IF NOT crest_private.fund_application_controls_active(l,r) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_CONTROL_ACCOUNTS_REQUIRED';
 END IF;
 SELECT * INTO STRICT source_lot FROM crest_private.customer_fund_lot_origin(l);
 SELECT * INTO STRICT held FROM crest.financial_events WHERE business_id=requested_business AND id=source_lot.event_id;
 SELECT origin_event.* INTO STRICT issued FROM crest_private.receivable_origin(r) source_ar JOIN crest.financial_events origin_event ON origin_event.business_id=r.business_id AND origin_event.id=source_ar.event_id;
 IF reviewed_on<greatest(held.effective_on,issued.effective_on) OR reviewed_on>(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_DATE_REQUIRED';
 END IF;
 IF requested_first_cent<source_lot.first_cent OR requested_last_cent>source_lot.last_cent OR EXISTS(
   SELECT FROM crest.fund_lot_range_consumptions taken WHERE taken.business_id=requested_business AND taken.fund_lot_id=l.id
    AND numrange(taken.first_cent::numeric,taken.last_cent::numeric,'[]') &&
     numrange(requested_first_cent::numeric,requested_last_cent::numeric,'[]')) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_RANGE_UNAVAILABLE';
 END IF;
 IF EXISTS(SELECT FROM crest.customer_fund_applications x WHERE x.business_id=requested_business AND x.id=requested_application) THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='FUND_APPLICATION_ALREADY_RECORDED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,reviewed_on,auth->>'timezone');
 cents:=requested_last_cent-requested_first_cent+1;
 SELECT min(remaining) INTO outstanding FROM (
  SELECT r.original_cents+coalesce(sum(d.signed_cents) FILTER(WHERE d.effective_on<=reviewed_on),0) AS remaining
  FROM crest_private.receivable_posted_deltas(requested_business,r.id) d
  UNION ALL
  SELECT r.original_cents+dated.running FROM (
   SELECT d.effective_on,sum(d.signed_cents) OVER(ORDER BY d.effective_on,d.commit_sequence,d.event_sequence) AS running
   FROM crest_private.receivable_posted_deltas(requested_business,r.id) d
  ) dated WHERE dated.effective_on>reviewed_on
 ) capacity;
 IF cents>outstanding THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_EXCEEDS_BALANCE';END IF;

 INSERT INTO crest.customer_fund_applications(id,business_id,fund_lot_id,receivable_id,first_cent,last_cent,reason,operation_id,created_by)
 VALUES(requested_application,requested_business,l.id,r.id,requested_first_cent,requested_last_cent,review_reason,requested_operation,expected_actor)
 RETURNING * INTO a;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,fund_application_id,period_id,period_generation,effective_on,time_zone,
  template,template_version)
 VALUES(requested_business,group_id,1,a.id,period.period_id,period.generation,reviewed_on,auth->>'timezone','P04',1) RETURNING * INTO e;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,e.id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,fund_application_id,fund_lot_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,a.id,l.id,l.account_id,l.mapping_id,'apply_funds',cents,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,fund_application_id,receivable_id,account_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,a.id,r.id,r.account_id,'apply_ar',0,cents);
 receipt:=crest_private.fictional_fund_application_receipt(a,l,e,r);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'customer_fund_applications',a.id,1,'apply',review_reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $function$;

RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_fictional_fund_application(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; a crest.customer_fund_applications; l crest.customer_fund_lots; source_lot record;
 r crest.receivable_items; held crest.financial_events; issued crest.financial_events; journal uuid; receipt jsonb; cents bigint;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT a FROM crest.customer_fund_applications WHERE business_id=requested_business AND id=e.fund_application_id;
 SELECT * INTO STRICT l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=a.fund_lot_id;
 SELECT * INTO STRICT source_lot FROM crest_private.customer_fund_lot_origin(l);
 SELECT * INTO STRICT held FROM crest.financial_events WHERE business_id=requested_business AND id=source_lot.event_id;
 SELECT * INTO STRICT r FROM crest.receivable_items WHERE business_id=requested_business AND id=a.receivable_id;
 SELECT origin_event.* INTO STRICT issued FROM crest_private.receivable_origin(r) source_ar JOIN crest.financial_events origin_event ON origin_event.business_id=r.business_id AND origin_event.id=source_ar.event_id;
 cents:=a.last_cent-a.first_cent+1;
 receipt:=crest_private.fictional_fund_application_receipt(a,l,e,r);
 IF e.template<>'P04' OR e.event_sequence<>1 OR (NOT (held.template IN('P03','P05') OR (held.template='P27' AND held.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR
  held.template='P11' AND (held.collection_failure_recredit_id IS NOT NULL AND l.collection_failure_recredit_event_id=held.id OR held.collection_failure_settlement_id IS NOT NULL AND l.collection_failure_settlement_component_id IS NOT NULL))) OR issued.template NOT IN('P01','P02','P27')
  OR r.customer_id<>l.customer_id OR NOT crest_private.fund_application_controls_active(l,r)
  OR e.effective_on<greatest(held.effective_on,issued.effective_on) OR e.posted_at<a.created_at
  OR e.effective_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR a.first_cent<source_lot.first_cent OR a.last_cent>source_lot.last_cent
  OR NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions c WHERE c.business_id=a.business_id
   AND (c.fund_application_id,c.fund_lot_id,c.first_cent,c.last_cent)=(a.id,l.id,a.first_cent,a.last_cent))
  OR NOT crest_private.receivable_has_nonnegative_history(r.business_id,r.id,r.original_cents)
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest.atomic_finance_groups prior ON prior.business_id=held.business_id AND prior.id=held.group_id
   JOIN crest.atomic_finance_groups original ON original.business_id=issued.business_id AND original.id=issued.group_id
   JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
   JOIN crest_private.audit_events audit ON audit.business_id=o.business_id AND audit.operation_id=o.operation_id AND audit.actor_id=o.actor_id
   JOIN crest.accounting_periods p ON p.business_id=e.business_id AND p.id=e.period_id
   WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=a.operation_id AND g.created_by=a.created_by
    AND g.commit_sequence>greatest(prior.commit_sequence,original.commit_sequence) AND g.recovery_epoch=o.recovery_epoch
    AND o.command_type='finance.funds.apply' AND o.state='committed' AND o.result=receipt
    AND audit.entity_kind='customer_fund_applications' AND audit.entity_id=a.id AND audit.entity_version=1 AND audit.action='apply'
    AND audit.reason=a.reason AND audit.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
    AND e.time_zone=p.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on
    AND e.period_generation%2=0
    AND e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
     WHERE h.business_id=p.business_id AND h.period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_SOURCE_REQUIRED';END IF;

 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=requested_business AND event_id=e.id AND entry_sequence=1;
 IF journal IS NULL OR (SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id)<>1
  OR (SELECT count(*) FROM crest.journal_lines x WHERE x.business_id=e.business_id AND x.entry_id=journal)<>2
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE x.business_id=e.business_id AND x.entry_id=journal
   AND x.purpose='apply_funds' AND x.fund_lot_id=l.id AND x.account_id=l.account_id AND x.fixed_mapping_id=l.mapping_id
   AND x.debit_cents=cents AND x.fund_application_id=a.id)
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE x.business_id=e.business_id AND x.entry_id=journal
   AND x.purpose='apply_ar' AND x.receivable_id=r.id AND x.account_id=r.account_id AND x.credit_cents=cents AND x.fund_application_id=a.id)
  OR EXISTS(SELECT FROM crest.money_movements x WHERE x.business_id=e.business_id AND x.event_id=e.id)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements x WHERE x.business_id=e.business_id AND x.event_id=e.id)
  OR EXISTS(SELECT FROM crest.allocation_events x WHERE x.business_id=e.business_id AND x.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_JOURNAL_REQUIRED';END IF;
END $function$;

RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270309180000_opening_funds_application.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270310180000_opening_funds_workspace.sql
-- HELD typed opening application receipts and explicit receivable selection.
-- Original invoice-bound reader and all nonopening receipt shapes remain valid.
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.fictional_fund_application_receipt(a crest.customer_fund_applications,l crest.customer_fund_lots,
 e crest.financial_events,r crest.receivable_items)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
DECLARE stock record; charge record; fund_source jsonb; receivable_source jsonb;
BEGIN
 IF l.opening_cutover_id IS NULL AND r.opening_origin_id IS NULL THEN
  RETURN (SELECT jsonb_build_object('schemaVersion',CASE WHEN l.collection_failure_settlement_component_id IS NOT NULL THEN 4 WHEN l.collection_failure_recredit_event_id IS NOT NULL THEN 3 WHEN l.receipt_event_id IS NOT NULL THEN 2 ELSE 1 END,'businessId',a.business_id,'fundApplicationId',a.id,'operationId',a.operation_id,
  'eventId',e.id,'fundLotId',l.id,'unapplicationId',l.unapplication_id,'fundingOriginId',l.origin_id,
  'parentPartitionId',l.parent_partition_id,'customerId',l.customer_id,'receivableId',r.id,'invoiceId',r.invoice_id,
  'arAccountId',r.account_id,'fundsAccountId',l.account_id,'mappingId',l.mapping_id,
  'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'firstCent',a.first_cent::text,'lastCent',a.last_cent::text,
  'cents',(a.last_cent-a.first_cent+1)::text,'reason',a.reason)
 || CASE WHEN l.collection_failure_settlement_component_id IS NOT NULL THEN jsonb_build_object(
   'collectionFailureSettlementEventId',(SELECT event_id FROM crest_private.customer_fund_lot_origin(l)),
   'collectionFailureSettlementComponentId',l.collection_failure_settlement_component_id)
   WHEN l.collection_failure_recredit_event_id IS NOT NULL THEN jsonb_build_object('collectionFailureRecreditEventId',l.collection_failure_recredit_event_id)
   WHEN l.receipt_event_id IS NOT NULL THEN jsonb_build_object('receiptEventId',l.receipt_event_id) ELSE '{}'::jsonb END);
 END IF;
 SELECT * INTO STRICT stock FROM crest_private.customer_fund_lot_origin(l);
 SELECT * INTO STRICT charge FROM crest_private.receivable_origin(r);
 IF l.opening_cutover_id IS NOT NULL THEN
  fund_source:=jsonb_build_object('kind','opening','cutoverId',l.opening_cutover_id,'itemId',l.opening_item_id,'eventId',stock.event_id);
 ELSIF l.unapplication_id IS NOT NULL THEN fund_source:=jsonb_build_object('kind','release','unapplicationId',l.unapplication_id,'eventId',stock.event_id);
 ELSIF l.collection_failure_settlement_component_id IS NOT NULL THEN fund_source:=jsonb_build_object('kind','collection_failure_settlement','componentId',l.collection_failure_settlement_component_id,'eventId',stock.event_id);
 ELSIF l.collection_failure_recredit_event_id IS NOT NULL THEN fund_source:=jsonb_build_object('kind','collection_failure_recredit','eventId',stock.event_id);
 ELSIF l.receipt_event_id IS NOT NULL THEN fund_source:=jsonb_build_object('kind','receipt','eventId',stock.event_id);
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_SOURCE_REQUIRED'; END IF;
 IF charge.source_kind='opening' THEN receivable_source:=jsonb_build_object('kind','opening','originId',charge.opening_origin_id,
  'cutoverId',charge.cutover_id,'reference',charge.legacy_reference,'effectiveOn',to_char(charge.effective_on,'YYYY-MM-DD'));
 ELSE receivable_source:=jsonb_build_object('kind','invoice','invoiceId',r.invoice_id,'reference',charge.invoice_number,'effectiveOn',to_char(charge.effective_on,'YYYY-MM-DD')); END IF;
 RETURN jsonb_build_object('schemaVersion',5,'businessId',a.business_id,'fundApplicationId',a.id,'operationId',a.operation_id,
  'eventId',e.id,'fundLotId',l.id,'unapplicationId',l.unapplication_id,'fundingOriginId',l.origin_id,
  'parentPartitionId',l.parent_partition_id,'customerId',l.customer_id,'receivableId',r.id,'invoiceId',r.invoice_id,
  'arAccountId',r.account_id,'fundsAccountId',l.account_id,'mappingId',l.mapping_id,
  'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'firstCent',a.first_cent::text,'lastCent',a.last_cent::text,
  'cents',(a.last_cent-a.first_cent+1)::text,'reason',a.reason,'fundSource',fund_source,'receivableSource',receivable_source);
END $snapshot$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_receivable_funds_application_options(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, requested_customer uuid, requested_receivable uuid, reviewed_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; selected date; today date; invoice_date date; r crest.receivable_items; source_ar record; origin jsonb;
 outstanding numeric; lots jsonb; open_period boolean;
BEGIN
 IF requested_customer IS NULL OR requested_receivable IS NULL OR
  (reviewed_on IS NOT NULL AND (reviewed_on<DATE '1900-01-01' OR reviewed_on>DATE '9999-12-31')) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FUND_APPLICATION_INPUT_REQUIRED';
 END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 today:=(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
 selected:=coalesce(reviewed_on,today);
 IF selected>today THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT * INTO r FROM crest.receivable_items item WHERE item.business_id=requested_business
  AND item.id=requested_receivable AND item.customer_id=requested_customer;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT * INTO STRICT source_ar FROM crest_private.receivable_origin(r);
 invoice_date:=source_ar.effective_on;
 IF source_ar.source_kind='opening' THEN origin:=jsonb_build_object('kind','opening','originId',source_ar.opening_origin_id,'cutoverId',source_ar.cutover_id,'reference',source_ar.legacy_reference,'effectiveOn',to_char(invoice_date,'YYYY-MM-DD'));
 ELSE origin:=jsonb_build_object('kind','invoice','invoiceId',r.invoice_id,'reference',source_ar.invoice_number,'effectiveOn',to_char(invoice_date,'YYYY-MM-DD')); END IF;
 IF selected<invoice_date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FUND_APPLICATION_DATE_REQUIRED';END IF;
 SELECT min(remaining) INTO outstanding FROM (
  SELECT r.original_cents+coalesce(sum(d.signed_cents) FILTER(WHERE d.effective_on<=selected),0) AS remaining
  FROM crest_private.receivable_posted_deltas(requested_business,r.id) d
  UNION ALL
  SELECT r.original_cents+dated.running FROM (
   SELECT d.effective_on,sum(d.signed_cents) OVER(ORDER BY d.effective_on,d.commit_sequence,d.event_sequence) AS running
   FROM crest_private.receivable_posted_deltas(requested_business,r.id) d
  ) dated WHERE dated.effective_on>selected
 ) capacity;
 SELECT coalesce(jsonb_agg(jsonb_build_object('fundLotId',available.id,'heldOn',to_char(available.effective_on,'YYYY-MM-DD'),
   'availableRanges',available.ranges) ORDER BY available.effective_on,available.id),'[]'::jsonb) INTO lots
 FROM (
  SELECT l.id,e.effective_on,ranges.available_ranges AS ranges
  FROM crest.customer_fund_lots l
  CROSS JOIN LATERAL crest_private.customer_fund_lot_origin(l) source_lot
  JOIN crest.financial_events e ON e.business_id=l.business_id AND e.id=source_lot.event_id
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(jsonb_build_object('firstCent',gap.first_cent::text,'lastCent',gap.last_cent::text)
     ORDER BY gap.first_cent),'[]'::jsonb) AS available_ranges
   FROM (
    SELECT spans.previous_end+1 AS first_cent,spans.next_start-1 AS last_cent
    FROM (
     SELECT lag(boundary.last_cent,1,source_lot.first_cent::numeric-1) OVER(ORDER BY boundary.first_cent) AS previous_end,
      boundary.first_cent AS next_start
     FROM (
      SELECT a.first_cent::numeric,a.last_cent::numeric FROM crest.fund_lot_range_consumptions a
       WHERE a.business_id=l.business_id AND a.fund_lot_id=l.id
      UNION ALL SELECT source_lot.last_cent::numeric+1,NULL::numeric
     ) boundary
    ) spans WHERE spans.previous_end+1<spans.next_start ORDER BY spans.previous_end LIMIT 181
   ) gap
  ) ranges
  WHERE l.business_id=requested_business AND l.customer_id=requested_customer AND e.effective_on<=selected
   AND crest_private.fund_application_controls_active(l,r) AND jsonb_array_length(ranges.available_ranges)>0
  ORDER BY e.effective_on,l.id LIMIT 181
 ) available;
 IF jsonb_array_length(lots)>180 OR EXISTS(SELECT FROM jsonb_array_elements(lots) lot
   WHERE jsonb_array_length(lot->'availableRanges')>180)
 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='FUND_APPLICATION_OPTIONS_LIMIT';END IF;
 SELECT EXISTS(SELECT FROM crest.accounting_periods a
  LEFT JOIN LATERAL (SELECT h.state FROM crest.accounting_period_locks h
   WHERE h.business_id=a.business_id AND h.period_id=a.id ORDER BY h.generation DESC LIMIT 1) last_lock ON true
  WHERE a.business_id=requested_business AND a.time_zone=auth->>'timezone'
   AND selected>=a.starts_on AND selected<=a.through_on AND last_lock.state IS DISTINCT FROM 'locked') INTO open_period;
 RETURN jsonb_build_object('state','review','schemaVersion',2,'businessId',requested_business,'customerId',requested_customer,
  'invoiceId',r.invoice_id,'receivableId',r.id,'receivableSource',origin,'effectiveOn',to_char(selected,'YYYY-MM-DD'),
  'availableBalanceCents',greatest(outstanding,0)::text,'openPeriod',open_period,'lots',lots);
END $function$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_receivable_funds_application_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_receivable_funds_application_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,date) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270310180000_opening_funds_workspace.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270311180000_opening_funds_return.sql
-- HELD opening-original-lot P09. No invented payment or cash receipt.
-- Existing ordinary P09 is unchanged. Descendant refunds/corrective restorations
-- remain separate work; no unsupported origin is admitted by this command.
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.fictional_excess_return_receipt(s crest.excess_receipt_returns,source crest.financial_events,
 l crest.customer_fund_lots,e crest.financial_events,m crest.money_movements,v crest.money_channel_versions)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',s.business_id,'excessReturnId',s.id,'operationId',s.operation_id,
  'eventId',e.id,'originalPaymentId',source.payment_id,'originalReceiptEventId',source.id,'fundLotId',l.id,
  'fundingOriginId',l.origin_id,'parentPartitionId',l.parent_partition_id,'customerId',l.customer_id,
  'fundsAccountId',l.account_id,'fundsMappingId',l.mapping_id,'moneyAccountId',s.account_id,'moneyMovementId',m.id,
  'moneyChannelId',v.channel_id,'moneyChannelVersion',v.version::text,'evidenceId',s.evidence_id,
  'actualOn',to_char(s.actual_on,'YYYY-MM-DD'),'firstCent',s.first_cent::text,'lastCent',s.last_cent::text,
  'cents',s.cents::text,'confirmation',s.confirmation,'reason',s.reason)
 || CASE WHEN source.template='P27' THEN jsonb_build_object('schemaVersion',2,
  'openingOrigin',jsonb_build_object('cutoverId',l.opening_cutover_id,'itemId',l.opening_item_id)) ELSE '{}'::jsonb END;
$receipt$;

CREATE FUNCTION crest_private.opening_fund_refund_remaining(l crest.customer_fund_lots)
RETURNS numeric LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
 SELECT l.opening_refundable_cents::numeric-coalesce((SELECT sum(returned.cents::numeric)
 FROM crest.excess_receipt_returns returned
 JOIN crest.customer_fund_lots descendant ON descendant.business_id=returned.business_id AND descendant.id=returned.fund_lot_id
 WHERE descendant.business_id=l.business_id AND descendant.origin_id=l.origin_id
  AND descendant.parent_partition_id=l.parent_partition_id),0)
 WHERE l.opening_cutover_id IS NOT NULL AND l.opening_item_id IS NOT NULL;
$capacity$;
REVOKE ALL ON FUNCTION crest_private.opening_fund_refund_remaining(crest.customer_fund_lots) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_fund_refund_remaining(crest.customer_fund_lots)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_fictional_excess_return(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; s crest.excess_receipt_returns; l crest.customer_fund_lots;
 source crest.financial_events; origin crest.funding_origins; partition crest.funding_partitions; v crest.money_channel_versions;
 m crest.money_movements; evidence crest.external_money_evidence; journal uuid; receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT s FROM crest.excess_receipt_returns WHERE business_id=requested_business AND id=e.excess_return_id;
 SELECT * INTO STRICT l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=s.fund_lot_id;
 SELECT * INTO STRICT source FROM crest.financial_events WHERE business_id=requested_business AND id=s.receipt_event_id;
 SELECT * INTO STRICT origin FROM crest.funding_origins WHERE business_id=requested_business AND id=l.origin_id;
 SELECT * INTO STRICT partition FROM crest.funding_partitions WHERE business_id=requested_business AND id=l.parent_partition_id;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=requested_business AND id=s.channel_version_id;
 SELECT * INTO STRICT m FROM crest.money_movements WHERE business_id=requested_business AND event_id=e.id;
 SELECT * INTO STRICT evidence FROM crest.external_money_evidence WHERE business_id=requested_business AND id=s.evidence_id;
 receipt:=crest_private.fictional_excess_return_receipt(s,source,l,e,m,v);
 IF e.template<>'P09' OR e.event_sequence<>1 OR source.event_sequence<>1
  OR NOT coalesce(((source.template='P03' AND
   (l.receipt_event_id,origin.payment_id,origin.customer_id,partition.origin_id) IS NOT DISTINCT FROM (source.id,source.payment_id,l.customer_id,origin.id)
   AND l.unapplication_id IS NULL AND partition.last_cent=origin.cents AND l.original_cents=partition.last_cent-partition.first_cent+1)
   OR (source.template='P27' AND source.payment_id IS NULL AND origin.payment_id IS NULL
    AND l.opening_cutover_id=source.opening_cutover_id AND origin.opening_cutover_id=l.opening_cutover_id
    AND partition.origin_id=origin.id AND l.original_cents=partition.last_cent-partition.first_cent+1
    AND EXISTS(SELECT FROM crest_private.customer_fund_lot_origin(l) typed WHERE typed.event_id=source.id
     AND typed.first_cent=partition.first_cent AND typed.last_cent=partition.last_cent)
    AND crest_private.opening_fund_refund_remaining(l)>=0)),false)
  OR s.first_cent<partition.first_cent OR s.last_cent>partition.last_cent
  OR e.effective_on<>s.actual_on OR e.effective_on<source.effective_on OR e.posted_at<s.created_at
  OR e.effective_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR s.channel_version_id IS DISTINCT FROM crest_private.direct_receipt_channel(requested_business,v.channel_id,s.actual_on,e.time_zone)
  OR (v.account_id,m.account_id,m.evidence_id,m.signed_cents) IS DISTINCT FROM (s.account_id,s.account_id,s.evidence_id,-s.cents)
  OR (evidence.external_account_id,evidence.provider_namespace,evidence.confirmed_on,evidence.signed_cents,evidence.currency)
   IS DISTINCT FROM (s.account_id,v.provider_namespace,s.actual_on,-s.cents,'USD'::text)
  OR NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions a WHERE a.business_id=s.business_id
   AND (a.excess_return_id,a.fund_lot_id,a.first_cent,a.last_cent)=(s.id,l.id,s.first_cent,s.last_cent))
  OR NOT EXISTS(SELECT FROM crest.accounts a JOIN crest.account_mapping_versions mapping ON mapping.business_id=a.business_id AND mapping.account_id=a.id
   WHERE a.business_id=l.business_id AND a.id=l.account_id AND mapping.id=l.mapping_id
    AND crest_private.fixed_finance_mapping_matches('customer_funds',a) AND mapping.purpose='customer_funds')
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest.atomic_finance_groups prior ON prior.business_id=source.business_id AND prior.id=source.group_id
   JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
   JOIN crest_private.audit_events audit ON audit.business_id=o.business_id AND audit.operation_id=o.operation_id AND audit.actor_id=o.actor_id
   JOIN crest.accounting_periods period ON period.business_id=e.business_id AND period.id=e.period_id
   WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=s.operation_id AND g.created_by=s.created_by
    AND g.commit_sequence>prior.commit_sequence AND g.recovery_epoch=o.recovery_epoch
    AND o.command_type='finance.refund.record_excess' AND o.state='committed' AND o.result=receipt
    AND audit.entity_kind='excess_receipt_returns' AND audit.entity_id=s.id AND audit.entity_version=1 AND audit.action='record_return'
    AND audit.reason=s.reason AND audit.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
    AND e.time_zone=period.time_zone AND e.effective_on BETWEEN period.starts_on AND period.through_on AND e.period_generation%2=0
    AND e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
     WHERE h.business_id=period.business_id AND h.period_id=period.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_SOURCE_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=requested_business AND event_id=e.id AND entry_sequence=1;
 IF journal IS NULL OR (SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id)<>1
  OR (SELECT count(*) FROM crest.journal_lines x WHERE x.business_id=e.business_id AND x.entry_id=journal)<>2
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE x.business_id=e.business_id AND x.entry_id=journal AND x.purpose='excess_return_funds'
   AND x.excess_return_id=s.id AND x.fund_lot_id=l.id AND x.account_id=l.account_id AND x.fixed_mapping_id=l.mapping_id AND x.debit_cents=s.cents)
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE x.business_id=e.business_id AND x.entry_id=journal AND x.purpose='excess_return_money'
   AND x.excess_return_id=s.id AND x.account_id=s.account_id AND x.money_movement_id=m.id AND x.credit_cents=s.cents)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements x WHERE x.business_id=e.business_id AND x.event_id=e.id)
  OR EXISTS(SELECT FROM crest.allocation_events x WHERE x.business_id=e.business_id AND x.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_JOURNAL_REQUIRED';END IF;
END $function$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_opening_excess_return(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,
 expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_return uuid,requested_cutover uuid,requested_lot uuid,requested_customer uuid,
 requested_channel uuid,expected_channel_version bigint,actual_on date,requested_first_cent bigint,requested_last_cent bigint,
 confirmation text,review_reason text,external_identity jsonb,verified_cents bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE auth jsonb; digest text; saved record; claimed uuid;
 l crest.customer_fund_lots; partition crest.funding_partitions; source crest.financial_events; v crest.money_channel_versions;
 s crest.excess_receipt_returns; e crest.financial_events; m crest.money_movements; period record;
 group_id uuid; journal_id uuid; evidence_id uuid; cents bigint; receipt jsonb;
BEGIN
 IF requested_operation IS NULL OR requested_return IS NULL OR requested_cutover IS NULL OR requested_lot IS NULL
  OR requested_customer IS NULL OR requested_channel IS NULL OR expected_channel_version IS NULL OR expected_channel_version<=0
  OR actual_on IS NULL OR actual_on<DATE '1900-01-01' OR actual_on>DATE '9999-12-31'
  OR requested_first_cent IS NULL OR requested_last_cent IS NULL OR requested_first_cent<1 OR requested_last_cent<requested_first_cent
  OR confirmation IS NULL OR char_length(confirmation) NOT BETWEEN 1 AND 1000 OR confirmation<>btrim(confirmation) OR confirmation~'[[:cntrl:]]'
  OR review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]'
  OR jsonb_typeof(external_identity) IS DISTINCT FROM 'object' OR octet_length(external_identity::text)>8192
  OR NOT external_identity?&ARRAY['namespace','id','rawReference'] OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
  OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string'
  OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string' OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string'
  OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
  OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200 OR external_identity->>'id'<>btrim(external_identity->>'id')
  OR external_identity->>'id'~'[[:cntrl:]]' OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000
  OR external_identity->>'rawReference'<>btrim(external_identity->>'rawReference') OR external_identity->>'rawReference'~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='EXCESS_RETURN_INPUT_REQUIRED';END IF;
 IF verified_cents IS DISTINCT FROM requested_last_cent-requested_first_cent+1 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_VERIFIED_AMOUNT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.refund.record_opening_excess',1,requested_business,expected_actor,expected_epoch,
  requested_return,requested_cutover,requested_lot,requested_customer,requested_channel,expected_channel_version,actual_on,
  requested_first_cent::text,requested_last_cent::text,confirmation,review_reason,external_identity,verified_cents::text)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.refund.record_excess',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o
  WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor
   AND o.command_type='finance.refund.record_excess' AND o.state='committed';
  IF NOT FOUND OR (saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM (digest,expected_epoch) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO source FROM crest.financial_events WHERE business_id=requested_business AND opening_cutover_id=requested_cutover AND template='P27';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_ORIGINAL_PAYMENT_REQUIRED';END IF;
 SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_lot
  AND opening_cutover_id=source.opening_cutover_id AND opening_item_id IS NOT NULL AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 SELECT * INTO STRICT partition FROM crest.funding_partitions WHERE business_id=requested_business AND id=l.parent_partition_id;
 IF NOT EXISTS(SELECT FROM crest_private.customer_fund_lot_origin(l) typed WHERE typed.event_id=source.id
  AND typed.first_cent=partition.first_cent AND typed.last_cent=partition.last_cent) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 IF coalesce(crest_private.opening_fund_refund_remaining(l),-1)<requested_last_cent::numeric-requested_first_cent::numeric+1 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_REFUND_CEILING_EXCEEDED';END IF;
 IF actual_on<source.effective_on OR actual_on>(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_DATE_REQUIRED';
 END IF;
 IF requested_first_cent<partition.first_cent OR requested_last_cent>partition.last_cent OR EXISTS(
  SELECT FROM crest.fund_lot_range_consumptions taken WHERE taken.business_id=requested_business AND taken.fund_lot_id=l.id
   AND numrange(taken.first_cent::numeric,taken.last_cent::numeric,'[]') &&
    numrange(requested_first_cent::numeric,requested_last_cent::numeric,'[]'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_RANGE_UNAVAILABLE';END IF;
 IF EXISTS(SELECT FROM crest.excess_receipt_returns x WHERE x.business_id=requested_business AND x.id=requested_return) THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='EXCESS_RETURN_ALREADY_RECORDED';
 END IF;
 SELECT * INTO v FROM crest.money_channel_versions candidate WHERE candidate.business_id=requested_business
  AND candidate.id=crest_private.direct_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF NOT FOUND OR v.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF EXISTS(SELECT FROM crest.external_money_evidence ev WHERE ev.business_id=requested_business
  AND ev.provider_namespace=v.provider_namespace AND ev.external_account_id=v.account_id
  AND ev.id_namespace=external_identity->>'namespace' AND ev.external_id=external_identity->>'id')
 THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='EXCESS_RETURN_EXTERNAL_ID_ALREADY_RECORDED';END IF;
 cents:=requested_last_cent-requested_first_cent+1;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
  normalization_rule,confirmed_on,signed_cents,currency)
 VALUES(requested_business,v.provider_namespace,v.account_id,external_identity->>'namespace',external_identity->>'id',
  external_identity->>'rawReference','exact_case_v1',actual_on,-cents,'USD') RETURNING id INTO evidence_id;
 INSERT INTO crest.excess_receipt_returns(id,business_id,receipt_event_id,fund_lot_id,first_cent,last_cent,channel_version_id,account_id,
  evidence_id,actual_on,confirmation,reason,operation_id,created_by)
 VALUES(requested_return,requested_business,source.id,l.id,requested_first_cent,requested_last_cent,v.id,v.account_id,evidence_id,
  actual_on,confirmation,review_reason,requested_operation,expected_actor) RETURNING * INTO s;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,excess_return_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,s.id,period.period_id,period.generation,actual_on,auth->>'timezone','P09',1) RETURNING * INTO e;
 INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
 VALUES(requested_business,e.id,v.account_id,evidence_id,-cents) RETURNING * INTO m;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,e.id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,excess_return_id,fund_lot_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,s.id,l.id,l.account_id,l.mapping_id,'excess_return_funds',cents,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,excess_return_id,account_id,money_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,s.id,v.account_id,m.id,'excess_return_money',0,cents);
 receipt:=crest_private.fictional_excess_return_receipt(s,source,l,e,m,v);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'excess_receipt_returns',s.id,1,'record_return',review_reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=2,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_opening_excess_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_opening_excess_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb,bigint) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270311180000_opening_funds_return.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270312180000_opening_funds_return_options.sql
-- HELD explicit original-opening-deposit refund review; amounts are not an authorization.
-- Available ranges and remaining documented refund ceiling are distinct limits.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_opening_excess_return_options(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,
 expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_customer uuid,actual_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE auth jsonb; zone text; lots jsonb; channels jsonb; open_period boolean;
BEGIN
 IF requested_customer IS NULL OR actual_on IS NULL OR actual_on NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='EXCESS_RETURN_INPUT_REQUIRED';
 END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';
 IF actual_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_DATE_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);

 SELECT coalesce(jsonb_agg(jsonb_build_object('fundLotId',available.id,'openingCutoverId',available.opening_cutover_id,'openingItemId',available.opening_item_id,'reference',available.original_reference,
  'refundableRemainingCents',available.refundable_remaining::text,'openedOn',to_char(available.received_on,'YYYY-MM-DD'),'availableRanges',available.ranges)
  ORDER BY available.received_on,available.id),'[]'::jsonb) INTO lots
 FROM (
  SELECT lot.id,lot.opening_cutover_id,lot.opening_item_id,original.external_id AS original_reference,capacity.refundable_remaining,source.effective_on AS received_on,gaps.ranges
  FROM crest.customer_fund_lots lot
  JOIN crest.funding_origins funding ON funding.business_id=lot.business_id AND funding.id=lot.origin_id
  JOIN crest.opening_funds_origins original ON original.business_id=funding.business_id AND original.id=funding.opening_root_id
  JOIN LATERAL crest_private.customer_fund_lot_origin(lot) origin_source ON true
  JOIN crest.financial_events source ON source.business_id=lot.business_id AND source.id=origin_source.event_id
  CROSS JOIN LATERAL (SELECT crest_private.opening_fund_refund_remaining(lot) AS refundable_remaining) capacity
  JOIN crest.funding_partitions partition ON partition.business_id=lot.business_id AND partition.id=lot.parent_partition_id
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(jsonb_build_object('firstCent',gap.first_cent::text,'lastCent',gap.last_cent::text)
    ORDER BY gap.first_cent),'[]'::jsonb) AS ranges
   FROM (
    SELECT spans.previous_end+1 AS first_cent,spans.next_start-1 AS last_cent
    FROM (
     SELECT lag(boundary.last_cent,1,partition.first_cent::numeric-1) OVER(ORDER BY boundary.first_cent) AS previous_end,
      boundary.first_cent AS next_start
     FROM (
      SELECT used.first_cent::numeric,used.last_cent::numeric
      FROM crest.fund_lot_range_consumptions used WHERE used.business_id=lot.business_id AND used.fund_lot_id=lot.id
      UNION ALL SELECT partition.last_cent::numeric+1,NULL::numeric
     ) boundary
    ) spans WHERE spans.previous_end+1<spans.next_start ORDER BY spans.previous_end LIMIT 181
   ) gap
  ) gaps
  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer AND lot.unapplication_id IS NULL
   AND source.template='P27' AND source.opening_cutover_id=lot.opening_cutover_id AND capacity.refundable_remaining>0 AND source.effective_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY source.effective_on,lot.id LIMIT 181
 ) available;

 SELECT coalesce(jsonb_agg(jsonb_build_object('channelId',v.channel_id,'version',v.version::text,
  'label',v.label,'kind',v.kind) ORDER BY v.label,v.id),'[]'::jsonb) INTO channels
 FROM (
  SELECT c.* FROM crest.money_channel_versions c WHERE c.business_id=requested_business
   AND c.id=crest_private.direct_receipt_channel(requested_business,c.channel_id,actual_on,zone)
  ORDER BY c.label,c.id LIMIT 181
 ) v;
 IF jsonb_array_length(lots)>180 OR jsonb_array_length(channels)>180 OR EXISTS(
  SELECT FROM jsonb_array_elements(lots) entry WHERE jsonb_array_length(entry->'availableRanges')>180
 ) THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='EXCESS_RETURN_OPTIONS_LIMIT';
 END IF;
 SELECT EXISTS(SELECT FROM crest.accounting_periods period
  LEFT JOIN LATERAL(SELECT h.state FROM crest.accounting_period_locks h
   WHERE h.business_id=period.business_id AND h.period_id=period.id ORDER BY h.generation DESC LIMIT 1) last_lock ON true
  WHERE period.business_id=requested_business AND period.time_zone=zone
   AND actual_on BETWEEN period.starts_on AND period.through_on AND last_lock.state IS DISTINCT FROM 'locked') INTO open_period;
 RETURN jsonb_build_object('schemaVersion',2,'businessId',requested_business,'customerId',requested_customer,
  'actualOn',to_char(actual_on,'YYYY-MM-DD'),'openPeriod',open_period,'lots',lots,'channels',channels);
END $options$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_excess_return_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_excess_return_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270312180000_opening_funds_return_options.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270313180000_opening_supplier_consumption.sql
-- HELD typed P27 vendor origins in the shared register and P15 settlement.
-- Opening liabilities do not manufacture a new supplier bill, cost or tax.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.supplier_payable_origin(p crest.supplier_payables)
RETURNS TABLE(event_id uuid,effective_on date,incurred_on date,due_on date,vendor text,
 opening_cutover_id uuid,opening_bill_id uuid,reference text,unknown_due_reason text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $origin$
 SELECT f.id,f.effective_on,(p.review->>'incurredOn')::date,(p.review->>'dueOn')::date,
  p.review->>'vendor',NULL::uuid,NULL::uuid,NULL::text,NULL::text
 FROM crest.financial_events f WHERE (f.business_id,f.supplier_payable_id)=(p.business_id,p.id)
  AND f.template='P14' AND p.bill_id IS NOT NULL AND p.opening_cutover_id IS NULL AND p.opening_bill_id IS NULL
 UNION ALL
 SELECT f.id,f.effective_on,(component.basis->'source'->>'incurredOn')::date,
  (component.basis->'source'->>'originalDueOn')::date,component.basis->'source'->>'vendor',
  cutover.id,p.opening_bill_id,component.basis->'source'->>'externalId',component.basis->'source'->>'unknownDueReason'
 FROM crest.opening_cutovers cutover
 JOIN crest.financial_events f ON f.business_id=cutover.business_id AND f.id=cutover.event_id
  AND f.template='P27' AND f.opening_cutover_id=cutover.id
 JOIN crest.opening_posted_components component ON component.business_id=cutover.business_id AND component.cutover_id=cutover.id
  AND component.supplier_payable_id=p.id AND component.source_kind='supplier_payable'
 WHERE cutover.business_id=p.business_id AND cutover.id=p.opening_cutover_id
  AND component.source_item_id=p.opening_bill_id AND p.bill_id IS NULL
  AND component.basis->'source'->>'billId'=p.opening_bill_id::text;
$origin$;
REVOKE ALL ON FUNCTION crest_private.supplier_payable_origin(crest.supplier_payables) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.supplier_payable_origin(crest.supplier_payables)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.settle_fictional_supplier_payable(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,
 requested_operation uuid,requested_settlement uuid,requested_payable uuid,requested_channel uuid,requested_channel_version bigint,
 actual_on date,paid_cents bigint,expected_remaining_cents bigint,reference_namespace text,reference_id text,
 verified_reference text,confirmation text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
 SET row_security=on SET datestyle='ISO, YMD' AS $settle$
DECLARE authority jsonb; digest text; claimed uuid; previous record; p crest.supplier_payables; channel crest.money_channel_versions;
 period record; payable_origin record; remaining bigint; settlement crest.supplier_payable_settlements; evidence_id uuid; group_id uuid; event_id uuid;
 movement_id uuid; journal_id uuid; receipt jsonb;
BEGIN
 IF requested_operation IS NULL OR requested_settlement IS NULL OR requested_payable IS NULL OR requested_channel IS NULL
  OR requested_channel_version IS NULL OR requested_channel_version<1 OR actual_on IS NULL
  OR actual_on NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31' OR paid_cents IS NULL OR paid_cents<=0
  OR expected_remaining_cents IS NULL OR expected_remaining_cents<paid_cents
  OR reference_namespace IS NULL OR reference_namespace!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
  OR reference_id IS NULL OR char_length(reference_id) NOT BETWEEN 1 AND 200 OR reference_id<>btrim(reference_id)
  OR reference_id~'[[:cntrl:]]' OR verified_reference IS NULL OR char_length(verified_reference) NOT BETWEEN 1 AND 1000
  OR verified_reference<>btrim(verified_reference) OR verified_reference~'[[:cntrl:]]'
  OR confirmation IS NULL OR char_length(confirmation) NOT BETWEEN 1 AND 1000 OR confirmation<>btrim(confirmation)
  OR confirmation~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_SETTLEMENT_INPUT_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.supplier_bill.settle',1,requested_business,expected_actor,
  expected_epoch,requested_settlement,requested_payable,requested_channel,requested_channel_version,actual_on,paid_cents,
  expected_remaining_cents,reference_namespace,reference_id,verified_reference,confirmation)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.supplier_bill.settle',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.result INTO previous FROM crest_private.operations o
  WHERE (o.business_id,o.operation_id,o.actor_id)=(requested_business,requested_operation,expected_actor)
   AND o.command_type='finance.supplier_bill.settle' AND o.recovery_epoch=expected_epoch AND o.state='committed';
  IF NOT FOUND OR previous.payload_hash IS DISTINCT FROM digest
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',previous.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT * INTO p FROM crest.supplier_payables a WHERE (a.business_id,a.id)=(requested_business,requested_payable);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_PAYABLE_REQUIRED'; END IF;
 SELECT * INTO payable_origin FROM crest_private.supplier_payable_origin(p);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_PAYABLE_REQUIRED'; END IF;
 IF actual_on<payable_origin.effective_on OR actual_on>(clock_timestamp() AT TIME ZONE (authority->>'timezone'))::date
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_ACTUAL_DATE_REQUIRED'; END IF;
 SELECT p.gross_cents-coalesce(sum(s.paid_cents),0) INTO remaining FROM crest.supplier_payable_settlements s
 WHERE (s.business_id,s.payable_id)=(requested_business,requested_payable);
 IF remaining IS DISTINCT FROM expected_remaining_cents OR paid_cents>remaining
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='SUPPLIER_SETTLEMENT_REMAINING_CHANGED'; END IF;
 SELECT v.* INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business
  AND v.id=crest_private.direct_receipt_channel(requested_business,requested_channel,actual_on,authority->>'timezone');
 IF NOT FOUND OR channel.version<>requested_channel_version
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_VERIFIED_CHANNEL_REQUIRED'; END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,authority->>'timezone');
 IF EXISTS(SELECT FROM crest.external_money_evidence e WHERE e.business_id=requested_business
  AND (e.provider_namespace,e.external_account_id,e.id_namespace,e.external_id)=
   (channel.provider_namespace,channel.account_id,reference_namespace,reference_id))
 THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='SUPPLIER_SETTLEMENT_EXTERNAL_ID_ALREADY_RECORDED'; END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
  normalization_rule,confirmed_on,signed_cents,currency)
 VALUES(requested_business,channel.provider_namespace,channel.account_id,reference_namespace,reference_id,verified_reference,
  'exact_case_v1',actual_on,-paid_cents,'USD') RETURNING id INTO evidence_id;
 INSERT INTO crest.supplier_payable_settlements(id,business_id,payable_id,operation_id,created_by,channel_version_id,evidence_id,
  actual_on,paid_cents,remaining_before_cents,confirmation)
 VALUES(requested_settlement,requested_business,requested_payable,requested_operation,expected_actor,channel.id,evidence_id,
  actual_on,paid_cents,remaining,confirmation) RETURNING * INTO settlement;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
  FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,supplier_payable_settlement_id,period_id,period_generation,
  effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_settlement,period.period_id,period.generation,actual_on,authority->>'timezone','P15',1)
 RETURNING id INTO event_id;
 INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
 VALUES(requested_business,event_id,channel.account_id,evidence_id,-paid_cents) RETURNING id INTO movement_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,supplier_payable_settlement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,p.payable_account_id,p.payable_mapping_id,requested_settlement,'supplier_settlement_payable',paid_cents,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,money_movement_id,supplier_payable_settlement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,requested_settlement,'supplier_settlement_money',0,paid_cents);
 receipt:=crest_private.supplier_settlement_receipt(settlement,event_id,movement_id);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'supplier_payable_settlements',requested_settlement,1,
  'post',confirmation,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $settle$;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_supplier_payables(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, through_on date, after_payable uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
 SET "DateStyle" TO 'ISO, YMD'
AS $function$
DECLARE authority jsonb; effective_date date; report jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 effective_date:=coalesce(through_on,(statement_timestamp() AT TIME ZONE (authority->>'timezone'))::date);
 IF effective_date NOT BETWEEN DATE '1900-01-01' AND (statement_timestamp() AT TIME ZONE (authority->>'timezone'))::date
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_PAYABLE_REPORT_DATE_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH settled AS (
  SELECT s.payable_id,sum(s.paid_cents) AS paid
  FROM crest.supplier_payable_settlements s JOIN crest.financial_events f
   ON (f.business_id,f.supplier_payable_settlement_id)=(s.business_id,s.id)
  WHERE s.business_id=requested_business AND f.effective_on<=effective_date GROUP BY s.payable_id
 ), balances AS MATERIALIZED (
  SELECT p.id,p.bill_id,source.vendor,source.incurred_on,source.due_on,source.effective_on AS opened_on,
   source.opening_cutover_id,source.opening_bill_id,source.reference,source.unknown_due_reason,
   p.gross_cents,coalesce(s.paid,0) AS settled,p.gross_cents-coalesce(s.paid,0) AS remaining
  FROM crest.supplier_payables p JOIN LATERAL crest_private.supplier_payable_origin(p) source ON true
  LEFT JOIN settled s ON s.payable_id=p.id
  WHERE p.business_id=requested_business AND source.effective_on<=effective_date
 ), control AS (
  SELECT coalesce(sum(l.credit_cents-l.debit_cents),0) AS book_balance
  FROM crest.journal_lines l JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events f ON (f.business_id,f.id)=(j.business_id,j.event_id)
  WHERE l.business_id=requested_business AND a.control_kind='payable' AND f.effective_on<=effective_date
 ), total AS (
  SELECT coalesce(sum(remaining),0) AS outstanding,count(*) FILTER(WHERE remaining>0) AS open_count,count(*) AS row_count,
   coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.id),'[]'::jsonb) AS snapshot FROM balances b
 ), page AS (
  SELECT * FROM balances WHERE after_payable IS NULL OR id>after_payable ORDER BY id LIMIT 51
 )
 SELECT jsonb_build_object('schemaVersion',CASE WHEN EXISTS(SELECT FROM balances WHERE opening_cutover_id IS NOT NULL) THEN 2 ELSE 1 END,'scope','recorded_supplier_payables','businessId',requested_business,
  'throughOn',effective_date,'openCount',total.open_count,'rowCount',total.row_count,'outstandingCents',total.outstanding::text,
  'ledgerPayableCents',control.book_balance::text,'ledgerAgrees',control.book_balance=total.outstanding,
  'sourceSha256',encode(sha256(convert_to(jsonb_build_array(requested_business,effective_date,control.book_balance,total.snapshot)::text,'UTF8')),'hex'),
  'hasMore',(SELECT count(*)>50 FROM page),'rows',(SELECT coalesce(jsonb_agg(jsonb_build_object('payableId',p.id,'billId',p.bill_id,
   'vendor',p.vendor,'incurredOn',p.incurred_on,'dueOn',p.due_on,
   'overdueDays',CASE WHEN p.remaining>0 AND p.due_on IS NULL THEN NULL WHEN p.remaining>0 THEN greatest(effective_date-p.due_on,0) ELSE 0 END,
   'grossCents',p.gross_cents::text,'paidCents',p.settled::text,'remainingCents',p.remaining::text)
   || CASE WHEN p.opening_cutover_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('opening',jsonb_build_object(
    'cutoverId',p.opening_cutover_id,'billId',p.opening_bill_id,'reference',p.reference,'openedOn',p.opened_on,
    'unknownDueReason',p.unknown_due_reason)) END ORDER BY p.id),'[]'::jsonb)
   FROM (SELECT * FROM page ORDER BY id LIMIT 50) p)) INTO report
 FROM control CROSS JOIN total;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN report;
END $function$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_supplier_payable_settlement(requested_business uuid,requested_event uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events; s crest.supplier_payable_settlements; p crest.supplier_payables;
 g crest.atomic_finance_groups; m crest.money_movements; evidence crest.external_money_evidence;
 channel crest.money_channel_versions; payable_origin record; source_group crest.atomic_finance_groups; journal_id uuid; expected jsonb; previous_total numeric;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events f WHERE (f.business_id,f.id)=(requested_business,requested_event);
 SELECT * INTO STRICT s FROM crest.supplier_payable_settlements a
  WHERE (a.business_id,a.id)=(requested_business,e.supplier_payable_settlement_id);
 SELECT * INTO STRICT p FROM crest.supplier_payables a WHERE (a.business_id,a.id)=(requested_business,s.payable_id);
 SELECT * INTO STRICT payable_origin FROM crest_private.supplier_payable_origin(p);
 SELECT origin_group.* INTO STRICT source_group FROM crest.atomic_finance_groups origin_group
 JOIN crest.financial_events origin_event ON origin_event.business_id=origin_group.business_id AND origin_event.group_id=origin_group.id
 WHERE origin_event.business_id=requested_business AND origin_event.id=payable_origin.event_id;
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups a WHERE (a.business_id,a.id)=(requested_business,e.group_id);
 SELECT * INTO STRICT m FROM crest.money_movements a WHERE (a.business_id,a.event_id)=(requested_business,requested_event);
 SELECT * INTO STRICT evidence FROM crest.external_money_evidence a WHERE (a.business_id,a.id)=(requested_business,s.evidence_id);
 SELECT * INTO STRICT channel FROM crest.money_channel_versions a WHERE (a.business_id,a.id)=(requested_business,s.channel_version_id);
 SELECT j.id INTO STRICT journal_id FROM crest.journal_entries j WHERE (j.business_id,j.event_id,j.entry_sequence)=(requested_business,requested_event,1);
 SELECT coalesce(sum(earlier.paid_cents),0) INTO previous_total
 FROM crest.supplier_payable_settlements earlier JOIN crest.financial_events f
  ON (f.business_id,f.supplier_payable_settlement_id)=(earlier.business_id,earlier.id)
 JOIN crest.atomic_finance_groups prior ON (prior.business_id,prior.id)=(f.business_id,f.group_id)
 WHERE (earlier.business_id,earlier.payable_id)=(s.business_id,s.payable_id) AND prior.commit_sequence<g.commit_sequence;
 IF e.template<>'P15' OR e.template_version<>1 OR e.event_sequence<>1 OR e.effective_on<>s.actual_on
  OR s.actual_on<payable_origin.effective_on OR g.commit_sequence<=source_group.commit_sequence OR (g.operation_id,g.created_by) IS DISTINCT FROM (s.operation_id,s.created_by)
  OR p.gross_cents-previous_total<>s.remaining_before_cents OR s.paid_cents>s.remaining_before_cents
  OR (m.account_id,m.evidence_id,m.signed_cents) IS DISTINCT FROM (channel.account_id,s.evidence_id,-s.paid_cents)
  OR (evidence.provider_namespace,evidence.external_account_id,evidence.confirmed_on,evidence.signed_cents,evidence.currency)
   IS DISTINCT FROM (channel.provider_namespace,channel.account_id,s.actual_on,-s.paid_cents,'USD')
  OR (SELECT count(*) FROM crest.financial_events f WHERE (f.business_id,f.group_id)=(g.business_id,g.id))<>1
  OR (SELECT count(*) FROM crest.journal_entries j WHERE (j.business_id,j.event_id)=(e.business_id,e.id))<>1
  OR (SELECT count(*) FROM crest.journal_lines l WHERE (l.business_id,l.entry_id)=(s.business_id,journal_id))<>2
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE (l.business_id,l.entry_id,l.supplier_payable_settlement_id)=(s.business_id,journal_id,s.id)
    AND (l.purpose,l.account_id,l.fixed_mapping_id,l.debit_cents,l.credit_cents)=
     ('supplier_settlement_payable',p.payable_account_id,p.payable_mapping_id,s.paid_cents,0))
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE (l.business_id,l.entry_id,l.supplier_payable_settlement_id)=(s.business_id,journal_id,s.id)
    AND (l.purpose,l.account_id,l.money_movement_id,l.debit_cents,l.credit_cents)=
     ('supplier_settlement_money',m.account_id,m.id,0,s.paid_cents))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_LEDGER_PROOF_REQUIRED'; END IF;
 expected:=crest_private.supplier_settlement_receipt(s,e.id,m.id);
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a
  ON (a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
  WHERE (o.business_id,o.operation_id,o.actor_id)=(s.business_id,s.operation_id,s.created_by)
   AND o.command_type='finance.supplier_bill.settle' AND o.recovery_epoch=g.recovery_epoch AND o.state='committed'
   AND o.result=expected AND a.entity_kind='supplier_payable_settlements' AND a.entity_id=s.id AND a.entity_version=1
   AND a.action='post' AND a.reason=s.confirmation AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_AUDIT_PROOF_REQUIRED'; END IF;
END $verify$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270313180000_opening_supplier_consumption.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270314180000_opening_supplier_settlement_options.sql
-- HELD authoritative account/date review for an opening supplier payment.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_supplier_settlement_options(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_payable uuid,actual_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE authority jsonb; p crest.supplier_payables; source record; channels jsonb; remaining numeric; open_period boolean;
BEGIN
 IF requested_payable IS NULL OR actual_on IS NULL OR actual_on NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_SETTLEMENT_INPUT_REQUIRED'; END IF;
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT * INTO p FROM crest.supplier_payables WHERE business_id=requested_business AND id=requested_payable;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent'); END IF;
 SELECT * INTO source FROM crest_private.supplier_payable_origin(p);
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent'); END IF;
 IF actual_on<source.effective_on OR actual_on>(statement_timestamp() AT TIME ZONE (authority->>'timezone'))::date
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_ACTUAL_DATE_REQUIRED'; END IF;
 SELECT p.gross_cents::numeric-coalesce(sum(s.paid_cents::numeric),0) INTO remaining
 FROM crest.supplier_payable_settlements s WHERE s.business_id=requested_business AND s.payable_id=p.id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('channelId',v.channel_id,'version',v.version::text,'label',v.label,'kind',v.kind)
  ORDER BY v.label,v.id),'[]'::jsonb) INTO channels FROM (
  SELECT candidate.* FROM crest.money_channel_versions candidate WHERE candidate.business_id=requested_business
   AND candidate.id=crest_private.direct_receipt_channel(requested_business,candidate.channel_id,actual_on,authority->>'timezone')
  ORDER BY candidate.label,candidate.id LIMIT 181
 ) v;
 IF jsonb_array_length(channels)>180 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_SETTLEMENT_OPTIONS_LIMIT'; END IF;
 SELECT EXISTS(SELECT FROM crest.accounting_periods period
  LEFT JOIN LATERAL(SELECT h.state FROM crest.accounting_period_locks h WHERE h.business_id=period.business_id AND h.period_id=period.id
   ORDER BY h.generation DESC LIMIT 1) last_lock ON true
  WHERE period.business_id=requested_business AND period.time_zone=authority->>'timezone'
   AND actual_on BETWEEN period.starts_on AND period.through_on AND last_lock.state IS DISTINCT FROM 'locked') INTO open_period;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('state','review','schemaVersion',1,'businessId',requested_business,'payableId',p.id,
  'actualOn',to_char(actual_on,'YYYY-MM-DD'),'remainingCents',remaining::text,'openPeriod',open_period,'channels',channels);
END $options$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_supplier_settlement_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_supplier_settlement_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270314180000_opening_supplier_settlement_options.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270315180000_opening_supplier_control.sql
-- HELD exact per-payable opening/P15 control in the existing report verifier.
-- No aggregate-only acceptance; each source/account/date/amount must tie once.
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_supplier_payables_report(requested_business uuid,through_on date)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 IF EXISTS(
  WITH source AS (
   SELECT p.id AS source_id,p.id AS payable_id,p.payable_account_id AS account_id,
    origin_source.effective_on,p.gross_cents::numeric AS cents
   FROM crest.supplier_payables p JOIN LATERAL crest_private.supplier_payable_origin(p) origin_source ON true
   WHERE p.business_id=requested_business AND origin_source.effective_on<=through_on
   UNION ALL
   SELECT s.id,s.payable_id,p.payable_account_id,s.actual_on,-s.paid_cents::numeric
   FROM crest.supplier_payable_settlements s
   JOIN crest.supplier_payables p ON (p.business_id,p.id)=(s.business_id,s.payable_id)
   WHERE s.business_id=requested_business AND s.actual_on<=through_on
  ), ledger AS (
   SELECT coalesce(e.supplier_payable_id,e.supplier_payable_settlement_id,l.supplier_payable_id) AS source_id,
    coalesce(e.supplier_payable_id,s.payable_id,l.supplier_payable_id) AS payable_id,l.account_id,e.effective_on,
    sum(l.credit_cents::numeric-l.debit_cents::numeric) AS cents,count(*) AS line_count
   FROM crest.financial_events e JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
   JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
   JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
   LEFT JOIN crest.supplier_payable_settlements s ON (s.business_id,s.id)=(e.business_id,e.supplier_payable_settlement_id)
   WHERE e.business_id=requested_business AND e.effective_on<=through_on AND a.control_kind='payable'
   GROUP BY 1,2,3,4
  ), remaining AS (
   SELECT payable_id,sum(cents) AS cents FROM source GROUP BY payable_id
  )
  SELECT FROM source s FULL JOIN ledger l
   ON (l.source_id,l.payable_id,l.account_id,l.effective_on,l.cents)=(s.source_id,s.payable_id,s.account_id,s.effective_on,s.cents)
  WHERE s.source_id IS NULL OR l.source_id IS NULL OR l.line_count<>1
  UNION ALL
  SELECT FROM remaining WHERE cents<0
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_SUPPLIER_PAYABLE_CONTROL_FAILED'; END IF;
END $verify$;
RESET ROLE;

RESET ROLE;
-- END REVIEWED planning/proposals/20270315180000_opening_supplier_control.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270316180000_opening_report_context.sql
-- HELD opening-aware report kernel. Legacy report versions retain their
-- existing template admission; no old result is relabeled as opening-complete.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_opening_posting_history(business uuid,cutover uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE saved crest.opening_cutovers; approved crest.opening_journal_approvals; event crest.financial_events;
 journal crest.journal_entries; operation record; audit record; expected jsonb; actual jsonb; row crest.opening_posted_components;
 ar record; lot record; payable record; root jsonb; funding crest.funding_origins; expected_customer uuid;
 quantity numeric; n bigint; root_items bigint; period crest.accounting_periods;
BEGIN
 SELECT * INTO saved FROM crest.opening_cutovers c WHERE c.business_id=business AND c.id=cutover;
 IF saved.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_SOURCE_REQUIRED'; END IF;
 SELECT * INTO approved FROM crest.opening_journal_approvals a WHERE a.business_id=business AND a.id=saved.approval_id;
 SELECT * INTO event FROM crest.financial_events e WHERE e.business_id=business AND e.id=saved.event_id;
 SELECT * INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=event.period_id;
 IF approved.id IS NULL OR event.id IS NULL OR period.id IS NULL
  OR(approved.cutover_id,approved.recovery_epoch) IS DISTINCT FROM(saved.id,saved.recovery_epoch)
  OR(saved.cutover_on::text,saved.cutover_at,saved.time_zone) IS DISTINCT FROM
   (approved.source_material->'basis'->>'cutoverOn',(approved.source_material->'basis'->>'cutoverAt')::timestamptz,approved.source_material->'basis'->>'timeZone')
  OR(event.opening_cutover_id,event.group_id,event.event_sequence,event.template,event.template_version,event.effective_on,event.time_zone)
   IS DISTINCT FROM(saved.id,saved.group_id,1,'P27',1,saved.cutover_on,saved.time_zone)
  OR period.starts_on<>saved.cutover_on OR NOT period.opening_boundary OR period.time_zone<>saved.time_zone
  OR event.effective_on>period.through_on OR NOT(event.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks l
   WHERE l.business_id=business AND l.period_id=period.id AND l.generation=event.period_generation AND l.state='reopened'))
  OR event.period_generation%2<>0 OR event.posted_at<saved.cutover_at OR event.posted_at<saved.posted_at
  OR EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=business AND e.effective_on<saved.cutover_on)
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.id=saved.group_id
   AND(g.operation_id,g.created_by,g.recovery_epoch)=(saved.operation_id,saved.posted_by,saved.recovery_epoch))
  OR(SELECT count(*) FROM crest.financial_events e WHERE e.business_id=business AND e.group_id=saved.group_id)<>1 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_EVENT_REQUIRED'; END IF;
 SELECT o.id,o.actor_id,o.created_by,o.command_type,o.state,o.recovery_epoch,o.result_schema_version,o.result INTO operation
  FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=saved.operation_id;
 SELECT a.id,a.actor_id,a.created_by,a.operation_id,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.delta,a.origin INTO audit
  FROM crest_private.audit_events a WHERE a.business_id=business AND a.id=saved.audit_event_id;
 IF operation.id IS NULL OR audit.id IS NULL OR(operation.actor_id,operation.created_by,operation.command_type,operation.state,operation.recovery_epoch,operation.result_schema_version)
   IS DISTINCT FROM(saved.posted_by,saved.posted_by,'finance.opening.post','committed',saved.recovery_epoch,1)
  OR operation.result IS DISTINCT FROM crest_private.opening_cutover_receipt(saved)
  OR(audit.actor_id,audit.created_by,audit.operation_id,audit.entity_kind,audit.entity_id,audit.entity_version,audit.action,audit.origin)
   IS DISTINCT FROM(saved.posted_by,saved.posted_by,saved.operation_id,'opening_cutovers',saved.id,1::bigint,'post','manual')
  OR audit.reason IS NULL OR audit.delta IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',crest_private.opening_cutover_receipt(saved)) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_AUDIT_REQUIRED'; END IF;
 expected:=crest_private.opening_posting_components(jsonb_build_object('profile','crest.opening-source-closure.v1',
  'fullSourceClosureVerified',true,'material',approved.source_material),approved.plan);
 SELECT coalesce(jsonb_agg(c.basis ORDER BY c.plan_sequence,c.component_sequence),'[]') INTO actual
  FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover;
 IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_COMPONENTS_REQUIRED'; END IF;
 n:=jsonb_array_length(expected);
 SELECT * INTO journal FROM crest.journal_entries j WHERE j.business_id=business AND j.event_id=event.id AND j.entry_sequence=1;
 IF(n=0 AND(event.zero_effect_reason IS DISTINCT FROM 'verified_zero_opening' OR journal.id IS NOT NULL))
  OR(n>0 AND(event.zero_effect_reason IS NOT NULL OR journal.id IS NULL))
  OR(SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=business AND j.event_id=event.id)<>(CASE WHEN n=0 THEN 0 ELSE 1 END)
  OR(SELECT count(*) FROM crest.journal_lines l WHERE l.business_id=business AND l.entry_id=journal.id)<>n
  OR EXISTS(SELECT FROM crest.opening_posted_components c LEFT JOIN crest.journal_lines l
   ON l.business_id=c.business_id AND l.opening_component_id=c.id
   WHERE c.business_id=business AND c.cutover_id=cutover AND(l.id IS NULL OR
    (l.entry_id,l.account_id,l.fixed_mapping_id,l.receivable_id,l.fund_lot_id,l.supplier_payable_id,l.debit_cents,l.credit_cents,l.purpose)
    IS DISTINCT FROM(journal.id,c.account_id,c.fixed_mapping_id,c.receivable_id,c.fund_lot_id,c.supplier_payable_id,c.debit_cents,c.credit_cents,'opening_'||c.source_kind))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_JOURNAL_REQUIRED'; END IF;
 FOR row IN SELECT * FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover LOOP
  IF row.source_kind IN('receivable','customer_funds','supplier_payable','opening_equity') THEN
   IF row.fixed_mapping_id IS NULL OR NOT EXISTS(SELECT FROM jsonb_array_elements(approved.source_material->'context'->'mappings') m
    WHERE m->>'id'=row.fixed_mapping_id::text AND m->>'accountId'=row.account_id::text
     AND m->>'purpose'=CASE row.source_kind WHEN 'receivable' THEN 'ar' WHEN 'supplier_payable' THEN 'payable' ELSE row.source_kind END) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_MAPPING_REQUIRED'; END IF;
  ELSIF row.fixed_mapping_id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_MAPPING_REQUIRED'; END IF;
  IF row.source_kind='receivable' THEN
   SELECT r.*,o.cutover_id,o.component_id,o.customer_id AS origin_customer,o.charge_evidence_sha256,o.legacy_reference INTO ar
    FROM crest.receivable_items r JOIN crest.opening_receivable_origins o ON o.business_id=r.business_id AND o.id=r.opening_origin_id
    WHERE r.business_id=business AND r.id=row.receivable_id;
   IF ar.id IS NULL OR ar.invoice_id IS NOT NULL
    OR(ar.cutover_id,ar.component_id,ar.customer_id,ar.origin_customer,ar.account_id,ar.original_cents,ar.due_on,ar.charge_evidence_sha256,ar.legacy_reference)
    IS DISTINCT FROM(cutover,row.id,row.customer_id,row.customer_id,row.account_id,(row.basis->'source'->>'remainingCents')::bigint,
     (row.basis->'source'->>'originalDueOn')::date,row.basis->'source'->'chargeEvidence'->>'sha256',row.basis->'source'->>'legacyReference') THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_RECEIVABLE_REQUIRED'; END IF;
  ELSIF row.source_kind='customer_funds' THEN
   SELECT l.*,o.opening_root_id,o.opening_cutover_id AS root_cutover,o.payment_id,p.origin_id AS partition_origin,
    p.first_cent,p.last_cent INTO lot FROM crest.customer_fund_lots l
    JOIN crest.funding_origins o ON o.business_id=l.business_id AND o.id=l.origin_id
    JOIN crest.funding_partitions p ON p.business_id=l.business_id AND p.id=l.parent_partition_id
    WHERE l.business_id=business AND l.id=row.fund_lot_id;
   IF lot.id IS NULL OR lot.payment_id IS NOT NULL
    OR(lot.opening_cutover_id,lot.root_cutover,lot.opening_root_id,lot.opening_item_id,lot.customer_id,lot.account_id,lot.mapping_id,
     lot.original_cents,lot.opening_refundable_cents,lot.opening_refund_evidence,lot.partition_origin,lot.last_cent-lot.first_cent+1)
    IS DISTINCT FROM(cutover,cutover,(row.basis->'source'->'root'->>'rootId')::uuid,row.source_item_id,row.customer_id,row.account_id,row.fixed_mapping_id,
     (row.basis->'source'->'item'->>'heldCents')::bigint,(row.basis->'source'->'item'->>'refundableCeilingCents')::bigint,
     row.basis->'source'->'item'->'refundEvidence',lot.origin_id,(row.basis->'source'->'item'->>'heldCents')::bigint) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_FUNDS_REQUIRED'; END IF;
  ELSIF row.source_kind='supplier_payable' THEN
   SELECT * INTO payable FROM crest.supplier_payables p WHERE p.business_id=business AND p.id=row.supplier_payable_id;
   IF payable.id IS NULL OR num_nonnulls(payable.bill_id,payable.bill_revision,payable.original_id)<>0
    OR(payable.opening_cutover_id,payable.opening_bill_id,payable.payable_account_id,payable.payable_mapping_id,payable.gross_cents,payable.operation_id,payable.created_by)
    IS DISTINCT FROM(cutover,row.source_item_id,row.account_id,row.fixed_mapping_id,(row.basis->'source'->>'remainingCents')::bigint,saved.operation_id,saved.posted_by)
    OR payable.review IS DISTINCT FROM jsonb_build_object('profile','crest.opening-payable-reference.v1','cutoverId',cutover,'billId',row.source_item_id)
    OR cardinality(payable.duplicate_payable_ids)<>0 OR payable.distinct_reason IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_PAYABLE_REQUIRED'; END IF;
  END IF;
 END LOOP;
 -- Reject orphan shared rows and preserve the exact retained root inventory.
 IF(SELECT count(*) FROM crest.opening_receivable_origins o WHERE o.business_id=business AND o.cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='receivable')
  OR(SELECT count(*) FROM crest.customer_fund_lots l WHERE l.business_id=business AND l.opening_cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='customer_funds')
  OR(SELECT count(*) FROM crest.supplier_payables p WHERE p.business_id=business AND p.opening_cutover_id=cutover)
   <>(SELECT count(*) FROM crest.opening_posted_components c WHERE c.business_id=business AND c.cutover_id=cutover AND c.source_kind='supplier_payable')
  OR(SELECT count(*) FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_cutover_id=cutover)
   <>coalesce(jsonb_array_length(approved.source_material->'context'->'customerFunds'->'evidence'->'roots'),0) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_ORIGIN_INVENTORY_REQUIRED'; END IF;
 FOR root IN SELECT value FROM jsonb_array_elements(approved.source_material->'context'->'customerFunds'->'evidence'->'roots') LOOP
  SELECT * INTO funding FROM crest.funding_origins o WHERE o.business_id=business AND o.opening_root_id=(root->>'rootId')::uuid AND o.opening_cutover_id=cutover;
  SELECT CASE WHEN count(DISTINCT i->>'customerId')=1 THEN min(i->>'customerId')::uuid END INTO expected_customer FROM jsonb_array_elements(root->'items') i;
  IF funding.id IS NULL OR(funding.cents,funding.currency,funding.customer_id) IS DISTINCT FROM((root->>'heldCents')::bigint,'USD',expected_customer)
   OR(SELECT count(*) FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=funding.id)<>jsonb_array_length(root->'items')
   OR EXISTS(SELECT FROM(SELECT p.position,p.first_cent,p.last_cent,row_number() OVER(ORDER BY p.position) AS expected_position,
     coalesce(lag(p.last_cent) OVER(ORDER BY p.position),0)+1 AS expected_first FROM crest.funding_partitions p
     WHERE p.business_id=business AND p.origin_id=funding.id) p WHERE p.position<>p.expected_position OR p.first_cent<>p.expected_first)
   OR EXISTS(SELECT FROM crest.funding_partitions p LEFT JOIN crest.customer_fund_lots l
     ON l.business_id=p.business_id AND l.parent_partition_id=p.id AND l.opening_cutover_id=cutover
     WHERE p.business_id=business AND p.origin_id=funding.id
      AND(l.id IS NULL OR l.opening_item_id::text IS DISTINCT FROM root->'items'->(p.position-1)->>'itemId'))
   OR(SELECT max(p.last_cent) FROM crest.funding_partitions p WHERE p.business_id=business AND p.origin_id=funding.id) IS DISTINCT FROM funding.cents THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_POSTING_ROOT_COVERAGE_REQUIRED'; END IF;
 END LOOP;
END $verify$;

REVOKE ALL ON FUNCTION crest_private.verify_opening_posting_history(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_opening_report_sources(requested_business uuid,through_on date)
RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
DECLARE cutover uuid;
BEGIN
 IF requested_business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_REPORT_BUSINESS_REQUIRED'; END IF;
 FOR cutover IN SELECT c.id FROM crest.opening_cutovers c WHERE c.business_id=requested_business AND c.cutover_on<=through_on LOOP
  PERFORM crest_private.verify_opening_posting_history(requested_business,cutover);
 END LOOP;
END $sources$;
REVOKE ALL ON FUNCTION crest_private.verify_opening_report_sources(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_opening_report_sources(uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.fictional_opening_report_context(requested_business uuid, through_on date, zone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE event_count bigint; coverage_start date;
BEGIN
 IF through_on<DATE '1900-01-01' OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM crest_private.verify_opening_report_sources(requested_business,through_on);
 SELECT count(*),min(e.effective_on) INTO event_count,coverage_start FROM crest.financial_events e
 WHERE e.business_id=requested_business AND e.effective_on<=through_on;
 IF EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=requested_business AND e.effective_on<=through_on
  AND (NOT (
   (e.template_version IN(1,2,3) AND e.template IN('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12'))
   OR (true AND e.template_version=1 AND e.template IN('P14','P15','P27'))))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TEMPLATE_REVIEW_REQUIRED';
 END IF;
 IF EXISTS(
  SELECT FROM crest.financial_events e LEFT JOIN crest.journal_entries j
   ON j.business_id=e.business_id AND j.event_id=e.id
  LEFT JOIN LATERAL(SELECT count(*) AS n,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
   FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=j.id) amounts ON true
  WHERE e.business_id=requested_business AND e.effective_on<=through_on
   AND ((e.zero_effect_reason IS NULL AND (j.id IS NULL OR amounts.n<2 OR amounts.debit IS DISTINCT FROM amounts.credit))
    OR (e.zero_effect_reason IS NOT NULL AND j.id IS NOT NULL))
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_LEDGER_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT r.id,r.account_id,r.original_cents::numeric+coalesce((
    SELECT sum(d.signed_cents) FROM crest_private.receivable_posted_deltas(r.business_id,r.id) d WHERE d.effective_on<=through_on
   ),0) AS outstanding
   FROM crest.receivable_items r JOIN LATERAL crest_private.receivable_origin(r) issue ON true
   WHERE r.business_id=requested_business AND issue.effective_on<=through_on
  ), ledger AS (
   SELECT l.receivable_id,l.account_id,sum(l.debit_cents::numeric-l.credit_cents::numeric) AS balance
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.receivable_id IS NOT NULL AND e.effective_on<=through_on
   GROUP BY l.receivable_id,l.account_id
  )
  SELECT FROM booked b FULL JOIN ledger l ON l.receivable_id=b.id AND l.account_id=b.account_id
  WHERE b.id IS NULL OR l.receivable_id IS NULL OR b.outstanding<0 OR b.outstanding IS DISTINCT FROM l.balance
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_RECEIVABLE_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH source AS (
   SELECT m.id,m.event_id,m.account_id,m.signed_cents FROM crest.money_movements m
   JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on
  ), ledger AS (
   SELECT l.money_movement_id,j.event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS net
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.money_movement_id IS NOT NULL AND e.effective_on<=through_on
  )
  SELECT FROM source s FULL JOIN ledger l ON l.money_movement_id=s.id AND l.event_id=s.event_id AND l.account_id=s.account_id
  WHERE s.id IS NULL OR l.money_movement_id IS NULL OR s.signed_cents IS DISTINCT FROM l.net
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 -- A no-movement correction adjusts the recorded account. It must match the
 -- retained source and ties independently of the verified external-movement rows.
 IF EXISTS(
  WITH corrections AS (
   SELECT e.id AS event_id,s.money_account_id AS account_id,-s.cents::numeric AS cents
   FROM crest.collection_failures s
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(s.business_id,s.id)
   WHERE s.business_id=requested_business AND s.kind='recording_error' AND e.effective_on<=through_on
  ), ledger AS (
   SELECT e.id AS event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE l.business_id=requested_business AND l.purpose='collection_failure_money'
    AND l.money_movement_id IS NULL AND e.effective_on<=through_on
  )
  SELECT FROM corrections c FULL JOIN ledger l ON (l.event_id,l.account_id)=(c.event_id,c.account_id)
  WHERE c.event_id IS NULL OR l.event_id IS NULL OR c.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH ordinary_lots AS (
   SELECT l.id,l.account_id,l.original_cents::numeric-coalesce((
    SELECT sum(a.last_cent::numeric-a.first_cent+1) FROM crest.fund_lot_range_consumptions a
    JOIN crest.financial_events applied ON applied.business_id=a.business_id
     AND ((a.fund_application_id IS NOT NULL AND applied.fund_application_id=a.fund_application_id)
      OR (a.tip_realization_id IS NOT NULL AND applied.tip_realization_id=a.tip_realization_id)
      OR (a.service_refund_id IS NOT NULL AND applied.service_refund_id=a.service_refund_id)
      OR (a.excess_return_id IS NOT NULL AND applied.excess_return_id=a.excess_return_id)
      OR (a.collection_failure_component_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.collection_failure_components c
       WHERE (c.business_id,c.id,c.collection_failure_id)=(a.business_id,a.collection_failure_component_id,applied.collection_failure_id))))
    WHERE a.business_id=l.business_id AND a.fund_lot_id=l.id AND applied.effective_on<=through_on
   ),0) AS available FROM crest.customer_fund_lots l
   JOIN crest.financial_events e ON e.business_id=l.business_id AND (e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id OR e.id=l.receipt_tip_event_id OR e.id=l.collection_failure_recredit_event_id OR (e.template='P27' AND e.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR EXISTS(SELECT FROM crest.collection_failure_settlement_components cc
    WHERE (cc.business_id,cc.id,cc.settlement_id)=(l.business_id,l.collection_failure_settlement_component_id,e.collection_failure_settlement_id)))
   WHERE l.business_id=requested_business AND e.effective_on<=through_on
  ), refund_due AS (
   SELECT q.fund_lot_id,q.account_id,sum(q.remaining_cents) AS cents
   FROM crest_private.fictional_refund_due_amounts(requested_business,through_on) q
   GROUP BY q.fund_lot_id,q.account_id
  ), journal AS (
   SELECT l.fund_lot_id,l.account_id,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NULL),0) AS ordinary,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NOT NULL),0) AS refund_due
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND e.effective_on<=through_on AND l.fund_lot_id IS NOT NULL
   GROUP BY l.fund_lot_id,l.account_id
  )
  SELECT FROM ordinary_lots a FULL JOIN journal j ON (j.fund_lot_id,j.account_id)=(a.id,a.account_id)
  FULL JOIN refund_due d ON (d.fund_lot_id,d.account_id)=
   (coalesce(a.id,j.fund_lot_id),coalesce(a.account_id,j.account_id))
  WHERE a.id IS NULL OR a.available<0 OR a.available IS DISTINCT FROM coalesce(j.ordinary,0)
   OR coalesce(d.cents,0)<0 OR coalesce(d.cents,0) IS DISTINCT FROM coalesce(j.refund_due,0)
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CUSTOMER_FUNDS_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents
   FROM crest.opening_posted_components component JOIN crest.opening_cutovers cutover
    ON cutover.business_id=component.business_id AND cutover.id=component.cutover_id
   WHERE component.business_id=requested_business AND component.source_kind='tax_liability' AND cutover.cutover_on<=through_on
   GROUP BY component.account_id
   UNION ALL
   SELECT m.account_id,sum(m.cents::numeric) AS cents
   FROM crest.invoice_tax_payable_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on GROUP BY m.account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN crest.financial_events e ON e.business_id=t.business_id AND e.tip_realization_id=t.id
   WHERE t.business_id=requested_business AND t.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(r.tax_cents::numeric)
   FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.tip_return_id)=(r.business_id,r.id) AND e.template='P10'
   WHERE r.business_id=requested_business AND r.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.collection_failure_components c
   JOIN crest.tip_realizations t ON (t.business_id,t.id)=(c.business_id,c.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(c.business_id,c.collection_failure_id)
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT c.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.invoice_credits c JOIN crest.financial_events e ON e.business_id=c.business_id AND e.invoice_credit_id=c.id
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY c.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN LATERAL crest_private.tip_generation_posting(t) posted ON posted.effective_on<=through_on
   WHERE t.business_id=requested_business AND t.restored_settlement_component_id IS NOT NULL AND t.tax_cents>0 GROUP BY t.tax_account_id
  ), source AS (
   SELECT account_id,sum(cents) AS cents FROM booked GROUP BY account_id
  ), ledger AS (
   SELECT l.account_id,sum(l.credit_cents::numeric-l.debit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   JOIN crest.accounts a ON a.business_id=l.business_id AND a.id=l.account_id
   WHERE l.business_id=requested_business AND a.control_kind='tax_payable' AND e.effective_on<=through_on
   GROUP BY l.account_id
  )
  SELECT FROM source s FULL JOIN ledger l ON l.account_id=s.account_id
  WHERE s.account_id IS NULL OR l.account_id IS NULL OR s.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TAX_CONTROL_FAILED';END IF;
 IF true THEN
  PERFORM crest_private.verify_supplier_payables_report(requested_business,through_on);
 END IF;
 RETURN jsonb_build_object('schemaVersion',12,'businessId',requested_business,'currency','USD','timeZone',zone,
  'throughOn',to_char(through_on,'YYYY-MM-DD'),'observedAt',
  to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'postedEventCount',event_count::text,'coverageStart',to_char(coverage_start,'YYYY-MM-DD'),
  'refundDue',crest_private.fictional_refund_due_body(requested_business,through_on),
  'coverage',jsonb_build_object('complete',false,'openingBalancesIncluded',EXISTS(SELECT FROM crest.opening_cutovers c WHERE c.business_id=requested_business AND c.cutover_on<=through_on),'reconciliationVerified',false,
   'templates',jsonb_build_array('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12')||
    CASE WHEN true THEN jsonb_build_array('P14','P15','P27') ELSE '[]'::jsonb END),
  'controls',jsonb_build_object('ledgerBalanced',true,'receivablesTie',true,'moneyMovementsTie',true,'customerFundsTie',true,'taxPayableTie',true)||
   CASE WHEN true THEN jsonb_build_object('supplierPayablesTie',true,'openingSourcesTie',true) ELSE '{}'::jsonb END);
END $function$;

REVOKE ALL ON FUNCTION crest_private.fictional_opening_report_context(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_opening_report_context(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_trial_balance_v12(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.fictional_opening_report_context(requested_business,selected,zone)||
  crest_private.fictional_trial_balance_body(requested_business,selected) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_trial_balance_v12(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_trial_balance_v12(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270316180000_opening_report_context.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270317180000_opening_receivable_aging.sql
-- HELD opening-aware due-date aging with exact original charge references.
-- Opening rows do not receive invented invoice numbers or issue dates.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_receivable_aging(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, through_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';
 selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 -- Validate all posted controls and derive balances in the same SQL snapshot.
 WITH verified AS MATERIALIZED (
  SELECT crest_private.fictional_opening_report_context(requested_business,selected,zone) AS context
 ), outstanding AS MATERIALIZED (
  SELECT r.id, i.id AS invoice_id, i.invoice_number, i.issued_on, r.due_on,
   r.customer_id,CASE WHEN issue.source_kind='opening' THEN customer.display_name ELSE i.customer_snapshot->>'displayName' END AS customer_name,
   issue.opening_origin_id,issue.cutover_id,issue.legacy_reference,issue.effective_on AS opened_on,
   r.original_cents::numeric+coalesce(d.change_cents,0) AS cents,
   greatest(selected-r.due_on,0) AS overdue
  FROM crest.receivable_items r
  LEFT JOIN crest.invoices i ON (i.business_id,i.id,i.customer_id)=(r.business_id,r.invoice_id,r.customer_id)
  JOIN crest.customers customer ON customer.business_id=r.business_id AND customer.id=r.customer_id
  JOIN LATERAL crest_private.receivable_origin(r) issue ON true
  LEFT JOIN LATERAL (
   SELECT sum(signed_cents) AS change_cents FROM crest_private.receivable_posted_deltas(r.business_id,r.id)
   WHERE effective_on<=selected
  ) d ON true
  WHERE r.business_id=requested_business AND issue.effective_on<=selected
 ), open_items AS MATERIALIZED (
  SELECT * FROM outstanding WHERE cents>0
 ), first_page AS (
  SELECT * FROM open_items ORDER BY due_on,id LIMIT 100
 ), totals AS (
  SELECT count(*)::text AS count,coalesce(sum(cents),0)::text AS total,
   coalesce(sum(cents) FILTER(WHERE overdue=0),0)::text AS current_amount,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 1 AND 30),0)::text AS days_1_30,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 31 AND 60),0)::text AS days_31_60,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 61 AND 90),0)::text AS days_61_90,
   coalesce(sum(cents) FILTER(WHERE overdue>90),0)::text AS days_91_plus
  FROM open_items
 )
 SELECT jsonb_build_object('schemaVersion',CASE WHEN EXISTS(SELECT FROM outstanding WHERE opening_origin_id IS NOT NULL) THEN 2 ELSE 1 END,'businessId',requested_business,'throughOn',v.context->>'throughOn',
   'observedAt',v.context->>'observedAt','timeZone',zone,'currency','USD',
   'scope',CASE WHEN EXISTS(SELECT FROM outstanding WHERE opening_origin_id IS NOT NULL) THEN 'posted-receivables' ELSE 'posted-invoices' END,'itemCount',t.count,'totalCents',t.total,
   'buckets',jsonb_build_object('current',t.current_amount,'days1To30',t.days_1_30,'days31To60',t.days_31_60,
    'days61To90',t.days_61_90,'days91Plus',t.days_91_plus),
   'rows',coalesce((
    SELECT jsonb_agg(jsonb_build_object('receivableId',p.id,'invoiceId',p.invoice_id,'invoiceNumber',p.invoice_number,
     'customerId',p.customer_id,'customerName',p.customer_name,'issuedOn',to_char(p.issued_on,'YYYY-MM-DD'),
     'dueOn',to_char(p.due_on,'YYYY-MM-DD'),'outstandingCents',p.cents::text,'daysOverdue',p.overdue)
     || CASE WHEN p.opening_origin_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('opening',jsonb_build_object(
      'originId',p.opening_origin_id,'cutoverId',p.cutover_id,'reference',p.legacy_reference,'openedOn',to_char(p.opened_on,'YYYY-MM-DD'))) END
     ORDER BY p.due_on,p.id) FROM first_page p
   ),'[]'::jsonb))
 INTO result FROM verified v CROSS JOIN totals t;
 RETURN result;
END $function$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270317180000_opening_receivable_aging.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270318180000_opening_journal_history.sql
-- HELD version17 journal: explicit typed source references and immutable order.
-- Existing wire versions remain unchanged. Cursor pages bind to one full scope.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.fictional_journal_body_v17(
 requested_business uuid,through_on date,requested_account uuid,after_line uuid,page_limit integer,expected_source_sha256 text
) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $journal$
DECLARE body jsonb; found_cursor boolean; source_sha text;
BEGIN
 IF page_limit IS NULL OR page_limit NOT BETWEEN 1 AND 100
  OR (after_line IS NULL) IS DISTINCT FROM (expected_source_sha256 IS NULL)
  OR (expected_source_sha256 IS NOT NULL AND expected_source_sha256!~'^[a-f0-9]{64}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF requested_account IS NOT NULL AND NOT EXISTS(SELECT FROM crest.accounts WHERE business_id=requested_business AND id=requested_account)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_ACCOUNT_REQUIRED'; END IF;
 WITH ledger AS MATERIALIZED (
  SELECT line.id AS line_id,event.id AS event_id,entry.id AS entry_id,event.effective_on,
   CASE WHEN event.template='P27' THEN 0 ELSE 1 END AS opening_order,groups.commit_sequence,event.event_sequence,entry.entry_sequence,
   event.template,line.purpose,line.account_id,account.code,version.name,line.debit_cents,line.credit_cents,
   groups.operation_id,
   jsonb_build_object('kind',CASE WHEN event.refund_transfer_adjustment_id IS NOT NULL THEN 'refund_transfer_adjustment' ELSE CASE event.template
    WHEN 'P01' THEN 'invoice' WHEN 'P02' THEN 'invoice' WHEN 'P03' THEN 'payment'
    WHEN 'P04' THEN 'fund_application' WHEN 'P05' THEN 'unapplication' WHEN 'P06' THEN 'tip_realization'
    WHEN 'P07' THEN 'invoice_credit' WHEN 'P08' THEN 'service_refund' WHEN 'P09' THEN 'excess_return'
    WHEN 'P10' THEN 'tip_return' WHEN 'P11' THEN CASE WHEN event.collection_failure_id IS NOT NULL THEN 'collection_failure'
     WHEN event.collection_failure_recredit_id IS NOT NULL THEN 'collection_failure_recredit' ELSE 'collection_failure_settlement' END
    WHEN 'P12' THEN 'posted_expense' WHEN 'P14' THEN 'supplier_payable' WHEN 'P15' THEN 'supplier_settlement'
    WHEN 'P27' THEN 'opening_cutover' END END,
    'id',coalesce(event.invoice_id,event.payment_id,event.fund_application_id,event.unapplication_id,event.tip_realization_id,
     event.invoice_credit_id,event.service_refund_id,event.excess_return_id,event.tip_return_id,event.refund_transfer_adjustment_id,event.collection_failure_id,
     event.collection_failure_recredit_id,event.collection_failure_settlement_id,event.posted_expense_id,
     event.supplier_payable_id,event.supplier_payable_settlement_id,event.opening_cutover_id))
    ||CASE WHEN event.template='P27' THEN jsonb_build_object('componentId',component.id,'componentKind',component.source_kind,
      'sourceId',component.source_id,'sourceItemId',component.source_item_id,'sourceVersion',component.basis->>'sourceVersion',
      'sourceSha256',component.basis->>'sourceSha256') ELSE '{}'::jsonb END AS source,
   refs.value AS source_references,
   sum(line.debit_cents::numeric-line.credit_cents::numeric) OVER(PARTITION BY line.account_id
    ORDER BY event.effective_on,CASE WHEN event.template='P27' THEN 0 ELSE 1 END,groups.commit_sequence,
     event.event_sequence,entry.entry_sequence,line.id ROWS UNBOUNDED PRECEDING)::text AS running_balance
  FROM crest.journal_lines line
  JOIN crest.journal_entries entry ON entry.business_id=line.business_id AND entry.id=line.entry_id
  JOIN crest.financial_events event ON event.business_id=entry.business_id AND event.id=entry.event_id
  JOIN crest.atomic_finance_groups groups ON groups.business_id=event.business_id AND groups.id=event.group_id
  JOIN crest.accounts account ON account.business_id=line.business_id AND account.id=line.account_id
  JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE v.business_id=account.business_id AND v.account_id=account.id
   ORDER BY v.version DESC LIMIT 1) version ON true
  LEFT JOIN crest.opening_posted_components component ON component.business_id=line.business_id AND component.id=line.opening_component_id
  LEFT JOIN crest.customer_fund_applications application ON application.business_id=event.business_id AND application.id=event.fund_application_id
  LEFT JOIN crest.receivable_items receivable ON receivable.business_id=line.business_id AND receivable.id=coalesce(line.receivable_id,application.receivable_id)
  LEFT JOIN crest.excess_receipt_returns returned ON returned.business_id=event.business_id AND returned.id=event.excess_return_id
  LEFT JOIN crest.refund_transfer_adjustments adjustment ON adjustment.business_id=event.business_id AND adjustment.id=event.refund_transfer_adjustment_id
  LEFT JOIN crest.customer_fund_lots lot ON lot.business_id=line.business_id AND lot.id=coalesce(line.fund_lot_id,application.fund_lot_id,returned.fund_lot_id,adjustment.fund_lot_id)
  LEFT JOIN crest.supplier_payable_settlements settlement ON settlement.business_id=event.business_id AND settlement.id=event.supplier_payable_settlement_id
  LEFT JOIN crest.supplier_payables payable ON payable.business_id=line.business_id AND payable.id=coalesce(line.supplier_payable_id,settlement.payable_id)
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(jsonb_build_object('kind',r.kind,'id',r.id) ORDER BY r.kind COLLATE "C",r.id),'[]'::jsonb) AS value
   FROM(SELECT DISTINCT kind,id FROM(VALUES
    ('invoice',coalesce(event.invoice_id,receivable.invoice_id)),('invoice_item',line.invoice_item_id),('payment',event.payment_id),
    ('posted_expense',event.posted_expense_id),('receivable',receivable.id),('money_movement',line.money_movement_id),
    ('allocation',line.allocation_event_id),('unapplication',coalesce(line.unapplication_id,event.unapplication_id)),
    ('fund_lot',lot.id),('funding_origin',lot.origin_id),('funding_partition',lot.parent_partition_id),
    ('fund_application',coalesce(line.fund_application_id,event.fund_application_id)),('tip_realization',coalesce(line.tip_realization_id,event.tip_realization_id)),
    ('invoice_credit',event.invoice_credit_id),('service_refund',event.service_refund_id),('excess_return',event.excess_return_id),('tip_return',event.tip_return_id),
    ('collection_failure',event.collection_failure_id),('collection_failure_component',line.collection_failure_component_id),
    ('refund_transfer_adjustment',event.refund_transfer_adjustment_id),('collection_failure_recredit',event.collection_failure_recredit_id),
    ('prior_refund_event',adjustment.prior_event_id),('original_refund_event',adjustment.original_event_id),
    ('collection_failure_settlement',event.collection_failure_settlement_id),('collection_failure_settlement_component',line.collection_failure_settlement_component_id),
    ('supplier_bill',payable.bill_id),('supplier_payable',payable.id),('supplier_settlement',settlement.id),
    ('opening_cutover',event.opening_cutover_id),('opening_cutover',lot.opening_cutover_id),('opening_cutover',payable.opening_cutover_id),
    ('opening_component',component.id),('opening_source',component.source_id),('opening_item',component.source_item_id),
    ('opening_receivable_origin',receivable.opening_origin_id),('opening_funds_item',lot.opening_item_id),('opening_supplier_bill',payable.opening_bill_id),
    ('customer',coalesce(receivable.customer_id,lot.customer_id,component.customer_id))
   ) candidate(kind,id) WHERE id IS NOT NULL) r
  ) refs
  WHERE line.business_id=requested_business AND event.effective_on<=through_on
   AND (requested_account IS NULL OR line.account_id=requested_account)
 ), ordered AS MATERIALIZED (
  SELECT *,row_number() OVER(ORDER BY effective_on,opening_order,commit_sequence,event_sequence,entry_sequence,line_id) AS position
  FROM ledger
 ), snapshot AS (
  SELECT encode(sha256(convert_to(jsonb_build_array(requested_business,through_on,requested_account,
   coalesce(jsonb_agg(to_jsonb(ordered) ORDER BY position),'[]'::jsonb))::text,'UTF8')),'hex') AS sha FROM ordered
 ), page AS MATERIALIZED (
  SELECT * FROM ordered WHERE after_line IS NULL OR position>(SELECT position FROM ordered WHERE line_id=after_line)
  ORDER BY position LIMIT page_limit+1
 ), listed AS (
  SELECT * FROM page ORDER BY position LIMIT page_limit
 )
 SELECT jsonb_build_object('rows',(SELECT coalesce(jsonb_agg(jsonb_build_object(
  'lineId',line_id,'eventId',event_id,'entryId',entry_id,'effectiveOn',effective_on,'commitSequence',commit_sequence::text,
  'eventSequence',event_sequence::text,'entrySequence',entry_sequence::text,'template',template,'purpose',purpose,
  'accountId',account_id,'code',code,'name',name,'debitCents',debit_cents::text,'creditCents',credit_cents::text,
  'runningBalanceCents',running_balance,'operationId',operation_id,'source',source,'references',source_references) ORDER BY position),'[]'::jsonb) FROM listed),
  'hasMore',(SELECT count(*)>page_limit FROM page),'nextAfterLineId',CASE WHEN(SELECT count(*)>page_limit FROM page)
    THEN(SELECT line_id FROM listed ORDER BY position DESC LIMIT 1) END,'sourceSha256',snapshot.sha),
  after_line IS NULL OR EXISTS(SELECT FROM ordered WHERE line_id=after_line),snapshot.sha
 INTO body,found_cursor,source_sha FROM snapshot;
 IF NOT found_cursor THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF expected_source_sha256 IS NOT NULL AND expected_source_sha256<>source_sha
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='FINANCE_REPORT_SNAPSHOT_CHANGED'; END IF;
 RETURN body;
END $journal$;
REVOKE ALL ON FUNCTION crest_private.fictional_journal_body_v17(uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_journal_body_v17(uuid,date,uuid,uuid,integer,text) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_journal_v17(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date,
 requested_account uuid,after_line uuid,page_limit integer,expected_source_sha256 text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.fictional_opening_report_context(requested_business,selected,zone)||
  crest_private.fictional_journal_body_v17(requested_business,selected,requested_account,after_line,page_limit,expected_source_sha256)
  ||jsonb_build_object('schemaVersion',17) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_journal_v17(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_journal_v17(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270318180000_opening_journal_history.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270319180000_opening_ledger_source_read.sql
-- HELD immutable opening source inspector for the ledger. No mutable draft read.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_opening_ledger_source(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_component uuid,expected_source_sha256 text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $source$
DECLARE component crest.opening_posted_components; cutover crest.opening_cutovers; original jsonb; documents jsonb; result jsonb;
BEGIN
 IF requested_component IS NULL OR expected_source_sha256 IS NULL OR expected_source_sha256!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_REPORT_SOURCE_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT * INTO component FROM crest.opening_posted_components WHERE business_id=requested_business AND id=requested_component;
 IF NOT FOUND OR component.basis->>'sourceSha256' IS DISTINCT FROM expected_source_sha256 THEN RETURN jsonb_build_object('state','absent'); END IF;
 SELECT * INTO STRICT cutover FROM crest.opening_cutovers WHERE business_id=requested_business AND id=component.cutover_id;
 PERFORM crest_private.verify_opening_report_sources(requested_business,cutover.cutover_on);
 original:=component.basis->'source';
 SELECT coalesce(jsonb_agg(document ORDER BY document->>'reference',document->>'sha256'),'[]'::jsonb) INTO documents
 FROM(SELECT DISTINCT document FROM(VALUES(original->'evidence'),(original->'chargeEvidence'),(original->'billEvidence'),
  (original->'receiptEvidence'),(original->'root'->'receiptEvidence'),(original->'item'->'obligationEvidence'),(original->'item'->'refundEvidence')) evidence(document)
  WHERE crest_private.opening_worksheet_document(document)) retained;
 result:=jsonb_build_object('state','ready','schemaVersion',1,'businessId',requested_business,'componentId',component.id,
  'cutoverId',cutover.id,'openedOn',to_char(cutover.cutover_on,'YYYY-MM-DD'),'kind',component.source_kind,
  'sourceId',component.source_id,'sourceItemId',component.source_item_id,'sourceVersion',component.basis->>'sourceVersion',
  'sourceSha256',expected_source_sha256,'accountId',component.account_id,'debitCents',component.debit_cents::text,'creditCents',component.credit_cents::text,
  'reference',coalesce(nullif(original->>'legacyReference',''),nullif(original->>'externalId',''),nullif(original->'root'->>'externalId',''),
   nullif(original->'evidence'->>'reference',''),CASE WHEN component.source_kind='opening_equity' THEN 'Opening equity' ELSE 'Retained opening record' END),
  'description',coalesce(nullif(original->>'scope',''),nullif(original->>'purpose',''),nullif(original->>'equityBasis','')),
  'documents',documents);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $source$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_ledger_source(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_ledger_source(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270319180000_opening_ledger_source_read.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270320180000_opening_customer_funds_report.sql
-- HELD customer-held funds including typed opening deposits and dated returns.
-- Liability held and documented refund capacity remain distinct; no new receipt.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_customer_funds(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $funds$
DECLARE auth jsonb; zone text; selected date; result jsonb; ties boolean;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';
 selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH verified AS MATERIALIZED (
  SELECT crest_private.fictional_opening_report_context(requested_business,selected,zone) AS context
 ), ledger AS MATERIALIZED (
  SELECT j.fund_lot_id,sum(j.credit_cents::numeric-j.debit_cents::numeric) AS cents
  FROM crest.journal_lines j
  JOIN crest.accounts a ON (a.business_id,a.id)=(j.business_id,j.account_id)
  JOIN crest.journal_entries entry ON (entry.business_id,entry.id)=(j.business_id,j.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(entry.business_id,entry.event_id)
  WHERE j.business_id=requested_business AND a.code='2000' AND e.effective_on<=selected
   AND j.refund_transfer_adjustment_id IS NULL
  GROUP BY j.fund_lot_id
 ), lots AS MATERIALIZED (
  SELECT l.id,l.origin_id,l.customer_id,c.display_name,e.effective_on,d.cents,
   l.opening_cutover_id,l.opening_item_id,original.external_id AS original_reference,
   CASE WHEN l.opening_item_id IS NOT NULL THEN least(d.cents,l.opening_refundable_cents::numeric-coalesce((
    SELECT sum(returned.cents::numeric) FROM crest.excess_receipt_returns returned
    JOIN crest.customer_fund_lots descendant ON descendant.business_id=returned.business_id AND descendant.id=returned.fund_lot_id
    JOIN crest.financial_events outgoing ON outgoing.business_id=returned.business_id AND outgoing.excess_return_id=returned.id
    WHERE descendant.business_id=l.business_id AND descendant.origin_id=l.origin_id AND descendant.parent_partition_id=l.parent_partition_id
     AND outgoing.effective_on<=selected
   ),0)) END AS refundable_cents
  FROM ledger d
  JOIN crest.customer_fund_lots l ON (l.business_id,l.id)=(requested_business,d.fund_lot_id)
  JOIN crest.customers c ON (c.business_id,c.id)=(l.business_id,l.customer_id)
  JOIN crest.funding_origins root ON root.business_id=l.business_id AND root.id=l.origin_id
  LEFT JOIN crest.opening_funds_origins original ON original.business_id=root.business_id AND original.id=root.opening_root_id
  JOIN crest.financial_events e ON e.business_id=l.business_id AND (e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id OR e.id=l.receipt_tip_event_id OR e.id=l.collection_failure_recredit_event_id OR (e.template='P27' AND e.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR EXISTS(SELECT FROM crest.collection_failure_settlement_components cc
    WHERE (cc.business_id,cc.id,cc.settlement_id)=(l.business_id,l.collection_failure_settlement_component_id,e.collection_failure_settlement_id)))
  WHERE d.cents>0 AND e.effective_on<=selected
 ), totals AS (
  SELECT count(*)::text AS count,coalesce(sum(cents),0) AS cents FROM lots
 )
 SELECT jsonb_build_object('schemaVersion',CASE WHEN(v.context->'coverage'->>'openingBalancesIncluded')::boolean THEN 2 ELSE 1 END,'businessId',requested_business,'throughOn',v.context->>'throughOn',
   'observedAt',v.context->>'observedAt','timeZone',zone,'currency','USD',
   'lotCount',t.count,'totalCents',t.cents::text,'rows',coalesce((
    SELECT jsonb_agg(jsonb_build_object('lotId',p.id,'originId',p.origin_id,'customerId',p.customer_id,
     'customerName',p.display_name,'heldOn',to_char(p.effective_on,'YYYY-MM-DD'),'heldCents',p.cents::text)
     || CASE WHEN p.opening_cutover_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('opening',jsonb_build_object(
      'cutoverId',p.opening_cutover_id,'itemId',p.opening_item_id,'reference',p.original_reference,
      'openedOn',to_char(p.effective_on,'YYYY-MM-DD'),'refundableCents',p.refundable_cents::text)) END
     ORDER BY p.effective_on,p.id)
    FROM (SELECT * FROM lots ORDER BY effective_on,id LIMIT 100) p
   ),'[]'::jsonb)),
   t.cents=(SELECT coalesce(sum(cents),0) FROM ledger)
    AND NOT EXISTS(SELECT FROM ledger WHERE fund_lot_id IS NULL OR cents<0)
    AND NOT EXISTS(SELECT FROM lots WHERE refundable_cents<0)
 INTO result,ties FROM verified v CROSS JOIN totals t;
 IF ties IS DISTINCT FROM true THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CUSTOMER_FUNDS_CONTROL_FAILED';
 END IF;
 RETURN result;
END $funds$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270320180000_opening_customer_funds_report.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270321180000_opening_recorded_income.sql
-- HELD opening-aware income. P27 is balance-sheet stock, never new P&L.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_recorded_income_statement_v3(
 credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text,
 expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamptz,
 requested_business uuid, from_on date, through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $report$
DECLARE authority jsonb; zone text; result jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=authority->>'timezone';
 IF from_on IS NULL OR through_on IS NULL OR from_on<DATE '1900-01-01'
    OR through_on<from_on OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH context AS MATERIALIZED (
  SELECT crest_private.fictional_opening_report_context(requested_business,through_on,zone) AS value
 ), movements AS (
  SELECT l.account_id,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
  FROM crest.financial_events e
  JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
  JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
  WHERE e.business_id=requested_business AND e.effective_on BETWEEN from_on AND through_on AND e.template<>'P27'
  GROUP BY l.account_id
 ), accounts AS (
  SELECT a.id,a.code,a.account_type,v.name,v.active,m.debit,m.credit
  FROM movements m JOIN crest.accounts a ON a.business_id=requested_business AND a.id=m.account_id
  JOIN LATERAL (
   SELECT name,active FROM crest.account_versions v
   WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY version DESC LIMIT 1
  ) v ON true
  WHERE a.account_type IN ('revenue','contra_revenue','expense')
 ), lines AS (
  SELECT *,credit-debit AS income,CASE
   WHEN account_type='revenue' AND code='4000' THEN 'service_revenue'
   WHEN account_type='revenue' AND code='4100' THEN 'tips_revenue'
   WHEN account_type='revenue' THEN 'other_income'
   WHEN account_type='contra_revenue' AND code='4900' THEN 'discounts'
   WHEN account_type='contra_revenue' AND code='4910' THEN 'returns'
   WHEN account_type='contra_revenue' THEN 'other_contra_revenue'
   ELSE 'expense'
  END AS section FROM accounts
 )
 SELECT jsonb_build_object(
  'schemaVersion',3,'businessId',requested_business,'currency','USD',
  'timeZone',zone,'observedAt',context.value->'observedAt',
  'fromOn',to_char(from_on,'YYYY-MM-DD'),'throughOn',context.value->'throughOn',
  'coverageStart',context.value->'coverageStart','coverage',context.value->'coverage',
  'controls',context.value->'controls',
  'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'section',section,'accountId',id,'code',code,'name',name,'active',active,
   'debitCents',debit::text,'creditCents',credit::text,'incomeCents',income::text
  ) ORDER BY section COLLATE "C",code COLLATE "C",id) FROM lines),'[]'::jsonb),
  'netIncomeCents',(SELECT coalesce(sum(income),0)::text FROM lines)
 ) INTO result FROM context;
 IF jsonb_array_length(result->'rows')>5000 THEN
  RAISE EXCEPTION USING ERRCODE='54000', MESSAGE='FINANCE_REPORT_ACCOUNT_LIMIT';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $report$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270321180000_opening_recorded_income.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270322180000_opening_invoice_outstanding.sql
-- HELD: issued invoice balance with complete opening-aware controls. Wire1 unchanged.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_invoice_outstanding(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, requested_customer uuid, requested_invoice uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; zone text; selected date; result jsonb; coherent boolean;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF requested_customer IS NULL OR requested_invoice IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='INVOICE_OUTSTANDING_INPUT_REQUIRED';
 END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=(statement_timestamp() AT TIME ZONE zone)::date;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 -- Existing complete posted controls and the selected invoice share this statement snapshot.
 WITH verified AS MATERIALIZED (
  SELECT crest_private.fictional_opening_report_context(requested_business,selected,zone) AS context
 ), invoice AS MATERIALIZED (
  SELECT i.id,i.customer_id,i.invoice_number,i.issued_on,i.due_on,i.currency,i.total_cents,
   e.id AS event_id,e.effective_on,r.id AS receivable_id,r.original_cents,r.customer_id AS receivable_customer,
   r.due_on AS receivable_due,r.original_cents::numeric+coalesce(d.cents,0) AS remaining
  FROM crest.invoices i
  LEFT JOIN crest.financial_events e ON (e.business_id,e.invoice_id)=(i.business_id,i.id)
  LEFT JOIN crest.receivable_items r ON (r.business_id,r.invoice_id)=(i.business_id,i.id)
  LEFT JOIN LATERAL (
   SELECT sum(signed_cents) AS cents FROM crest_private.receivable_posted_deltas(r.business_id,r.id)
   WHERE effective_on<=selected
  ) d ON true
  WHERE i.business_id=requested_business AND i.customer_id=requested_customer AND i.id=requested_invoice
 )
 SELECT CASE WHEN i.id IS NULL THEN jsonb_build_object('state','absent') ELSE
  jsonb_build_object('state',CASE WHEN i.issued_on>selected THEN 'not_effective' ELSE 'ready' END,
   'schemaVersion',1,'businessId',requested_business,'customerId',i.customer_id,'invoiceId',i.id,
   'invoiceNumber',i.invoice_number,'currency',i.currency,'issuedOn',to_char(i.issued_on,'YYYY-MM-DD'),
   'dueOn',to_char(i.due_on,'YYYY-MM-DD'),'throughOn',v.context->>'throughOn',
   'observedAt',v.context->>'observedAt','timeZone',zone,'originalCents',i.total_cents::text)
   ||CASE WHEN i.issued_on>selected THEN '{}'::jsonb ELSE
    jsonb_build_object('outstandingCents',CASE WHEN i.total_cents=0 THEN '0' ELSE i.remaining::text END) END END,
  i.id IS NULL OR coalesce(i.event_id IS NOT NULL AND i.effective_on=i.issued_on AND
   ((i.total_cents=0 AND i.receivable_id IS NULL) OR
    (i.total_cents>0 AND i.original_cents=i.total_cents AND i.receivable_customer=i.customer_id
     AND i.receivable_due=i.due_on AND i.remaining BETWEEN 0 AND i.total_cents)),false)
 INTO result,coherent FROM verified v LEFT JOIN invoice i ON true;
 IF coherent IS DISTINCT FROM true THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='INVOICE_OUTSTANDING_SOURCE_REVIEW_REQUIRED';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $function$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270322180000_opening_invoice_outstanding.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270323180000_opening_statement_match_review.sql
-- HELD: ordinary statement movement review after opening posting. No reconciliation approval.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_statement_match_review_v2(
 credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text,
 expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamptz,
 requested_business uuid, requested_statement uuid, requested_from date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $review$
DECLARE authority jsonb; retained crest.statement_imports; result jsonb; from_on date; zone text;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=authority->>'timezone';
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT * INTO retained FROM crest.statement_imports
 WHERE business_id=requested_business AND id=requested_statement;
 IF NOT FOUND THEN
  RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='STATEMENT_MATCH_SOURCE_REQUIRED';
 END IF;
 from_on:=coalesce(requested_from,retained.starts_on);
 IF from_on<DATE '0001-01-01' OR from_on>retained.ends_on
    OR retained.ends_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='STATEMENT_MATCH_DATE_REQUIRED';
 END IF;
 WITH ledger AS MATERIALIZED (
  SELECT crest_private.fictional_opening_report_context(requested_business,retained.ends_on,zone) AS checked
 ), movements AS MATERIALIZED (
  SELECT m.id,e.effective_on,m.signed_cents
  FROM crest.money_movements m JOIN crest.financial_events e ON (e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=retained.account_id
    AND e.effective_on BETWEEN from_on AND retained.ends_on
  ORDER BY e.effective_on,m.id LIMIT 1001
 ), rows AS (
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'statementOn',r.statement_on,'signedCents',r.signed_cents::text)
   ORDER BY r.statement_on,r.id),'[]'::jsonb) AS rows
  FROM crest.statement_import_rows r WHERE r.business_id=requested_business AND r.statement_id=requested_statement
 )
 SELECT jsonb_build_object('schemaVersion',1,'businessId',requested_business,'statementId',retained.id,
  'accountId',retained.account_id,'startsOn',retained.starts_on,'endsOn',retained.ends_on,'movementFromOn',from_on,
  'observedAt',ledger.checked->'observedAt','statementDifferenceCents',retained.statement_difference_cents::text,
  'rows',rows.rows,'movements',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',m.id,'accountId',retained.account_id,
   'effectiveOn',m.effective_on,'signedCents',m.signed_cents::text,'previouslyMatchedCents','0') ORDER BY m.effective_on,m.id),'[]'::jsonb)
   FROM movements m)) INTO result FROM ledger CROSS JOIN rows;
 IF jsonb_array_length(result->'rows')<>retained.row_count OR jsonb_array_length(result->'movements')>1000 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='STATEMENT_MATCH_SOURCE_LIMIT';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $review$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270323180000_opening_statement_match_review.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270324180000_opening_statement_reconciliation_review.sql
-- HELD first-statement P27 bridge. A review never clears a source or approves
-- a reconciliation. Later continuity and durable approval remain separate work.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.review_fictional_opening_statement_reconciliation(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid,
 requested_revision bigint,opening_allocations jsonb,timing_evidence jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $review$
DECLARE authority jsonb; retained crest.statement_imports; draft crest.statement_match_draft_revisions;
 channel crest.money_channel_versions; cutover crest.opening_cutovers; approval crest.opening_journal_approvals;
 bank jsonb; item jsonb; review jsonb; bridge boolean; kernel jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_RECONCILIATION_READ_COMMITTED_REQUIRED';
 END IF;
 IF requested_statement IS NULL OR requested_revision IS NULL OR requested_revision<1
  OR jsonb_typeof(opening_allocations) IS DISTINCT FROM 'array'
  OR jsonb_typeof(timing_evidence) IS DISTINCT FROM 'array'
  OR octet_length(opening_allocations::text)>1048576 OR octet_length(timing_evidence::text)>131072
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_INPUT_REQUIRED'; END IF;
 IF jsonb_array_length(opening_allocations)>10000 OR jsonb_array_length(timing_evidence)>1040 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_RECONCILIATION_SOURCE_LIMIT';
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(opening_allocations) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object'
   OR NOT item?&ARRAY['statementRowId','reference','sha256','signedCents']
   OR item-ARRAY['statementRowId','reference','sha256','signedCents']<>'{}'::jsonb
   OR jsonb_typeof(item->'statementRowId') IS DISTINCT FROM 'string'
   OR item->>'statementRowId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
   OR crest_private.opening_worksheet_document(item-ARRAY['statementRowId','signedCents']) IS NOT TRUE
   OR jsonb_typeof(item->'signedCents') IS DISTINCT FROM 'string'
   OR item->>'signedCents'!~'^-?[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_ALLOCATION_REQUIRED'; END IF;
  IF (item->>'signedCents')::numeric NOT BETWEEN -9223372036854775808 AND 9223372036854775807 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_ALLOCATION_REQUIRED';
  END IF;
 END LOOP;
 FOR item IN SELECT value FROM jsonb_array_elements(timing_evidence) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['kind','expectedClearOn','reason']
   OR jsonb_typeof(item->'expectedClearOn') IS DISTINCT FROM 'string'
   OR item->>'expectedClearOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   OR crest_private.opening_worksheet_note(item->'reason') IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  IF item->>'kind'='movement' THEN
   IF NOT item?'movementId' OR item-ARRAY['kind','movementId','expectedClearOn','reason']<>'{}'::jsonb
    OR jsonb_typeof(item->'movementId') IS DISTINCT FROM 'string'
    OR item->>'movementId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  ELSIF item->>'kind'='opening' THEN
   IF item-ARRAY['kind','reference','sha256','expectedClearOn','reason']<>'{}'::jsonb
    OR crest_private.opening_worksheet_document(item-ARRAY['kind','expectedClearOn','reason']) IS NOT TRUE
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(opening_allocations) x
    GROUP BY x->>'statementRowId',x->>'reference',x->>'sha256' HAVING count(*)<>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) x
    GROUP BY x->>'kind',x->>'movementId',x->>'reference',x->>'sha256' HAVING count(*)<>1) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_DUPLICATE_SOURCE';
 END IF;
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 SELECT * INTO retained FROM crest.statement_imports s WHERE(s.business_id,s.id)=(requested_business,requested_statement);
 SELECT * INTO draft FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.statement_id)=(requested_business,requested_statement)
  ORDER BY d.revision DESC LIMIT 1;
 IF retained.id IS NULL OR draft.revision IS DISTINCT FROM requested_revision THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED';
 END IF;
 IF retained.ends_on>(statement_timestamp() AT TIME ZONE(authority->>'timezone'))::date
  OR EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) x WHERE(x->>'expectedClearOn')::date<=retained.ends_on) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED';
 END IF;
 SELECT * INTO STRICT channel FROM crest.money_channel_versions c WHERE(c.business_id,c.id)=(requested_business,retained.channel_version_id);
 SELECT * INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=requested_business;
 IF cutover.id IS NULL OR cutover.cutover_on<>retained.starts_on THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_FIRST_INTERVAL_REQUIRED';
 END IF;
 SELECT * INTO STRICT approval FROM crest.opening_journal_approvals a WHERE(a.business_id,a.id)=(requested_business,cutover.approval_id);
 SELECT x INTO bank FROM jsonb_array_elements(approval.source_material->'context'->'worksheet'->'banks') x
  WHERE x->>'channelId'=channel.channel_id::text AND x->>'accountId'=retained.account_id::text;
 IF bank IS NULL OR bank->>'state' NOT IN('verified','verified_zero') OR channel.ownership_scope<>'dedicated_business' THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_BANK_SOURCE_REQUIRED';
 END IF;
 -- Revalidates retained immutable source/stock, not today's editable worksheet.
 kernel:=crest_private.fictional_opening_report_context(requested_business,retained.ends_on,authority->>'timezone');
 IF (SELECT count(*) FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=retained.account_id
   AND e.effective_on BETWEEN cutover.cutover_on AND retained.ends_on)>1000 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_RECONCILIATION_SOURCE_LIMIT';
 END IF;
 bridge:=retained.opening_cents::numeric=(bank->>'statementCents')::numeric
  AND(bank->>'bookCents')::numeric=(bank->>'statementCents')::numeric+
   coalesce((SELECT sum((x->>'cents')::numeric) FROM jsonb_array_elements(bank->'timing') x),0)
  AND NOT EXISTS(SELECT FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE l.business_id=requested_business AND l.account_id=retained.account_id AND e.effective_on<cutover.cutover_on);
 WITH ordinary AS MATERIALIZED(
  SELECT(x->>'statementRowId')::uuid AS row_id,(x->>'movementId')::uuid AS source_id,(x->>'signedCents')::numeric AS cents
  FROM jsonb_array_elements(draft.allocations) x
 ), opening_matches AS MATERIALIZED(
  SELECT(x->>'statementRowId')::uuid AS row_id,x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'signedCents')::numeric AS cents
  FROM jsonb_array_elements(opening_allocations) x
 ), rows AS MATERIALIZED(
  SELECT s.id,s.statement_on,s.signed_cents::numeric AS cents FROM crest.statement_import_rows s
  WHERE(s.business_id,s.statement_id)=(requested_business,requested_statement)
 ), movements AS MATERIALIZED(
  SELECT m.id,e.id AS event_id,e.effective_on,m.signed_cents::numeric AS cents
  FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=retained.account_id
   AND e.effective_on BETWEEN cutover.cutover_on AND retained.ends_on
 ), origins AS MATERIALIZED(
  SELECT x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'cents')::numeric AS cents FROM jsonb_array_elements(bank->'timing') x
 ), ordinary_left AS MATERIALIZED(
  SELECT m.*,m.cents-coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.source_id=m.id),0) AS remaining FROM movements m
 ), opening_left AS MATERIALIZED(
  SELECT o.*,o.cents-coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE(a.reference,a.sha256)=(o.reference,o.sha256)),0) AS remaining FROM origins o
 ), sources_left AS MATERIALIZED(
  SELECT 'movement' AS kind,m.id AS movement_id,NULL::text AS reference,NULL::text AS sha256,m.event_id,m.effective_on,m.cents,m.remaining FROM ordinary_left m
  UNION ALL SELECT 'opening',NULL,o.reference,o.sha256,NULL,cutover.cutover_on,o.cents,o.remaining FROM opening_left o
 ), notes AS MATERIALIZED(
  SELECT x->>'kind' AS kind,(x->>'movementId')::uuid AS movement_id,x->>'reference' AS reference,x->>'sha256' AS sha256,
   (x->>'expectedClearOn')::date AS clear_on,x->>'reason' AS reason FROM jsonb_array_elements(timing_evidence) x
 ), evidence AS(
  SELECT coalesce(sum(s.remaining) FILTER(WHERE n.kind IS NOT NULL),0) AS supported,
   count(*) FILTER(WHERE s.remaining<>0 AND n.kind IS NULL) AS missing,
   coalesce(jsonb_agg(jsonb_build_object('kind',s.kind,'movementId',s.movement_id,'reference',s.reference,'sha256',s.sha256,
    'eventId',s.event_id,'effectiveOn',s.effective_on,'signedCents',s.remaining::text,'expectedClearOn',n.clear_on,'reason',n.reason)
    ORDER BY s.kind,s.movement_id,s.reference,s.sha256) FILTER(WHERE s.remaining<>0),'[]'::jsonb) AS timing
  FROM sources_left s LEFT JOIN notes n ON(n.kind,n.movement_id,n.reference,n.sha256) IS NOT DISTINCT FROM(s.kind,s.movement_id,s.reference,s.sha256)
 ), book AS(
  SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0) AS balance,
   encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(e.id,e.group_id,e.template,e.template_version,e.effective_on,
    j.id,l.id,l.account_id,l.debit_cents::text,l.credit_cents::text) ORDER BY e.effective_on,e.id,j.id,l.id),'[]'::jsonb)::text,'UTF8')),'hex') AS source_hash
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=requested_business AND l.account_id=retained.account_id AND e.effective_on<=retained.ends_on
 ), checks AS(
  SELECT bridge AS opening_ties,retained.statement_difference_cents=0 AS statement_ties,
   NOT EXISTS(SELECT FROM rows r WHERE r.cents<>coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.row_id=r.id),0)+coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE a.row_id=r.id),0)) AS rows_matched,
   evidence.missing=0 AS timing_supported,book.balance=retained.closing_cents::numeric+evidence.supported AS book_ties,
   book.balance=(bank->>'bookCents')::numeric+coalesce((SELECT sum(m.cents) FROM movements m),0) AS book_sources_tie,
   NOT EXISTS(SELECT FROM ordinary a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN movements m ON m.id=a.source_id
    WHERE r.id IS NULL OR m.id IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(m.cents) OR m.effective_on>r.statement_on)
   AND NOT EXISTS(SELECT FROM opening_matches a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN origins o ON(o.reference,o.sha256)=(a.reference,a.sha256)
    WHERE r.id IS NULL OR o.reference IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(o.cents))
   AND NOT EXISTS(SELECT FROM sources_left s WHERE abs(s.remaining)>abs(s.cents) OR s.remaining<>0 AND sign(s.remaining)<>sign(s.cents))
   AND NOT EXISTS(SELECT FROM rows r WHERE abs(coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.row_id=r.id),0)+coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE a.row_id=r.id),0))>abs(r.cents)) AS allocations_valid,
   NOT EXISTS(SELECT FROM notes n LEFT JOIN sources_left s ON(n.kind,n.movement_id,n.reference,n.sha256) IS NOT DISTINCT FROM(s.kind,s.movement_id,s.reference,s.sha256)
    WHERE s.kind IS NULL OR s.remaining=0) AS notes_valid
  FROM book CROSS JOIN evidence
 )
 SELECT jsonb_build_object('schemaVersion',2,'scope','opening_dedicated_statement_review','businessId',requested_business,
  'statementId',retained.id,'accountId',retained.account_id,'channelVersionId',retained.channel_version_id,
  'startsOn',retained.starts_on,'endsOn',retained.ends_on,'draftRevision',draft.revision::text,'draftOperationId',draft.operation_id,
  'fileSha256',retained.file_sha256,'rowsSha256',retained.rows_sha256,'openingCents',retained.opening_cents::text,
  'closingCents',retained.closing_cents::text,'statementDifferenceCents',retained.statement_difference_cents::text,
  'cutoverId',cutover.id,'openingApprovalId',approval.id,'openingSourceMaterialSha256',approval.source_material_sha256,
  'openingPlanSha256',approval.plan_sha256,'openingChannelVersionId',bank->>'channelVersionId',
  'openingBankEvidenceSha256',encode(sha256(convert_to(bank::text,'UTF8')),'hex'),'openingStockCents',bank->>'bookCents',
  'openingTimingSources',bank->'timing','ledgerSourceSha256',book.source_hash,
  'bookCents',book.balance::text,'supportedOutstandingCents',evidence.supported::text,
  'bookDifferenceCents',(book.balance-retained.closing_cents-evidence.supported)::text,'timingItems',evidence.timing,
  'allocations',draft.allocations,'openingAllocations',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'statementRowId',x->>'reference',x->>'sha256'),'[]'::jsonb) FROM jsonb_array_elements(opening_allocations) x),
  'checks',to_jsonb(checks),'readyForApprovalReview',opening_ties AND statement_ties AND rows_matched AND timing_supported AND book_ties AND book_sources_tie AND allocations_valid AND notes_valid)
 INTO review FROM checks CROSS JOIN book CROSS JOIN evidence;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN review||jsonb_build_object('planSha256',encode(sha256(convert_to(review::text,'UTF8')),'hex'));
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED';
END $review$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.review_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.review_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb,jsonb) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270324180000_opening_statement_reconciliation_review.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/finance-initial-statement-reconciliation-preview.sql
-- Held review for the first complete dedicated statement from a verified zero
-- opening. This reads an exact balance and timing snapshot without clearance.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.review_fictional_initial_statement_reconciliation(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid,
 requested_revision bigint,timing_evidence jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
 SET row_security=on SET datestyle='ISO, YMD' AS $review$
DECLARE authority jsonb; statement crest.statement_imports; draft crest.statement_match_draft_revisions;
 channel crest.money_channel_versions; review jsonb; bridge boolean;
BEGIN
 IF requested_statement IS NULL OR requested_revision IS NULL OR requested_revision<1
  OR jsonb_typeof(timing_evidence) IS DISTINCT FROM 'array' OR octet_length(timing_evidence::text)>30000
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_INPUT_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) note WHERE jsonb_typeof(note) IS DISTINCT FROM 'object'
  OR NOT note ?& ARRAY['movementId','expectedClearOn','reason'] OR note-ARRAY['movementId','expectedClearOn','reason']<>'{}'::jsonb
  OR jsonb_typeof(note->'movementId') IS DISTINCT FROM 'string' OR note->>'movementId'!~'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  OR jsonb_typeof(note->'expectedClearOn') IS DISTINCT FROM 'string' OR note->>'expectedClearOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  OR jsonb_typeof(note->'reason') IS DISTINCT FROM 'string' OR char_length(note->>'reason') NOT BETWEEN 1 AND 1000
  OR note->>'reason'<>btrim(note->>'reason') OR note->>'reason'~'[[:cntrl:]]')
  OR EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) note GROUP BY note->>'movementId' HAVING count(*)<>1)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_EVIDENCE_REQUIRED'; END IF;

 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 SELECT * INTO statement FROM crest.statement_imports s WHERE (s.business_id,s.id)=(requested_business,requested_statement);
 SELECT * INTO draft FROM crest.statement_match_draft_revisions d WHERE (d.business_id,d.statement_id)=(requested_business,requested_statement)
  ORDER BY d.revision DESC LIMIT 1;
 IF statement.id IS NULL OR draft.revision IS DISTINCT FROM requested_revision
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED'; END IF;
 IF statement.ends_on>(statement_timestamp() AT TIME ZONE (authority->>'timezone'))::date
  OR EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) note WHERE (note->>'expectedClearOn')::date<=statement.ends_on)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED'; END IF;
 SELECT * INTO STRICT channel FROM crest.money_channel_versions c
  WHERE (c.business_id,c.id)=(requested_business,statement.channel_version_id);
 bridge:=channel.ownership_scope='dedicated_business' AND channel.opening_state='verified_zero' AND channel.opening_cents=0
  AND channel.opening_on=statement.starts_on AND statement.opening_cents=0
  AND NOT EXISTS(SELECT FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events f ON (f.business_id,f.id)=(j.business_id,j.event_id)
   WHERE l.business_id=requested_business AND l.account_id=statement.account_id AND f.effective_on<statement.starts_on);

 WITH allocations AS MATERIALIZED (
  SELECT (item->>'statementRowId')::uuid AS statement_row,(item->>'movementId')::uuid AS movement,
   (item->>'signedCents')::numeric AS cents FROM jsonb_array_elements(draft.allocations) item
 ), statement_rows AS MATERIALIZED (
  SELECT r.id,r.signed_cents FROM crest.statement_import_rows r WHERE (r.business_id,r.statement_id)=(requested_business,requested_statement)
 ), movements AS MATERIALIZED (
  SELECT m.id,f.id AS event,f.effective_on,m.signed_cents FROM crest.money_movements m
  JOIN crest.financial_events f ON (f.business_id,f.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=statement.account_id AND f.effective_on<=statement.ends_on
 ), row_matches AS MATERIALIZED (
  SELECT a.statement_row AS id,sum(a.cents) AS cents FROM allocations a GROUP BY a.statement_row
 ), movement_matches AS MATERIALIZED (
  SELECT a.movement AS id,sum(a.cents) AS cents FROM allocations a GROUP BY a.movement
 ), remainder AS MATERIALIZED (
  SELECT m.*,m.signed_cents-coalesce(a.cents,0) AS left_cents FROM movements m LEFT JOIN movement_matches a USING(id)
 ), notes AS MATERIALIZED (
  SELECT (note->>'movementId')::uuid AS id,(note->>'expectedClearOn')::date AS clear_on,note->>'reason' AS reason
  FROM jsonb_array_elements(timing_evidence) note
 ), gaps AS (
  SELECT count(*) AS unmatched_rows FROM statement_rows r LEFT JOIN row_matches a USING(id)
  WHERE r.signed_cents<>coalesce(a.cents,0)
 ), evidence AS (
  SELECT coalesce(sum(r.left_cents) FILTER(WHERE n.id IS NOT NULL),0) AS supported,
   count(*) FILTER(WHERE n.id IS NULL AND r.left_cents<>0) AS missing,
   coalesce(jsonb_agg(jsonb_build_object('movementId',r.id,'eventId',r.event,'effectiveOn',r.effective_on,
    'signedCents',r.left_cents::text,'expectedClearOn',n.clear_on,'reason',n.reason)
    ORDER BY r.effective_on,r.id) FILTER(WHERE r.left_cents<>0),'[]'::jsonb) AS timing
  FROM remainder r LEFT JOIN notes n USING(id)
 ), book AS (
  SELECT coalesce(sum(l.debit_cents-l.credit_cents),0) AS balance FROM crest.journal_lines l
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events f ON (f.business_id,f.id)=(j.business_id,j.event_id)
  WHERE l.business_id=requested_business AND l.account_id=statement.account_id AND f.effective_on<=statement.ends_on
 ), checks AS (
  SELECT bridge AS opening_ties,statement.statement_difference_cents=0 AS statement_ties,gaps.unmatched_rows=0 AS rows_matched,
   evidence.missing=0 AS timing_supported,book.balance=statement.closing_cents+evidence.supported AS book_ties,
   book.balance=coalesce((SELECT sum(signed_cents) FROM movements),0) AS book_sources_tie,
   NOT EXISTS(SELECT FROM allocations a LEFT JOIN statement_rows r ON a.statement_row=r.id
    LEFT JOIN movements m ON a.movement=m.id WHERE r.id IS NULL OR m.id IS NULL OR sign(a.cents)<>sign(r.signed_cents)
     OR sign(a.cents)<>sign(m.signed_cents)) AND NOT EXISTS(SELECT FROM remainder r WHERE abs(r.left_cents)>abs(r.signed_cents)
      OR r.left_cents<>0 AND sign(r.left_cents)<>sign(r.signed_cents)) AS allocations_valid,
   NOT EXISTS(SELECT FROM notes n LEFT JOIN remainder r USING(id) WHERE r.id IS NULL OR r.left_cents=0) AS notes_valid
  FROM evidence CROSS JOIN book CROSS JOIN gaps
 )
 SELECT jsonb_build_object('schemaVersion',1,'scope','initial_dedicated_statement_review','businessId',requested_business,
  'statementId',statement.id,'accountId',statement.account_id,'channelVersionId',statement.channel_version_id,
  'startsOn',statement.starts_on,'endsOn',statement.ends_on,'draftRevision',draft.revision::text,'draftOperationId',draft.operation_id,
  'fileSha256',statement.file_sha256,'rowsSha256',statement.rows_sha256,'openingCents',statement.opening_cents::text,
  'closingCents',statement.closing_cents::text,'statementDifferenceCents',statement.statement_difference_cents::text,
  'bookCents',book.balance::text,'supportedOutstandingCents',evidence.supported::text,
  'bookDifferenceCents',(book.balance-statement.closing_cents-evidence.supported)::text,'unmatchedRows',gaps.unmatched_rows,
  'timingItems',evidence.timing,'allocations',draft.allocations,'checks',to_jsonb(checks),'readyForApprovalReview',
  opening_ties AND statement_ties AND rows_matched AND timing_supported AND book_ties AND book_sources_tie AND allocations_valid AND notes_valid)
 INTO review FROM checks CROSS JOIN evidence CROSS JOIN book CROSS JOIN gaps;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN review||jsonb_build_object('planSha256',encode(sha256(convert_to(review::text,'UTF8')),'hex'));
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED';
END $review$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.review_fictional_initial_statement_reconciliation(
 bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.review_fictional_initial_statement_reconciliation(
 bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/finance-initial-statement-reconciliation-preview.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/finance-initial-statement-reconciliation-approval.sql
-- Held approval for a first dedicated statement with a verified zero opening.
-- Capture the exact computed plan and match children. Current use is gated by
-- a fresh plan comparison. Later statement continuity requires its own proof.
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.statement_reconciliations (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL,
 account_id uuid NOT NULL,
 statement_id uuid NOT NULL,
 draft_revision bigint NOT NULL,
 generation bigint NOT NULL CHECK(generation>0),
 operation_id uuid NOT NULL,
 approved_by uuid NOT NULL,
 approved_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(approved_at)),
 reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 plan jsonb NOT NULL CHECK(jsonb_typeof(plan)='object'),
 UNIQUE(business_id,id,statement_id),UNIQUE(business_id,account_id,generation),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,statement_id,draft_revision) REFERENCES crest.statement_match_draft_revisions(business_id,statement_id,revision),
 FOREIGN KEY(business_id,operation_id,approved_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE TABLE crest.statement_reconciliation_allocations (
 business_id uuid NOT NULL,
 reconciliation_id uuid NOT NULL,
 statement_id uuid NOT NULL,
 statement_row_id uuid NOT NULL,
 movement_id uuid NOT NULL,
 signed_cents bigint NOT NULL CHECK(signed_cents<>0),
 PRIMARY KEY(business_id,reconciliation_id,statement_row_id,movement_id),
 FOREIGN KEY(business_id,reconciliation_id,statement_id) REFERENCES crest.statement_reconciliations(business_id,id,statement_id),
 FOREIGN KEY(business_id,statement_id,statement_row_id) REFERENCES crest.statement_import_rows(business_id,statement_id,id),
 FOREIGN KEY(business_id,movement_id) REFERENCES crest.money_movements(business_id,id)
);
DO $scope$
DECLARE name text;
BEGIN
 FOREACH name IN ARRAY ARRAY['statement_reconciliations','statement_reconciliation_allocations'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',name);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',name);
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',name);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',name);
  EXECUTE format('CREATE POLICY initial_reconciliation_scope ON crest.%I FOR SELECT TO crest_finance_account_owner
   USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',name);
  EXECUTE format('CREATE POLICY initial_reconciliation_integrity ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',name);
  EXECUTE format('CREATE POLICY initial_reconciliation_append ON crest.%I FOR INSERT TO crest_finance_account_owner
   WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o
    WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid
     AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid
     AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid
     AND o.command_type=''finance.statement_reconciliation.approve'' AND o.state=''pending''))',name);
  EXECUTE format('CREATE TRIGGER initial_reconciliation_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I
   FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',name);
 END LOOP;
END $scope$;
CREATE POLICY initial_reconciliation_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.statement_reconciliation.approve' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY initial_reconciliation_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner
 USING(command_type='finance.statement_reconciliation.approve');
CREATE POLICY initial_reconciliation_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.statement_reconciliation.approve' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY initial_reconciliation_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.statement_reconciliation.approve' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND state='pending')
 WITH CHECK(command_type='finance.statement_reconciliation.approve' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND state='committed');
CREATE POLICY initial_reconciliation_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='statement_reconciliations');
CREATE POLICY initial_reconciliation_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='statement_reconciliations' AND action='review' AND origin='manual' AND import_row_id IS NULL
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);

CREATE FUNCTION crest_private.initial_reconciliation_receipt(r crest.statement_reconciliations)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'accountId',r.account_id,'statementId',r.statement_id,
  'reconciliationId',r.id,'generation',r.generation::text,'draftRevision',r.draft_revision::text,
  'operationId',r.operation_id,'approvedBy',r.approved_by,'approvedAt',to_char(r.approved_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'planSha256',r.plan->>'planSha256');
$receipt$;
REVOKE ALL ON FUNCTION crest_private.initial_reconciliation_receipt(crest.statement_reconciliations) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.initial_reconciliation_receipt(crest.statement_reconciliations)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_initial_reconciliation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE row_id uuid; r crest.statement_reconciliations; receipt jsonb; prior jsonb;
BEGIN
 IF TG_TABLE_NAME='statement_reconciliations' THEN row_id:=NEW.id; ELSE row_id:=NEW.reconciliation_id; END IF;
 SELECT * INTO STRICT r FROM crest.statement_reconciliations a WHERE (a.business_id,a.id)=(NEW.business_id,row_id);
 receipt:=crest_private.initial_reconciliation_receipt(r);
 SELECT crest_private.initial_reconciliation_receipt(a) INTO prior FROM crest.statement_reconciliations a
 WHERE (a.business_id,a.account_id,a.generation)=(r.business_id,r.account_id,r.generation-1);
 IF (r.generation<>1) IS DISTINCT FROM (prior IS NOT NULL)
  OR prior IS NOT NULL AND prior->>'statementId' IS DISTINCT FROM r.statement_id::text
  OR r.plan->'readyForApprovalReview' IS DISTINCT FROM 'true'::jsonb
  OR r.plan->>'planSha256' IS DISTINCT FROM encode(sha256(convert_to((r.plan-'planSha256')::text,'UTF8')),'hex')
  OR r.plan->>'businessId' IS DISTINCT FROM r.business_id::text OR r.plan->>'statementId' IS DISTINCT FROM r.statement_id::text
  OR r.plan->>'accountId' IS DISTINCT FROM r.account_id::text OR r.plan->>'draftRevision' IS DISTINCT FROM r.draft_revision::text
  OR NOT EXISTS(SELECT FROM crest.statement_match_draft_revisions d WHERE (d.business_id,d.statement_id,d.revision)=
    (r.business_id,r.statement_id,r.draft_revision) AND d.allocations=r.plan->'allocations' AND d.operation_id::text=r.plan->>'draftOperationId')
  OR EXISTS(
   WITH intended AS (SELECT (x->>'statementRowId')::uuid AS statement_row_id,(x->>'movementId')::uuid AS movement_id,
    (x->>'signedCents')::bigint AS signed_cents FROM jsonb_array_elements(r.plan->'allocations') x),
   retained AS (SELECT a.statement_row_id,a.movement_id,a.signed_cents FROM crest.statement_reconciliation_allocations a
    WHERE (a.business_id,a.reconciliation_id)=(r.business_id,r.id))
   (SELECT * FROM intended EXCEPT ALL SELECT * FROM retained) UNION ALL (SELECT * FROM retained EXCEPT ALL SELECT * FROM intended))
  OR NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a
   ON (a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
   WHERE (o.business_id,o.operation_id,o.actor_id)=(r.business_id,r.operation_id,r.approved_by)
    AND o.command_type='finance.statement_reconciliation.approve' AND o.state='committed' AND o.result=receipt
    AND a.entity_kind='statement_reconciliations' AND a.entity_id=r.id AND a.entity_version=r.generation
    AND a.action='review' AND a.reason=r.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',prior,'after',receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_APPROVAL_PROOF_REQUIRED'; END IF;
 RETURN NULL;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_initial_reconciliation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_initial_reconciliation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER initial_reconciliation_approval_proof AFTER INSERT ON crest.statement_reconciliations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_initial_reconciliation();
CREATE CONSTRAINT TRIGGER initial_reconciliation_allocation_proof AFTER INSERT ON crest.statement_reconciliation_allocations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_initial_reconciliation();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.approve_fictional_initial_statement_reconciliation(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,
 requested_operation uuid,requested_reconciliation uuid,requested_statement uuid,requested_revision bigint,
 expected_generation bigint,expected_plan_sha256 text,timing_evidence jsonb,approval_reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $approve$
DECLARE digest text; claimed uuid; saved record; plan jsonb; previous crest.statement_reconciliations;
 approved crest.statement_reconciliations; receipt jsonb; account uuid;
BEGIN
 IF requested_operation IS NULL OR requested_reconciliation IS NULL OR requested_statement IS NULL OR requested_revision IS NULL
  OR requested_revision<1 OR expected_generation IS NULL OR expected_generation NOT BETWEEN 0 AND 9223372036854775806
  OR expected_plan_sha256 IS NULL OR expected_plan_sha256!~'^[a-f0-9]{64}$'
  OR jsonb_typeof(timing_evidence) IS DISTINCT FROM 'array' OR octet_length(timing_evidence::text)>30000
  OR approval_reason IS NULL OR char_length(approval_reason) NOT BETWEEN 1 AND 1000 OR approval_reason<>btrim(approval_reason)
  OR approval_reason~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_APPROVAL_INPUT_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.statement_reconciliation.approve',1,requested_business,
  expected_actor,expected_epoch,requested_reconciliation,requested_statement,requested_revision,expected_generation,expected_plan_sha256,
  timing_evidence,approval_reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.statement_reconciliation.approve',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.result INTO saved FROM crest_private.operations o
  WHERE (o.business_id,o.operation_id,o.actor_id)=(requested_business,requested_operation,expected_actor)
   AND o.command_type='finance.statement_reconciliation.approve' AND o.recovery_epoch=expected_epoch AND o.state='committed';
  IF NOT FOUND OR saved.payload_hash IS DISTINCT FROM digest
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 plan:=crest_commands.review_fictional_initial_statement_reconciliation($1,$2,$3,$4,$5,$6,$7,$8,
  requested_statement,requested_revision,timing_evidence);
 IF plan->'readyForApprovalReview' IS DISTINCT FROM 'true'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_NEEDS_REVIEW'; END IF;
 IF plan->>'planSha256' IS DISTINCT FROM expected_plan_sha256
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_PLAN_CHANGED'; END IF;
 account:=(plan->>'accountId')::uuid;
 SELECT * INTO previous FROM crest.statement_reconciliations a WHERE (a.business_id,a.account_id)=(requested_business,account)
  ORDER BY a.generation DESC LIMIT 1;
 IF coalesce(previous.generation,0)<>expected_generation
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_GENERATION_CHANGED'; END IF;
 IF previous.id IS NOT NULL AND previous.statement_id IS DISTINCT FROM requested_statement
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_CONTINUITY_REQUIRED'; END IF;
 IF previous.plan->>'planSha256'=expected_plan_sha256
 THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='STATEMENT_RECONCILIATION_ALREADY_CURRENT'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 INSERT INTO crest.statement_reconciliations(id,business_id,account_id,statement_id,draft_revision,generation,operation_id,approved_by,reason,plan)
 VALUES(requested_reconciliation,requested_business,account,requested_statement,requested_revision,expected_generation+1,
  requested_operation,expected_actor,approval_reason,plan) RETURNING * INTO approved;
 INSERT INTO crest.statement_reconciliation_allocations(business_id,reconciliation_id,statement_id,statement_row_id,movement_id,signed_cents)
 SELECT requested_business,requested_reconciliation,requested_statement,(x->>'statementRowId')::uuid,(x->>'movementId')::uuid,
  (x->>'signedCents')::bigint FROM jsonb_array_elements(plan->'allocations') x;
 receipt:=crest_private.initial_reconciliation_receipt(approved);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'statement_reconciliations',approved.id,approved.generation,
  'review',approval_reason,jsonb_build_object('schemaVersion',1,'before',CASE WHEN previous.id IS NOT NULL
   THEN crest_private.initial_reconciliation_receipt(previous) END,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
  WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $approve$;

CREATE FUNCTION crest_commands.read_fictional_initial_statement_reconciliation(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE prior crest.statement_reconciliations; latest_revision bigint; notes jsonb; current_plan jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 -- Serialize with changes to signed money and matching evidence.
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 SELECT * INTO prior FROM crest.statement_reconciliations a WHERE (a.business_id,a.statement_id)=(requested_business,requested_statement)
  ORDER BY a.generation DESC LIMIT 1;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent'); END IF;
 SELECT max(d.revision) INTO latest_revision FROM crest.statement_match_draft_revisions d
  WHERE (d.business_id,d.statement_id)=(requested_business,requested_statement);
 SELECT coalesce(jsonb_agg(item-ARRAY['eventId','effectiveOn','signedCents'] ORDER BY item->>'movementId'),'[]'::jsonb)
  INTO notes FROM jsonb_array_elements(prior.plan->'timingItems') item;
 current_plan:=crest_commands.review_fictional_initial_statement_reconciliation($1,$2,$3,$4,$5,$6,$7,$8,
  requested_statement,latest_revision,notes);
 RETURN jsonb_build_object('state',CASE WHEN current_plan->>'planSha256'=prior.plan->>'planSha256' THEN 'current' ELSE 'needs_review' END,
  'receipt',crest_private.initial_reconciliation_receipt(prior),'currentPlanSha256',current_plan->>'planSha256');
END $read$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.approve_fictional_initial_statement_reconciliation(
 bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,bigint,text,jsonb,text),
 crest_commands.read_fictional_initial_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.approve_fictional_initial_statement_reconciliation(
 bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,bigint,text,jsonb,text),
 crest_commands.read_fictional_initial_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/finance-initial-statement-reconciliation-approval.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270325180000_opening_statement_reconciliation_approval.sql
-- HELD after the retained initial reconciliation storage/approval package and
-- opening statement review2. Shared account generations prevent parallel first
-- statement namespaces. Opening clearances are retained evidence, never postings.
SET LOCAL ROLE crest_schema_owner;
GRANT EXECUTE ON FUNCTION crest_private.opening_worksheet_document(jsonb),crest_private.opening_worksheet_note(jsonb) TO crest_finance_integrity_owner;
CREATE TABLE crest.statement_reconciliation_opening_allocations(
 business_id uuid NOT NULL,reconciliation_id uuid NOT NULL,statement_id uuid NOT NULL,
 statement_row_id uuid NOT NULL,cutover_id uuid NOT NULL,reference text NOT NULL,sha256 text NOT NULL,
 signed_cents bigint NOT NULL CHECK(signed_cents<>0),
 PRIMARY KEY(business_id,reconciliation_id,statement_row_id,reference,sha256),
 FOREIGN KEY(business_id,reconciliation_id,statement_id) REFERENCES crest.statement_reconciliations(business_id,id,statement_id),
 FOREIGN KEY(business_id,statement_id,statement_row_id) REFERENCES crest.statement_import_rows(business_id,statement_id,id),
 FOREIGN KEY(business_id,cutover_id) REFERENCES crest.opening_cutovers(business_id,id),
 CHECK(crest_private.opening_worksheet_document(jsonb_build_object('reference',reference,'sha256',sha256)))
);
ALTER TABLE crest.statement_reconciliation_opening_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.statement_reconciliation_opening_allocations FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON crest.statement_reconciliation_opening_allocations TO crest_finance_account_owner;
GRANT SELECT ON crest.statement_reconciliation_opening_allocations TO crest_finance_integrity_owner;
CREATE POLICY opening_reconciliation_scope ON crest.statement_reconciliation_opening_allocations FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY opening_reconciliation_integrity ON crest.statement_reconciliation_opening_allocations FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY opening_reconciliation_append ON crest.statement_reconciliation_opening_allocations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
  SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting('crest.business_id',true),'')::uuid
   AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
   AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
   AND o.command_type='finance.statement_reconciliation.approve' AND o.state='pending'));
CREATE TRIGGER opening_reconciliation_allocations_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.statement_reconciliation_opening_allocations
 FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_opening_statement_reconciliation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE record_id uuid; retained crest.statement_reconciliations; statement crest.statement_imports;
 cutover crest.opening_cutovers; approval crest.opening_journal_approvals; bank jsonb; plan jsonb; valid boolean;
BEGIN
 IF TG_TABLE_NAME='statement_reconciliations' THEN record_id:=NEW.id; ELSE record_id:=NEW.reconciliation_id; END IF;
 SELECT * INTO STRICT retained FROM crest.statement_reconciliations r WHERE(r.business_id,r.id)=(NEW.business_id,record_id);
 plan:=retained.plan;
 IF plan->>'scope' IS DISTINCT FROM 'opening_dedicated_statement_review' THEN
  IF TG_TABLE_NAME='statement_reconciliation_opening_allocations' THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_APPROVAL_PROOF_REQUIRED';
  END IF;
  RETURN NULL;
 END IF;
 SELECT * INTO STRICT statement FROM crest.statement_imports s WHERE(s.business_id,s.id)=(retained.business_id,retained.statement_id);
 SELECT * INTO STRICT cutover FROM crest.opening_cutovers c WHERE c.business_id=retained.business_id;
 SELECT * INTO STRICT approval FROM crest.opening_journal_approvals a WHERE(a.business_id,a.id)=(retained.business_id,cutover.approval_id);
 SELECT x INTO bank FROM jsonb_array_elements(approval.source_material->'context'->'worksheet'->'banks') x
  JOIN crest.money_channel_versions c ON(c.business_id,c.id)=(retained.business_id,statement.channel_version_id)
  WHERE x->>'channelId'=c.channel_id::text AND x->>'accountId'=statement.account_id::text AND c.ownership_scope='dedicated_business';
 PERFORM crest_private.verify_opening_posting_history(retained.business_id,cutover.id);
 IF bank IS NULL OR plan->'schemaVersion' IS DISTINCT FROM '2'::jsonb
  OR statement.account_id<>retained.account_id OR statement.starts_on<>cutover.cutover_on
  OR(plan->>'cutoverId',plan->>'openingApprovalId',plan->>'openingSourceMaterialSha256',plan->>'openingPlanSha256',
     plan->>'openingChannelVersionId',plan->>'openingBankEvidenceSha256',plan->>'openingStockCents') IS DISTINCT FROM
   (cutover.id::text,approval.id::text,approval.source_material_sha256,approval.plan_sha256,bank->>'channelVersionId',
    encode(sha256(convert_to(bank::text,'UTF8')),'hex'),bank->>'bookCents')
  OR plan->'openingTimingSources' IS DISTINCT FROM bank->'timing'
  OR(plan->>'startsOn',plan->>'endsOn',plan->>'channelVersionId',plan->>'fileSha256',plan->>'rowsSha256',plan->>'openingCents',plan->>'closingCents')
   IS DISTINCT FROM(statement.starts_on::text,statement.ends_on::text,statement.channel_version_id::text,statement.file_sha256,statement.rows_sha256,
    statement.opening_cents::text,statement.closing_cents::text)
  OR statement.opening_cents::numeric<>(bank->>'statementCents')::numeric OR statement.statement_difference_cents<>0
  OR plan->'checks' IS DISTINCT FROM '{"opening_ties":true,"statement_ties":true,"rows_matched":true,"timing_supported":true,"book_ties":true,"book_sources_tie":true,"allocations_valid":true,"notes_valid":true}'::jsonb
  OR EXISTS(
   WITH intended AS(SELECT(x->>'statementRowId')::uuid AS row_id,(plan->>'cutoverId')::uuid AS cutover_id,
    x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'signedCents')::bigint AS cents FROM jsonb_array_elements(plan->'openingAllocations') x),
   saved AS(SELECT a.statement_row_id,a.cutover_id,a.reference,a.sha256,a.signed_cents FROM crest.statement_reconciliation_opening_allocations a
    WHERE(a.business_id,a.reconciliation_id)=(retained.business_id,retained.id))
   (SELECT * FROM intended EXCEPT ALL SELECT * FROM saved) UNION ALL(SELECT * FROM saved EXCEPT ALL SELECT * FROM intended))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_APPROVAL_PROOF_REQUIRED'; END IF;
 -- Independently derive remaining source amounts and row capacities from actual
 -- retained children and origins, rather than trusting the plan's boolean flags.
 WITH rows AS MATERIALIZED(
  SELECT s.id,s.statement_on,s.signed_cents::numeric AS cents FROM crest.statement_import_rows s
  WHERE(s.business_id,s.statement_id)=(retained.business_id,retained.statement_id)
 ), ordinary AS MATERIALIZED(
  SELECT a.statement_row_id AS row_id,a.movement_id AS source_id,a.signed_cents::numeric AS cents FROM crest.statement_reconciliation_allocations a
  WHERE(a.business_id,a.reconciliation_id)=(retained.business_id,retained.id)
 ), opening_matches AS MATERIALIZED(
  SELECT a.statement_row_id AS row_id,a.reference,a.sha256,a.signed_cents::numeric AS cents FROM crest.statement_reconciliation_opening_allocations a
  WHERE(a.business_id,a.reconciliation_id)=(retained.business_id,retained.id)
 ), movements AS MATERIALIZED(
  SELECT m.id,e.id AS event_id,e.effective_on,m.signed_cents::numeric AS cents FROM crest.money_movements m
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=retained.business_id AND m.account_id=retained.account_id AND e.effective_on BETWEEN cutover.cutover_on AND statement.ends_on
 ), origins AS MATERIALIZED(
  SELECT x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'cents')::numeric AS cents FROM jsonb_array_elements(bank->'timing') x
 ), remaining AS MATERIALIZED(
  SELECT 'movement' AS kind,m.id AS movement_id,NULL::text AS reference,NULL::text AS sha256,m.event_id,m.effective_on,m.cents,
   m.cents-coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.source_id=m.id),0) AS cents_left FROM movements m
  UNION ALL SELECT 'opening',NULL,o.reference,o.sha256,NULL,cutover.cutover_on,o.cents,
   o.cents-coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE(a.reference,a.sha256)=(o.reference,o.sha256)),0) FROM origins o
 ), timing AS MATERIALIZED(
  SELECT x->>'kind' AS kind,(x->>'movementId')::uuid AS movement_id,x->>'reference' AS reference,x->>'sha256' AS sha256,
   (x->>'eventId')::uuid AS event_id,(x->>'effectiveOn')::date AS effective_on,(x->>'signedCents')::numeric AS cents,
   (x->>'expectedClearOn')::date AS clear_on,x->'reason' AS reason FROM jsonb_array_elements(plan->'timingItems') x
 ), book AS(
  SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0) AS balance,
   encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(e.id,e.group_id,e.template,e.template_version,e.effective_on,
    j.id,l.id,l.account_id,l.debit_cents::text,l.credit_cents::text) ORDER BY e.effective_on,e.id,j.id,l.id),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=retained.business_id AND l.account_id=retained.account_id AND e.effective_on<=statement.ends_on
 )
 SELECT book.hash=plan->>'ledgerSourceSha256' AND book.balance::text=plan->>'bookCents'
  AND book.balance=(bank->>'bookCents')::numeric+coalesce((SELECT sum(m.cents) FROM movements m),0)
  AND book.balance=statement.closing_cents::numeric+coalesce((SELECT sum(t.cents) FROM timing t),0)
  AND coalesce((SELECT sum(t.cents) FROM timing t),0)::text=plan->>'supportedOutstandingCents'
  AND plan->>'bookDifferenceCents'='0' AND plan->>'statementDifferenceCents'='0'
  AND NOT EXISTS(SELECT FROM rows r WHERE r.cents<>coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.row_id=r.id),0)+coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE a.row_id=r.id),0))
  AND NOT EXISTS(SELECT FROM ordinary a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN movements m ON m.id=a.source_id
   WHERE r.id IS NULL OR m.id IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(m.cents) OR m.effective_on>r.statement_on)
  AND NOT EXISTS(SELECT FROM opening_matches a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN origins o ON(o.reference,o.sha256)=(a.reference,a.sha256)
   WHERE r.id IS NULL OR o.reference IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(o.cents))
  AND NOT EXISTS(SELECT FROM remaining r WHERE abs(r.cents_left)>abs(r.cents) OR r.cents_left<>0 AND sign(r.cents_left)<>sign(r.cents))
  AND NOT EXISTS(SELECT FROM timing t WHERE t.clear_on<=statement.ends_on OR crest_private.opening_worksheet_note(t.reason) IS NOT TRUE)
  AND NOT EXISTS(SELECT FROM timing t GROUP BY t.kind,t.movement_id,t.reference,t.sha256 HAVING count(*)<>1)
  AND NOT EXISTS(
   (SELECT r.kind,r.movement_id,r.reference,r.sha256,r.event_id,r.effective_on,r.cents_left FROM remaining r WHERE r.cents_left<>0
    EXCEPT ALL SELECT t.kind,t.movement_id,t.reference,t.sha256,t.event_id,t.effective_on,t.cents FROM timing t)
   UNION ALL(SELECT t.kind,t.movement_id,t.reference,t.sha256,t.event_id,t.effective_on,t.cents FROM timing t
    EXCEPT ALL SELECT r.kind,r.movement_id,r.reference,r.sha256,r.event_id,r.effective_on,r.cents_left FROM remaining r WHERE r.cents_left<>0))
 INTO valid FROM book;
 IF valid IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_APPROVAL_PROOF_REQUIRED'; END IF;
 RETURN NULL;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_opening_statement_reconciliation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_opening_statement_reconciliation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER opening_reconciliation_approval_proof AFTER INSERT ON crest.statement_reconciliations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_opening_statement_reconciliation();
CREATE CONSTRAINT TRIGGER opening_reconciliation_ordinary_proof AFTER INSERT ON crest.statement_reconciliation_allocations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_opening_statement_reconciliation();
CREATE CONSTRAINT TRIGGER opening_reconciliation_clearance_proof AFTER INSERT ON crest.statement_reconciliation_opening_allocations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_opening_statement_reconciliation();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.approve_fictional_opening_statement_reconciliation(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,
 requested_operation uuid,requested_reconciliation uuid,requested_statement uuid,requested_revision bigint,
 expected_generation bigint,expected_plan_sha256 text,opening_allocations jsonb,timing_evidence jsonb,approval_reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $approve$
DECLARE digest text; claimed uuid; saved record; plan jsonb; previous crest.statement_reconciliations;
 approved crest.statement_reconciliations; receipt jsonb; account uuid;
BEGIN
 IF requested_operation IS NULL OR requested_reconciliation IS NULL OR requested_statement IS NULL OR requested_revision IS NULL
  OR requested_revision<1 OR expected_generation IS NULL OR expected_generation NOT BETWEEN 0 AND 9223372036854775806
  OR expected_plan_sha256 IS NULL OR expected_plan_sha256!~'^[a-f0-9]{64}$'
  OR jsonb_typeof(opening_allocations) IS DISTINCT FROM 'array' OR octet_length(opening_allocations::text)>1048576
  OR jsonb_typeof(timing_evidence) IS DISTINCT FROM 'array' OR octet_length(timing_evidence::text)>131072
  OR approval_reason IS NULL OR char_length(approval_reason) NOT BETWEEN 1 AND 1000 OR approval_reason<>btrim(approval_reason)
  OR approval_reason~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_APPROVAL_INPUT_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.statement_reconciliation.approve.opening',2,requested_business,
  expected_actor,expected_epoch,requested_reconciliation,requested_statement,requested_revision,expected_generation,expected_plan_sha256,
  opening_allocations,timing_evidence,approval_reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.statement_reconciliation.approve',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.result INTO saved FROM crest_private.operations o
  WHERE (o.business_id,o.operation_id,o.actor_id)=(requested_business,requested_operation,expected_actor)
   AND o.command_type='finance.statement_reconciliation.approve' AND o.recovery_epoch=expected_epoch AND o.state='committed';
  IF NOT FOUND OR saved.payload_hash IS DISTINCT FROM digest
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 plan:=crest_commands.review_fictional_opening_statement_reconciliation($1,$2,$3,$4,$5,$6,$7,$8,
  requested_statement,requested_revision,opening_allocations,timing_evidence);
 IF plan->'readyForApprovalReview' IS DISTINCT FROM 'true'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_NEEDS_REVIEW'; END IF;
 IF plan->>'planSha256' IS DISTINCT FROM expected_plan_sha256
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_PLAN_CHANGED'; END IF;
 account:=(plan->>'accountId')::uuid;
 SELECT * INTO previous FROM crest.statement_reconciliations a WHERE (a.business_id,a.account_id)=(requested_business,account)
  ORDER BY a.generation DESC LIMIT 1;
 IF coalesce(previous.generation,0)<>expected_generation
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_GENERATION_CHANGED'; END IF;
 IF previous.id IS NOT NULL AND previous.statement_id IS DISTINCT FROM requested_statement
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_CONTINUITY_REQUIRED'; END IF;
 IF previous.plan->>'planSha256'=expected_plan_sha256
 THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='STATEMENT_RECONCILIATION_ALREADY_CURRENT'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 INSERT INTO crest.statement_reconciliations(id,business_id,account_id,statement_id,draft_revision,generation,operation_id,approved_by,reason,plan)
 VALUES(requested_reconciliation,requested_business,account,requested_statement,requested_revision,expected_generation+1,
  requested_operation,expected_actor,approval_reason,plan) RETURNING * INTO approved;
 INSERT INTO crest.statement_reconciliation_allocations(business_id,reconciliation_id,statement_id,statement_row_id,movement_id,signed_cents)
 SELECT requested_business,requested_reconciliation,requested_statement,(x->>'statementRowId')::uuid,(x->>'movementId')::uuid,
  (x->>'signedCents')::bigint FROM jsonb_array_elements(plan->'allocations') x;
 INSERT INTO crest.statement_reconciliation_opening_allocations(business_id,reconciliation_id,statement_id,statement_row_id,cutover_id,reference,sha256,signed_cents)
 SELECT requested_business,requested_reconciliation,requested_statement,(x->>'statementRowId')::uuid,(plan->>'cutoverId')::uuid,
  x->>'reference',x->>'sha256',(x->>'signedCents')::bigint FROM jsonb_array_elements(plan->'openingAllocations') x;
 receipt:=crest_private.initial_reconciliation_receipt(approved);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'statement_reconciliations',approved.id,approved.generation,
  'review',approval_reason,jsonb_build_object('schemaVersion',1,'before',CASE WHEN previous.id IS NOT NULL
   THEN crest_private.initial_reconciliation_receipt(previous) END,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
  WHERE business_id=requested_business AND operation_id=requested_operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $approve$;

CREATE FUNCTION crest_commands.read_fictional_opening_statement_reconciliation(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE prior crest.statement_reconciliations; latest_revision bigint; latest_generation bigint; notes jsonb; current_plan jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 SELECT * INTO prior FROM crest.statement_reconciliations a WHERE(a.business_id,a.statement_id)=(requested_business,requested_statement)
  AND a.plan->>'scope'='opening_dedicated_statement_review' ORDER BY a.generation DESC LIMIT 1;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent'); END IF;
 SELECT max(a.generation) INTO latest_generation FROM crest.statement_reconciliations a WHERE(a.business_id,a.account_id)=(requested_business,prior.account_id);
 SELECT max(d.revision) INTO latest_revision FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.statement_id)=(requested_business,requested_statement);
 SELECT coalesce(jsonb_agg(jsonb_build_object('kind',x->>'kind','expectedClearOn',x->>'expectedClearOn','reason',x->>'reason')||
  CASE WHEN x->>'kind'='movement' THEN jsonb_build_object('movementId',x->>'movementId') ELSE jsonb_build_object('reference',x->>'reference','sha256',x->>'sha256') END
  ORDER BY x->>'kind',x->>'movementId',x->>'reference',x->>'sha256'),'[]'::jsonb) INTO notes FROM jsonb_array_elements(prior.plan->'timingItems') x;
 current_plan:=crest_commands.review_fictional_opening_statement_reconciliation($1,$2,$3,$4,$5,$6,$7,$8,
  requested_statement,latest_revision,prior.plan->'openingAllocations',notes);
 RETURN jsonb_build_object('state',CASE WHEN prior.generation=latest_generation AND current_plan->'readyForApprovalReview'='true'::jsonb
  AND current_plan->>'planSha256'=prior.plan->>'planSha256' THEN 'current' ELSE 'needs_review' END,
  'receipt',crest_private.initial_reconciliation_receipt(prior),'currentPlanSha256',current_plan->>'planSha256');
END $read$;

CREATE FUNCTION crest_commands.lookup_fictional_opening_statement_reconciliation(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,
 requested_operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE existing crest_private.operations;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF requested_operation IS NULL OR original_epoch IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_APPROVAL_INPUT_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(requested_business,requested_operation,expected_actor)
  AND o.command_type='finance.statement_reconciliation.approve' AND o.state='committed'
  AND EXISTS(SELECT FROM crest.statement_reconciliations a WHERE(a.business_id,a.operation_id,a.approved_by)=(o.business_id,o.operation_id,o.actor_id)
   AND a.plan->>'scope'='opening_dedicated_statement_review');
 IF existing.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=expected_epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF existing.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',existing.result);
END $lookup$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.approve_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,bigint,text,jsonb,jsonb,text),
 crest_commands.read_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid),
 crest_commands.lookup_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.approve_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,bigint,text,jsonb,jsonb,text),
 crest_commands.read_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid),
 crest_commands.lookup_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270325180000_opening_statement_reconciliation_approval.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270326180000_empty_statement_match_drafts.sql
-- HELD version2 match drafts permit an explicit empty first review. A draft
-- remains nonposting and unapproved; actual row/source controls are unchanged.
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.statement_match_draft_revisions ADD COLUMN schema_version smallint NOT NULL DEFAULT 1 CHECK(schema_version IN(1,2));
DO $constraint$
DECLARE names text[];
BEGIN
 SELECT array_agg(c.conname) INTO names FROM pg_constraint c
 WHERE c.conrelid='crest.statement_match_draft_revisions'::regclass AND c.contype='c'
  AND pg_get_constraintdef(c.oid) LIKE '%jsonb_typeof(allocations)%' AND pg_get_constraintdef(c.oid) LIKE '%revision%';
 IF coalesce(cardinality(names),0)<>1 THEN RAISE EXCEPTION 'MATCH_DRAFT_ORIGINAL_CONSTRAINT_REQUIRED'; END IF;
 EXECUTE format('ALTER TABLE crest.statement_match_draft_revisions DROP CONSTRAINT %I',names[1]);
END $constraint$;
ALTER TABLE crest.statement_match_draft_revisions ADD CONSTRAINT statement_match_draft_versioned_allocations
 CHECK(jsonb_typeof(allocations)='array' AND jsonb_array_length(allocations)<=200 AND octet_length(allocations::text)<=30000
  AND(schema_version=2 OR revision>1 OR jsonb_array_length(allocations)>0));
CREATE OR REPLACE FUNCTION crest.statement_match_draft_receipt(r crest.statement_match_draft_revisions)
 RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',r.schema_version,'businessId',r.business_id,'statementId',r.statement_id,
  'revision',r.revision::text,'operationId',r.operation_id,'recordedBy',r.recorded_by,
  'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'state','draft','movementFromOn',to_char(r.movement_from_on,'YYYY-MM-DD'),'reason',r.reason,'allocations',r.allocations);
$receipt$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_statement_match_draft_version() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $check$
BEGIN
 IF NOT EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(NEW.business_id,NEW.operation_id,NEW.recorded_by)
  AND o.command_type='finance.statement_match_draft.save' AND o.state='committed' AND o.result_schema_version=NEW.schema_version) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_MATCH_DRAFT_VERSION_REQUIRED';
 END IF;
 RETURN NULL;
END $check$;
REVOKE ALL ON FUNCTION crest_private.check_statement_match_draft_version() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_statement_match_draft_version() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER statement_match_draft_version_proof AFTER INSERT ON crest.statement_match_draft_revisions
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_statement_match_draft_version();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_statement_match_draft_v2(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,statement uuid,expected_revision bigint,proposed jsonb,review_reason text,movement_from date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE saved crest.statement_match_draft_revisions; previous crest.statement_match_draft_revisions;
 existing crest_private.operations; claimed uuid; digest text; receipt jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF jsonb_typeof(proposed) IS DISTINCT FROM 'array'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_MATCH_DRAFT_INPUT_REQUIRED'; END IF;
 IF operation IS NULL OR statement IS NULL OR movement_from IS NULL OR movement_from NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'
  OR expected_revision IS NULL OR expected_revision NOT BETWEEN 0 AND 9223372036854775806
  OR octet_length(proposed::text)>30000
  OR jsonb_array_length(proposed)>200
  OR review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason)
  OR review_reason~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_MATCH_DRAFT_INPUT_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
  set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.statement_match_draft.save',2,business,actor,epoch,
  statement,expected_revision::text,proposed,review_reason,to_char(movement_from,'YYYY-MM-DD'))::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.statement_match_draft.save',1,epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE (o.business_id,o.operation_id,o.actor_id)=(business,operation,actor)
   AND o.command_type='finance.statement_match_draft.save' AND o.state='committed';
  IF NOT FOUND OR (existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM (epoch,digest)
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM FROM crest.statement_imports s WHERE (s.business_id,s.id)=(business,statement);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_MATCH_DRAFT_SOURCE_REQUIRED'; END IF;
 SELECT * INTO previous FROM crest.statement_match_draft_revisions d WHERE (d.business_id,d.statement_id)=(business,statement)
  ORDER BY d.revision DESC LIMIT 1;
 IF coalesce(previous.revision,0)<>expected_revision
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_MATCH_DRAFT_REVISION_CONFLICT'; END IF;
 INSERT INTO crest.statement_match_draft_revisions(business_id,statement_id,revision,operation_id,audit_id,recorded_by,reason,allocations,movement_from_on,schema_version)
 VALUES(business,statement,expected_revision+1,operation,gen_random_uuid(),actor,review_reason,proposed,movement_from,2) RETURNING * INTO saved;
 receipt:=crest.statement_match_draft_receipt(saved);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(saved.audit_id,business,operation,actor,actor,'statement_match_draft_revisions',statement,saved.revision,'review',review_reason,
  jsonb_build_object('schemaVersion',1,'before',CASE WHEN previous.revision IS NOT NULL
   THEN crest.statement_match_draft_receipt(previous) END,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=2,result=receipt
  WHERE (o.business_id,o.operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_statement_match_draft_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint,jsonb,text,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_statement_match_draft_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint,jsonb,text,date) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270326180000_empty_statement_match_drafts.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270327180000_continuing_statement_reconciliation_review.sql
-- HELD shared exact source plans, followed by authenticated chain verification.
-- Private builders require trusted business scope; service roles have no access.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.initial_statement_plan_v2(
 requested_business uuid,requested_statement uuid,requested_revision bigint,opening_allocations jsonb,timing_evidence jsonb,zone text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $plan$
DECLARE retained crest.statement_imports; draft crest.statement_match_draft_revisions;
 channel crest.money_channel_versions; cutover crest.opening_cutovers; approval crest.opening_journal_approvals;
 bank jsonb; item jsonb; review jsonb; bridge boolean; kernel jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_RECONCILIATION_READ_COMMITTED_REQUIRED';
 END IF;
 IF requested_statement IS NULL OR requested_revision IS NULL OR requested_revision<1
  OR jsonb_typeof(opening_allocations) IS DISTINCT FROM 'array'
  OR jsonb_typeof(timing_evidence) IS DISTINCT FROM 'array'
  OR octet_length(opening_allocations::text)>1048576 OR octet_length(timing_evidence::text)>131072
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_INPUT_REQUIRED'; END IF;
 IF jsonb_array_length(opening_allocations)>10000 OR jsonb_array_length(timing_evidence)>1040 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_RECONCILIATION_SOURCE_LIMIT';
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(opening_allocations) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object'
   OR NOT item?&ARRAY['statementRowId','reference','sha256','signedCents']
   OR item-ARRAY['statementRowId','reference','sha256','signedCents']<>'{}'::jsonb
   OR jsonb_typeof(item->'statementRowId') IS DISTINCT FROM 'string'
   OR item->>'statementRowId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
   OR crest_private.opening_worksheet_document(item-ARRAY['statementRowId','signedCents']) IS NOT TRUE
   OR jsonb_typeof(item->'signedCents') IS DISTINCT FROM 'string'
   OR item->>'signedCents'!~'^-?[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_ALLOCATION_REQUIRED'; END IF;
  IF (item->>'signedCents')::numeric NOT BETWEEN -9223372036854775808 AND 9223372036854775807 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_ALLOCATION_REQUIRED';
  END IF;
 END LOOP;
 FOR item IN SELECT value FROM jsonb_array_elements(timing_evidence) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['kind','expectedClearOn','reason']
   OR jsonb_typeof(item->'expectedClearOn') IS DISTINCT FROM 'string'
   OR item->>'expectedClearOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   OR crest_private.opening_worksheet_note(item->'reason') IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  IF item->>'kind'='movement' THEN
   IF NOT item?'movementId' OR item-ARRAY['kind','movementId','expectedClearOn','reason']<>'{}'::jsonb
    OR jsonb_typeof(item->'movementId') IS DISTINCT FROM 'string'
    OR item->>'movementId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  ELSIF item->>'kind'='opening' THEN
   IF item-ARRAY['kind','reference','sha256','expectedClearOn','reason']<>'{}'::jsonb
    OR crest_private.opening_worksheet_document(item-ARRAY['kind','expectedClearOn','reason']) IS NOT TRUE
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(opening_allocations) x
    GROUP BY x->>'statementRowId',x->>'reference',x->>'sha256' HAVING count(*)<>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) x
    GROUP BY x->>'kind',x->>'movementId',x->>'reference',x->>'sha256' HAVING count(*)<>1) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_DUPLICATE_SOURCE';
 END IF;
 IF requested_business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='STATEMENT_RECONCILIATION_BUSINESS_REQUIRED';
 END IF;
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 SELECT * INTO retained FROM crest.statement_imports s WHERE(s.business_id,s.id)=(requested_business,requested_statement);
 SELECT * INTO draft FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.statement_id)=(requested_business,requested_statement)
  ORDER BY d.revision DESC LIMIT 1;
 IF retained.id IS NULL OR draft.revision IS DISTINCT FROM requested_revision THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED';
 END IF;
 IF retained.ends_on>(statement_timestamp() AT TIME ZONE(zone))::date
  OR EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) x WHERE(x->>'expectedClearOn')::date<=retained.ends_on) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED';
 END IF;
 SELECT * INTO STRICT channel FROM crest.money_channel_versions c WHERE(c.business_id,c.id)=(requested_business,retained.channel_version_id);
 SELECT * INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=requested_business;
 IF cutover.id IS NULL OR cutover.cutover_on<>retained.starts_on THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_FIRST_INTERVAL_REQUIRED';
 END IF;
 SELECT * INTO STRICT approval FROM crest.opening_journal_approvals a WHERE(a.business_id,a.id)=(requested_business,cutover.approval_id);
 SELECT x INTO bank FROM jsonb_array_elements(approval.source_material->'context'->'worksheet'->'banks') x
  WHERE x->>'channelId'=channel.channel_id::text AND x->>'accountId'=retained.account_id::text;
 IF bank IS NULL OR bank->>'state' NOT IN('verified','verified_zero') OR channel.ownership_scope<>'dedicated_business' THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_BANK_SOURCE_REQUIRED';
 END IF;
 -- Revalidates retained immutable source/stock, not today's editable worksheet.
 kernel:=crest_private.fictional_opening_report_context(requested_business,retained.ends_on,zone);
 IF (SELECT count(*) FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=retained.account_id
   AND e.effective_on BETWEEN cutover.cutover_on AND retained.ends_on)>1000 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_RECONCILIATION_SOURCE_LIMIT';
 END IF;
 bridge:=retained.opening_cents::numeric=(bank->>'statementCents')::numeric
  AND(bank->>'bookCents')::numeric=(bank->>'statementCents')::numeric+
   coalesce((SELECT sum((x->>'cents')::numeric) FROM jsonb_array_elements(bank->'timing') x),0)
  AND NOT EXISTS(SELECT FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE l.business_id=requested_business AND l.account_id=retained.account_id AND e.effective_on<cutover.cutover_on);
 WITH ordinary AS MATERIALIZED(
  SELECT(x->>'statementRowId')::uuid AS row_id,(x->>'movementId')::uuid AS source_id,(x->>'signedCents')::numeric AS cents
  FROM jsonb_array_elements(draft.allocations) x
 ), opening_matches AS MATERIALIZED(
  SELECT(x->>'statementRowId')::uuid AS row_id,x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'signedCents')::numeric AS cents
  FROM jsonb_array_elements(opening_allocations) x
 ), rows AS MATERIALIZED(
  SELECT s.id,s.statement_on,s.signed_cents::numeric AS cents FROM crest.statement_import_rows s
  WHERE(s.business_id,s.statement_id)=(requested_business,requested_statement)
 ), movements AS MATERIALIZED(
  SELECT m.id,e.id AS event_id,e.effective_on,m.signed_cents::numeric AS cents
  FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=retained.account_id
   AND e.effective_on BETWEEN cutover.cutover_on AND retained.ends_on
 ), origins AS MATERIALIZED(
  SELECT x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'cents')::numeric AS cents FROM jsonb_array_elements(bank->'timing') x
 ), ordinary_left AS MATERIALIZED(
  SELECT m.*,m.cents-coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.source_id=m.id),0) AS remaining FROM movements m
 ), opening_left AS MATERIALIZED(
  SELECT o.*,o.cents-coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE(a.reference,a.sha256)=(o.reference,o.sha256)),0) AS remaining FROM origins o
 ), sources_left AS MATERIALIZED(
  SELECT 'movement' AS kind,m.id AS movement_id,NULL::text AS reference,NULL::text AS sha256,m.event_id,m.effective_on,m.cents,m.remaining FROM ordinary_left m
  UNION ALL SELECT 'opening',NULL,o.reference,o.sha256,NULL,cutover.cutover_on,o.cents,o.remaining FROM opening_left o
 ), notes AS MATERIALIZED(
  SELECT x->>'kind' AS kind,(x->>'movementId')::uuid AS movement_id,x->>'reference' AS reference,x->>'sha256' AS sha256,
   (x->>'expectedClearOn')::date AS clear_on,x->>'reason' AS reason FROM jsonb_array_elements(timing_evidence) x
 ), evidence AS(
  SELECT coalesce(sum(s.remaining) FILTER(WHERE n.kind IS NOT NULL),0) AS supported,
   count(*) FILTER(WHERE s.remaining<>0 AND n.kind IS NULL) AS missing,
   coalesce(jsonb_agg(jsonb_build_object('kind',s.kind,'movementId',s.movement_id,'reference',s.reference,'sha256',s.sha256,
    'eventId',s.event_id,'effectiveOn',s.effective_on,'signedCents',s.remaining::text,'expectedClearOn',n.clear_on,'reason',n.reason)
    ORDER BY s.kind,s.movement_id,s.reference,s.sha256) FILTER(WHERE s.remaining<>0),'[]'::jsonb) AS timing
  FROM sources_left s LEFT JOIN notes n ON(n.kind,n.movement_id,n.reference,n.sha256) IS NOT DISTINCT FROM(s.kind,s.movement_id,s.reference,s.sha256)
 ), book AS(
  SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0) AS balance,
   encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(e.id,e.group_id,e.template,e.template_version,e.effective_on,
    j.id,l.id,l.account_id,l.debit_cents::text,l.credit_cents::text) ORDER BY e.effective_on,e.id,j.id,l.id),'[]'::jsonb)::text,'UTF8')),'hex') AS source_hash
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=requested_business AND l.account_id=retained.account_id AND e.effective_on<=retained.ends_on
 ), checks AS(
  SELECT bridge AS opening_ties,retained.statement_difference_cents=0 AS statement_ties,
   NOT EXISTS(SELECT FROM rows r WHERE r.cents<>coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.row_id=r.id),0)+coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE a.row_id=r.id),0)) AS rows_matched,
   evidence.missing=0 AS timing_supported,book.balance=retained.closing_cents::numeric+evidence.supported AS book_ties,
   book.balance=(bank->>'bookCents')::numeric+coalesce((SELECT sum(m.cents) FROM movements m),0) AS book_sources_tie,
   NOT EXISTS(SELECT FROM ordinary a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN movements m ON m.id=a.source_id
    WHERE r.id IS NULL OR m.id IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(m.cents) OR m.effective_on>r.statement_on)
   AND NOT EXISTS(SELECT FROM opening_matches a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN origins o ON(o.reference,o.sha256)=(a.reference,a.sha256)
    WHERE r.id IS NULL OR o.reference IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(o.cents))
   AND NOT EXISTS(SELECT FROM sources_left s WHERE abs(s.remaining)>abs(s.cents) OR s.remaining<>0 AND sign(s.remaining)<>sign(s.cents))
   AND NOT EXISTS(SELECT FROM rows r WHERE abs(coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.row_id=r.id),0)+coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE a.row_id=r.id),0))>abs(r.cents)) AS allocations_valid,
   NOT EXISTS(SELECT FROM notes n LEFT JOIN sources_left s ON(n.kind,n.movement_id,n.reference,n.sha256) IS NOT DISTINCT FROM(s.kind,s.movement_id,s.reference,s.sha256)
    WHERE s.kind IS NULL OR s.remaining=0) AS notes_valid
  FROM book CROSS JOIN evidence
 )
 SELECT jsonb_build_object('schemaVersion',2,'scope','opening_dedicated_statement_review','businessId',requested_business,
  'statementId',retained.id,'accountId',retained.account_id,'channelVersionId',retained.channel_version_id,
  'startsOn',retained.starts_on,'endsOn',retained.ends_on,'draftRevision',draft.revision::text,'draftOperationId',draft.operation_id,
  'fileSha256',retained.file_sha256,'rowsSha256',retained.rows_sha256,'openingCents',retained.opening_cents::text,
  'closingCents',retained.closing_cents::text,'statementDifferenceCents',retained.statement_difference_cents::text,
  'cutoverId',cutover.id,'openingApprovalId',approval.id,'openingSourceMaterialSha256',approval.source_material_sha256,
  'openingPlanSha256',approval.plan_sha256,'openingChannelVersionId',bank->>'channelVersionId',
  'openingBankEvidenceSha256',encode(sha256(convert_to(bank::text,'UTF8')),'hex'),'openingStockCents',bank->>'bookCents',
  'openingTimingSources',bank->'timing','ledgerSourceSha256',book.source_hash,
  'bookCents',book.balance::text,'supportedOutstandingCents',evidence.supported::text,
  'bookDifferenceCents',(book.balance-retained.closing_cents-evidence.supported)::text,'timingItems',evidence.timing,
  'allocations',draft.allocations,'openingAllocations',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'statementRowId',x->>'reference',x->>'sha256'),'[]'::jsonb) FROM jsonb_array_elements(opening_allocations) x),
  'checks',to_jsonb(checks),'readyForApprovalReview',opening_ties AND statement_ties AND rows_matched AND timing_supported AND book_ties AND book_sources_tie AND allocations_valid AND notes_valid)
 INTO review FROM checks CROSS JOIN book CROSS JOIN evidence;
 RETURN review||jsonb_build_object('planSha256',encode(sha256(convert_to(review::text,'UTF8')),'hex'));
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED';
END $plan$;
CREATE FUNCTION crest_private.statement_plan_v3(
 requested_business uuid,requested_statement uuid,requested_revision bigint,requested_previous uuid,opening_allocations jsonb,timing_evidence jsonb,zone text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $plan$
DECLARE retained crest.statement_imports; draft crest.statement_match_draft_revisions;
 channel crest.money_channel_versions; cutover crest.opening_cutovers; approval crest.opening_journal_approvals;
 bank jsonb; item jsonb; review jsonb; bridge boolean; kernel jsonb; prior crest.statement_reconciliations; prior_statement crest.statement_imports;
BEGIN
 IF requested_previous IS NULL THEN
  review:=crest_private.initial_statement_plan_v2(requested_business,requested_statement,requested_revision,opening_allocations,timing_evidence,zone)-'planSha256';
  review:=review||jsonb_build_object('schemaVersion',3,'scope','continuous_dedicated_statement_review','continuityKind','initial',
   'previousReconciliationId',NULL,'previousPlanSha256',NULL,'previousGeneration',NULL,'previousClosingCents',NULL,'previousThroughOn',NULL,'carriedTimingSources','[]'::jsonb);
  RETURN review||jsonb_build_object('planSha256',encode(sha256(convert_to(review::text,'UTF8')),'hex'));
 END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_RECONCILIATION_READ_COMMITTED_REQUIRED';
 END IF;
 IF requested_statement IS NULL OR requested_revision IS NULL OR requested_revision<1
  OR jsonb_typeof(opening_allocations) IS DISTINCT FROM 'array'
  OR jsonb_typeof(timing_evidence) IS DISTINCT FROM 'array'
  OR octet_length(opening_allocations::text)>1048576 OR octet_length(timing_evidence::text)>131072
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_INPUT_REQUIRED'; END IF;
 IF jsonb_array_length(opening_allocations)>10000 OR jsonb_array_length(timing_evidence)>1040 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_RECONCILIATION_SOURCE_LIMIT';
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(opening_allocations) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object'
   OR NOT item?&ARRAY['statementRowId','reference','sha256','signedCents']
   OR item-ARRAY['statementRowId','reference','sha256','signedCents']<>'{}'::jsonb
   OR jsonb_typeof(item->'statementRowId') IS DISTINCT FROM 'string'
   OR item->>'statementRowId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
   OR crest_private.opening_worksheet_document(item-ARRAY['statementRowId','signedCents']) IS NOT TRUE
   OR jsonb_typeof(item->'signedCents') IS DISTINCT FROM 'string'
   OR item->>'signedCents'!~'^-?[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_ALLOCATION_REQUIRED'; END IF;
  IF (item->>'signedCents')::numeric NOT BETWEEN -9223372036854775808 AND 9223372036854775807 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_ALLOCATION_REQUIRED';
  END IF;
 END LOOP;
 FOR item IN SELECT value FROM jsonb_array_elements(timing_evidence) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['kind','expectedClearOn','reason']
   OR jsonb_typeof(item->'expectedClearOn') IS DISTINCT FROM 'string'
   OR item->>'expectedClearOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   OR crest_private.opening_worksheet_note(item->'reason') IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  IF item->>'kind'='movement' THEN
   IF NOT item?'movementId' OR item-ARRAY['kind','movementId','expectedClearOn','reason']<>'{}'::jsonb
    OR jsonb_typeof(item->'movementId') IS DISTINCT FROM 'string'
    OR item->>'movementId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  ELSIF item->>'kind'='opening' THEN
   IF item-ARRAY['kind','reference','sha256','expectedClearOn','reason']<>'{}'::jsonb
    OR crest_private.opening_worksheet_document(item-ARRAY['kind','expectedClearOn','reason']) IS NOT TRUE
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
  ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_TIMING_REQUIRED'; END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(opening_allocations) x
    GROUP BY x->>'statementRowId',x->>'reference',x->>'sha256' HAVING count(*)<>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) x
    GROUP BY x->>'kind',x->>'movementId',x->>'reference',x->>'sha256' HAVING count(*)<>1) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_RECONCILIATION_DUPLICATE_SOURCE';
 END IF;
 IF requested_business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='STATEMENT_RECONCILIATION_BUSINESS_REQUIRED';
 END IF;
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 SELECT * INTO retained FROM crest.statement_imports s WHERE(s.business_id,s.id)=(requested_business,requested_statement);
 SELECT * INTO draft FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.statement_id)=(requested_business,requested_statement)
  ORDER BY d.revision DESC LIMIT 1;
 IF retained.id IS NULL OR draft.revision IS DISTINCT FROM requested_revision THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED';
 END IF;
 IF retained.ends_on>(statement_timestamp() AT TIME ZONE(zone))::date
  OR EXISTS(SELECT FROM jsonb_array_elements(timing_evidence) x WHERE(x->>'expectedClearOn')::date<=retained.ends_on) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED';
 END IF;
 SELECT * INTO STRICT channel FROM crest.money_channel_versions c WHERE(c.business_id,c.id)=(requested_business,retained.channel_version_id);
 SELECT * INTO prior FROM crest.statement_reconciliations r WHERE(r.business_id,r.id)=(requested_business,requested_previous)
  AND r.account_id=retained.account_id AND r.statement_id<>retained.id
  AND r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review');
 IF prior.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_PREVIOUS_REQUIRED'; END IF;
 SELECT * INTO STRICT prior_statement FROM crest.statement_imports s WHERE(s.business_id,s.id)=(requested_business,prior.statement_id);
 IF retained.starts_on<>prior_statement.ends_on+1 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_CONTIGUOUS_INTERVAL_REQUIRED';
 END IF;
 SELECT * INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=requested_business;
 IF cutover.id IS NULL OR cutover.cutover_on>=retained.starts_on OR prior.plan->>'cutoverId' IS DISTINCT FROM cutover.id::text THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_PREVIOUS_REQUIRED';
 END IF;
 SELECT * INTO STRICT approval FROM crest.opening_journal_approvals a WHERE(a.business_id,a.id)=(requested_business,cutover.approval_id);
 SELECT x INTO bank FROM jsonb_array_elements(approval.source_material->'context'->'worksheet'->'banks') x
  WHERE x->>'channelId'=channel.channel_id::text AND x->>'accountId'=retained.account_id::text;
 IF bank IS NULL OR bank->>'state' NOT IN('verified','verified_zero') OR channel.ownership_scope<>'dedicated_business' THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_BANK_SOURCE_REQUIRED';
 END IF;
 -- Revalidates retained immutable source/stock, not today's editable worksheet.
 kernel:=crest_private.fictional_opening_report_context(requested_business,retained.ends_on,zone);
 IF (SELECT count(*) FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=retained.account_id
   AND(e.effective_on BETWEEN retained.starts_on AND retained.ends_on OR m.id IN(SELECT(x->>'movementId')::uuid FROM jsonb_array_elements(prior.plan->'timingItems') x WHERE x->>'kind'='movement')))>1000 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_RECONCILIATION_SOURCE_LIMIT';
 END IF;
 bridge:=retained.opening_cents=prior_statement.closing_cents
  AND(prior.plan->>'bookCents')::numeric=prior_statement.closing_cents::numeric+
   coalesce((SELECT sum((x->>'signedCents')::numeric) FROM jsonb_array_elements(prior.plan->'timingItems') x),0);
 WITH ordinary AS MATERIALIZED(
  SELECT(x->>'statementRowId')::uuid AS row_id,(x->>'movementId')::uuid AS source_id,(x->>'signedCents')::numeric AS cents
  FROM jsonb_array_elements(draft.allocations) x
 ), opening_matches AS MATERIALIZED(
  SELECT(x->>'statementRowId')::uuid AS row_id,x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'signedCents')::numeric AS cents
  FROM jsonb_array_elements(opening_allocations) x
 ), rows AS MATERIALIZED(
  SELECT s.id,s.statement_on,s.signed_cents::numeric AS cents FROM crest.statement_import_rows s
  WHERE(s.business_id,s.statement_id)=(requested_business,requested_statement)
 ), movements AS MATERIALIZED(
  SELECT m.id,e.id AS event_id,e.effective_on,m.signed_cents::numeric AS cents
  FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=retained.account_id
   AND e.effective_on BETWEEN retained.starts_on AND retained.ends_on
  UNION ALL
  SELECT m.id,e.id,e.effective_on,(x->>'signedCents')::numeric
  FROM jsonb_array_elements(prior.plan->'timingItems') x
  JOIN crest.money_movements m ON(m.business_id,m.id)=(requested_business,(x->>'movementId')::uuid)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE x->>'kind'='movement' AND m.account_id=retained.account_id AND e.effective_on<=prior_statement.ends_on
 ), origins AS MATERIALIZED(
  SELECT x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'signedCents')::numeric AS cents FROM jsonb_array_elements(prior.plan->'timingItems') x WHERE x->>'kind'='opening'
 ), ordinary_left AS MATERIALIZED(
  SELECT m.*,m.cents-coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.source_id=m.id),0) AS remaining FROM movements m
 ), opening_left AS MATERIALIZED(
  SELECT o.*,o.cents-coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE(a.reference,a.sha256)=(o.reference,o.sha256)),0) AS remaining FROM origins o
 ), sources_left AS MATERIALIZED(
  SELECT 'movement' AS kind,m.id AS movement_id,NULL::text AS reference,NULL::text AS sha256,m.event_id,m.effective_on,m.cents,m.remaining FROM ordinary_left m
  UNION ALL SELECT 'opening',NULL,o.reference,o.sha256,NULL,cutover.cutover_on,o.cents,o.remaining FROM opening_left o
 ), notes AS MATERIALIZED(
  SELECT x->>'kind' AS kind,(x->>'movementId')::uuid AS movement_id,x->>'reference' AS reference,x->>'sha256' AS sha256,
   (x->>'expectedClearOn')::date AS clear_on,x->>'reason' AS reason FROM jsonb_array_elements(timing_evidence) x
 ), evidence AS(
  SELECT coalesce(sum(s.remaining) FILTER(WHERE n.kind IS NOT NULL),0) AS supported,
   count(*) FILTER(WHERE s.remaining<>0 AND n.kind IS NULL) AS missing,
   coalesce(jsonb_agg(jsonb_build_object('kind',s.kind,'movementId',s.movement_id,'reference',s.reference,'sha256',s.sha256,
    'eventId',s.event_id,'effectiveOn',s.effective_on,'signedCents',s.remaining::text,'expectedClearOn',n.clear_on,'reason',n.reason)
    ORDER BY s.kind,s.movement_id,s.reference,s.sha256) FILTER(WHERE s.remaining<>0),'[]'::jsonb) AS timing
  FROM sources_left s LEFT JOIN notes n ON(n.kind,n.movement_id,n.reference,n.sha256) IS NOT DISTINCT FROM(s.kind,s.movement_id,s.reference,s.sha256)
 ), book AS(
  SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0) AS balance,
   encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(e.id,e.group_id,e.template,e.template_version,e.effective_on,
    j.id,l.id,l.account_id,l.debit_cents::text,l.credit_cents::text) ORDER BY e.effective_on,e.id,j.id,l.id),'[]'::jsonb)::text,'UTF8')),'hex') AS source_hash
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=requested_business AND l.account_id=retained.account_id AND e.effective_on<=retained.ends_on
 ), checks AS(
  SELECT bridge AS opening_ties,retained.statement_difference_cents=0 AS statement_ties,
   NOT EXISTS(SELECT FROM rows r WHERE r.cents<>coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.row_id=r.id),0)+coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE a.row_id=r.id),0)) AS rows_matched,
   evidence.missing=0 AS timing_supported,book.balance=retained.closing_cents::numeric+evidence.supported AS book_ties,
   book.balance=(prior.plan->>'bookCents')::numeric+coalesce((SELECT sum(m.cents) FROM movements m WHERE m.effective_on>=retained.starts_on),0) AS book_sources_tie,
   NOT EXISTS(SELECT FROM ordinary a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN movements m ON m.id=a.source_id
    WHERE r.id IS NULL OR m.id IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(m.cents) OR m.effective_on>r.statement_on)
   AND NOT EXISTS(SELECT FROM opening_matches a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN origins o ON(o.reference,o.sha256)=(a.reference,a.sha256)
    WHERE r.id IS NULL OR o.reference IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(o.cents))
   AND NOT EXISTS(SELECT FROM sources_left s WHERE abs(s.remaining)>abs(s.cents) OR s.remaining<>0 AND sign(s.remaining)<>sign(s.cents))
   AND NOT EXISTS(SELECT FROM rows r WHERE abs(coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.row_id=r.id),0)+coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE a.row_id=r.id),0))>abs(r.cents)) AS allocations_valid,
   NOT EXISTS(SELECT FROM notes n LEFT JOIN sources_left s ON(n.kind,n.movement_id,n.reference,n.sha256) IS NOT DISTINCT FROM(s.kind,s.movement_id,s.reference,s.sha256)
    WHERE s.kind IS NULL OR s.remaining=0) AS notes_valid
  FROM book CROSS JOIN evidence
 )
 SELECT jsonb_build_object('schemaVersion',3,'scope','continuous_dedicated_statement_review','continuityKind','continuing',
  'previousReconciliationId',prior.id,'previousPlanSha256',prior.plan->>'planSha256','previousGeneration',prior.generation::text,
  'previousClosingCents',prior_statement.closing_cents::text,'previousThroughOn',prior_statement.ends_on,'carriedTimingSources',prior.plan->'timingItems','businessId',requested_business,
  'statementId',retained.id,'accountId',retained.account_id,'channelVersionId',retained.channel_version_id,
  'startsOn',retained.starts_on,'endsOn',retained.ends_on,'draftRevision',draft.revision::text,'draftOperationId',draft.operation_id,
  'fileSha256',retained.file_sha256,'rowsSha256',retained.rows_sha256,'openingCents',retained.opening_cents::text,
  'closingCents',retained.closing_cents::text,'statementDifferenceCents',retained.statement_difference_cents::text,
  'cutoverId',cutover.id,'openingApprovalId',approval.id,'openingSourceMaterialSha256',approval.source_material_sha256,
  'openingPlanSha256',approval.plan_sha256,'openingChannelVersionId',bank->>'channelVersionId',
  'openingBankEvidenceSha256',encode(sha256(convert_to(bank::text,'UTF8')),'hex'),'openingStockCents',bank->>'bookCents',
  'openingTimingSources',bank->'timing','ledgerSourceSha256',book.source_hash,
  'bookCents',book.balance::text,'supportedOutstandingCents',evidence.supported::text,
  'bookDifferenceCents',(book.balance-retained.closing_cents-evidence.supported)::text,'timingItems',evidence.timing,
  'allocations',draft.allocations,'openingAllocations',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'statementRowId',x->>'reference',x->>'sha256'),'[]'::jsonb) FROM jsonb_array_elements(opening_allocations) x),
  'checks',to_jsonb(checks),'readyForApprovalReview',opening_ties AND statement_ties AND rows_matched AND timing_supported AND book_ties AND book_sources_tie AND allocations_valid AND notes_valid)
 INTO review FROM checks CROSS JOIN book CROSS JOIN evidence;
 RETURN review||jsonb_build_object('planSha256',encode(sha256(convert_to(review::text,'UTF8')),'hex'));
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_TIMING_DATE_REQUIRED';
END $plan$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.initial_statement_plan_v2(uuid,uuid,bigint,jsonb,jsonb,text),crest_private.statement_plan_v3(uuid,uuid,bigint,uuid,jsonb,jsonb,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.initial_statement_plan_v2(uuid,uuid,bigint,jsonb,jsonb,text),crest_private.statement_plan_v3(uuid,uuid,bigint,uuid,jsonb,jsonb,text) TO crest_finance_account_owner,crest_finance_integrity_owner;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.recheck_statement_reconciliation_chain(requested_business uuid,requested_previous uuid,zone text)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $chain$
DECLARE selected uuid:=requested_previous; ids uuid[]:=ARRAY[]::uuid[]; ancestor uuid;
 retained crest.statement_reconciliations; latest_generation bigint; latest_revision bigint; notes jsonb; checked jsonb;
BEGIN
 IF requested_business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='STATEMENT_RECONCILIATION_BUSINESS_REQUIRED';
 END IF;
 WHILE selected IS NOT NULL LOOP
  IF selected=ANY(ids) OR cardinality(ids)>=1200 THEN
   RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='STATEMENT_RECONCILIATION_CHAIN_LIMIT';
  END IF;
  SELECT * INTO retained FROM crest.statement_reconciliations r WHERE(r.business_id,r.id)=(requested_business,selected);
  IF retained.id IS NULL OR retained.plan->>'scope' NOT IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED';
  END IF;
  ids:=array_prepend(selected,ids);
  selected:=CASE WHEN retained.plan->>'scope'='continuous_dedicated_statement_review' THEN(retained.plan->>'previousReconciliationId')::uuid ELSE NULL END;
 END LOOP;
 FOREACH ancestor IN ARRAY ids LOOP
  SELECT * INTO STRICT retained FROM crest.statement_reconciliations r WHERE(r.business_id,r.id)=(requested_business,ancestor);
  SELECT max(r.generation) INTO latest_generation FROM crest.statement_reconciliations r WHERE(r.business_id,r.statement_id)=(requested_business,retained.statement_id);
  SELECT max(d.revision) INTO latest_revision FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.statement_id)=(requested_business,retained.statement_id);
  IF retained.generation<>latest_generation OR retained.draft_revision<>latest_revision THEN
   RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('kind',x->>'kind','expectedClearOn',x->>'expectedClearOn','reason',x->>'reason')||
   CASE WHEN x->>'kind'='movement' THEN jsonb_build_object('movementId',x->>'movementId') ELSE jsonb_build_object('reference',x->>'reference','sha256',x->>'sha256') END
   ORDER BY x->>'kind',x->>'movementId',x->>'reference',x->>'sha256'),'[]'::jsonb) INTO notes FROM jsonb_array_elements(retained.plan->'timingItems') x;
  IF retained.plan->>'scope'='opening_dedicated_statement_review' THEN
   checked:=crest_private.initial_statement_plan_v2(requested_business,retained.statement_id,retained.draft_revision,retained.plan->'openingAllocations',notes,zone);
  ELSE
   checked:=crest_private.statement_plan_v3(requested_business,retained.statement_id,retained.draft_revision,(retained.plan->>'previousReconciliationId')::uuid,retained.plan->'openingAllocations',notes,zone);
  END IF;
  IF checked->'readyForApprovalReview' IS DISTINCT FROM 'true'::jsonb OR checked IS DISTINCT FROM retained.plan THEN
   RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED';
  END IF;
 END LOOP;
END $chain$;
REVOKE ALL ON FUNCTION crest_private.recheck_statement_reconciliation_chain(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.recheck_statement_reconciliation_chain(uuid,uuid,text) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.review_fictional_statement_reconciliation_v3(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid,
 requested_revision bigint,requested_previous uuid,opening_allocations jsonb,timing_evidence jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE authority jsonb; result jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_RECONCILIATION_READ_COMMITTED_REQUIRED';
 END IF;
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_private.recheck_statement_reconciliation_chain(requested_business,requested_previous,authority->>'timezone');
 result:=crest_private.statement_plan_v3(requested_business,requested_statement,requested_revision,requested_previous,opening_allocations,timing_evidence,authority->>'timezone');
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $review$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.review_fictional_statement_reconciliation_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.review_fictional_statement_reconciliation_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,jsonb,jsonb) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270327180000_continuing_statement_reconciliation_review.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270328180000_continuing_statement_reconciliation_approval.sql
-- HELD version3 approval shares account generations and retained match tables.
-- Legacy guards remain except exact v3 dispatch, whose complete proof is below.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(schema_version) ON crest_private.operations TO crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_initial_reconciliation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE row_id uuid; r crest.statement_reconciliations; receipt jsonb; prior jsonb;
BEGIN
 IF TG_TABLE_NAME='statement_reconciliations' THEN row_id:=NEW.id; ELSE row_id:=NEW.reconciliation_id; END IF;
 SELECT * INTO STRICT r FROM crest.statement_reconciliations a WHERE (a.business_id,a.id)=(NEW.business_id,row_id);
 receipt:=crest_private.initial_reconciliation_receipt(r);
 SELECT crest_private.initial_reconciliation_receipt(a) INTO prior FROM crest.statement_reconciliations a
 WHERE (a.business_id,a.account_id,a.generation)=(r.business_id,r.account_id,r.generation-1);
 IF (r.generation<>1) IS DISTINCT FROM (prior IS NOT NULL)
  OR prior IS NOT NULL AND prior->>'statementId' IS DISTINCT FROM r.statement_id::text
   AND r.plan->>'scope' IS DISTINCT FROM 'continuous_dedicated_statement_review'
  OR r.plan->'readyForApprovalReview' IS DISTINCT FROM 'true'::jsonb
  OR r.plan->>'planSha256' IS DISTINCT FROM encode(sha256(convert_to((r.plan-'planSha256')::text,'UTF8')),'hex')
  OR r.plan->>'businessId' IS DISTINCT FROM r.business_id::text OR r.plan->>'statementId' IS DISTINCT FROM r.statement_id::text
  OR r.plan->>'accountId' IS DISTINCT FROM r.account_id::text OR r.plan->>'draftRevision' IS DISTINCT FROM r.draft_revision::text
  OR NOT EXISTS(SELECT FROM crest.statement_match_draft_revisions d WHERE (d.business_id,d.statement_id,d.revision)=
    (r.business_id,r.statement_id,r.draft_revision) AND d.allocations=r.plan->'allocations' AND d.operation_id::text=r.plan->>'draftOperationId')
  OR EXISTS(
   WITH intended AS (SELECT (x->>'statementRowId')::uuid AS statement_row_id,(x->>'movementId')::uuid AS movement_id,
    (x->>'signedCents')::bigint AS signed_cents FROM jsonb_array_elements(r.plan->'allocations') x),
   retained AS (SELECT a.statement_row_id,a.movement_id,a.signed_cents FROM crest.statement_reconciliation_allocations a
    WHERE (a.business_id,a.reconciliation_id)=(r.business_id,r.id))
   (SELECT * FROM intended EXCEPT ALL SELECT * FROM retained) UNION ALL (SELECT * FROM retained EXCEPT ALL SELECT * FROM intended))
  OR NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a
   ON (a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
   WHERE (o.business_id,o.operation_id,o.actor_id)=(r.business_id,r.operation_id,r.approved_by)
    AND o.command_type='finance.statement_reconciliation.approve' AND o.state='committed' AND o.result=receipt
    AND a.entity_kind='statement_reconciliations' AND a.entity_id=r.id AND a.entity_version=r.generation
    AND a.action='review' AND a.reason=r.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',prior,'after',receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_APPROVAL_PROOF_REQUIRED'; END IF;
 RETURN NULL;
END $verify$;
CREATE OR REPLACE FUNCTION crest_private.verify_opening_statement_reconciliation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE record_id uuid; retained crest.statement_reconciliations; statement crest.statement_imports;
 cutover crest.opening_cutovers; approval crest.opening_journal_approvals; bank jsonb; plan jsonb; valid boolean;
BEGIN
 IF TG_TABLE_NAME='statement_reconciliations' THEN record_id:=NEW.id; ELSE record_id:=NEW.reconciliation_id; END IF;
 SELECT * INTO STRICT retained FROM crest.statement_reconciliations r WHERE(r.business_id,r.id)=(NEW.business_id,record_id);
 plan:=retained.plan;
 -- Version3 is independently checked by the continuous reconciliation proof.
 IF plan->>'scope'='continuous_dedicated_statement_review' THEN RETURN NULL; END IF;
 IF plan->>'scope' IS DISTINCT FROM 'opening_dedicated_statement_review' THEN
  IF TG_TABLE_NAME='statement_reconciliation_opening_allocations' THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_APPROVAL_PROOF_REQUIRED';
  END IF;
  RETURN NULL;
 END IF;
 SELECT * INTO STRICT statement FROM crest.statement_imports s WHERE(s.business_id,s.id)=(retained.business_id,retained.statement_id);
 SELECT * INTO STRICT cutover FROM crest.opening_cutovers c WHERE c.business_id=retained.business_id;
 SELECT * INTO STRICT approval FROM crest.opening_journal_approvals a WHERE(a.business_id,a.id)=(retained.business_id,cutover.approval_id);
 SELECT x INTO bank FROM jsonb_array_elements(approval.source_material->'context'->'worksheet'->'banks') x
  JOIN crest.money_channel_versions c ON(c.business_id,c.id)=(retained.business_id,statement.channel_version_id)
  WHERE x->>'channelId'=c.channel_id::text AND x->>'accountId'=statement.account_id::text AND c.ownership_scope='dedicated_business';
 PERFORM crest_private.verify_opening_posting_history(retained.business_id,cutover.id);
 IF bank IS NULL OR plan->'schemaVersion' IS DISTINCT FROM '2'::jsonb
  OR statement.account_id<>retained.account_id OR statement.starts_on<>cutover.cutover_on
  OR(plan->>'cutoverId',plan->>'openingApprovalId',plan->>'openingSourceMaterialSha256',plan->>'openingPlanSha256',
     plan->>'openingChannelVersionId',plan->>'openingBankEvidenceSha256',plan->>'openingStockCents') IS DISTINCT FROM
   (cutover.id::text,approval.id::text,approval.source_material_sha256,approval.plan_sha256,bank->>'channelVersionId',
    encode(sha256(convert_to(bank::text,'UTF8')),'hex'),bank->>'bookCents')
  OR plan->'openingTimingSources' IS DISTINCT FROM bank->'timing'
  OR(plan->>'startsOn',plan->>'endsOn',plan->>'channelVersionId',plan->>'fileSha256',plan->>'rowsSha256',plan->>'openingCents',plan->>'closingCents')
   IS DISTINCT FROM(statement.starts_on::text,statement.ends_on::text,statement.channel_version_id::text,statement.file_sha256,statement.rows_sha256,
    statement.opening_cents::text,statement.closing_cents::text)
  OR statement.opening_cents::numeric<>(bank->>'statementCents')::numeric OR statement.statement_difference_cents<>0
  OR plan->'checks' IS DISTINCT FROM '{"opening_ties":true,"statement_ties":true,"rows_matched":true,"timing_supported":true,"book_ties":true,"book_sources_tie":true,"allocations_valid":true,"notes_valid":true}'::jsonb
  OR EXISTS(
   WITH intended AS(SELECT(x->>'statementRowId')::uuid AS row_id,(plan->>'cutoverId')::uuid AS cutover_id,
    x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'signedCents')::bigint AS cents FROM jsonb_array_elements(plan->'openingAllocations') x),
   saved AS(SELECT a.statement_row_id,a.cutover_id,a.reference,a.sha256,a.signed_cents FROM crest.statement_reconciliation_opening_allocations a
    WHERE(a.business_id,a.reconciliation_id)=(retained.business_id,retained.id))
   (SELECT * FROM intended EXCEPT ALL SELECT * FROM saved) UNION ALL(SELECT * FROM saved EXCEPT ALL SELECT * FROM intended))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_APPROVAL_PROOF_REQUIRED'; END IF;
 -- Independently derive remaining source amounts and row capacities from actual
 -- retained children and origins, rather than trusting the plan's boolean flags.
 WITH rows AS MATERIALIZED(
  SELECT s.id,s.statement_on,s.signed_cents::numeric AS cents FROM crest.statement_import_rows s
  WHERE(s.business_id,s.statement_id)=(retained.business_id,retained.statement_id)
 ), ordinary AS MATERIALIZED(
  SELECT a.statement_row_id AS row_id,a.movement_id AS source_id,a.signed_cents::numeric AS cents FROM crest.statement_reconciliation_allocations a
  WHERE(a.business_id,a.reconciliation_id)=(retained.business_id,retained.id)
 ), opening_matches AS MATERIALIZED(
  SELECT a.statement_row_id AS row_id,a.reference,a.sha256,a.signed_cents::numeric AS cents FROM crest.statement_reconciliation_opening_allocations a
  WHERE(a.business_id,a.reconciliation_id)=(retained.business_id,retained.id)
 ), movements AS MATERIALIZED(
  SELECT m.id,e.id AS event_id,e.effective_on,m.signed_cents::numeric AS cents FROM crest.money_movements m
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=retained.business_id AND m.account_id=retained.account_id AND e.effective_on BETWEEN cutover.cutover_on AND statement.ends_on
 ), origins AS MATERIALIZED(
  SELECT x->>'reference' AS reference,x->>'sha256' AS sha256,(x->>'cents')::numeric AS cents FROM jsonb_array_elements(bank->'timing') x
 ), remaining AS MATERIALIZED(
  SELECT 'movement' AS kind,m.id AS movement_id,NULL::text AS reference,NULL::text AS sha256,m.event_id,m.effective_on,m.cents,
   m.cents-coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.source_id=m.id),0) AS cents_left FROM movements m
  UNION ALL SELECT 'opening',NULL,o.reference,o.sha256,NULL,cutover.cutover_on,o.cents,
   o.cents-coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE(a.reference,a.sha256)=(o.reference,o.sha256)),0) FROM origins o
 ), timing AS MATERIALIZED(
  SELECT x->>'kind' AS kind,(x->>'movementId')::uuid AS movement_id,x->>'reference' AS reference,x->>'sha256' AS sha256,
   (x->>'eventId')::uuid AS event_id,(x->>'effectiveOn')::date AS effective_on,(x->>'signedCents')::numeric AS cents,
   (x->>'expectedClearOn')::date AS clear_on,x->'reason' AS reason FROM jsonb_array_elements(plan->'timingItems') x
 ), book AS(
  SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0) AS balance,
   encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(e.id,e.group_id,e.template,e.template_version,e.effective_on,
    j.id,l.id,l.account_id,l.debit_cents::text,l.credit_cents::text) ORDER BY e.effective_on,e.id,j.id,l.id),'[]'::jsonb)::text,'UTF8')),'hex') AS hash
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=retained.business_id AND l.account_id=retained.account_id AND e.effective_on<=statement.ends_on
 )
 SELECT book.hash=plan->>'ledgerSourceSha256' AND book.balance::text=plan->>'bookCents'
  AND book.balance=(bank->>'bookCents')::numeric+coalesce((SELECT sum(m.cents) FROM movements m),0)
  AND book.balance=statement.closing_cents::numeric+coalesce((SELECT sum(t.cents) FROM timing t),0)
  AND coalesce((SELECT sum(t.cents) FROM timing t),0)::text=plan->>'supportedOutstandingCents'
  AND plan->>'bookDifferenceCents'='0' AND plan->>'statementDifferenceCents'='0'
  AND NOT EXISTS(SELECT FROM rows r WHERE r.cents<>coalesce((SELECT sum(a.cents) FROM ordinary a WHERE a.row_id=r.id),0)+coalesce((SELECT sum(a.cents) FROM opening_matches a WHERE a.row_id=r.id),0))
  AND NOT EXISTS(SELECT FROM ordinary a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN movements m ON m.id=a.source_id
   WHERE r.id IS NULL OR m.id IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(m.cents) OR m.effective_on>r.statement_on)
  AND NOT EXISTS(SELECT FROM opening_matches a LEFT JOIN rows r ON r.id=a.row_id LEFT JOIN origins o ON(o.reference,o.sha256)=(a.reference,a.sha256)
   WHERE r.id IS NULL OR o.reference IS NULL OR sign(a.cents)<>sign(r.cents) OR sign(a.cents)<>sign(o.cents))
  AND NOT EXISTS(SELECT FROM remaining r WHERE abs(r.cents_left)>abs(r.cents) OR r.cents_left<>0 AND sign(r.cents_left)<>sign(r.cents))
  AND NOT EXISTS(SELECT FROM timing t WHERE t.clear_on<=statement.ends_on OR crest_private.opening_worksheet_note(t.reason) IS NOT TRUE)
  AND NOT EXISTS(SELECT FROM timing t GROUP BY t.kind,t.movement_id,t.reference,t.sha256 HAVING count(*)<>1)
  AND NOT EXISTS(
   (SELECT r.kind,r.movement_id,r.reference,r.sha256,r.event_id,r.effective_on,r.cents_left FROM remaining r WHERE r.cents_left<>0
    EXCEPT ALL SELECT t.kind,t.movement_id,t.reference,t.sha256,t.event_id,t.effective_on,t.cents FROM timing t)
   UNION ALL(SELECT t.kind,t.movement_id,t.reference,t.sha256,t.event_id,t.effective_on,t.cents FROM timing t
    EXCEPT ALL SELECT r.kind,r.movement_id,r.reference,r.sha256,r.event_id,r.effective_on,r.cents_left FROM remaining r WHERE r.cents_left<>0))
 INTO valid FROM book;
 IF valid IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_RECONCILIATION_APPROVAL_PROOF_REQUIRED'; END IF;
 RETURN NULL;
END $verify$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.approve_fictional_statement_reconciliation_v3(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,
 requested_operation uuid,requested_reconciliation uuid,requested_statement uuid,requested_revision bigint,requested_previous uuid,
 expected_generation bigint,expected_plan_sha256 text,opening_allocations jsonb,timing_evidence jsonb,approval_reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $approve$
DECLARE digest text; claimed uuid; saved record; computed_plan jsonb; previous crest.statement_reconciliations;
 approved crest.statement_reconciliations; receipt jsonb; account uuid; latest_for_statement crest.statement_reconciliations;
BEGIN
 IF requested_operation IS NULL OR requested_reconciliation IS NULL OR requested_statement IS NULL OR requested_revision IS NULL
  OR requested_revision<1 OR expected_generation IS NULL OR expected_generation NOT BETWEEN 0 AND 9223372036854775806
  OR expected_plan_sha256 IS NULL OR expected_plan_sha256!~'^[a-f0-9]{64}$'
  OR jsonb_typeof(opening_allocations) IS DISTINCT FROM 'array' OR octet_length(opening_allocations::text)>1048576
  OR jsonb_typeof(timing_evidence) IS DISTINCT FROM 'array' OR octet_length(timing_evidence::text)>131072
  OR approval_reason IS NULL OR char_length(approval_reason) NOT BETWEEN 1 AND 1000 OR approval_reason<>btrim(approval_reason)
  OR approval_reason~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_APPROVAL_INPUT_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.statement_reconciliation.approve.continuous',3,requested_business,
  expected_actor,expected_epoch,requested_reconciliation,requested_statement,requested_revision,requested_previous,expected_generation,expected_plan_sha256,
  opening_allocations,timing_evidence,approval_reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.statement_reconciliation.approve',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.result INTO saved FROM crest_private.operations o
  WHERE (o.business_id,o.operation_id,o.actor_id)=(requested_business,requested_operation,expected_actor)
   AND o.command_type='finance.statement_reconciliation.approve' AND o.recovery_epoch=expected_epoch AND o.state='committed';
  IF NOT FOUND OR saved.payload_hash IS DISTINCT FROM digest
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 computed_plan:=crest_commands.review_fictional_statement_reconciliation_v3($1,$2,$3,$4,$5,$6,$7,$8,
  requested_statement,requested_revision,requested_previous,opening_allocations,timing_evidence);
 IF computed_plan->'readyForApprovalReview' IS DISTINCT FROM 'true'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_NEEDS_REVIEW'; END IF;
 IF computed_plan->>'planSha256' IS DISTINCT FROM expected_plan_sha256
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_PLAN_CHANGED'; END IF;
 account:=(computed_plan->>'accountId')::uuid;
 SELECT * INTO previous FROM crest.statement_reconciliations a WHERE (a.business_id,a.account_id)=(requested_business,account)
  ORDER BY a.generation DESC LIMIT 1;
 IF coalesce(previous.generation,0)<>expected_generation
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_RECONCILIATION_GENERATION_CHANGED'; END IF;
 IF EXISTS(SELECT FROM crest.statement_reconciliations r JOIN crest.statement_imports s ON(s.business_id,s.id)=(r.business_id,r.statement_id)
  WHERE r.business_id=requested_business AND r.account_id=account AND r.statement_id<>requested_statement
   AND s.starts_on<=(computed_plan->>'endsOn')::date AND s.ends_on>=(computed_plan->>'startsOn')::date) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_OVERLAPPING_APPROVAL';
 END IF;
 SELECT * INTO latest_for_statement FROM crest.statement_reconciliations r WHERE(r.business_id,r.statement_id)=(requested_business,requested_statement) ORDER BY r.generation DESC LIMIT 1;
 IF latest_for_statement.plan->>'planSha256'=expected_plan_sha256
 THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='STATEMENT_RECONCILIATION_ALREADY_CURRENT'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 INSERT INTO crest.statement_reconciliations(id,business_id,account_id,statement_id,draft_revision,generation,operation_id,approved_by,reason,plan)
 VALUES(requested_reconciliation,requested_business,account,requested_statement,requested_revision,expected_generation+1,
  requested_operation,expected_actor,approval_reason,computed_plan) RETURNING * INTO approved;
 INSERT INTO crest.statement_reconciliation_allocations(business_id,reconciliation_id,statement_id,statement_row_id,movement_id,signed_cents)
 SELECT requested_business,requested_reconciliation,requested_statement,(x->>'statementRowId')::uuid,(x->>'movementId')::uuid,
  (x->>'signedCents')::bigint FROM jsonb_array_elements(computed_plan->'allocations') x;
 INSERT INTO crest.statement_reconciliation_opening_allocations(business_id,reconciliation_id,statement_id,statement_row_id,cutover_id,reference,sha256,signed_cents)
 SELECT requested_business,requested_reconciliation,requested_statement,(x->>'statementRowId')::uuid,(computed_plan->>'cutoverId')::uuid,
  x->>'reference',x->>'sha256',(x->>'signedCents')::bigint FROM jsonb_array_elements(computed_plan->'openingAllocations') x;
 receipt:=crest_private.initial_reconciliation_receipt(approved);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'statement_reconciliations',approved.id,approved.generation,
  'review',approval_reason,jsonb_build_object('schemaVersion',1,'before',CASE WHEN previous.id IS NOT NULL
   THEN crest_private.initial_reconciliation_receipt(previous) END,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
  WHERE business_id=requested_business AND operation_id=requested_operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $approve$;
CREATE FUNCTION crest_commands.lookup_fictional_statement_reconciliation_v3(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,
 requested_operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE existing crest_private.operations;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF requested_operation IS NULL OR original_epoch IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_APPROVAL_INPUT_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(requested_business,requested_operation,expected_actor)
  AND o.command_type='finance.statement_reconciliation.approve' AND o.state='committed'
  AND EXISTS(SELECT FROM crest.statement_reconciliations a WHERE(a.business_id,a.operation_id,a.approved_by)=(o.business_id,o.operation_id,o.actor_id)
   AND a.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review'));
 IF existing.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=expected_epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF existing.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',existing.result);
END $lookup$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_continuing_statement_reconciliation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE record_id uuid; retained crest.statement_reconciliations; actual_opening jsonb; notes jsonb; checked jsonb;
 zone text; previous_business text;
BEGIN
 IF TG_TABLE_NAME='statement_reconciliations' THEN record_id:=NEW.id; ELSE record_id:=NEW.reconciliation_id; END IF;
 SELECT * INTO STRICT retained FROM crest.statement_reconciliations r WHERE(r.business_id,r.id)=(NEW.business_id,record_id);
 IF retained.plan->>'scope' IS DISTINCT FROM 'continuous_dedicated_statement_review' THEN RETURN NULL; END IF;
 IF retained.plan->'schemaVersion' IS DISTINCT FROM '3'::jsonb
  OR EXISTS(SELECT FROM crest.statement_reconciliation_opening_allocations a WHERE(a.business_id,a.reconciliation_id)=(retained.business_id,retained.id)
   AND a.cutover_id::text IS DISTINCT FROM retained.plan->>'cutoverId')
  OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(retained.business_id,retained.operation_id,retained.approved_by)
   AND o.command_type='finance.statement_reconciliation.approve' AND o.schema_version=1 AND o.result_schema_version=1 AND o.state='committed')
  OR EXISTS(SELECT FROM crest.statement_reconciliations r JOIN crest.statement_imports s ON(s.business_id,s.id)=(r.business_id,r.statement_id)
   WHERE r.business_id=retained.business_id AND r.account_id=retained.account_id AND r.statement_id<>retained.statement_id
    AND s.starts_on<=(retained.plan->>'endsOn')::date AND s.ends_on>=(retained.plan->>'startsOn')::date) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_CONTINUOUS_PROOF_REQUIRED';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('statementRowId',a.statement_row_id,'reference',a.reference,'sha256',a.sha256,'signedCents',a.signed_cents::text)
  ORDER BY a.statement_row_id::text,a.reference,a.sha256),'[]'::jsonb) INTO actual_opening FROM crest.statement_reconciliation_opening_allocations a
 WHERE(a.business_id,a.reconciliation_id)=(retained.business_id,retained.id);
 SELECT coalesce(jsonb_agg(jsonb_build_object('kind',x->>'kind','expectedClearOn',x->>'expectedClearOn','reason',x->>'reason')||
  CASE WHEN x->>'kind'='movement' THEN jsonb_build_object('movementId',x->>'movementId') ELSE jsonb_build_object('reference',x->>'reference','sha256',x->>'sha256') END
  ORDER BY x->>'kind',x->>'movementId',x->>'reference',x->>'sha256'),'[]'::jsonb) INTO notes FROM jsonb_array_elements(retained.plan->'timingItems') x;
 SELECT c.time_zone INTO STRICT zone FROM crest.opening_cutovers c WHERE c.business_id=retained.business_id;
 previous_business:=current_setting('crest.business_id',true);
 PERFORM set_config('crest.business_id',retained.business_id::text,true);
 PERFORM crest_private.recheck_statement_reconciliation_chain(retained.business_id,(retained.plan->>'previousReconciliationId')::uuid,zone);
 checked:=crest_private.statement_plan_v3(retained.business_id,retained.statement_id,retained.draft_revision,(retained.plan->>'previousReconciliationId')::uuid,actual_opening,notes,zone);
 PERFORM set_config('crest.business_id',coalesce(previous_business,''),true);
 IF checked->'readyForApprovalReview' IS DISTINCT FROM 'true'::jsonb OR checked IS DISTINCT FROM retained.plan THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_CONTINUOUS_PROOF_REQUIRED';
 END IF;
 RETURN NULL;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_continuing_statement_reconciliation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_continuing_statement_reconciliation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER continuous_reconciliation_parent_proof AFTER INSERT ON crest.statement_reconciliations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_continuing_statement_reconciliation();
CREATE CONSTRAINT TRIGGER continuous_reconciliation_ordinary_proof AFTER INSERT ON crest.statement_reconciliation_allocations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_continuing_statement_reconciliation();
CREATE CONSTRAINT TRIGGER continuous_reconciliation_opening_proof AFTER INSERT ON crest.statement_reconciliation_opening_allocations
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_continuing_statement_reconciliation();
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_statement_reconciliation_v3(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE authority jsonb; retained crest.statement_reconciliations; notes jsonb; checked jsonb; latest_revision bigint;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_RECONCILIATION_READ_COMMITTED_REQUIRED';
 END IF;
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 SELECT * INTO retained FROM crest.statement_reconciliations r WHERE(r.business_id,r.statement_id)=(requested_business,requested_statement)
  AND r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') ORDER BY r.generation DESC LIMIT 1;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent'); END IF;
 SELECT max(d.revision) INTO latest_revision FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.statement_id)=(requested_business,requested_statement);
 SELECT coalesce(jsonb_agg(jsonb_build_object('kind',x->>'kind','expectedClearOn',x->>'expectedClearOn','reason',x->>'reason')||
  CASE WHEN x->>'kind'='movement' THEN jsonb_build_object('movementId',x->>'movementId') ELSE jsonb_build_object('reference',x->>'reference','sha256',x->>'sha256') END
  ORDER BY x->>'kind',x->>'movementId',x->>'reference',x->>'sha256'),'[]'::jsonb) INTO notes FROM jsonb_array_elements(retained.plan->'timingItems') x;
 BEGIN
  IF retained.plan->>'scope'='opening_dedicated_statement_review' THEN
   checked:=crest_private.initial_statement_plan_v2(requested_business,requested_statement,latest_revision,retained.plan->'openingAllocations',notes,authority->>'timezone');
  ELSE
   PERFORM crest_private.recheck_statement_reconciliation_chain(requested_business,(retained.plan->>'previousReconciliationId')::uuid,authority->>'timezone');
   checked:=crest_private.statement_plan_v3(requested_business,requested_statement,latest_revision,(retained.plan->>'previousReconciliationId')::uuid,retained.plan->'openingAllocations',notes,authority->>'timezone');
  END IF;
 EXCEPTION WHEN serialization_failure THEN
  IF SQLERRM<>'STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED' THEN RAISE; END IF;
  PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  RETURN jsonb_build_object('state','needs_review','receipt',crest_private.initial_reconciliation_receipt(retained),'currentPlanSha256',NULL,'reason','ancestor');
 END;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('state',CASE WHEN checked->'readyForApprovalReview'='true'::jsonb AND checked=retained.plan THEN 'current' ELSE 'needs_review' END,
  'receipt',crest_private.initial_reconciliation_receipt(retained),'currentPlanSha256',checked->>'planSha256');
END $read$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.approve_fictional_statement_reconciliation_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,text,jsonb,jsonb,text),
 crest_commands.lookup_fictional_statement_reconciliation_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid),
 crest_commands.read_fictional_statement_reconciliation_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.approve_fictional_statement_reconciliation_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,text,jsonb,jsonb,text),
 crest_commands.lookup_fictional_statement_reconciliation_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid),
 crest_commands.read_fictional_statement_reconciliation_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270328180000_continuing_statement_reconciliation_approval.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270329180000_statement_reconciliation_workspace.sql
-- HELD scoped statement directory and selected-statement preparation inventory.
-- Listing an approval is not a claim that it is still current.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_reconciliation_statements(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,after_statement uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $list$
DECLARE authority jsonb; cursor_row crest.statement_imports; result jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 IF after_statement IS NOT NULL THEN
  SELECT * INTO cursor_row FROM crest.statement_imports s WHERE(s.business_id,s.id)=(requested_business,after_statement);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_RECONCILIATION_CURSOR_REQUIRED'; END IF;
 END IF;
 WITH page AS MATERIALIZED(
  SELECT s.*,a.code,v.name,c.label,c.masked_suffix,
   (SELECT crest_private.initial_reconciliation_receipt(r) FROM crest.statement_reconciliations r
    WHERE(r.business_id,r.statement_id)=(s.business_id,s.id) AND r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') ORDER BY r.generation DESC LIMIT 1) AS approval
  FROM crest.statement_imports s JOIN crest.accounts a ON(a.business_id,a.id)=(s.business_id,s.account_id)
  JOIN LATERAL(SELECT av.name FROM crest.account_versions av WHERE(av.business_id,av.account_id)=(a.business_id,a.id) ORDER BY av.version DESC LIMIT 1) v ON true
  JOIN crest.money_channel_versions c ON(c.business_id,c.id)=(s.business_id,s.channel_version_id)
  WHERE s.business_id=requested_business AND(after_statement IS NULL OR(s.ends_on,s.starts_on,s.id)<(cursor_row.ends_on,cursor_row.starts_on,cursor_row.id))
  ORDER BY s.ends_on DESC,s.starts_on DESC,s.id DESC LIMIT 41
 )
 SELECT jsonb_build_object('schemaVersion',1,'businessId',requested_business,'afterStatementId',after_statement,
  'hasMore',(SELECT count(*)>40 FROM page),'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('statementId',s.id,'accountId',s.account_id,
   'accountCode',s.code,'accountName',s.name,'channelLabel',s.label,'maskedSuffix',s.masked_suffix,'startsOn',s.starts_on,'endsOn',s.ends_on,
   'openingCents',s.opening_cents::text,'closingCents',s.closing_cents::text,'statementDifferenceCents',s.statement_difference_cents::text,
   'rowCount',s.row_count,'approval',s.approval) ORDER BY s.ends_on DESC,s.starts_on DESC,s.id DESC)
   FROM(SELECT * FROM page ORDER BY ends_on DESC,starts_on DESC,id DESC LIMIT 40) s),'[]'::jsonb)) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $list$;

CREATE FUNCTION crest_commands.read_fictional_reconciliation_workspace(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $workspace$
DECLARE authority jsonb; statement crest.statement_imports; parent_statement crest.statement_imports; draft crest.statement_match_draft_revisions; parent crest.statement_reconciliations;
 channel crest.money_channel_versions; cutover crest.opening_cutovers; opening crest.opening_journal_approvals;
 retained crest.statement_reconciliations; preparation text; bank jsonb; parent_count integer; account_generation bigint;
 current_approval jsonb; history jsonb; history_more boolean; saved_review jsonb; result jsonb; checked jsonb; bank_sources jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_RECONCILIATION_READ_COMMITTED_REQUIRED';
 END IF;
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 SELECT * INTO statement FROM crest.statement_imports s WHERE(s.business_id,s.id)=(requested_business,requested_statement);
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent'); END IF;
 SELECT * INTO draft FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.statement_id)=(requested_business,requested_statement) ORDER BY d.revision DESC LIMIT 1;
 SELECT * INTO STRICT channel FROM crest.money_channel_versions c WHERE(c.business_id,c.id)=(requested_business,statement.channel_version_id);
 SELECT * INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=requested_business;
 SELECT coalesce(max(r.generation),0) INTO account_generation FROM crest.statement_reconciliations r WHERE(r.business_id,r.account_id)=(requested_business,statement.account_id);
 preparation:='opening_required';bank_sources:='[]'::jsonb;
 IF cutover.id IS NOT NULL THEN
  SELECT * INTO STRICT opening FROM crest.opening_journal_approvals a WHERE(a.business_id,a.id)=(requested_business,cutover.approval_id);
  SELECT x INTO bank FROM jsonb_array_elements(opening.source_material->'context'->'worksheet'->'banks') x
   WHERE x->>'channelId'=channel.channel_id::text AND x->>'accountId'=statement.account_id::text;
  IF bank IS NULL OR bank->>'state' NOT IN('verified','verified_zero') OR channel.ownership_scope<>'dedicated_business' THEN
   preparation:='bank_source_required';
  ELSE
   checked:=crest_private.fictional_opening_report_context(requested_business,statement.ends_on,authority->>'timezone');
   IF statement.starts_on=cutover.cutover_on THEN preparation:='initial';bank_sources:=bank->'timing';
   ELSE
    preparation:='previous_required';
    SELECT count(*) INTO parent_count FROM(
     SELECT DISTINCT ON(r.statement_id) r.id FROM crest.statement_reconciliations r JOIN crest.statement_imports s ON(s.business_id,s.id)=(r.business_id,r.statement_id)
     WHERE r.business_id=requested_business AND r.account_id=statement.account_id AND s.ends_on=statement.starts_on-1
      AND r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') ORDER BY r.statement_id,r.generation DESC
    ) eligible;
    IF parent_count>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_RECONCILIATION_PREVIOUS_AMBIGUOUS'; END IF;
    IF parent_count=1 THEN
     SELECT r.* INTO parent FROM crest.statement_reconciliations r JOIN crest.statement_imports s ON(s.business_id,s.id)=(r.business_id,r.statement_id)
     WHERE r.business_id=requested_business AND r.account_id=statement.account_id AND s.ends_on=statement.starts_on-1
      AND r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') ORDER BY r.generation DESC LIMIT 1;
     SELECT * INTO STRICT parent_statement FROM crest.statement_imports s WHERE(s.business_id,s.id)=(requested_business,parent.statement_id);
     preparation:='continuing';
     BEGIN PERFORM crest_private.recheck_statement_reconciliation_chain(requested_business,parent.id,authority->>'timezone');
     EXCEPTION WHEN serialization_failure THEN
      IF SQLERRM<>'STATEMENT_RECONCILIATION_ANCESTOR_REVIEW_REQUIRED' THEN RAISE; END IF;
      preparation:='ancestor_review_required';
     END;
     IF preparation='continuing' THEN
      SELECT coalesce(jsonb_agg(jsonb_build_object('reference',x->>'reference','sha256',x->>'sha256','cents',x->>'signedCents') ORDER BY x->>'reference',x->>'sha256'),'[]'::jsonb)
       INTO bank_sources FROM jsonb_array_elements(parent.plan->'timingItems') x WHERE x->>'kind'='opening';
     END IF;
    END IF;
   END IF;
  END IF;
 END IF;
 SELECT * INTO retained FROM crest.statement_reconciliations r WHERE(r.business_id,r.statement_id)=(requested_business,requested_statement)
  AND r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') ORDER BY r.generation DESC LIMIT 1;
 current_approval:=crest_commands.read_fictional_statement_reconciliation_v3($1,$2,$3,$4,$5,$6,$7,$8,requested_statement);
 SELECT coalesce(jsonb_agg(crest_private.initial_reconciliation_receipt(r) ORDER BY r.generation DESC),'[]'::jsonb),
  (SELECT count(*)>20 FROM crest.statement_reconciliations a WHERE(a.business_id,a.statement_id)=(requested_business,requested_statement)
   AND a.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review')) INTO history,history_more
 FROM(SELECT * FROM crest.statement_reconciliations a WHERE(a.business_id,a.statement_id)=(requested_business,requested_statement)
  AND a.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') ORDER BY a.generation DESC LIMIT 20) r;
 saved_review:=NULL;
 IF retained.id IS NOT NULL THEN
  SELECT jsonb_build_object('openingAllocations',retained.plan->'openingAllocations','timingEvidence',coalesce(jsonb_agg(jsonb_build_object('kind',x->>'kind','expectedClearOn',x->>'expectedClearOn','reason',x->>'reason')||
   CASE WHEN x->>'kind'='movement' THEN jsonb_build_object('movementId',x->>'movementId') ELSE jsonb_build_object('reference',x->>'reference','sha256',x->>'sha256') END ORDER BY x->>'kind',x->>'movementId',x->>'reference',x->>'sha256'),'[]'::jsonb))
   INTO saved_review FROM jsonb_array_elements(retained.plan->'timingItems') x;
 END IF;
 IF preparation IN('initial','continuing') AND(SELECT count(*) FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=requested_business AND m.account_id=statement.account_id AND(e.effective_on BETWEEN statement.starts_on AND statement.ends_on
   OR preparation='continuing' AND m.id IN(SELECT(x->>'movementId')::uuid FROM jsonb_array_elements(parent.plan->'timingItems') x WHERE x->>'kind'='movement')))>1000 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_RECONCILIATION_SOURCE_LIMIT';
 END IF;
 WITH allocations AS MATERIALIZED(
  SELECT(x->>'statementRowId')::uuid AS row_id,(x->>'movementId')::uuid AS movement_id,(x->>'signedCents')::numeric AS cents
  FROM jsonb_array_elements(coalesce(draft.allocations,'[]'::jsonb)) x
 ), money AS MATERIALIZED(
  SELECT m.id,e.id AS event_id,e.effective_on,e.template,e.refund_transfer_adjustment_id,m.signed_cents::numeric AS cents,d.external_id AS reference
  FROM crest.money_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  LEFT JOIN crest.external_money_evidence d ON(d.business_id,d.id)=(m.business_id,m.evidence_id)
  WHERE preparation IN('initial','continuing') AND m.business_id=requested_business AND m.account_id=statement.account_id AND e.effective_on BETWEEN statement.starts_on AND statement.ends_on
  UNION ALL
  SELECT m.id,e.id,e.effective_on,e.template,e.refund_transfer_adjustment_id,(x->>'signedCents')::numeric,d.external_id
  FROM jsonb_array_elements(coalesce(parent.plan->'timingItems','[]'::jsonb)) x
  JOIN crest.money_movements m ON(m.business_id,m.id)=(requested_business,(x->>'movementId')::uuid)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  LEFT JOIN crest.external_money_evidence d ON(d.business_id,d.id)=(m.business_id,m.evidence_id)
  WHERE preparation='continuing' AND x->>'kind'='movement' AND m.account_id=statement.account_id AND e.effective_on<statement.starts_on
 ), matched AS MATERIALIZED(
  SELECT m.*,coalesce((SELECT sum(a.cents) FROM allocations a WHERE a.movement_id=m.id),0) AS matched FROM money m
 ), rows AS MATERIALIZED(
  SELECT r.id,r.statement_on,r.signed_cents::numeric AS cents,coalesce((SELECT sum(a.cents) FROM allocations a WHERE a.row_id=r.id),0) AS matched
  FROM crest.statement_import_rows r WHERE(r.business_id,r.statement_id)=(requested_business,requested_statement)
 ), sources AS(
  SELECT 1 AS source_order,m.effective_on,m.id::text AS tie,
   jsonb_build_object('kind','movement','movementId',m.id,'eventId',m.event_id,'template',m.template,'effectiveOn',m.effective_on,
    'cents',m.cents::text,'matchedCents',m.matched::text,'remainingCents',(m.cents-m.matched)::text,'reference',m.reference,
    'label',CASE WHEN m.refund_transfer_adjustment_id IS NOT NULL THEN 'Refund transfer adjustment' ELSE CASE m.template WHEN 'P03' THEN 'Customer payment' WHEN 'P08' THEN 'Customer refund' WHEN 'P09' THEN 'Deposit return' WHEN 'P10' THEN 'Tip return' WHEN 'P11' THEN 'Payment correction' WHEN 'P12' THEN 'Paid expense' WHEN 'P15' THEN 'Supplier payment' ELSE 'Recorded bank movement' END END) AS value FROM matched m
  UNION ALL SELECT 0,cutover.cutover_on,(x->>'reference')||(x->>'sha256'),jsonb_build_object('kind','opening','reference',x->>'reference','sha256',x->>'sha256','effectiveOn',cutover.cutover_on,
   'cents',x->>'cents','matchedCents','0','remainingCents',x->>'cents','label','Opening uncleared item') FROM jsonb_array_elements(bank_sources) x
 )
 SELECT jsonb_build_object('state','loaded','schemaVersion',1,'businessId',requested_business,'observedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'statement',jsonb_build_object('statementId',statement.id,'accountId',statement.account_id,'channelVersionId',statement.channel_version_id,'startsOn',statement.starts_on,'endsOn',statement.ends_on,
   'openingCents',statement.opening_cents::text,'closingCents',statement.closing_cents::text,'statementDifferenceCents',statement.statement_difference_cents::text,'rowCount',statement.row_count,
   'fileSha256',statement.file_sha256,'rowsSha256',statement.rows_sha256,'dateConvention',statement.date_convention,'completenessEvidence',statement.completeness_evidence),
  'account',(SELECT jsonb_build_object('accountId',a.id,'code',a.code,'name',v.name,'channelLabel',channel.label,'maskedSuffix',channel.masked_suffix)
   FROM crest.accounts a JOIN LATERAL(SELECT av.name FROM crest.account_versions av WHERE(av.business_id,av.account_id)=(a.business_id,a.id) ORDER BY av.version DESC LIMIT 1) v ON true WHERE(a.business_id,a.id)=(requested_business,statement.account_id)),
  'accountGeneration',account_generation::text,'draft',CASE WHEN draft.statement_id IS NULL THEN NULL ELSE crest.statement_match_draft_receipt(draft) END,
  'preparation',jsonb_build_object('state',preparation,'previous',CASE WHEN parent.id IS NULL THEN NULL ELSE crest_private.initial_reconciliation_receipt(parent) END,
   'previousThroughOn',parent_statement.ends_on,'previousClosingCents',parent_statement.closing_cents::text),
  'sources',coalesce((SELECT jsonb_agg(s.value ORDER BY s.source_order,s.effective_on,s.tie) FROM sources s),'[]'::jsonb),
  'rows',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'statementOn',r.statement_on,'signedCents',r.cents::text,'matchedCents',r.matched::text,'remainingCents',(r.cents-r.matched)::text) ORDER BY r.statement_on,r.id),'[]'::jsonb) FROM rows r),
  'ordinaryMatchesSupported',preparation IN('initial','continuing') AND NOT EXISTS(SELECT FROM allocations a LEFT JOIN money m ON m.id=a.movement_id LEFT JOIN rows r ON r.id=a.row_id
    WHERE m.id IS NULL OR r.id IS NULL OR m.effective_on>r.statement_on OR sign(a.cents)<>sign(m.cents) OR sign(a.cents)<>sign(r.cents))
    AND NOT EXISTS(SELECT FROM matched m WHERE abs(m.matched)>abs(m.cents)),
  'current',current_approval,'history',history,'historyHasMore',history_more,'savedReview',saved_review) INTO result;
 IF jsonb_array_length(result->'rows')<>statement.row_count OR jsonb_array_length(result->'sources')>1040 THEN
  RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_RECONCILIATION_SOURCE_LIMIT';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $workspace$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_reconciliation_statements(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid),
 crest_commands.read_fictional_reconciliation_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_reconciliation_statements(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid),
 crest_commands.read_fictional_reconciliation_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;

RESET ROLE;
-- END REVIEWED planning/proposals/20270329180000_statement_reconciliation_workspace.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270330180000_reconciliation_original_recovery.sql
-- HELD original lookup and recently authenticated retirement for draft/approval.
-- Retirement occupies the original operation identity; it never deletes history.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(payload_hash) ON crest_private.operations TO crest_finance_integrity_owner;
CREATE POLICY reconciliation_retire_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.reconciliation.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid);
CREATE POLICY reconciliation_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.reconciliation.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY reconciliation_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.reconciliation.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.reconciliation.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY reconciliation_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id AND o.id=audit_events.entity_id AND o.command_type='finance.reconciliation.retire' AND o.state='pending'));
CREATE POLICY reconciliation_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.reconciliation.retire');
CREATE POLICY reconciliation_retire_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND action='retire' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.id=audit_events.entity_id AND o.command_type='finance.reconciliation.retire'));
CREATE FUNCTION crest_private.reconciliation_recovery_reference(kind text,operation uuid,original_epoch uuid,statement uuid,expected_revision bigint,reconciliation uuid)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $reference$
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR statement IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RECONCILIATION_ORIGINAL_REVIEW_REQUIRED'; END IF;
 IF kind='draft' AND expected_revision BETWEEN 0 AND 9223372036854775806 AND reconciliation IS NULL THEN
  RETURN jsonb_build_object('kind',kind,'reference',jsonb_build_object('operationId',operation,'statementId',statement,'recoveryEpoch',original_epoch,'expectedRevision',expected_revision::text));
 ELSIF kind='approval' AND expected_revision IS NULL AND reconciliation IS NOT NULL THEN
  RETURN jsonb_build_object('kind',kind,'reference',jsonb_build_object('operationId',operation,'statementId',statement,'recoveryEpoch',original_epoch,'reconciliationId',reconciliation));
 END IF;
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RECONCILIATION_ORIGINAL_REVIEW_REQUIRED';
END $reference$;
REVOKE ALL ON FUNCTION crest_private.reconciliation_recovery_reference(text,uuid,uuid,uuid,bigint,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.reconciliation_recovery_reference(text,uuid,uuid,uuid,bigint,uuid) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.reconciliation_original_outcome(business uuid,actor uuid,review_epoch uuid,operation uuid,original_epoch uuid,kind text,statement uuid,expected_revision bigint,reconciliation uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $outcome$
DECLARE original jsonb; saved crest_private.operations; draft crest.statement_match_draft_revisions; approval crest.statement_reconciliations;
BEGIN
 IF(business,actor,operation) IS DISTINCT FROM(nullif(current_setting('crest.business_id',true),'')::uuid,nullif(current_setting('crest.actor_id',true),'')::uuid,nullif(current_setting('crest.operation_id',true),'')::uuid) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECONCILIATION_ORIGINAL_SCOPE_REQUIRED';
 END IF;
 original:=crest_private.reconciliation_recovery_reference(kind,operation,original_epoch,statement,expected_revision,reconciliation);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF saved.command_type='finance.reconciliation.retire' THEN
  IF saved.result->'operation' IS DISTINCT FROM original THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
 IF saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 IF kind='draft' AND saved.command_type='finance.statement_match_draft.save' THEN
  SELECT * INTO draft FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.operation_id,d.recorded_by)=(business,operation,actor);
  IF draft.statement_id=statement AND draft.revision=expected_revision+1 AND saved.result=crest.statement_match_draft_receipt(draft) THEN RETURN jsonb_build_object('state','committed','receipt',saved.result); END IF;
 ELSIF kind='approval' AND saved.command_type='finance.statement_reconciliation.approve' THEN
  SELECT * INTO approval FROM crest.statement_reconciliations r WHERE(r.business_id,r.operation_id,r.approved_by)=(business,operation,actor);
  IF approval.statement_id=statement AND approval.id=reconciliation AND saved.result=crest_private.initial_reconciliation_receipt(approval) THEN RETURN jsonb_build_object('state','committed','receipt',saved.result); END IF;
 END IF;
 RETURN jsonb_build_object('state','conflict','reason','operation');
END $outcome$;
REVOKE ALL ON FUNCTION crest_private.reconciliation_original_outcome(uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.reconciliation_original_outcome(uuid,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_reconciliation_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,kind text,statement uuid,expected_revision bigint,reconciliation uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE result jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 result:=crest_private.reconciliation_original_outcome(business,actor,review_epoch,operation,original_epoch,kind,statement,expected_revision,reconciliation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN result;
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_reconciliation_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,kind text,statement uuid,expected_revision bigint,reconciliation uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb; decision jsonb; digest text; claimed uuid; event_id uuid:=gen_random_uuid(); result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 original:=crest_private.reconciliation_recovery_reference(kind,operation,original_epoch,statement,expected_revision,reconciliation);
 IF crest_private.opening_worksheet_note(to_jsonb(reason)) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RECONCILIATION_ORIGINAL_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operation',original,'reviewEpoch',review_epoch,'auditEventId',event_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.reconciliation.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.reconciliation.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_private.reconciliation_original_outcome(business,actor,review_epoch,operation,original_epoch,kind,statement,expected_revision,reconciliation);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
  RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=decision WHERE(o.business_id,o.operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_reconciliation_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid),
 crest_commands.retire_fictional_reconciliation_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_reconciliation_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid),
 crest_commands.retire_fictional_reconciliation_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid,bigint,uuid,text) TO crest_finance_preview;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_reconciliation_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $check$
DECLARE saved record; decision jsonb; original jsonb;
BEGIN
 SELECT o.id,o.business_id,o.operation_id,o.actor_id,o.command_type,o.schema_version,o.recovery_epoch,o.payload_hash,o.state,o.result_schema_version,o.result INTO saved
 FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.reconciliation.retire' THEN RETURN NULL; END IF;
 decision:=saved.result;
 original:=crest_private.reconciliation_recovery_reference(decision->'operation'->>'kind',saved.operation_id,(decision->'operation'->'reference'->>'recoveryEpoch')::uuid,
  (decision->'operation'->'reference'->>'statementId')::uuid,(decision->'operation'->'reference'->>'expectedRevision')::bigint,(decision->'operation'->'reference'->>'reconciliationId')::uuid);
 IF saved.state<>'committed' OR saved.schema_version<>1 OR saved.result_schema_version<>1
  OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operation',original,'reviewEpoch',saved.recovery_epoch,'auditEventId',decision->>'auditEventId')
  OR EXISTS(SELECT FROM crest.statement_reconciliations r WHERE(r.business_id,r.operation_id)=(saved.business_id,saved.operation_id))
  OR EXISTS(SELECT FROM crest.statement_match_draft_revisions d WHERE(d.business_id,d.operation_id)=(saved.business_id,saved.operation_id))
  OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id)
   AND a.id::text=decision->>'auditEventId' AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire'
   AND crest_private.opening_worksheet_note(to_jsonb(a.reason)) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision)
   AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.reconciliation.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RECONCILIATION_RETIREMENT_PROOF_REQUIRED'; END IF;
 RETURN NULL;
END $check$;
REVOKE ALL ON FUNCTION crest_private.check_reconciliation_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_reconciliation_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER reconciliation_retirement_operation_proof AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_reconciliation_retirement();
CREATE CONSTRAINT TRIGGER reconciliation_retirement_audit_proof AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_reconciliation_retirement();
RESET ROLE;

RESET ROLE;
-- END REVIEWED planning/proposals/20270330180000_reconciliation_original_recovery.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270331180000_opening_posted_workspace_source.sql
-- HELD candidate144 source reader for posted opening and statement approvals.
-- Does not register144 or change production composition. Legacy v1-v5 stay fixed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v6()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT d.source_name,d.fields||coalesce(e.extra,ARRAY[]::text[]),d.business_column
 FROM crest_private.business_source_dictionary_v5() d LEFT JOIN (VALUES
 ('crest.receivable_items',ARRAY['opening_origin_id']),
 ('crest.funding_origins',ARRAY['opening_root_id','opening_cutover_id']),
 ('crest.customer_fund_lots',ARRAY['opening_cutover_id','opening_item_id','opening_refundable_cents','opening_refund_evidence']),
 ('crest.supplier_payables',ARRAY['opening_bill_id','opening_cutover_id']),
 ('crest.financial_events',ARRAY['opening_cutover_id']),
 ('crest.journal_lines',ARRAY['opening_component_id']),
 ('crest.statement_match_draft_revisions',ARRAY['schema_version'])
 ) AS e(source_name,extra) ON e.source_name=d.source_name
 UNION ALL SELECT * FROM (VALUES
 ('crest.opening_journal_approvals',ARRAY['id','business_id','cutover_id','worksheet_revision_id','recovery_epoch','source_material','source_material_sha256','plan','plan_sha256','decision','operation_id','audit_event_id','approved_by','approved_at'],'business_id'),
 ('crest.opening_cutovers',ARRAY['id','business_id','approval_id','group_id','event_id','cutover_on','cutover_at','time_zone','recovery_epoch','operation_id','audit_event_id','posted_by','posted_at'],'business_id'),
 ('crest.opening_posted_components',ARRAY['id','business_id','cutover_id','plan_sequence','component_sequence','source_kind','source_id','account_id','account_version','fixed_mapping_id','customer_id','source_item_id','debit_cents','credit_cents','receivable_id','fund_lot_id','supplier_payable_id','basis'],'business_id'),
 ('crest.opening_receivable_origins',ARRAY['id','business_id','cutover_id','component_id','customer_id','charge_evidence_sha256','legacy_reference'],'business_id'),
 ('crest.statement_reconciliations',ARRAY['id','business_id','account_id','statement_id','draft_revision','generation','operation_id','approved_by','approved_at','reason','plan'],'business_id'),
 ('crest.statement_reconciliation_allocations',ARRAY['business_id','reconciliation_id','statement_id','statement_row_id','movement_id','signed_cents'],'business_id'),
 ('crest.statement_reconciliation_opening_allocations',ARRAY['business_id','reconciliation_id','statement_id','statement_row_id','cutover_id','reference','sha256','signed_cents'],'business_id')
 ) AS additions(source_name,fields,business_column);
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v6() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v6() TO crest_business_source_owner;
DO $grant$
DECLARE d record; source_oid oid; projection text;
BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v6() WHERE source_name=ANY(ARRAY['crest.opening_journal_approvals','crest.opening_cutovers','crest.opening_posted_components','crest.opening_receivable_origins','crest.statement_reconciliations','crest.statement_reconciliation_allocations','crest.statement_reconciliation_opening_allocations','crest.receivable_items','crest.funding_origins','crest.customer_fund_lots','crest.supplier_payables','crest.financial_events','crest.journal_lines','crest.statement_match_draft_revisions']) LOOP
  source_oid:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r'
   AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
   OR NOT EXISTS(SELECT FROM pg_index i WHERE i.indrelid=source_oid AND i.indisprimary
    AND NOT EXISTS(SELECT FROM unnest(i.indkey) k JOIN pg_attribute a ON a.attrelid=source_oid AND a.attnum=k WHERE NOT a.attname=ANY(d.fields)))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_SOURCE_SCHEMA_REQUIRED'; END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,source_oid::regclass);
  IF d.source_name=ANY(ARRAY['crest.opening_journal_approvals','crest.opening_cutovers','crest.opening_posted_components','crest.opening_receivable_origins','crest.statement_reconciliations','crest.statement_reconciliation_allocations','crest.statement_reconciliation_opening_allocations']) THEN
  EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(%I=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',source_oid::regclass,d.business_column);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v6(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v6() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/2',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 SELECT array_agg(a.attname::text ORDER BY k.position) INTO pk FROM pg_index i
  CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
  JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number WHERE i.indrelid=source_oid AND i.indisprimary;
 IF pk IS NULL OR cardinality(pk)>16 OR after_key IS NOT NULL AND cardinality(after_key)<>cardinality(pk)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
  THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
  ELSE format('t.%I::text',field) END),',' ORDER BY position),
  jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
  FROM unnest(d.fields) WITH ORDINALITY f(field,position) JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field;
 SELECT 'ARRAY['||string_agg(format('t.%I::text',field),',' ORDER BY position)||']::text[]' INTO key_sql FROM unnest(pk) WITH ORDINALITY f(field,position);
 EXECUTE format('SELECT coalesce(jsonb_agg(value ORDER BY key COLLATE "C"),''[]''::jsonb),coalesce(jsonb_agg(to_jsonb(key) ORDER BY key COLLATE "C"),''[]''::jsonb) FROM (SELECT %s AS key,jsonb_build_object(%s) AS value FROM %s t WHERE t.%I=$1 AND ($2::text[] IS NULL OR (%s COLLATE "C")>($2::text[] COLLATE "C")) ORDER BY %s COLLATE "C" LIMIT $3) bounded',key_sql,projection,source_oid::regclass,d.business_column,key_sql,key_sql)
  INTO data,keys USING requested_business,after_key,page_size+1;
 IF jsonb_array_length(data)>page_size THEN data:=data-page_size;next_cursor:=keys->(page_size-1); END IF;
 IF octet_length(data::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v6(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v6(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v6(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;


RESET ROLE;
-- END REVIEWED planning/proposals/20270331180000_opening_posted_workspace_source.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270401180000_opening_posted_recovery_read.sql
-- HELD closed backup-reader visibility for retained opening/statement sources.
-- No login, membership, write or executable routine privilege is added.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.opening_journal_approvals,crest.opening_cutovers,
 crest.opening_posted_components,crest.opening_receivable_origins,
 crest.statement_reconciliations,crest.statement_reconciliation_allocations,
 crest.statement_reconciliation_opening_allocations TO crest_backup_reader;
RESET ROLE;

RESET ROLE;
-- END REVIEWED planning/proposals/20270401180000_opening_posted_recovery_read.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270402180000_opening_posted_workspace_jobs.sql
-- HELD144 export delivery. Old request writers and receipts retained.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs DROP CONSTRAINT export_jobs_profile_schema_check;
ALTER TABLE crest_private.export_jobs ADD CONSTRAINT export_jobs_profile_schema_check CHECK((profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR(profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144)));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_source_schema_version_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_request_text_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(octet_length(request_text) BETWEEN 1 AND (CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144) THEN 33554432 ELSE 1048576 END));
CREATE OR REPLACE FUNCTION crest_private.source_export_snapshot_plan(original text,j crest_private.export_jobs) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp AS $$
DECLARE maximum_bytes integer:=CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144) THEN 33554432 ELSE 1048576 END;r jsonb;p jsonb;f jsonb;names text[]:=ARRAY[]::text[];ids text[]:=ARRAY[]::text[];previous_name text;name text;n bigint:=0;position integer:=0;stamp timestamptz;plan_text text;
BEGIN
 IF original IS NULL OR octet_length(original) NOT BETWEEN 1 AND maximum_bytes OR NOT(original IS JSON OBJECT WITH UNIQUE KEYS) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 r:=original::jsonb;p:=r->'plan';plan_text:=(original::json->'plan')::text;
 IF NOT crest_private.export_json_object(r,ARRAY['plan','planSha256'])
 OR jsonb_typeof(r->'planSha256') IS DISTINCT FROM 'string' OR r->>'planSha256' IS DISTINCT FROM encode(sha256(convert_to(plan_text,'UTF8')),'hex')
 OR NOT crest_private.export_json_object(p,ARRAY['formatVersion','claim','generationId','observedAt','appReleaseId','sourceSchemaVersion','manifestSha256','parts','totalBytes','referenceClosureComplete','completePortableExport','completeBackup']||CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144) THEN ARRAY['originals'] ELSE ARRAY[]::text[] END)
 OR p->'formatVersion' IS DISTINCT FROM '1'::jsonb OR NOT crest_private.source_export_claim_matches(p->'claim',j) OR NOT crest_private.export_json_uuid(p->'generationId')
 OR p->'appReleaseId' IS DISTINCT FROM to_jsonb(j.app_release_id) OR p->'sourceSchemaVersion' IS DISTINCT FROM to_jsonb(j.source_schema_version)
 OR p->'referenceClosureComplete' IS DISTINCT FROM 'false'::jsonb OR p->'completePortableExport' IS DISTINCT FROM 'false'::jsonb OR p->'completeBackup' IS DISTINCT FROM 'false'::jsonb
 OR jsonb_typeof(p->'manifestSha256') IS DISTINCT FROM 'string' OR coalesce(p->>'manifestSha256','')!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(p->'observedAt') IS DISTINCT FROM 'string' OR coalesce(p->>'observedAt','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,6})?\+00:00$'
 OR jsonb_typeof(p->'parts') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'totalBytes') IS DISTINCT FROM 'number' OR coalesce(p->>'totalBytes','')!~'^[1-9][0-9]{0,7}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF jsonb_array_length(p->'parts') NOT BETWEEN 2 AND 1024 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 stamp:=(p->>'observedAt')::timestamptz;
 IF NOT isfinite(stamp) OR stamp>clock_timestamp() OR NOT EXISTS(SELECT 1 FROM crest_private.export_job_attempts a WHERE a.business_id=j.business_id AND a.export_job_id=j.id AND a.id=j.lease_id AND a.leased_at<=stamp) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(p->'parts') LOOP
  position:=position+1;
  IF NOT crest_private.export_json_object(f,ARRAY['partId','fileName','contentType','bytes','sha256']) OR NOT crest_private.export_json_uuid(f->'partId')
  OR jsonb_typeof(f->'fileName') IS DISTINCT FROM 'string' OR coalesce(f->>'fileName','')!~'^[a-z][a-z0-9_]{0,79}\.(csv|json|txt)$'
  OR jsonb_typeof(f->'bytes') IS DISTINCT FROM 'number' OR coalesce(f->>'bytes','')!~'^[1-9][0-9]{0,6}$' OR (f->>'bytes')::bigint>8388608
  OR jsonb_typeof(f->'sha256') IS DISTINCT FROM 'string' OR coalesce(f->>'sha256','')!~'^[a-f0-9]{64}$'
  OR f->'contentType' IS DISTINCT FROM to_jsonb(CASE WHEN right(f->>'fileName',4)='.csv' THEN 'text/csv; charset=utf-8' WHEN right(f->>'fileName',5)='.json' THEN 'application/json' ELSE 'text/plain; charset=utf-8' END)
  OR f->>'fileName'=ANY(names) OR f->>'partId'=ANY(ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  name:=f->>'fileName';
  IF position=jsonb_array_length(p->'parts') THEN
   IF name<>'source_manifest.json' OR f->'sha256' IS DISTINCT FROM p->'manifestSha256' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  ELSIF name='source_manifest.json' OR previous_name IS NOT NULL AND name COLLATE "C"<=previous_name COLLATE "C" THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
  END IF;
  previous_name:=name;names:=array_append(names,name);ids:=array_append(ids,f->>'partId');n:=n+(f->>'bytes')::bigint;
 END LOOP;
 IF n<>(p->>'totalBytes')::bigint OR n>67108864 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF j.source_schema_version IN(136,137,138,140,141,142,143,144) AND crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_ORIGINAL_INDEX_REQUIRED';END IF;
 RETURN p;
 EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
END $$;
CREATE OR REPLACE FUNCTION crest_private.source_export_receipt(business uuid,actor uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE o crest_private.operations;r jsonb;a record;expected_command jsonb;
BEGIN
 SELECT * INTO o FROM crest_private.operations WHERE business_id=business AND actor_id=actor AND operation_id=operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 r:=o.result;
 IF o.command_type NOT IN('export.request','export.claim','export.expire','export.stop','export.ready') OR o.schema_version<>1 OR o.state<>'committed' OR o.result_schema_version<>1 OR r IS NULL OR jsonb_typeof(r)<>'object' OR NOT(r?&ARRAY['schemaVersion','command','job','auditEventId']) OR r-ARRAY['schemaVersion','command','job','auditEventId']<>'{}'::jsonb OR r->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(r->'job') IS DISTINCT FROM 'object' OR r->'job'->>'business_id' IS DISTINCT FROM business::text OR r->'job'->>'operation_id' IS DISTINCT FROM operation::text THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 SELECT id,delta INTO a FROM crest_private.audit_events WHERE business_id=business AND operation_id=operation AND actor_id=actor AND id::text=r->>'auditEventId' AND entity_kind='export_jobs' AND entity_id::text=r->'job'->>'id' AND entity_version::text=r->'job'->>'version' AND action=split_part(o.command_type,'.',2) AND delta->'after'=r->'job';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 IF o.command_type='export.ready' THEN
  SELECT crest_private.source_export_ready_command(business,o.recovery_epoch,operation,(r->'job'->>'id')::uuid,c.expected_version::text,c.lease_id,c.generation_id,c.request_sha256) INTO expected_command FROM crest_private.export_job_completions c WHERE c.business_id=business AND c.export_job_id=(r->'job'->>'id')::uuid AND c.operation_id=operation AND c.actor_id=actor AND c.expected_version::text=a.delta->'before'->>'version' AND c.lease_id::text=a.delta->'before'->>'lease_id' AND a.delta->'before'->>'state'='Running' AND r->'job'->>'state'='Ready';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 ELSE
 expected_command:=crest_private.source_export_command(o.command_type,business,o.recovery_epoch,operation,(r->'job'->>'id')::uuid,a.delta->'before'->>'version',CASE WHEN o.command_type='export.claim' THEN (a.delta->'after'->>'lease_id')::uuid WHEN o.command_type='export.expire' THEN (a.delta->'before'->>'lease_id')::uuid ELSE NULL END,CASE WHEN o.command_type='export.request' THEN r->'job'->>'app_release_id' ELSE NULL END);
 END IF;
 IF o.command_type='export.request' AND r->'job'->>'profile'='crest.current-business-source-bundle.v1' AND r->'job'->'source_schema_version' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb) THEN
  expected_command:=jsonb_set(jsonb_set(expected_command,'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}',r->'job'->'source_schema_version');
 END IF;
 IF r->'command' IS DISTINCT FROM expected_command THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','operationId',operation,'recoveryEpoch',o.recovery_epoch,'receipt',r);
END $$;
CREATE OR REPLACE FUNCTION crest_private.source_export_request_reference_valid(v jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF v IS NULL OR jsonb_typeof(v)<>'object' OR jsonb_typeof(v->'reference') IS DISTINCT FROM 'object' THEN RETURN false;END IF;
 RETURN coalesce(v?&ARRAY['schemaVersion','businessId','commandType','reference'] AND v-ARRAY['schemaVersion','businessId','commandType','reference']='{}'::jsonb
 AND v->'schemaVersion'='1'::jsonb AND crest_private.original_operation_uuid(v->'businessId') AND v->>'commandType'='export.request'
 AND jsonb_typeof(v->'reference')='object'
 AND v->'reference'?&ARRAY['operationId','recoveryEpoch','exportJobId','appReleaseId','profile','sourceSchemaVersion']
 AND (v->'reference')-ARRAY['operationId','recoveryEpoch','exportJobId','appReleaseId','profile','sourceSchemaVersion']='{}'::jsonb
 AND crest_private.original_operation_uuid(v->'reference'->'operationId') AND crest_private.original_operation_uuid(v->'reference'->'recoveryEpoch') AND crest_private.original_operation_uuid(v->'reference'->'exportJobId')
 AND jsonb_typeof(v->'reference'->'appReleaseId')='string' AND v->'reference'->>'appReleaseId'~'^[a-f0-9]{40}$'
 AND ((v->'reference'->>'profile'='crest.business-source-journal-bundle.v1' AND v->'reference'->'sourceSchemaVersion'='43'::jsonb) OR (v->'reference'->>'profile'='crest.current-business-source-bundle.v1' AND v->'reference'->'sourceSchemaVersion' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb))),false);
END $$;
CREATE FUNCTION crest_commands.request_current_source_export_v10_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;digest text;claimed uuid;existing crest_private.operations;j crest_private.export_jobs;after_state jsonb;event uuid;receipt jsonb;result jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF requested_operation IS NULL OR requested_job IS NULL OR requested_release IS NULL OR requested_release!~'^[a-f0-9]{40}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_JOB_INPUT_REQUIRED';END IF;
 -- Actor/business/session-update precedes recovery and the original operation
 -- key. No lock spans provider, collection or object-store I/O.
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 context:=crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true),set_config('crest.operation_id',requested_operation::text,true);
 -- Exactly the unchanged schema43 request writer's canonical payload hash.
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',144)::text,'UTF8')),'hex');
 BEGIN
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'export.request',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
   SELECT * INTO existing FROM crest_private.operations WHERE business_id=requested_business AND operation_id=requested_operation;
   PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
   IF existing.id IS NULL OR existing.actor_id IS DISTINCT FROM expected_actor OR existing.command_type IS DISTINCT FROM 'export.request' OR existing.recovery_epoch IS DISTINCT FROM expected_epoch OR existing.payload_hash IS DISTINCT FROM digest THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
   result:=crest_private.source_export_receipt(requested_business,expected_actor,requested_operation);
   PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
   RETURN jsonb_build_object('state','recorded','result',result);
  END IF;
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,144,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','144'::jsonb),'job',after_state,'auditEventId',event);
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
  result:=crest_private.source_export_receipt(requested_business,expected_actor,requested_operation);
  PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
  -- Keep the original verified scope through deferred audit checks at COMMIT.
  RETURN jsonb_build_object('state','created','result',result);
 EXCEPTION WHEN unique_violation THEN
  PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
  RETURN jsonb_build_object('state','conflict','reason','active_or_identity');
 END;
END $$;
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v10_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v10_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
ALTER FUNCTION crest_commands.request_current_source_export_v10_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) OWNER TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_source_export_original(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_job uuid,requested_generation uuid,requested_kind text,requested_attachment uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;original jsonb;original_index jsonb;matches jsonb;
BEGIN
 IF requested_attachment IS NULL OR requested_kind IS NULL OR requested_kind NOT IN('expense_receipt','supplier_document','condition_photo') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_ORIGINAL_FILE_REQUIRED';END IF;
 context:=crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF context->'header'->>'profile' IS DISTINCT FROM 'crest.current-business-source-bundle.v1'
 OR (context->'header'->>'sourceSchemaVersion')::integer NOT IN(136,137,138,140,141,142,143,144)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT request_text::jsonb->'plan'->'originals' INTO original_index FROM crest_private.export_job_snapshots WHERE business_id=requested_business AND export_job_id=requested_job AND generation_id=requested_generation;
 IF NOT FOUND OR original_index->>'profile' IS DISTINCT FROM 'crest.source-export-original-index.v1' OR jsonb_typeof(original_index->'files') IS DISTINCT FROM 'array'
 OR coalesce(original_index->>'inventorySha256','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT coalesce(jsonb_agg(value),'[]'::jsonb) INTO matches FROM jsonb_array_elements(original_index->'files') WHERE value->>'kind'=requested_kind AND value->>'attachmentId'=requested_attachment::text;
 IF jsonb_array_length(matches)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_OUTSIDE_SNAPSHOT';END IF;
 IF (context->'header'->>'sourceSchemaVersion')::integer IN(142,143,144) THEN
  original:=crest_private.current_source_export_original_v2(requested_business,requested_kind,requested_attachment);
 ELSE
  original:=crest_private.current_source_export_original(requested_business,requested_kind,requested_attachment);
 END IF;
 IF original->'file' IS DISTINCT FROM matches->0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 IF crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) IS DISTINCT FROM context
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 RETURN jsonb_build_object('profile','crest.source-export-original-permit.v1','header',context->'header','authority',context->'authority','indexSha256',original_index->'inventorySha256','file',original->'file','object',original->'object');
END $$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270402180000_opening_posted_workspace_jobs.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270403180000_opening_posted_finance_download.sql
-- HELD144: bind the financial audit download receipt to its explicit v24 format.
-- Existing v7-v23 receipts and authority checks are unchanged. No activation.
RESET ROLE;
DO $check$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('crest_commands.record_posted_finance_export_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)')
  AND p.proowner='crest_command_owner'::regrole AND p.prosecdef AND p.provolatile='v' AND NOT p.proleakproof
  AND lower(array_to_string(p.proconfig,','))='search_path=pg_catalog, pg_temp,row_security=on'
  AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='266f508d827df344aec81080b4c95515d4ff6fde32a9e3c2e307b65fe6884ccb') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_FINANCE24_SOURCE_REVIEW_REQUIRED';
 END IF;
END $check$;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.record_posted_finance_export_access(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version NOT BETWEEN 89 AND 999
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile',CASE WHEN source_version=144 THEN 'crest.posted-finance-source.v24' WHEN source_version>=109 THEN 'crest.posted-finance-source.v23' WHEN source_version>=108 THEN 'crest.posted-finance-source.v22' WHEN source_version>=107 THEN 'crest.posted-finance-source.v21' WHEN source_version>=105 THEN 'crest.posted-finance-source.v20' WHEN source_version>=103 THEN 'crest.posted-finance-source.v19' WHEN source_version>=102 THEN 'crest.posted-finance-source.v18' WHEN source_version>=101 THEN 'crest.posted-finance-source.v17' WHEN source_version>=100 THEN 'crest.posted-finance-source.v16' WHEN source_version>=99 THEN 'crest.posted-finance-source.v15' WHEN source_version>=98 THEN 'crest.posted-finance-source.v14' WHEN source_version>=97 THEN 'crest.posted-finance-source.v13' WHEN source_version>=96 THEN 'crest.posted-finance-source.v12' WHEN source_version>=95 THEN 'crest.posted-finance-source.v11' WHEN source_version>=94 THEN 'crest.posted-finance-source.v10' WHEN source_version>=93 THEN 'crest.posted-finance-source.v9' WHEN source_version>=91 THEN 'crest.posted-finance-source.v8' ELSE 'crest.posted-finance-source.v7' END,'sourceSchemaVersion',source_version,
   'appReleaseId',app_release,'businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,
   'observedAt',observed_at,'manifestSha256',manifest_digest,'archiveSha256',archive_digest,'archiveBytes',archive_bytes);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.export_access',1,expected_epoch,
  encode(sha256(convert_to(scope::text,'UTF8')),'hex'),expected_actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'finance_export_accesses',operation,1,'authorized_handoff',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,
  'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=operation AND actor_id=expected_actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $handoff$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270403180000_opening_posted_finance_download.sql
