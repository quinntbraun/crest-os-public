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
