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
