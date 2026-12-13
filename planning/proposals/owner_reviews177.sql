-- Append-only owner decisions. These are allocations for reporting and
-- historical references. They never post entries or rewrite customer data.
-- The existing immutable operations journal preserves audit, restore and
-- full CSV provenance, with the same 64 KiB receipt bound as close reviews.
SET LOCAL search_path=pg_catalog;
SET LOCAL ROLE crest_schema_owner;

CREATE INDEX owner_review_heads177 ON crest_private.operations
  (business_id,command_type,(result->>'target'),((result->>'sequence')::bigint) DESC)
  WHERE state='committed' AND command_type IN
    ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide');
CREATE UNIQUE INDEX owner_one_decision177 ON crest_private.operations (business_id,(result->>'target'))
  WHERE state='committed' AND command_type='owner.history.decide';

CREATE POLICY owner_review_read177 ON crest_private.operations FOR SELECT TO crest_finance_account_owner
  USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire'));
CREATE POLICY owner_review_claim177 ON crest_private.operations FOR INSERT TO crest_finance_account_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
    AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
    AND command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
    AND state='pending' AND schema_version=1 AND actor_id=created_by AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_review_finish177 ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
  USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
    AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
    AND command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
    AND state='pending')
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
    AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
    AND command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
    AND state='committed' AND result_schema_version=1 AND result->>'profile'='crest.owner-review.v1'
    AND result->'financialEffect'='false'::jsonb AND octet_length(result::text)<=65536);
CREATE POLICY owner_review_audit177 ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
  WITH CHECK (business_id=nullif(current_setting('crest.business_id',true),'')::uuid
    AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
    AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
    AND entity_kind='owner_reviews' AND entity_id=operation_id AND entity_version=1
    AND action IN ('cost','duplicate','stage','decide','retire') AND actor_id=created_by
    AND reason IS NOT NULL AND origin='manual' AND import_row_id IS NULL);

