-- Explicit file interpretation for nonposting bank and wallet evidence.
-- The matched account, operation and original statement are never inferred from a free-text provider label.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.statement_csv_batches (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL,
 account_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 provider text COLLATE "C" NOT NULL CHECK(provider ~ '^[a-z][a-z0-9._-]{0,47}$'),
 mapping jsonb NOT NULL CHECK(jsonb_typeof(mapping)='object' AND octet_length(mapping::text)<=2048),
 review_sha256 text NOT NULL CHECK(review_sha256 ~ '^[0-9a-f]{64}$'),
 content_sha256 text NOT NULL CHECK(content_sha256 ~ '^[0-9a-f]{64}$'),
 UNIQUE(business_id,id,account_id,provider),
 UNIQUE(business_id,operation_id),
 FOREIGN KEY (business_id,id) REFERENCES crest.statement_imports(business_id,id),
 FOREIGN KEY (business_id,operation_id) REFERENCES crest_private.operations(business_id,operation_id)
);
CREATE TABLE crest.statement_csv_entries (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL,
 statement_id uuid NOT NULL,
 account_id uuid NOT NULL,
 source_row integer NOT NULL CHECK(source_row BETWEEN 2 AND 251),
 provider text COLLATE "C" NOT NULL,
 external_id text COLLATE "C" CHECK(external_id ~ '^[A-Za-z0-9][A-Za-z0-9._:/+-]{0,95}$' AND external_id !~ '[0-9]{13,19}'),
 entry_state text NOT NULL CHECK(entry_state IN ('booked','pending','reversed','metadata')),
 statement_on date NOT NULL CHECK(statement_on BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
 signed_cents bigint NOT NULL CHECK((entry_state='metadata')=(signed_cents=0)),
 repeat_of integer CHECK(repeat_of>=2 AND repeat_of<source_row),
 decision text NOT NULL CHECK(decision IN ('new','excluded','alias','distinct')),
 prior_statement_id uuid,
 prior_id uuid,
 UNIQUE(business_id,statement_id,source_row),
 FOREIGN KEY (business_id,statement_id,account_id,provider) REFERENCES crest.statement_csv_batches(business_id,id,account_id,provider),
 FOREIGN KEY (business_id,statement_id,repeat_of) REFERENCES crest.statement_csv_entries(business_id,statement_id,source_row),
 FOREIGN KEY (business_id,prior_statement_id,prior_id) REFERENCES crest.statement_import_rows(business_id,statement_id,id),
 CHECK((decision='excluded')=(repeat_of IS NOT NULL OR entry_state IN ('pending','metadata'))),
 CHECK((decision='alias')=(prior_id IS NOT NULL) AND (prior_id IS NULL)=(prior_statement_id IS NULL) AND prior_statement_id IS DISTINCT FROM statement_id)
);
CREATE UNIQUE INDEX statement_csv_external184 ON crest.statement_csv_entries(business_id,account_id,provider,external_id)
 WHERE external_id IS NOT NULL AND decision IN ('new','distinct');
CREATE UNIQUE INDEX statement_csv_once184 ON crest.statement_csv_entries(business_id,statement_id,prior_statement_id,prior_id)
 WHERE prior_id IS NOT NULL;
CREATE INDEX statement_csv_alias184 ON crest.statement_csv_entries(business_id,account_id,provider,external_id) WHERE decision<>'excluded' AND external_id IS NOT NULL;
CREATE INDEX statement_csv_dates184 ON crest.statement_import_rows(business_id,statement_on,signed_cents,statement_id);
DO $scope$
DECLARE relation text;
BEGIN
 FOREACH relation IN ARRAY ARRAY['statement_csv_batches','statement_csv_entries']
 LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
  EXECUTE format('REVOKE ALL ON crest.%I FROM PUBLIC',relation);
  EXECUTE format('CREATE TRIGGER csv_immutable BEFORE DELETE OR UPDATE OR TRUNCATE ON crest.%I
    FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation);
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);
  EXECUTE format($policy$CREATE POLICY csv_read ON crest.%I FOR SELECT TO crest_finance_account_owner
    USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid)$policy$,relation);
  EXECUTE format('CREATE POLICY csv_integrity ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
  EXECUTE format($policy$CREATE POLICY csv_append ON crest.%I FOR INSERT TO crest_finance_account_owner
   WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
    SELECT FROM crest.statement_imports s JOIN crest_private.operations o
     ON o.business_id=s.business_id AND o.operation_id=s.operation_id AND o.actor_id=s.created_by
    WHERE s.business_id=%I.business_id AND s.id=%I.%I AND s.account_id=%I.account_id
     AND o.command_type='finance.statement.stage' AND o.state='pending'
     AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
     AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid))$policy$,
     relation,relation,relation,CASE WHEN relation='statement_csv_batches' THEN 'id' ELSE 'statement_id' END,relation);
 END LOOP;
