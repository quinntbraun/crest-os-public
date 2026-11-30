-- HELD retained physical-count reads. Current means exact current source binding,
-- not merely a historical matching count or an old saved receipt.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.period_close_physical_count_view(saved crest.period_close_physical_counts,inventory jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $view$
DECLARE items jsonb;account jsonb;
BEGIN
 SELECT value INTO account FROM jsonb_array_elements(inventory->'rows') WHERE value->>'accountId'=saved.account_id::text;
 IF saved.kind='cash_count' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('itemId',i.item_id,'location',i.location,'amountCents',i.amount_cents::text) ORDER BY i.sequence),'[]'::jsonb) INTO items FROM crest.period_close_cash_count_locations i WHERE(i.business_id,i.count_id)=(saved.business_id,saved.id);
 ELSE
  SELECT coalesce(jsonb_agg(jsonb_build_object('itemId',i.item_id,'sourceNamespace',i.source_namespace,'externalId',i.external_id,'payer',i.payer,'receivedOn',i.received_on,'datedOn',i.dated_on,'amountCents',i.amount_cents::text,'evidence',jsonb_build_object('reference',i.evidence_reference,'sha256',i.evidence_sha256)) ORDER BY i.sequence),'[]'::jsonb) INTO items FROM crest.period_close_check_count_items i WHERE(i.business_id,i.count_id)=(saved.business_id,saved.id);
 END IF;
 RETURN jsonb_build_object('receipt',crest_private.period_close_physical_count_receipt(saved),
  'observedAt',to_char(saved.observed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'recordedAt',to_char(saved.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'recordedBy',saved.recorded_by,
  'reason',saved.reason,'evidence',jsonb_build_object('reference',saved.evidence_reference,'sha256',saved.evidence_sha256),
  'sourceState',saved.source_state,
  'detail',jsonb_build_object('kind',saved.kind,CASE WHEN saved.kind='cash_count' THEN 'locations' ELSE 'checks' END,items),
  'sourceCurrent',account IS NOT NULL AND saved.source_sha256=inventory->>'sourceSha256'
   AND saved.period_generation::text=inventory->>'periodGeneration' AND saved.as_of_on::text=inventory->>'asOfOn'
   AND saved.book_cents::text=account->>'bookCents' AND saved.source_state=account->>'sourceState');
END $view$;
REVOKE ALL ON FUNCTION crest_private.period_close_physical_count_view(crest.period_close_physical_counts,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_physical_count_view(crest.period_close_physical_counts,jsonb) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_counts(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH latest AS(SELECT DISTINCT ON(c.account_id)c.* FROM crest.period_close_physical_counts c
  WHERE(c.business_id,c.period_id)=(business,requested_period) ORDER BY c.account_id,c.revision DESC LIMIT 513)
 SELECT coalesce(jsonb_agg(crest_private.period_close_physical_count_view(c::crest.period_close_physical_counts,inventory) ORDER BY c.account_id),'[]'::jsonb) INTO rows FROM latest c;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-physical-counts.v1','businessId',business,'periodId',requested_period,
  'periodGeneration',expected_generation::text,'sourceSha256',inventory->>'sourceSha256','rows',rows,'latestInventoryComplete',true,'lockPerformed',false,'completeBooks',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body;
END $read$;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_count_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint,
 requested_account uuid,before_revision bigint,page_size integer
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE inventory jsonb;rows jsonb;body jsonb;more boolean;latest bigint;
BEGIN
 IF requested_account IS NULL OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR(before_revision IS NOT NULL AND before_revision<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF NOT EXISTS(SELECT FROM jsonb_array_elements(inventory->'rows') a WHERE a->>'accountId'=requested_account::text AND a->>'controlKind' IN('cash','checks')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_COUNT_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(c.revision),0) INTO latest FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account);
 WITH selected AS(SELECT c.* FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account)
  AND(before_revision IS NULL OR c.revision<before_revision) ORDER BY c.revision DESC LIMIT page_size)
 SELECT coalesce(jsonb_agg(crest_private.period_close_physical_count_view(c::crest.period_close_physical_counts,inventory) ORDER BY c.revision DESC),'[]'::jsonb) INTO rows FROM selected c;
 SELECT EXISTS(SELECT FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account)
  AND c.revision<coalesce((rows->-1->'receipt'->>'revision')::bigint,0)) INTO more;
 body:=jsonb_build_object('profile','crest.period-close-physical-count-history.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,
  'accountId',requested_account,'sourceSha256',inventory->>'sourceSha256','latestRevision',latest::text,'beforeRevision',before_revision::text,
  'pageSize',page_size,'rows',rows,'hasMore',more,'lockPerformed',false,'completeBooks',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body;
END $history$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_counts(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint),crest_commands.read_fictional_period_close_physical_count_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_counts(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint),crest_commands.read_fictional_period_close_physical_count_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) TO crest_finance_preview;
