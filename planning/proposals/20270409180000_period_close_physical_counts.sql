-- HELD append-only period-end physical evidence. No journal/lock/approval writes.
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.period_close_physical_counts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,period_id uuid NOT NULL,account_id uuid NOT NULL,
 revision bigint NOT NULL CHECK(revision>0),prior_revision bigint GENERATED ALWAYS AS(nullif(revision-1,0)) STORED,
 period_generation bigint NOT NULL CHECK(period_generation>=0 AND period_generation%2=0),
 source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 as_of_on date NOT NULL CHECK(isfinite(as_of_on)),time_zone text NOT NULL,
 observed_at timestamptz NOT NULL CHECK(isfinite(observed_at)),
 kind text NOT NULL CHECK(kind IN('cash_count','check_inventory')),
 book_cents numeric(80,0) NOT NULL,counted_cents numeric(80,0) NOT NULL CHECK(counted_cents>=0),
 difference_cents numeric(80,0) GENERATED ALWAYS AS(counted_cents-book_cents) STORED,
 source_state text NOT NULL CHECK(source_state IN('matched','mismatch','unavailable','economic_violation')),
 review_state text NOT NULL CHECK(review_state IN('review_ready','needs_review')),
 evidence_reference text NOT NULL CHECK(char_length(evidence_reference)>=1 AND char_length(evidence_reference)<=200 AND btrim(evidence_reference)=evidence_reference AND evidence_reference!~'[[:cntrl:]]'),
 evidence_sha256 text NOT NULL CHECK(evidence_sha256~'^[a-f0-9]{64}$'),reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND btrim(reason)=reason AND reason!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,audit_event_id uuid NOT NULL,recorded_by uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,id,kind),UNIQUE(business_id,period_id,account_id,revision),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,period_id) REFERENCES crest.accounting_periods(business_id,id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,period_id,account_id,prior_revision) REFERENCES crest.period_close_physical_counts(business_id,period_id,account_id,revision),
 FOREIGN KEY(business_id,operation_id,recorded_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 FOREIGN KEY(business_id,audit_event_id) REFERENCES crest_private.audit_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 CHECK((observed_at AT TIME ZONE time_zone)::date=as_of_on),
 CHECK(review_state<>'review_ready' OR(source_state='matched' AND counted_cents=book_cents))
);
CREATE TABLE crest.period_close_cash_count_locations(
 business_id uuid NOT NULL,count_id uuid NOT NULL,kind text NOT NULL DEFAULT 'cash_count' CHECK(kind='cash_count'),
 sequence integer NOT NULL CHECK(sequence BETWEEN 1 AND 128),item_id uuid NOT NULL,location text NOT NULL CHECK(char_length(location)>=1 AND char_length(location)<=200 AND btrim(location)=location AND location!~'[[:cntrl:]]'),
 amount_cents bigint NOT NULL CHECK(amount_cents>=0),PRIMARY KEY(business_id,count_id,item_id),UNIQUE(business_id,count_id,sequence),UNIQUE(business_id,count_id,location),
 FOREIGN KEY(business_id,count_id,kind) REFERENCES crest.period_close_physical_counts(business_id,id,kind)
);
CREATE TABLE crest.period_close_check_count_items(
 business_id uuid NOT NULL,count_id uuid NOT NULL,kind text NOT NULL DEFAULT 'check_inventory' CHECK(kind='check_inventory'),sequence integer NOT NULL CHECK(sequence BETWEEN 1 AND 1000),item_id uuid NOT NULL,
 source_namespace text NOT NULL CHECK(source_namespace~'^[a-z][a-z0-9_.-]{0,99}$'),external_id text NOT NULL CHECK(char_length(external_id)>=1 AND char_length(external_id)<=200 AND btrim(external_id)=external_id AND external_id!~'[[:cntrl:]]'),
 payer text NOT NULL CHECK(char_length(payer)>=1 AND char_length(payer)<=200 AND btrim(payer)=payer AND payer!~'[[:cntrl:]]'),
 received_on date NOT NULL CHECK(isfinite(received_on)),dated_on date NOT NULL CHECK(isfinite(dated_on)),amount_cents bigint NOT NULL CHECK(amount_cents>0),
 evidence_reference text NOT NULL CHECK(char_length(evidence_reference)>=1 AND char_length(evidence_reference)<=200 AND btrim(evidence_reference)=evidence_reference AND evidence_reference!~'[[:cntrl:]]'),
 evidence_sha256 text NOT NULL CHECK(evidence_sha256~'^[a-f0-9]{64}$'),PRIMARY KEY(business_id,count_id,item_id),UNIQUE(business_id,count_id,sequence),UNIQUE(business_id,count_id,source_namespace,external_id),
 FOREIGN KEY(business_id,count_id,kind) REFERENCES crest.period_close_physical_counts(business_id,id,kind)
);
DO $policies$ DECLARE rel text; BEGIN
 FOREACH rel IN ARRAY ARRAY['period_close_physical_counts','period_close_cash_count_locations','period_close_check_count_items'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',rel);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',rel);
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',rel||'_retained',rel);
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',rel);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',rel);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_backup_reader',rel);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',rel||'_read',rel);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',rel||'_integrity',rel);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',rel||'_append',rel);
 END LOOP;