CREATE FUNCTION crest_private.owner_heads177(tenant uuid, kind text)
RETURNS TABLE(target uuid,receipt jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  SELECT DISTINCT ON (o.result->>'target') (o.result->>'target')::uuid,o.result
  FROM crest_private.operations o
  WHERE o.business_id=tenant AND o.state='committed' AND o.command_type=kind
    AND o.command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide')
  ORDER BY o.result->>'target',(o.result->>'sequence')::bigint DESC
$sql$;

-- Debit and credit splits retain their sign. A split cannot be reused
-- by another job. All postings and earlier reviews remain immutable.
CREATE FUNCTION crest_private.owner_expenses177(tenant uuid, focus uuid)
RETURNS TABLE(line uuid, booked date, code text, description text, template text, amount numeric, available numeric,
              original uuid, origin uuid, assigned numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH used AS (
    SELECT (part->>'line')::uuid AS id,
      sum((part->>'cents')::numeric) FILTER (WHERE h.target<>focus) AS elsewhere,
      sum((part->>'cents')::numeric) FILTER (WHERE h.target=focus) AS here
    FROM crest_private.owner_heads177(tenant,'owner.cost.review') h
    CROSS JOIN LATERAL jsonb_array_elements(h.receipt#>'{data,parts}') part
    GROUP BY 1
  )
  SELECT l.id,e.effective_on,a.code,v.name,e.template,l.debit_cents::numeric-l.credit_cents,
         l.debit_cents::numeric-l.credit_cents-coalesce(u.elsewhere,0),
         e.id,coalesce(e.posted_expense_id,e.supplier_payable_id,e.money_account_fee_id),coalesce(u.here,0)
  FROM crest.journal_lines l JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
  JOIN LATERAL (SELECT av.name FROM crest.account_versions av
    WHERE (av.business_id,av.account_id)=(a.business_id,a.id) ORDER BY version DESC LIMIT 1) v ON true
  JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
  LEFT JOIN used u ON u.id=l.id
  WHERE l.business_id=tenant AND a.account_type='expense' AND e.template<>'P27'
$sql$;

REVOKE ALL ON FUNCTION crest_private.owner_heads177(uuid,text),crest_private.owner_expenses177(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_heads177(uuid,text),crest_private.owner_expenses177(uuid,uuid)
  TO crest_finance_account_owner;

-- Rows only become visible as historical evidence after a separate approval.
-- No source document is interpreted as an opening, receipt or live balance.
CREATE FUNCTION crest_private.owner_references177(tenant uuid)
RETURNS TABLE(batch uuid, source text, file_sha256 text, approved_at timestamptz, item jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  SELECT s.operation_id,s.result#>>'{data,source}',s.result#>>'{data,fileSha256}',d.committed_at,r
  FROM crest_private.operations d
  JOIN crest_private.operations s ON (s.business_id,s.operation_id)=(d.business_id,(d.result->>'target')::uuid)
  CROSS JOIN LATERAL jsonb_array_elements(s.result#>'{data,rows}') r
  WHERE d.business_id=tenant AND d.command_type='owner.history.decide' AND d.state='committed'
    AND d.result#>>'{data,decision}'='approve' AND s.command_type='owner.history.stage' AND s.state='committed'
    AND r->>'result' IN ('create','similar')
$sql$;

CREATE FUNCTION crest_private.owner_history_preview177(tenant uuid, input jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $fn$
DECLARE
  keys constant text[] := ARRAY['kind','occurredOn','customer','description','status','amountCents','externalId','relatedId'];
  source_name text := input->>'source';
  file_hash text := input->>'fileSha256';
  mapping jsonb := input->'mapping';
  prior_row integer := 0;
  fields jsonb;
  candidates jsonb := '[]'::jsonb;
  seen_ids jsonb := '{}'::jsonb;
  seen_values jsonb := '{}'::jsonb;
  item jsonb;
  row_n integer;
  external_id text;
  fp text;
  disposition text;
  issue text;
  day date;
BEGIN
  IF jsonb_typeof(input) IS DISTINCT FROM 'object' OR NOT input?&ARRAY['source','fileSha256','mapping','rows','amountUnit']
    OR input-ARRAY['source','fileSha256','mapping','rows','amountUnit']<>'{}'::jsonb
    OR input->>'amountUnit' IS NULL OR input->>'amountUnit' NOT IN ('dollars','cents')
    OR jsonb_typeof(input->'source')<>'string' OR length(source_name) NOT BETWEEN 1 AND 80
    OR source_name<>btrim(source_name) OR source_name~'[[:cntrl:]]' OR file_hash IS NULL OR file_hash!~'^[0-9a-f]{64}$'
    OR jsonb_typeof(input->'fileSha256')<>'string'
    OR jsonb_typeof(mapping)<>'object' OR NOT mapping?&keys OR mapping-keys<>'{}'::jsonb
    OR EXISTS(SELECT FROM jsonb_each(mapping) m WHERE NOT (
         (m.value='null'::jsonb AND m.key IN ('status','amountCents','externalId','relatedId')) OR
         (jsonb_typeof(m.value)='string' AND length(btrim(m.value#>>'{}')) BETWEEN 1 AND 120
            AND m.value#>>'{}'!~'[[:cntrl:]]')))
    OR EXISTS(SELECT FROM jsonb_each_text(mapping) m WHERE m.value IS NOT NULL GROUP BY lower(m.value) HAVING count(*)>1)
    OR jsonb_typeof(input->'rows')<>'array' OR jsonb_array_length(input->'rows') NOT BETWEEN 1 AND 64
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_HISTORY_MAPPING_REQUIRED'; END IF;
  -- Bound and validate everything at the write boundary, even if the CSV was
  -- already checked in the browser. A malformed date never rolls into March.
  FOR item IN SELECT value FROM jsonb_array_elements(input->'rows') LOOP
    IF jsonb_typeof(item)<>'object' OR NOT item?&keys OR NOT item?'row' OR (item-keys)-'row'<>'{}'::jsonb
       OR EXISTS(SELECT FROM jsonb_each(item) m WHERE jsonb_typeof(m.value)<>'string')
       OR item->>'row'!~'^[1-9][0-9]{0,6}$' OR (item->>'row')::integer<=greatest(1,prior_row)
       OR EXISTS(SELECT FROM jsonb_each_text(mapping) m WHERE m.value IS NULL AND item->>m.key<>'')
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_HISTORY_ROW_REQUIRED'; END IF;
    row_n := (item->>'row')::integer;
    prior_row := row_n;
    fields := item-'row';
    external_id := lower(fields->>'externalId');
    day := NULL;
    IF fields->>'occurredOn'~'^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$' THEN
      BEGIN day := (fields->>'occurredOn')::date;
      EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN day := NULL; END;
    END IF;
    issue := CASE
      WHEN EXISTS(SELECT FROM jsonb_each_text(fields) f WHERE f.value<>btrim(f.value) OR f.value~'[[:cntrl:]]')
        THEN 'text'
      WHEN fields->>'kind' NOT IN ('job','quote','invoice','payment') THEN 'kind'
      WHEN day IS NULL OR day<DATE '1900-01-01' THEN 'date'
      WHEN length(fields->>'customer') NOT BETWEEN 1 AND 180 THEN 'customer'
      WHEN length(fields->>'description') NOT BETWEEN 1 AND 500 THEN 'description'
      WHEN length(fields->>'status')>80 OR length(external_id)>120 OR length(fields->>'relatedId')>120 THEN 'reference'
      WHEN fields->>'amountCents'<>'' AND fields->>'amountCents'!~'^(0|-?[1-9][0-9]{0,14})$' THEN 'amount'
    END;
    fp := encode(sha256(convert_to(lower((fields-'externalId')::text),'UTF8')),'hex');
    disposition := CASE
      WHEN issue IS NOT NULL THEN 'reject'
      WHEN external_id<>'' AND seen_ids?external_id THEN
        CASE WHEN seen_ids->>external_id=fp THEN 'match' ELSE 'conflict' END
      WHEN seen_values?fp AND (external_id='' OR seen_values->>fp='') THEN 'match'
      WHEN seen_values?fp THEN 'similar'
      ELSE 'create'
    END;
    IF disposition IN ('create','similar') THEN
      IF external_id<>'' THEN seen_ids := seen_ids||jsonb_build_object(external_id,fp); END IF;
      seen_values := seen_values||jsonb_build_object(fp,external_id);
    END IF;
    candidates := candidates||jsonb_build_array(item||jsonb_build_object('fingerprint',fp,'issue',issue,'result',disposition));
  END LOOP;

  -- Materialize accepted references once, then compare both stable external
  -- IDs and the source-file row. Remapping an accepted row cannot replay it.
  WITH known AS MATERIALIZED (
    SELECT refs.file_sha256,refs.item->>'row' AS row_id,lower(refs.item->>'externalId') AS external_id,refs.item->>'fingerprint' AS fp
    FROM crest_private.owner_references177(tenant) refs WHERE lower(refs.source)=lower(source_name)
  ), classified AS (
    SELECT n, candidate,
      CASE WHEN candidate->>'result'='reject' THEN 'reject'
        WHEN candidate->>'externalId'<>'' AND EXISTS(SELECT FROM jsonb_array_elements(candidates) alt
          WHERE alt->>'result'<>'reject' AND lower(alt->>'externalId')=lower(candidate->>'externalId')
            AND alt->>'fingerprint'<>candidate->>'fingerprint') THEN 'conflict'
        WHEN candidate->>'result' NOT IN ('create','similar') THEN candidate->>'result'
        WHEN same_key.different THEN 'conflict'
        WHEN same_key.found OR same_content.match THEN 'match'
        WHEN same_content.similar THEN 'similar'
        ELSE candidate->>'result' END AS verdict
    FROM jsonb_array_elements(candidates) WITH ORDINALITY c(candidate,n)
    LEFT JOIN LATERAL (
      SELECT bool_or(true) AS found,bool_or(k.fp<>candidate->>'fingerprint') AS different FROM known k
      WHERE (k.file_sha256=file_hash AND k.row_id=candidate->>'row')
        OR (k.external_id<>'' AND k.external_id=lower(candidate->>'externalId'))
    ) same_key ON true
    LEFT JOIN LATERAL (
      SELECT bool_or(true) AS similar,bool_or(k.external_id='' OR candidate->>'externalId'='') AS match
      FROM known k WHERE k.fp=candidate->>'fingerprint'
    ) same_content ON true
  )
  SELECT jsonb_agg(candidate||jsonb_build_object('result',verdict) ORDER BY n) INTO candidates FROM classified;
  RETURN jsonb_set(input,'{rows}',candidates)||jsonb_build_object('mappingVersion',1,'currency','USD');
END $fn$;

REVOKE ALL ON FUNCTION crest_private.owner_references177(uuid),crest_private.owner_history_preview177(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_references177(uuid),crest_private.owner_history_preview177(uuid,jsonb)
  TO crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_owner_review177(
  credential bytea, session_id uuid, actor uuid, issuer text, subject uuid,
  provider_session uuid, valid_until timestamptz, business uuid, request jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog, pg_temp
SET row_security=on SET timezone='UTC' AS $read$
DECLARE
  section text := request->>'section';
  focus uuid := (request->>'id')::uuid;
  search text := lower(request->>'filter');
  skip integer := (request->>'offset')::integer;
  label text;
  current_review jsonb;
  decision text;
  page jsonb;
  count_rows bigint := 0;
BEGIN
  PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true), set_config('crest.actor_id',actor::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REVIEW_REQUIRED'; END IF;
  IF section IS NULL OR section NOT IN ('cost','duplicate','batches','history','batch','lookup')
     OR (focus IS NULL)<>(section IN ('batches','history')) OR search IS NULL OR length(search)>160
     OR skip IS NULL OR skip<0 OR skip%25<>0 OR (section IN ('batch','lookup') AND (skip<>0 OR search<>''))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REVIEW_FILTER_REQUIRED'; END IF;
  IF section='cost' THEN
    SELECT c.display_name INTO label FROM crest.jobs j
      JOIN crest.customers c ON (c.business_id,c.id)=(j.business_id,j.customer_id)
      WHERE j.business_id=business AND j.id=focus AND j.state='completed';
    SELECT h.receipt INTO current_review FROM crest_private.owner_heads177(business,'owner.cost.review') h
      WHERE h.target=($9->>'id')::uuid;
    WITH options AS MATERIALIZED (
      SELECT * FROM crest_private.owner_expenses177(business,focus) e
      WHERE e.available<>0 AND strpos(lower(concat_ws(' ',e.code,e.description,e.line::text,e.booked::text,
           e.original::text,e.origin::text,e.template,e.amount::text)),search)>0
    )
    SELECT (SELECT count(*) FROM options),jsonb_agg(jsonb_build_object(
      'line',o.line,'date',o.booked,'name',o.description,'account',o.code,'template',o.template,
      'amount',o.amount::text,'available',o.available::text,'event',o.original,'origin',o.origin,
      'assigned',o.assigned::text) ORDER BY o.booked DESC,o.line)
    INTO count_rows,page FROM (SELECT * FROM options ORDER BY booked DESC,line OFFSET skip LIMIT 25) o;
  ELSIF section='duplicate' THEN
    SELECT l.label INTO label FROM crest.leads l WHERE l.business_id=business AND l.id=focus;
    SELECT h.receipt INTO current_review FROM crest_private.owner_heads177(business,'owner.lead.review') h
      WHERE h.target=($9->>'id')::uuid;
    WITH options AS MATERIALIZED (
      SELECT l.id,l.label,l.created_at,l.state,l.source_snapshot->>'label' AS source
      FROM crest.leads l LEFT JOIN crest_private.owner_heads177(business,'owner.lead.review') h ON h.target=l.id
      WHERE l.business_id=business AND l.id<>focus AND (h.receipt#>>'{data,original}' IS NULL OR l.state='won')
        AND strpos(lower(concat_ws(' ',l.label,l.id::text,l.source_snapshot->>'label')),search)>0
    )
    SELECT (SELECT count(*) FROM options),jsonb_agg(to_jsonb(o) ORDER BY o.created_at DESC,o.id)
    INTO count_rows,page FROM (SELECT * FROM options ORDER BY created_at DESC,id OFFSET skip LIMIT 25) o;
  ELSIF section='history' THEN
    WITH options AS MATERIALIZED (
      SELECT * FROM crest_private.owner_references177(business) r
      WHERE strpos(lower(concat_ws(' ',r.source,r.item->>'kind',r.item->>'customer',r.item->>'description',
        r.item->>'status',r.item->>'occurredOn',r.item->>'externalId',r.item->>'relatedId',r.batch::text)),search)>0
    )
    SELECT (SELECT count(*) FROM options),jsonb_agg(to_jsonb(o) ORDER BY o.item->>'occurredOn' DESC,o.batch,(o.item->>'row')::integer)
    INTO count_rows,page FROM (
      SELECT * FROM options ORDER BY item->>'occurredOn' DESC,batch,(item->>'row')::integer OFFSET skip LIMIT 25
    ) o;
  ELSIF section='batches' THEN
    WITH options AS MATERIALIZED (
      SELECT s.operation_id AS id,s.result#>>'{data,source}' AS source,s.committed_at AS staged,
        jsonb_array_length(s.result#>'{data,rows}') AS count,coalesce(d.receipt#>>'{data,decision}','pending') AS status
      FROM crest_private.operations s LEFT JOIN crest_private.owner_heads177(business,'owner.history.decide') d
        ON d.target=s.operation_id
      WHERE s.business_id=business AND s.command_type='owner.history.stage' AND s.state='committed'
        AND strpos(lower(concat_ws(' ',s.result#>>'{data,source}',s.operation_id::text,
                       coalesce(d.receipt#>>'{data,decision}','pending'))),search)>0
    )
    SELECT (SELECT count(*) FROM options),jsonb_agg(to_jsonb(o) ORDER BY (o.status='pending') DESC,o.staged DESC,o.id)
    INTO count_rows,page FROM (
      SELECT * FROM options ORDER BY (status='pending') DESC,staged DESC,id OFFSET skip LIMIT 25
    ) o;
  ELSE
    SELECT o.result INTO current_review FROM crest_private.operations o
      WHERE o.business_id=business AND o.operation_id=focus AND o.state='committed'
        AND o.command_type IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
        AND (section='batch' AND o.command_type='owner.history.stage' OR section='lookup' AND o.actor_id=actor);
    IF section='batch' THEN
      SELECT h.receipt#>>'{data,decision}' INTO decision FROM crest_private.owner_heads177(business,'owner.history.decide') h
        WHERE h.target=($9->>'id')::uuid;
      decision := coalesce(decision,'pending');
    END IF;
  END IF;
  IF (section IN ('cost','duplicate') AND label IS NULL) OR (section='batch' AND current_review IS NULL)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REVIEW_SOURCE_REQUIRED'; END IF;
  RETURN jsonb_build_object('profile','crest.owner-review-page.v1','businessId',business,'section',section,
    'id',focus,'filter',request->>'filter','offset',skip,'total',count_rows,'rows',coalesce(page,'[]'::jsonb),
    'label',label,'current',current_review,'decision',decision,'financialEffect',false);
END $read$;

CREATE FUNCTION crest_commands.save_owner_review177(
  credential bytea, session_id uuid, actor uuid, issuer text, subject uuid,
  provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid, body jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog, pg_temp
SET row_security=on SET timezone='UTC' AS $save$
DECLARE
  kind text := body->>'kind';
  command_name text := CASE kind WHEN 'cost' THEN 'owner.cost.review' WHEN 'duplicate' THEN 'owner.lead.review'
    WHEN 'stage' THEN 'owner.history.stage' WHEN 'decide' THEN 'owner.history.decide' WHEN 'retire' THEN 'owner.review.retire' END;
  capability text := CASE WHEN kind='cost' THEN 'finance.post' ELSE 'crm.manage' END;
  focus uuid := (body->>'target')::uuid;
  previous uuid := (body->>'previous')::uuid;
  data jsonb := body->'data';
  reason text := body->>'reason';
  id_pattern constant text := '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$';
  saved crest_private.operations;
  digest text;
  claimed uuid;
  audit_id uuid := gen_random_uuid();
  prior jsonb;
  seq bigint := 1;
  receipt jsonb;
  title text;
  matched integer;
  assignments jsonb;
  amount numeric;
  primary_lead uuid;
  stage jsonb;
  checked jsonb;
BEGIN
  IF operation IS NULL OR command_name IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object'
    OR octet_length(body::text)>49152 OR NOT body?&ARRAY['kind','target','previous','data','reason']
    OR body-ARRAY['kind','target','previous','data','reason']<>'{}'::jsonb
    OR (focus IS NULL)<>(kind IN ('stage','retire')) OR body->>'target'!~id_pattern
    OR previous IS NOT NULL AND kind NOT IN ('cost','duplicate') OR body->>'previous'!~id_pattern
    OR jsonb_typeof(data)<>'object' OR jsonb_typeof(body->'reason')<>'string' OR length(btrim(reason)) NOT BETWEEN 1 AND 600
    OR reason~'[[:cntrl:]]' OR reason<>btrim(reason)
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REVIEW_INPUT_REQUIRED'; END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,true);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
          set_config('crest.operation_id',operation::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REVIEW_REQUIRED'; END IF;
  -- Serializes the cross-job expense cap, duplicate graph and reference IDs
  -- across owner devices. This lock never waits on an accounting period.
  PERFORM pg_advisory_xact_lock(hashtextextended(business::text,177));
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,true);
  digest := encode(sha256(convert_to(jsonb_build_array(command_name,1,business,actor,epoch,body)::text,'UTF8')),'hex');
  SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation;
  IF FOUND THEN
    IF (saved.actor_id,saved.recovery_epoch,saved.state) IS DISTINCT FROM (actor,epoch,'committed'::text)
      OR saved.command_type NOT IN ('owner.cost.review','owner.lead.review','owner.history.stage','owner.history.decide','owner.review.retire')
      OR (kind<>'retire' AND (saved.command_type,saved.payload_hash) IS DISTINCT FROM (command_name,digest))
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;

  IF kind IN ('cost','duplicate') THEN
    SELECT h.receipt INTO prior FROM crest_private.owner_heads177(business,command_name) h WHERE h.target=focus;
    IF (prior->>'operationId')::uuid IS DISTINCT FROM previous THEN
      RETURN jsonb_build_object('state','conflict','reason','revision');
    END IF;
    seq := coalesce((prior->>'sequence')::bigint,0)+1;
  END IF;
  IF kind='cost' THEN
    SELECT c.display_name INTO title FROM crest.jobs j
      JOIN crest.customers c ON (c.business_id,c.id)=(j.business_id,j.customer_id)
      WHERE j.business_id=business AND j.id=focus AND j.state='completed';
    IF title IS NULL OR NOT data?&ARRAY['parts','travelCents','complete']
      OR data-ARRAY['parts','travelCents','complete']<>'{}'::jsonb
      OR jsonb_typeof(data->'complete')<>'boolean' OR jsonb_typeof(data->'parts')<>'array'
      OR jsonb_array_length(data->'parts')>64
      OR (data->'travelCents'<>'null'::jsonb AND (jsonb_typeof(data->'travelCents')<>'string'
        OR data->>'travelCents'!~'^[1-9][0-9]{0,14}$'))
      OR EXISTS(SELECT FROM jsonb_array_elements(data->'parts') p WHERE jsonb_typeof(p)<>'object'
        OR NOT p?&ARRAY['line','cents'] OR p-ARRAY['line','cents']<>'{}'::jsonb
        OR jsonb_typeof(p->'line')<>'string' OR p->>'line'!~id_pattern
        OR jsonb_typeof(p->'cents')<>'string' OR p->>'cents'!~'^-?[1-9][0-9]{0,17}$')
      OR EXISTS(SELECT FROM jsonb_array_elements(data->'parts') p GROUP BY p->>'line' HAVING count(*)>1)
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_COST_DETAILS_REQUIRED'; END IF;
    SELECT count(*),coalesce(sum((p->>'cents')::numeric),0),coalesce(jsonb_agg(p||jsonb_build_object(
      'date',e.booked,'account',e.code,'name',e.description,'event',e.original,'amount',e.amount::text
    ) ORDER BY requested.ordinal),'[]'::jsonb)
    INTO matched,amount,assignments
    FROM jsonb_array_elements(data->'parts') WITH ORDINALITY requested(p,ordinal)
    JOIN crest_private.owner_expenses177(business,focus) e
      ON e.line=(p->>'line')::uuid AND sign(e.available)=sign((p->>'cents')::numeric)
      AND abs((p->>'cents')::numeric)<=abs(e.available);
    IF matched<>jsonb_array_length(data->'parts') THEN RETURN jsonb_build_object('state','conflict','reason','allocation'); END IF;
    data := data||jsonb_build_object('parts',assignments,'assignedCents',amount::text,'customer',title);
  ELSIF kind='duplicate' THEN
    primary_lead := (data->>'original')::uuid;
    IF NOT data?'original' OR data-'original'<>'{}'::jsonb OR data->>'original'!~id_pattern
      OR primary_lead=focus OR (primary_lead IS NULL AND prior#>>'{data,original}' IS NULL)
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_DUPLICATE_SOURCE_REQUIRED'; END IF;
    IF NOT EXISTS(SELECT FROM crest.leads l WHERE l.business_id=business AND l.id=focus AND (primary_lead IS NULL OR l.state<>'won'))
      OR (primary_lead IS NOT NULL AND (
        NOT EXISTS(SELECT FROM crest.leads l WHERE l.business_id=business AND l.id=primary_lead)
        OR EXISTS(SELECT FROM crest_private.owner_heads177(business,'owner.lead.review') h
          JOIN crest.leads l ON (l.business_id,l.id)=(business,h.target) WHERE h.receipt#>>'{data,original}' IS NOT NULL
          AND l.state<>'won' AND (h.target=primary_lead OR (h.receipt#>>'{data,original}')::uuid=focus))))
    THEN RETURN jsonb_build_object('state','conflict','reason','original'); END IF;
  ELSIF kind='stage' THEN
    focus := operation;
    data := crest_private.owner_history_preview177(business,data);
  ELSIF kind='decide' THEN
    IF data->>'decision' IS NULL OR data->>'decision' NOT IN ('approve','discard')
       OR data-'decision'<>'{}'::jsonb
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_HISTORY_DECISION_REQUIRED'; END IF;
    SELECT o.result->'data' INTO stage FROM crest_private.operations o WHERE o.business_id=business
      AND o.command_type='owner.history.stage' AND o.operation_id=focus AND o.state='committed';
    IF stage IS NULL OR EXISTS(SELECT FROM crest_private.owner_heads177(business,'owner.history.decide') h WHERE h.target=focus)
    THEN RETURN jsonb_build_object('state','conflict','reason','revision'); END IF;
    IF data->>'decision'='approve' THEN
      SELECT crest_private.owner_history_preview177(business,(stage-ARRAY['mappingVersion','currency','rows'])||
        jsonb_build_object('rows',jsonb_agg(p-ARRAY['result','fingerprint','issue'] ORDER BY n))) INTO checked
      FROM jsonb_array_elements(stage->'rows') WITH ORDINALITY t(p,n);
      IF checked IS DISTINCT FROM stage THEN RETURN jsonb_build_object('state','conflict','reason','preview'); END IF;
    END IF;
    data := data||jsonb_build_object('fileSha256',stage->>'fileSha256','accepted',(
      SELECT count(*) FROM jsonb_array_elements(stage->'rows') p
      WHERE data->>'decision'='approve' AND p->>'result' IN ('create','similar')));
  ELSE
    IF data<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REVIEW_INPUT_REQUIRED'; END IF;
    focus := operation;
  END IF;

  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,
    payload_hash,created_by,origin) VALUES(business,operation,actor,command_name,1,epoch,digest,actor,'manual')
    ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  receipt := jsonb_build_object('schemaVersion',1,'profile','crest.owner-review.v1','businessId',business,
    'operationId',operation,'actorId',actor,'recoveryEpoch',epoch,'auditEventId',audit_id,'kind',kind,
    'target',focus,'previous',previous,'sequence',seq::text,'reason',reason,'data',data,
    'recordedAt',clock_timestamp(),'financialEffect',false);
  IF octet_length(receipt::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_REVIEW_CAPACITY_REQUIRED'; END IF;
  INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,
      entity_version,action,reason,delta,origin)
    VALUES(audit_id,business,operation,actor,actor,'owner_reviews',operation,1,kind,reason,
      jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt
    WHERE o.business_id=business AND o.operation_id=operation;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,capability,true);
  RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;

REVOKE ALL ON FUNCTION crest_commands.read_owner_review177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb),
  crest_commands.save_owner_review177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_review177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb),
  crest_commands.save_owner_review177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
