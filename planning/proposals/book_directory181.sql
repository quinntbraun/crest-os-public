RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.book_directory181(tenant uuid,section text,selected date,search_term text,skip integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE result jsonb;
BEGIN
  IF section NOT IN ('costs','categories','expenses','history','register','debts','claims','taxes','channels','recovery','shortages','overages','drafts','bills') OR skip NOT BETWEEN 0 AND 1000000 OR skip%25<>0
    OR char_length(search_term)>160 OR search_term~'[[:cntrl:]]' THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_FILTER_REQUIRED';
  END IF;
  IF section='history' THEN
    WITH matched AS MATERIALIZED (
      SELECT b.id,b.effective_on,b.created_at FROM crest.book_adjustments b WHERE b.business_id=tenant
        AND strpos(lower(concat_ws(' ',b.item_reference,b.id,b.kind,b.request#>>'{input,schedule,reference}',
             b.request#>>'{input,reason}',b.cost_line_id,b.event_id,b.request#>>'{input,targetId}',b.review#>>'{source,label}',replace(b.kind,'_',' '))),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY effective_on DESC,created_at DESC,id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',b.id,'eventId',b.event_id,'kind',b.kind,'label',b.item_reference,'effectiveOn',b.effective_on,'cents',b.cents::text,
      'schedule',b.request#>'{input,schedule}','approval',b.request#>'{input,approval}','policyVersion',b.request#>'{input,policyVersion}',
      'reason',b.request#>'{input,reason}','detail',b.request#>'{input,detail}','template',b.review->'template','lines',b.review->'lines','source',b.review->'source',
      'sourceSha256',b.source_sha256,'reversedBy',r.id)
      ORDER BY b.effective_on DESC,b.created_at DESC,b.id),'[]')) INTO result FROM page p
      JOIN crest.book_adjustments b ON (b.business_id,b.id)=(tenant,p.id)
      LEFT JOIN crest.book_adjustments r ON (r.business_id,r.reverses_id)=(tenant,p.id);
  ELSIF section='drafts' THEN
    WITH matched AS MATERIALIZED (
      SELECT r.expense_id AS id,r.revision,r.payload,r.recorded_at FROM crest.expense_revisions r
      WHERE r.business_id=tenant AND r.payload->'voided'='false' AND (r.payload->>'paidOn')::date=selected
        AND NOT EXISTS(SELECT FROM crest.expense_revisions v WHERE (v.business_id,v.expense_id)=(tenant,r.expense_id)
          AND v.revision>r.revision)
        AND NOT EXISTS(SELECT FROM crest.posted_expenses p WHERE (p.business_id,p.expense_id)=(tenant,r.expense_id))
        AND strpos(lower(concat_ws(' ',r.payload->>'description',r.payload->>'vendor',r.expense_id)),search_term)>0
    ), page AS MATERIALIZED (
      SELECT * FROM matched ORDER BY recorded_at DESC,id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'label',p.payload->>'description','vendor',p.payload->>'vendor','revision',p.revision::text,
      'mappingId',crest_private.expense_posting_mapping(tenant,p.payload->>'category',selected),
      'category',p.payload->>'category','effectiveOn',selected,'capacityCents',p.payload->>'amountCents',
      'receipts',(SELECT coalesce(jsonb_agg(r.receipt_id ORDER BY r.recorded_at,r.receipt_id),'[]') FROM crest.expense_receipt_revisions r
        WHERE (r.business_id,r.expense_id,r.expense_revision,r.revision)=(tenant,p.id,p.revision,2) AND r.candidate IS NOT NULL))
      ORDER BY p.recorded_at DESC,p.id),'[]')) INTO result FROM page p;
  ELSIF section='register' THEN
    WITH matched AS MATERIALIZED (
      SELECT r.id,r.started,r.label FROM crest_private.book_register181(tenant) r
      WHERE r.started<=selected AND strpos(lower(concat_ws(' ',r.label,r.id,r.asset_type,r.subject_id,r.origin)),search_term)>0
    ), page AS MATERIALIZED (
      SELECT * FROM matched ORDER BY started DESC,lower(label),id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(
        crest_private.book_basis181(tenant,p.id,selected,NULL)
        ORDER BY p.started DESC,lower(p.label),p.id),'[]')) INTO result FROM page p;
  ELSIF section IN ('debts','claims','taxes') THEN
    WITH matched AS MATERIALIZED (
      SELECT x.source_id AS id,x.label,x.started,x.available FROM crest_private.clearing_capacity177(tenant,selected,
        CASE section WHEN 'debts' THEN 'debt_principal' WHEN 'claims' THEN 'supplier_refund_claim' ELSE 'tax_payable_settlement' END) x
      WHERE section<>'taxes' AND x.started<=selected AND (x.available>0 OR section='debts')
        AND strpos(lower(concat_ws(' ',x.label,x.source_id)),search_term)>0
      UNION ALL
      SELECT m.id,m.jurisdiction,m.effective_from,coalesce(x.available,0)
      FROM (SELECT DISTINCT ON(t.jurisdiction) t.* FROM crest.tax_payable_mapping_versions t
        WHERE t.business_id=tenant AND t.effective_from<=selected ORDER BY t.jurisdiction,t.version DESC)m
      LEFT JOIN crest_private.clearing_capacity177(tenant,selected,'tax_payable_settlement') x ON x.source_id=m.id
      WHERE section='taxes' AND strpos(lower(concat_ws(' ',m.jurisdiction,m.id)),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY started DESC,lower(label),id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'label',p.label,'effectiveOn',p.started,'capacityCents',greatest(p.available,0)::text)
      ORDER BY p.started DESC,lower(p.label),p.id),'[]')) INTO result FROM page p;
  ELSIF section='channels' THEN
    WITH latest AS (
      SELECT DISTINCT ON (v.channel_id) v.* FROM crest.money_channel_versions v
      WHERE v.business_id=tenant AND v.effective_from<=selected ORDER BY v.channel_id,v.version DESC
    ), matched AS MATERIALIZED (
      SELECT v.channel_id AS id,v.label,v.kind,v.effective_from AS started,v.account_id
      FROM latest v WHERE v.active AND v.ownership_scope IN ('dedicated_business','physical_business_cash')
        AND strpos(lower(concat_ws(' ',v.label,v.channel_id,v.kind)),search_term)>0
    ), page AS (SELECT * FROM matched ORDER BY lower(label),id OFFSET skip LIMIT 25)
    SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'label',p.label,'effectiveOn',p.started,'kind',p.kind,'capacityCents',
      CASE WHEN p.kind='cash' THEN (
        SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents),0)::text FROM crest.journal_lines l
        JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
        JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
        WHERE (l.business_id,l.account_id)=(tenant,p.account_id) AND e.effective_on<=selected) END)
      ORDER BY lower(p.label),p.id),'[]')) INTO result FROM page p;
  ELSE
    WITH categories AS (
      SELECT DISTINCT ON (m.purpose) m.id,m.account_id,m.purpose,m.effective_from
      FROM crest.account_mapping_versions m WHERE section IN ('categories','recovery') AND m.business_id=tenant
        AND m.effective_from<=selected AND (crest_private.expense_category_mapping_purpose(m.purpose)
          OR (section='recovery' AND m.purpose IN ('depreciation_expense','disposal_loss')))
      ORDER BY m.purpose,m.version DESC
    ), candidates AS (
      SELECT coalesce(m.id,a.id) AS id,a.code||' · '||v.name||
        coalesce(' · '||replace(substr(m.purpose,10),'_',' '),'') AS label,
        m.effective_from AS started,NULL::numeric AS available
      FROM crest.accounts a JOIN LATERAL(SELECT v.name,v.active FROM crest.account_versions v
        WHERE (v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON v.active
      LEFT JOIN categories m ON m.account_id=a.id
      WHERE (section='expenses' OR (section IN ('categories','recovery') AND m.id IS NOT NULL))
        AND a.business_id=tenant AND (crest_private.book_ordinary181(a)
          OR (section='recovery' AND m.purpose IN ('depreciation_expense','disposal_loss')))
      UNION ALL
      SELECT p.id,coalesce(p.review->>'vendorName','Supplier bill')||' · '||coalesce(p.review->>'documentReference',left(p.id::text,8)),
        o.effective_on,p.gross_cents::numeric-crest_private.supplier_payable_settled_cents(tenant,p.id,NULL)
      FROM crest.supplier_payables p JOIN LATERAL crest_private.supplier_payable_origin(p) o ON true
      WHERE section='bills' AND p.business_id=tenant AND o.effective_on<=selected
        AND p.gross_cents>crest_private.supplier_payable_settled_cents(tenant,p.id,NULL)
      UNION ALL
      SELECT x.id,x.task||' · due '||x.due::text,x.started,x.remaining
      FROM crest_private.book_variances181(tenant,selected) x
      WHERE section IN ('shortages','overages') AND (x.kind='outflow')=(section='shortages') AND x.remaining>0
      UNION ALL
      SELECT cap.source_id,cap.label,cap.started,cap.available
      FROM crest_private.clearing_capacity177(tenant,selected,'supplier_refund_cost') cap
      JOIN crest.accounts a ON (a.business_id,a.id)=(tenant,cap.account_id)
      WHERE section='costs' AND cap.available>0 AND crest_private.book_ordinary181(a)
    ), matched AS MATERIALIZED (
      SELECT * FROM candidates c WHERE strpos(lower(c.label||' '||c.id::text),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY started DESC,lower(label),id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'label',p.label,'effectiveOn',p.started,'capacityCents',p.available::text)
      ORDER BY p.started DESC,lower(p.label),p.id),'[]')) INTO result FROM page p;
  END IF;
  RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.book_directory181(uuid,text,date,text,integer) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_book181(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  auth jsonb; section text:=request->>'section'; page jsonb; today date; saved crest_private.operations;
  keys constant text[]:=ARRAY['section','effectiveOn','filter','offset'];
BEGIN
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BOOK_OWNER_REQUIRED'; END IF;
  IF request IS NULL OR jsonb_typeof(request)<>'object' OR octet_length(request::text)>32768 OR section IS NULL
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_QUERY_REQUIRED'; END IF;
  today:=(statement_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
  IF section='preview' AND request-ARRAY['section','input']='{}'::jsonb THEN
    RETURN crest_private.book_prepare181(business,actor,epoch,auth->>'timezone',request->'input');
  ELSIF section='lookup' AND request-ARRAY['section','operationId','id','recoveryEpoch']='{}'::jsonb
    AND crest_private.unclassified_uuid(request->'operationId') AND crest_private.unclassified_uuid(request->'id')
    AND crest_private.unclassified_uuid(request->'recoveryEpoch') THEN
    SELECT * INTO saved FROM crest_private.operations o
      WHERE (o.business_id,o.operation_id,o.actor_id)=(business,(request->>'operationId')::uuid,actor);
    IF NOT FOUND THEN
      RETURN jsonb_build_object('state',CASE WHEN request->>'recoveryEpoch'=epoch::text THEN 'absent' ELSE 'restored' END);
    END IF;
    IF saved.command_type NOT IN ('finance.books.post','finance.books.retire') OR saved.state<>'committed'
      OR (saved.result->>'id',saved.result->>'recoveryEpoch') IS DISTINCT FROM (request->>'id',request->>'recoveryEpoch')
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  IF (request?&keys AND request-keys='{}'::jsonb AND jsonb_typeof(request->'section')='string'
    AND jsonb_typeof(request->'filter')='string' AND jsonb_typeof(request->'effectiveOn')='string'
    AND request->>'effectiveOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    AND jsonb_typeof(request->'offset')='number' AND request->>'offset'~'^(0|[1-9][0-9]{0,6})$') IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BOOK_QUERY_REQUIRED'; END IF;
  IF (request->>'effectiveOn')::date NOT BETWEEN DATE '1900-01-01' AND today
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BOOK_DATE_REQUIRED'; END IF;
  page:=crest_private.book_directory181(business,section,(request->>'effectiveOn')::date,
    lower(request->>'filter'),(request->>'offset')::integer);
  RETURN page||jsonb_build_object('businessId',business,'businessOn',today,'recoveryEpoch',epoch,'request',request);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.read_book181(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_book181(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