END $scope$;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;

-- A mapped CSV has its own envelope. The existing statement command still owns
-- the lock, operation reference, file uniqueness, totals and normal ledger rows.
CREATE FUNCTION crest_private.normalize_statement_csv184(input jsonb) RETURNS jsonb
 LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $normalize$
DECLARE m jsonb:=input->'mapping'; entries jsonb:=input->'entries'; current_row jsonb; earlier jsonb;
 column_count integer; column_number integer; columns_used integer[]:='{}'; label text; states text[]:='{}';
 pos integer:=1; f text; seen_ids uuid[]:='{}'; seen_refs text[]:='{}'; booked_rows jsonb:='[]';
BEGIN
 IF jsonb_typeof(input) IS DISTINCT FROM 'object' OR NOT input ?& ARRAY['provider','mapping','entries']
   OR input-ARRAY['provider','mapping','entries']<>'{}'::jsonb OR jsonb_typeof(input->'provider')<>'string'
   OR input->>'provider' !~ '^[a-z][a-z0-9._-]{0,47}$' OR jsonb_typeof(entries)<>'array'
   OR jsonb_array_length(entries) NOT BETWEEN 1 AND 250 OR octet_length(input::text)>104857
   OR jsonb_typeof(m)<>'object' OR NOT m ?& ARRAY['version','columns','date','order','mode','amount','credit','external','status','booked','pending','reversed','metadata']
   OR m-ARRAY['version','columns','date','order','mode','amount','credit','external','status','booked','pending','reversed','metadata']<>'{}'::jsonb
   OR m->'version'<>'1'::jsonb OR jsonb_typeof(m->'columns')<>'number' OR m->>'columns' !~ '^[1-9][0-9]{0,2}$'
   OR m->>'order' IS NULL OR m->>'order' NOT IN ('iso','mdy','dmy')
   OR m->>'mode' IS NULL OR m->>'mode' NOT IN ('signed','inverted','separate')
   OR (m->>'mode'='separate')<>(m->>'credit' IS NOT NULL) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED';
 END IF;
 column_count:=(m->>'columns')::integer;
 FOREACH f IN ARRAY ARRAY['date','amount','credit','external','status'] LOOP
  IF m->>f IS NULL AND f NOT IN ('date','amount') THEN CONTINUE; END IF;
  column_number:=(m->>f)::integer;
  IF jsonb_typeof(m->f)<>'number' OR column_count>100 OR column_number NOT BETWEEN 1 AND column_count
    OR column_number=ANY(columns_used) OR column_number::text<>m->>f THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  columns_used:=array_append(columns_used,column_number);
 END LOOP;
 FOREACH f IN ARRAY ARRAY['booked','pending','reversed','metadata'] LOOP
  label:=m->>f;
  IF m->>'status' IS NULL THEN
   IF label IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  ELSIF label IS NOT NULL THEN
   IF jsonb_typeof(m->f)<>'string' OR label !~ '^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,39}$' OR btrim(label)<>label OR label=ANY(states)
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
   states:=array_append(states,label);
  ELSIF f='booked' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
 END LOOP;
 FOR current_row IN SELECT value FROM jsonb_array_elements(entries) LOOP
  pos:=pos+1;
  IF jsonb_typeof(current_row)<>'object' OR NOT current_row ?& ARRAY['id','statementOn','signedCents','state','externalId','repeatOf']
    OR current_row-ARRAY['id','statementOn','signedCents','state','externalId','repeatOf']<>'{}'::jsonb
    OR jsonb_typeof(current_row->'id')<>'string' OR current_row->>'id' !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
    OR (current_row->>'id')::uuid=ANY(seen_ids)
    OR jsonb_typeof(current_row->'statementOn')<>'string' OR current_row->>'statementOn' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    OR (current_row->>'statementOn')::date NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'
    OR jsonb_typeof(current_row->'signedCents')<>'string' OR current_row->>'signedCents' !~ '^(0|-?[1-9][0-9]{0,18})$'
    OR (current_row->>'signedCents')::bigint::text<>current_row->>'signedCents'
    OR current_row->>'state' IS NULL OR current_row->>'state' NOT IN ('booked','pending','reversed','metadata')
    OR (current_row->>'state'='metadata')<>(current_row->>'signedCents'='0')
    OR (current_row->>'state'<>'booked' AND m->>(current_row->>'state') IS NULL)
    OR (current_row->>'externalId' IS NOT NULL AND (m->>'external' IS NULL OR jsonb_typeof(current_row->'externalId')<>'string'
      OR current_row->>'externalId' !~ '^[A-Za-z0-9][A-Za-z0-9._:/+-]{0,95}$' OR current_row->>'externalId' ~ '[0-9]{13,19}'))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  seen_ids:=array_append(seen_ids,(current_row->>'id')::uuid);
  IF current_row->>'repeatOf' IS NOT NULL THEN
   earlier:=entries->((current_row->>'repeatOf')::integer-2);
   IF jsonb_typeof(current_row->'repeatOf')<>'number' OR current_row->>'repeatOf' !~ '^[1-9][0-9]{0,2}$'
    OR (current_row->>'repeatOf')::integer NOT BETWEEN 2 AND pos-1 OR earlier->>'repeatOf' IS NOT NULL
    OR earlier-ARRAY['id','repeatOf'] IS DISTINCT FROM current_row-ARRAY['id','repeatOf']
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  ELSIF current_row->>'state' IN ('booked','reversed') THEN
   IF current_row->>'externalId' IS NOT NULL THEN
    IF current_row->>'externalId'=ANY(seen_refs) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
    seen_refs:=array_append(seen_refs,current_row->>'externalId');
   END IF;
   booked_rows:=booked_rows||jsonb_build_array(current_row-ARRAY['externalId','state','repeatOf']);
  END IF;
 END LOOP;
 RETURN booked_rows;
