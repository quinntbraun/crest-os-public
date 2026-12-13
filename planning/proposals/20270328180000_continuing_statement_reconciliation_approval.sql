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
