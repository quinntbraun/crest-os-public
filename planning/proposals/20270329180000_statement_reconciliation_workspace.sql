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