EXCEPTION WHEN data_exception THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED';
END $normalize$;
REVOKE ALL ON FUNCTION crest_private.normalize_statement_csv184(jsonb) FROM PUBLIC;

-- Exact references take precedence. The same amount and day are a prompt for
-- review only. A prior alias supplies its original target, never a new chain.
CREATE FUNCTION crest_private.compare_statement_csv184(b uuid, a uuid, channel uuid, file_hash text, input jsonb)
 RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $compare$
DECLARE matches jsonb; retained uuid; result jsonb;
BEGIN
 SELECT id INTO retained FROM crest.statement_imports WHERE business_id=b AND account_id=a AND file_sha256=file_hash;
 WITH rows AS MATERIALIZED (
   SELECT (ord+1)::integer AS record, val->>'externalId' AS external_id,val->>'state' AS entry_state,
          (val->>'statementOn')::date AS statement_on,(val->>'signedCents')::bigint AS cents
   FROM jsonb_array_elements(input->'entries') WITH ORDINALITY AS t(val,ord)
   WHERE val->>'repeatOf' IS NULL AND val->>'state' IN ('booked','reversed')
 ), exact_ids AS MATERIALIZED (
   SELECT DISTINCT ON (r.record) r.record,coalesce(e.prior_statement_id,e.statement_id) AS statement_id,
    coalesce(e.prior_id,e.id) AS id,CASE WHEN e.prior_id IS NULL THEN e.source_row END AS source_row,
    CASE WHEN (e.statement_on,e.signed_cents,e.entry_state)=(r.statement_on,r.cents,r.entry_state)
      THEN 'same' ELSE 'conflict' END AS kind
   FROM rows r JOIN crest.statement_csv_entries e ON
    (e.business_id,e.account_id,e.provider,e.external_id)=(b,a,input->>'provider',r.external_id)
    AND e.decision<>'excluded'
   ORDER BY r.record, e.prior_id IS NOT NULL,e.statement_id,e.id
 ), candidates AS (
   SELECT record,kind,statement_id,id,source_row FROM exact_ids
   UNION ALL
   SELECT r.record,'check',sr.statement_id,sr.id,e.source_row
   FROM rows r JOIN crest.statement_import_rows sr ON
    (sr.business_id,sr.statement_on,sr.signed_cents)=(b,r.statement_on,r.cents)
   JOIN crest.statement_imports s ON (s.business_id,s.id,s.account_id)=(b,sr.statement_id,a)
   LEFT JOIN crest.statement_csv_entries e ON (e.business_id,e.statement_id,e.id)=(b,s.id,sr.id)
   WHERE NOT EXISTS(SELECT FROM exact_ids z WHERE z.record=r.record)
    AND (e.id IS NULL OR (e.decision<>'alias' AND e.entry_state=r.entry_state
      AND (e.external_id IS NULL OR r.external_id IS NULL OR e.provider<>input->>'provider')))
 ), ranked AS (
   SELECT *,row_number() OVER(PARTITION BY record ORDER BY statement_id,id) AS ordinal FROM candidates
 ), per_record AS (
   SELECT record,kind,count(*) AS total,
    jsonb_agg(jsonb_build_object('statementId',statement_id,'id',id,'sourceRow',source_row)
      ORDER BY ordinal) FILTER(WHERE ordinal<=20) AS options
   FROM ranked GROUP BY record,kind
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('record',record,'kind',kind,'total',total,'options',options) ORDER BY record),'[]'::jsonb)
 INTO matches FROM per_record;
 result:=jsonb_build_object('schemaVersion',1,'businessId',b,'channelId',channel,'accountId',a,
   'retainedStatementId',retained,'matches',matches);
 RETURN result||jsonb_build_object('reviewSha256',encode(sha256(convert_to(jsonb_build_array(file_hash,input,result)::text,'UTF8')),'hex'));
