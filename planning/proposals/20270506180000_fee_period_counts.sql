-- HELD150: keep count source binding on the fee-aware balance context.
-- Original operation, receipt, immutable history and authority semantics are preserved.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.save_fictional_period_close_physical_count(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='833e1078b7fb3f5adbe717ffca1a56b2e04486e46bb8eab9fb7e5a10b4baffee') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_PERIOD_COUNT_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_commands.save_fictional_period_close_physical_count_with_fees(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 epoch uuid,operation uuid,expected_revision bigint,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE digest text;claimed uuid;existing crest_private.operations;inventory jsonb;account jsonb;item jsonb;items jsonb;stored crest.period_close_physical_counts;
 total numeric:=0;postdated boolean:=false;latest bigint;ordinal integer:=0;kind text;receipt jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR expected_revision IS NULL OR expected_revision NOT BETWEEN 0 AND 9223372036854775806 OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>2097152
  OR NOT body?&ARRAY['schemaVersion','businessId','periodId','periodGeneration','accountId','sourceSha256','asOfOn','observedAt','reason','evidence','detail']
  OR body-ARRAY['schemaVersion','businessId','periodId','periodGeneration','accountId','sourceSha256','asOfOn','observedAt','reason','evidence','detail']<>'{}'
  OR body->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR body->>'businessId' IS DISTINCT FROM business::text
  OR crest_private.opening_worksheet_note(body->'reason') IS NOT TRUE OR crest_private.opening_worksheet_document(body->'evidence') IS NOT TRUE
  OR body->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR body->>'observedAt'!~'^\d{4}-\d{2}-\d{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\.\d{6}Z$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period_close_count.save',1,business,actor,epoch,expected_revision::text,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.period_close_count.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.period_close_count.save' AND o.state='committed';
  IF NOT FOUND OR(existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
 IF inventory->>'periodState'<>'open' OR inventory->'periodElapsed'<>'true'::jsonb OR inventory->>'asOfOn' IS DISTINCT FROM inventory->>'throughOn'
  OR body->>'sourceSha256' IS DISTINCT FROM inventory->>'sourceSha256' OR body->>'asOfOn' IS DISTINCT FROM inventory->>'asOfOn'
  OR ((body->>'observedAt')::timestamptz AT TIME ZONE(inventory->>'timeZone'))::date IS DISTINCT FROM (inventory->>'asOfOn')::date
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_COUNT_SOURCE_CONFLICT'; END IF;
 SELECT value INTO account FROM jsonb_array_elements(inventory->'rows') WHERE value->>'accountId'=body->>'accountId';
 IF account IS NULL OR account->>'controlKind' NOT IN('cash','checks') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_ACCOUNT_REQUIRED'; END IF;
 kind:=CASE WHEN account->>'controlKind'='cash' THEN 'cash_count' ELSE 'check_inventory' END;
 SELECT coalesce(max(c.revision),0) INTO latest FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,(body->>'periodId')::uuid,(body->>'accountId')::uuid);
 IF latest<>expected_revision THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_COUNT_REVISION_CONFLICT'; END IF;
 IF jsonb_typeof(body->'detail') IS DISTINCT FROM 'object' OR body->'detail'->>'kind' IS DISTINCT FROM kind
  OR (body->'detail')-ARRAY['kind',CASE WHEN kind='cash_count' THEN 'locations' ELSE 'checks' END]<>'{}'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 items:=body->'detail'->(CASE WHEN kind='cash_count' THEN 'locations' ELSE 'checks' END);
 IF jsonb_typeof(items) IS DISTINCT FROM 'array' OR jsonb_array_length(items)>(CASE WHEN kind='cash_count' THEN 128 ELSE 1000 END) OR(kind='cash_count' AND jsonb_array_length(items)=0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR jsonb_typeof(item->'amountCents') IS DISTINCT FROM 'string' OR item->>'amountCents'!~'^(0|[1-9][0-9]{0,18})$'
   OR(item->>'amountCents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
  total:=total+(item->>'amountCents')::numeric;
  IF kind='cash_count' THEN
   IF NOT item?&ARRAY['itemId','location','amountCents'] OR item-ARRAY['itemId','location','amountCents']<>'{}' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
  ELSE
   IF NOT item?&ARRAY['itemId','sourceNamespace','externalId','payer','receivedOn','datedOn','amountCents','evidence'] OR item-ARRAY['itemId','sourceNamespace','externalId','payer','receivedOn','datedOn','amountCents','evidence']<>'{}'
    OR(item->>'amountCents')::bigint<=0 OR(item->>'receivedOn')::date>(inventory->>'asOfOn')::date OR crest_private.opening_worksheet_document(item->'evidence') IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
   postdated:=postdated OR(item->>'datedOn')::date>(inventory->>'asOfOn')::date;
  END IF;
 END LOOP;
 -- The collector intentionally clears operation scope. Restore it before append.
 PERFORM set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.period_close_physical_counts(business_id,period_id,account_id,revision,period_generation,source_sha256,as_of_on,time_zone,observed_at,kind,book_cents,counted_cents,source_state,review_state,evidence_reference,evidence_sha256,reason,operation_id,recovery_epoch,audit_event_id,recorded_by)
 VALUES(business,(body->>'periodId')::uuid,(body->>'accountId')::uuid,expected_revision+1,(body->>'periodGeneration')::bigint,inventory->>'sourceSha256',(body->>'asOfOn')::date,inventory->>'timeZone',(body->>'observedAt')::timestamptz,kind,(account->>'bookCents')::numeric,total,account->>'sourceState',CASE WHEN total=(account->>'bookCents')::numeric AND account->>'sourceState'='matched' AND NOT postdated THEN 'review_ready' ELSE 'needs_review' END,body->'evidence'->>'reference',body->'evidence'->>'sha256',body->>'reason',operation,epoch,gen_random_uuid(),actor) RETURNING * INTO stored;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
  ordinal:=ordinal+1;
  IF kind='cash_count' THEN
   INSERT INTO crest.period_close_cash_count_locations(business_id,count_id,sequence,item_id,location,amount_cents) VALUES(business,stored.id,ordinal,(item->>'itemId')::uuid,item->>'location',(item->>'amountCents')::bigint);
  ELSE
   INSERT INTO crest.period_close_check_count_items(business_id,count_id,sequence,item_id,source_namespace,external_id,payer,received_on,dated_on,amount_cents,evidence_reference,evidence_sha256)
   VALUES(business,stored.id,ordinal,(item->>'itemId')::uuid,item->>'sourceNamespace',item->>'externalId',item->>'payer',(item->>'receivedOn')::date,(item->>'datedOn')::date,(item->>'amountCents')::bigint,item->'evidence'->>'reference',item->'evidence'->>'sha256');
  END IF;
 END LOOP;
 receipt:=crest_private.period_close_physical_count_receipt(stored);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(stored.audit_event_id,business,operation,actor,actor,'period_close_physical_counts',stored.id,stored.revision,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE(o.business_id,o.operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_physical_count_with_fees(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) FROM PUBLIC;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_period_close_physical_counts(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='dcf8583894a2647210f06223440d401ac5209b749cafebf6af214a1a9d8a6b44') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_PERIOD_COUNT_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_counts_with_fees(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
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
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_with_fees(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_period_close_physical_count_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='9e3c57acf571fa35ee64c072ccafcc0bc65fb8165f8f59a497491c1d5cc37e41') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_PERIOD_COUNT_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_count_history_with_fees(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint,
 requested_account uuid,before_revision bigint,page_size integer
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE inventory jsonb;rows jsonb;body jsonb;more boolean;latest bigint;
BEGIN
 IF requested_account IS NULL OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR(before_revision IS NOT NULL AND before_revision<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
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
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_with_fees(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