END $policies$;
CREATE POLICY period_close_count_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.period_close_count.save' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid);
CREATE POLICY period_close_count_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.period_close_count.save' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_close_count_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.period_close_count.save' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.period_close_count.save' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY period_close_count_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='period_close_physical_counts' AND action='review' AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_close_count_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.period_close_count.save');
CREATE POLICY period_close_count_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='period_close_physical_counts');
CREATE FUNCTION crest_private.period_close_physical_count_receipt(saved crest.period_close_physical_counts) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',saved.business_id,'countId',saved.id,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'periodId',saved.period_id,'accountId',saved.account_id,'revision',saved.revision::text,'periodGeneration',saved.period_generation::text,'sourceSha256',saved.source_sha256,'asOfOn',saved.as_of_on,'bookCents',saved.book_cents::text,'countedCents',saved.counted_cents::text,'differenceCents',saved.difference_cents::text,'reviewState',saved.review_state,'auditEventId',saved.audit_event_id,'lockPerformed',false,'completeBooks',false)
$receipt$;
REVOKE ALL ON FUNCTION crest_private.period_close_physical_count_receipt(crest.period_close_physical_counts) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_physical_count_receipt(crest.period_close_physical_counts) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_period_close_physical_count(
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
 inventory:=crest_commands.read_fictional_period_close_balance_controls($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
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
CREATE FUNCTION crest_commands.lookup_fictional_period_close_physical_count(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR original_epoch IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.period_close_count.save' AND o.state='committed';
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF saved.id IS NULL THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_physical_count(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb),crest_commands.lookup_fictional_period_close_physical_count(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_physical_count(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb),crest_commands.lookup_fictional_period_close_physical_count(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
-- Deferred accounting evidence proof: typed items, original request, operation and
-- immutable audit must agree at COMMIT, including privileged command-owner writes.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_period_close_physical_count() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved crest.period_close_physical_counts;op record;items jsonb;body jsonb;total numeric;number_items bigint;postdated boolean:=false;receipt jsonb;
BEGIN
 IF TG_TABLE_NAME IN('operations','audit_events') THEN
  SELECT * INTO saved FROM crest.period_close_physical_counts c WHERE(c.business_id,c.operation_id)=(NEW.business_id,NEW.operation_id);
  IF NOT FOUND THEN
   IF TG_TABLE_NAME='operations' THEN
    IF NEW.command_type='finance.period_close_count.save' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_COUNT_PROOF_REQUIRED'; END IF;
   END IF;
   RETURN NULL;
  END IF;
 ELSE
  IF TG_TABLE_NAME='period_close_physical_counts' THEN
   SELECT * INTO STRICT saved FROM crest.period_close_physical_counts c WHERE(c.business_id,c.id)=(NEW.business_id,NEW.id);
  ELSE
   SELECT * INTO STRICT saved FROM crest.period_close_physical_counts c WHERE(c.business_id,c.id)=(NEW.business_id,NEW.count_id);
  END IF;
 END IF;
 IF saved.kind='cash_count' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('itemId',i.item_id,'location',i.location,'amountCents',i.amount_cents::text) ORDER BY i.sequence),'[]'::jsonb),coalesce(sum(i.amount_cents::numeric),0),count(*) INTO items,total,number_items FROM crest.period_close_cash_count_locations i WHERE(i.business_id,i.count_id)=(saved.business_id,saved.id);
  IF number_items NOT BETWEEN 1 AND 128 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_COUNT_PROOF_REQUIRED'; END IF;
 ELSE
  SELECT coalesce(jsonb_agg(jsonb_build_object('itemId',i.item_id,'sourceNamespace',i.source_namespace,'externalId',i.external_id,'payer',i.payer,'receivedOn',i.received_on,'datedOn',i.dated_on,'amountCents',i.amount_cents::text,'evidence',jsonb_build_object('reference',i.evidence_reference,'sha256',i.evidence_sha256)) ORDER BY i.sequence),'[]'::jsonb),coalesce(sum(i.amount_cents::numeric),0),count(*),coalesce(bool_or(i.dated_on>saved.as_of_on),false) INTO items,total,number_items,postdated FROM crest.period_close_check_count_items i WHERE(i.business_id,i.count_id)=(saved.business_id,saved.id);
  IF number_items>1000 OR EXISTS(SELECT FROM crest.period_close_check_count_items i WHERE(i.business_id,i.count_id)=(saved.business_id,saved.id) AND i.received_on>saved.as_of_on) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_COUNT_PROOF_REQUIRED'; END IF;
 END IF;
 body:=jsonb_build_object('schemaVersion',1,'businessId',saved.business_id,'periodId',saved.period_id,'periodGeneration',saved.period_generation::text,'accountId',saved.account_id,'sourceSha256',saved.source_sha256,'asOfOn',saved.as_of_on,'observedAt',to_char(saved.observed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'reason',saved.reason,'evidence',jsonb_build_object('reference',saved.evidence_reference,'sha256',saved.evidence_sha256),'detail',jsonb_build_object('kind',saved.kind,CASE WHEN saved.kind='cash_count' THEN 'locations' ELSE 'checks' END,items));
 SELECT o.command_type,o.actor_id,o.state,o.schema_version,o.result_schema_version,o.result,o.payload_hash,o.recovery_epoch INTO op FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(saved.business_id,saved.operation_id);
 receipt:=crest_private.period_close_physical_count_receipt(saved);
 IF total<>saved.counted_cents OR saved.review_state<>(CASE WHEN total=saved.book_cents AND saved.source_state='matched' AND NOT postdated THEN 'review_ready' ELSE 'needs_review' END)
  OR op.command_type IS DISTINCT FROM 'finance.period_close_count.save' OR op.actor_id IS DISTINCT FROM saved.recorded_by OR op.state IS DISTINCT FROM 'committed'
  OR op.recovery_epoch IS DISTINCT FROM saved.recovery_epoch OR op.schema_version<>1 OR op.result_schema_version<>1 OR op.result IS DISTINCT FROM receipt
  OR op.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.period_close_count.save',1,saved.business_id,saved.recorded_by,op.recovery_epoch,(saved.revision-1)::text,body)::text,'UTF8')),'hex')
  OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.id,a.operation_id,a.actor_id,a.entity_id,a.entity_version)=(saved.business_id,saved.audit_event_id,saved.operation_id,saved.recorded_by,saved.id,saved.revision) AND a.entity_kind='period_close_physical_counts' AND a.action='review' AND a.reason=saved.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_COUNT_PROOF_REQUIRED'; END IF;
 RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_period_close_physical_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_period_close_physical_count() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER period_close_count_header_proof AFTER INSERT ON crest.period_close_physical_counts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_period_close_physical_count();
CREATE CONSTRAINT TRIGGER period_close_count_cash_proof AFTER INSERT ON crest.period_close_cash_count_locations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_period_close_physical_count();
CREATE CONSTRAINT TRIGGER period_close_count_check_proof AFTER INSERT ON crest.period_close_check_count_items DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_period_close_physical_count();
CREATE CONSTRAINT TRIGGER period_close_count_operation_proof AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_period_close_physical_count();
CREATE CONSTRAINT TRIGGER period_close_count_audit_proof AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_period_close_physical_count();
RESET ROLE;