END $compare$;
REVOKE ALL ON FUNCTION crest_private.compare_statement_csv184(uuid,uuid,uuid,text,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.review_statement_csv184(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,file_hash text,input jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE account uuid; result jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true);
 PERFORM crest_private.normalize_statement_csv184(input);
 IF file_hash IS NULL OR file_hash !~ '^[0-9a-f]{64}$' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
 SELECT account_id INTO account FROM crest.money_channel_versions
 WHERE business_id=requested_business AND channel_id=requested_channel AND active AND kind IN('bank','wallet')
 AND ownership_scope='dedicated_business' AND ownership_evidence IS NOT NULL ORDER BY version DESC LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_IMPORT_DEDICATED_CHANNEL_REQUIRED'; END IF;
 result:=crest_private.compare_statement_csv184(requested_business,account,requested_channel,file_hash,input);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $review$;
REVOKE ALL ON FUNCTION crest_commands.review_statement_csv184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.review_statement_csv184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,jsonb) TO crest_finance_preview;

-- Called after the normal finance lock is held, before the stage writes rows.
CREATE FUNCTION crest_private.verify_statement_csv184(b uuid, a uuid, channel uuid, file_hash text, csv jsonb)
 RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp AS $verify$
DECLARE current_review jsonb; item jsonb; choice jsonb; i integer:=0; seen uuid[]:='{}';
BEGIN
 current_review:=crest_private.compare_statement_csv184(b,a,channel,file_hash,csv->'input');
 IF current_review->>'reviewSha256' IS DISTINCT FROM csv->>'reviewSha256' OR current_review->>'retainedStatementId' IS NOT NULL
  OR jsonb_typeof(csv->'links') IS DISTINCT FROM 'array' OR jsonb_array_length(csv->'links')<>jsonb_array_length(current_review->'matches')
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_IMPORT_REVIEW_CHANGED'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(current_review->'matches') LOOP
  choice:=csv->'links'->i;
  IF jsonb_typeof(choice)<>'object' OR NOT choice ?& ARRAY['record','id','statementId']
    OR choice-ARRAY['record','id','statementId']<>'{}'::jsonb OR choice->'record'<>item->'record'
    OR item->>'kind'='conflict' OR (item->>'total')::integer>20
    OR (choice->>'id' IS NULL AND (choice->>'statementId' IS NOT NULL OR item->>'kind'<>'check'))
    OR (choice->>'id' IS NOT NULL AND (
      (choice->>'id')::uuid=ANY(seen)
      OR NOT EXISTS(SELECT FROM jsonb_array_elements(item->'options') opt
        WHERE opt-'sourceRow'=choice-'record')))
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_IMPORT_REVIEW_CHANGED'; END IF;
  IF choice->>'id' IS NOT NULL THEN seen:=array_append(seen,(choice->>'id')::uuid); END IF;
  i:=i+1;
 END LOOP;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_statement_csv184(uuid,uuid,uuid,text,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_private.retain_statement_csv184(saved crest.statement_imports,csv jsonb)
 RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $retain$
DECLARE input jsonb:=csv->'input';
BEGIN
 INSERT INTO crest.statement_csv_batches(id,business_id,account_id,operation_id,provider,mapping,review_sha256,content_sha256)
 VALUES(saved.id,saved.business_id,saved.account_id,saved.operation_id,input->>'provider',input->'mapping',
   csv->>'reviewSha256',encode(sha256(convert_to(csv::text,'UTF8')),'hex'));
 INSERT INTO crest.statement_csv_entries(id,business_id,statement_id,account_id,source_row,provider,external_id,
   entry_state,statement_on,signed_cents,repeat_of,decision,prior_statement_id,prior_id)
 SELECT (entry->>'id')::uuid,saved.business_id,saved.id,saved.account_id,ord+1,input->>'provider',entry->>'externalId',
   entry->>'state',(entry->>'statementOn')::date,(entry->>'signedCents')::bigint,(entry->>'repeatOf')::integer,
   CASE WHEN entry->>'state' IN ('pending','metadata') OR entry->>'repeatOf' IS NOT NULL THEN 'excluded'
        WHEN choice->>'id' IS NOT NULL THEN 'alias' WHEN choice IS NOT NULL THEN 'distinct' ELSE 'new' END,
   (choice->>'statementId')::uuid,(choice->>'id')::uuid
 FROM jsonb_array_elements(input->'entries') WITH ORDINALITY AS r(entry,ord)
 LEFT JOIN jsonb_array_elements(csv->'links') AS l(choice) ON (choice->>'record')::integer=ord+1;
END $retain$;
REVOKE ALL ON FUNCTION crest_private.retain_statement_csv184(crest.statement_imports,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_statement_csv184(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_statement uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
 SET datestyle='ISO,YMD' AS $read$
DECLARE batch crest.statement_csv_batches; csv jsonb; file_hash text;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true);
 SELECT * INTO batch FROM crest.statement_csv_batches WHERE business_id=requested_business AND id=requested_statement;
 IF FOUND THEN
  SELECT file_sha256 INTO STRICT file_hash FROM crest.statement_imports
   WHERE business_id=requested_business AND id=requested_statement AND account_id=batch.account_id AND operation_id=batch.operation_id;
  SELECT jsonb_build_object('input',jsonb_build_object('provider',batch.provider,'mapping',batch.mapping,
    'entries',jsonb_agg(jsonb_build_object('id',id,'statementOn',statement_on,'signedCents',signed_cents::text,'state',entry_state,
     'externalId',external_id,'repeatOf',repeat_of) ORDER BY source_row)),
    'links',coalesce(jsonb_agg(jsonb_build_object('record',source_row,'id',prior_id,'statementId',prior_statement_id)
       ORDER BY source_row) FILTER(WHERE decision IN ('alias','distinct')),'[]'::jsonb),
    'reviewSha256',batch.review_sha256)
  INTO csv FROM crest.statement_csv_entries WHERE business_id=requested_business AND statement_id=requested_statement;
  IF encode(sha256(convert_to(csv::text,'UTF8')),'hex') IS DISTINCT FROM batch.content_sha256
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_IMPORT_ROW_PROOF_REQUIRED'; END IF;
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'statementId',requested_statement,
   'fileSha256',file_hash,'csv',csv);
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_statement_csv184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_statement_csv184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
RESET ROLE;

-- Never permit a late request after the owner has reviewed and closed an
-- absent operation. Race the exact original claim under the retirement lock.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY statement_close_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.statement.retire' AND state='pending' AND schema_version=1
  AND origin='manual' AND import_row_id IS NULL AND actor_id=created_by
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY statement_close_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.statement.retire' AND state='pending'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid)
 WITH CHECK(command_type='finance.statement.retire' AND state='committed'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY statement_close_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.statement.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY statement_close_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND action='retire' AND entity_version=1 AND origin='manual' AND reason IS NOT NULL
  AND import_row_id IS NULL AND actor_id=created_by AND EXISTS(SELECT FROM crest_private.operations o
   WHERE o.id=audit_events.entity_id AND o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id
   AND o.command_type='finance.statement.retire' AND o.state='pending'));
CREATE UNIQUE INDEX statement_reference184 ON crest_private.operations(business_id,(result->>'statementId'))
 WHERE command_type IN ('finance.statement.stage','finance.statement.retire') AND state='committed';
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.retire_statement_import184(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 requested_operation uuid,original_epoch uuid,requested_statement uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid; event_id uuid:=gen_random_uuid(); decision jsonb; digest text; prior_result jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF requested_operation IS NULL OR original_epoch IS NULL OR requested_statement IS NULL
   OR reason IS NULL OR NOT crest_private.business_transfer_text(to_jsonb(reason),1000)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',requested_business,'statementId',requested_statement,
  'operationId',requested_operation,'originalEpoch',original_epoch,'auditEventId',event_id,'reviewEpoch',review_epoch);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.statement.retire',expected_actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.statement.retire',1,review_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  prior_result:=crest_commands.lookup_fictional_statement_import($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);
  IF prior_result->>'state'='absent' THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  RETURN prior_result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,requested_business,requested_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision
 WHERE business_id=requested_business AND operation_id=requested_operation;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_IMPORT_HISTORY_PROOF_REQUIRED'; END IF;
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired');
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_statement_import184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.retire_statement_import184(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
