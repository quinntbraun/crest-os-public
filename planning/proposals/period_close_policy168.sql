-- Candidate168 database close policy. Fresh sources, never caller ready flags.
-- Install after the immutable source/evidence fragments. No normal runtime grant.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167 OR to_regclass('crest.accounting_period_closes') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_POLICY_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_owner_match_resolved_v168(row_data jsonb,peers jsonb,ownership jsonb,starts_on date,through_on date,allow_alias boolean DEFAULT true) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $match$
DECLARE snapshot jsonb:=row_data->'snapshot';content jsonb:=row_data#>'{snapshot,receipt,content}';match jsonb:=row_data->'activeMatch';link jsonb:=row_data->'activeAlias';canonical jsonb:=row_data->'canonicalSnapshot';owned jsonb;peer jsonb;allocation_row jsonb;slice_row jsonb;scope_name text;positive boolean;covered numeric;cursor_at numeric;from_at numeric;end_at numeric;business_count integer;custody numeric:=0;funding numeric:=0;personal numeric:=0;left_total numeric;right_total numeric;
BEGIN
 IF content IS NULL OR content->>'providerStatus' IS DISTINCT FROM 'confirmed' OR snapshot->>'unknownAllocationCount' IS DISTINCT FROM '0' THEN RETURN false;END IF;
 SELECT count(*) INTO business_count FROM jsonb_array_elements(content->'allocations')x WHERE x->>'scope'='business';
 IF(content->>'externalOn')::date NOT BETWEEN starts_on AND through_on THEN
  SELECT x INTO owned FROM jsonb_array_elements(ownership->'rows')x WHERE x->>'envelopeId'=row_data->>'envelopeId';
  RETURN business_count=0 AND row_data->>'matchingState'='unmatched' AND link='null'::jsonb AND owned IS NOT NULL AND owned->>'channelId'=snapshot#>>'{channel,channelId}'
   AND owned#>>'{revisions,-1,id}'=snapshot#>>'{reference,revisionId}'
   AND NOT EXISTS(SELECT FROM jsonb_array_elements(owned->'revisions')v CROSS JOIN LATERAL jsonb_array_elements(v#>'{content,allocations}')a WHERE a->>'scope' IS DISTINCT FROM 'personal');
 END IF;
 IF link IS NOT NULL AND link<>'null'::jsonb THEN
  IF NOT allow_alias OR row_data->'aliasSourceLinked' IS DISTINCT FROM 'true'::jsonb OR match<>'null'::jsonb OR canonical IS NULL OR canonical='null'::jsonb
   OR link->>'aliasRevisionId' IS DISTINCT FROM snapshot#>>'{reference,revisionId}' OR link->>'canonicalRevisionId' IS DISTINCT FROM canonical#>>'{reference,revisionId}'
   OR snapshot->'reviewNeeded' IS DISTINCT FROM 'false'::jsonb OR canonical->'reviewNeeded' IS DISTINCT FROM 'false'::jsonb
   OR snapshot#>>'{channel,channelId}' IS DISTINCT FROM canonical#>>'{channel,channelId}'
   OR content->>'externalOn' IS DISTINCT FROM canonical#>>'{receipt,content,externalOn}' OR content->>'signedCents' IS DISTINCT FROM canonical#>>'{receipt,content,signedCents}'
   OR link#>>'{proof,externalOn}' IS DISTINCT FROM content->>'externalOn' OR link#>>'{proof,signedCents}' IS DISTINCT FROM content->>'signedCents' THEN RETURN false;END IF;
  FOREACH scope_name IN ARRAY ARRAY['business','personal'] LOOP
   SELECT coalesce(sum((a->>'signedCents')::numeric),0) INTO left_total FROM jsonb_array_elements(content->'allocations')a WHERE a->>'scope'=scope_name;
   SELECT coalesce(sum((a->>'signedCents')::numeric),0) INTO right_total FROM jsonb_array_elements(canonical#>'{receipt,content,allocations}')a WHERE a->>'scope'=scope_name;
   IF left_total<>right_total OR left_total IS DISTINCT FROM(link->'proof'->>CASE WHEN scope_name='business' THEN 'businessCents' ELSE 'excludedPersonalCents' END)::numeric THEN RETURN false;END IF;
   FOREACH positive IN ARRAY ARRAY[true,false] LOOP
    SELECT coalesce(sum(abs((a->>'signedCents')::numeric)),0) INTO left_total FROM jsonb_array_elements(content->'allocations')a WHERE a->>'scope'=scope_name AND((a->>'signedCents')::numeric>0)=positive;
    SELECT coalesce(sum(abs((a->>'signedCents')::numeric)),0) INTO right_total FROM jsonb_array_elements(canonical#>'{receipt,content,allocations}')a WHERE a->>'scope'=scope_name AND((a->>'signedCents')::numeric>0)=positive;
    IF left_total<>right_total THEN RETURN false;END IF;
   END LOOP;
  END LOOP;
  SELECT x INTO peer FROM jsonb_array_elements(peers)x WHERE x->>'envelopeId'=link->>'canonicalEnvelopeId';
  RETURN peer IS NOT NULL AND(peer->'activeAlias' IS NULL OR peer->'activeAlias'='null'::jsonb) AND crest_private.period_close_owner_match_resolved_v168(peer,peers,ownership,starts_on,through_on,false);
 END IF;
 IF row_data->>'matchingState' IN('source_changed','alias_changed','stale') THEN RETURN false;END IF;
 IF business_count=0 THEN RETURN true;END IF;
 IF row_data->>'matchingState' IS DISTINCT FROM 'active' OR match IS NULL OR match='null'::jsonb OR match->>'revisionId' IS DISTINCT FROM snapshot#>>'{reference,revisionId}' OR row_data->'correctionAffectedMatch' IS DISTINCT FROM 'false'::jsonb OR row_data->'aliasAffectedMatch' IS DISTINCT FROM 'false'::jsonb THEN RETURN false;END IF;
 FOR allocation_row IN SELECT x FROM jsonb_array_elements(content->'allocations')x LOOP
  IF allocation_row->>'scope'='personal' THEN personal:=personal+(allocation_row->>'signedCents')::numeric;CONTINUE;END IF;
  IF allocation_row->>'scope'<>'business' THEN RETURN false;END IF;
  cursor_at:=0;covered:=0;
  FOR slice_row IN SELECT x FROM jsonb_array_elements(match#>'{body,slices}')x WHERE x->>'allocationId'=allocation_row->>'id' ORDER BY(x->>'allocationOffsetCents')::numeric LOOP
   from_at:=(slice_row->>'allocationOffsetCents')::numeric;end_at:=from_at+(slice_row->>'cents')::numeric;
   IF from_at<cursor_at OR end_at>abs((allocation_row->>'signedCents')::numeric) OR(slice_row->>'cents')::numeric<=0 THEN RETURN false;END IF;
   cursor_at:=end_at;covered:=covered+(slice_row->>'cents')::numeric;
   IF slice_row->>'componentKind'='personal_funding' THEN funding:=funding+sign((allocation_row->>'signedCents')::numeric)*(slice_row->>'cents')::numeric;ELSE custody:=custody+sign((allocation_row->>'signedCents')::numeric)*(slice_row->>'cents')::numeric;END IF;
  END LOOP;
  IF covered<>abs((allocation_row->>'signedCents')::numeric) THEN RETURN false;END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(match#>'{body,slices}')s WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(content->'allocations')a WHERE a->>'id'=s->>'allocationId' AND a->>'scope'='business')) THEN RETURN false;END IF;
 RETURN (match#>>'{totals,businessCents}')::numeric=custody+funding AND(match#>>'{totals,custodyExternalCents}')::numeric=custody AND(match#>>'{totals,personalFundingExternalCents}')::numeric=funding AND(match#>>'{totals,excludedPersonalCents}')::numeric=personal;
END $match$;
REVOKE ALL ON FUNCTION crest_private.period_close_owner_match_resolved_v168(jsonb,jsonb,jsonb,date,date,boolean) FROM PUBLIC;
CREATE FUNCTION crest_private.period_close_source_policy_v168(wire jsonb,confirmation jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $policy$
DECLARE b jsonb:=wire->'snapshot';c jsonb:=b->'components';report jsonb:=b->'trialBalance';checks jsonb;blockers jsonb:='[]';exceptions jsonb:='[]';account_row jsonb;match_row jsonb;v jsonb;review jsonb;channel jsonb;statement jsonb;item jsonb;key text;required_from date;cursor_on date;closing_statement text;covered boolean;required boolean;active_channel boolean;group_name text;starts_on date;through_on date;row_number bigint;components text[]:=ARRAY['workflow','reconciliations','balances','physicalCounts','balanceReviews','outstanding','workDisclosures','costs','costReviews','costDuplicates','duplicateReviews','documentDuplicates','documentReviews','ownership','custodyReviews','ownerMatching','taxClassifications','suspense'];
BEGIN
 IF jsonb_typeof(b) IS DISTINCT FROM 'object' OR b->>'profile' IS DISTINCT FROM 'crest.period-close-source-snapshot.v1' OR b->>'baseSourceVersion' IS DISTINCT FROM '167' OR jsonb_typeof(c) IS DISTINCT FROM 'object' OR NOT c?&components OR c-components<>'{}'::jsonb OR wire->>'sourceSha256' IS DISTINCT FROM encode(sha256(convert_to(b::text,'UTF8')),'hex') THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_snapshot_invalid'),'exceptions','[]'::jsonb);END IF;
 IF jsonb_typeof(c#>'{workflow,pendingDrafts}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{workflow,unbilledWork}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{reconciliations,accounts}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{reconciliations,statements}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{balances,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{physicalCounts,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{balanceReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{outstanding,statements}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{workDisclosures,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,expenseRevisions}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,billRevisions}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,postedExpenses}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costs,postedBills}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{costReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{duplicateReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{documentReviews,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{ownership,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{custodyReviews,channels}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{custodyReviews,reviews}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{ownerMatching,rows}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{taxClassifications,profiles}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{taxClassifications,costs,issues}') IS DISTINCT FROM 'array' OR jsonb_typeof(c#>'{suspense,rows}') IS DISTINCT FROM 'array' THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_inventory_missing'),'exceptions','[]'::jsonb);END IF;
 FOR key IN SELECT k FROM jsonb_object_keys(c)k LOOP
  v:=CASE WHEN key='outstanding' THEN c#>'{outstanding,reconciliations}' ELSE c->key END;
  IF v->>'businessId' IS DISTINCT FROM b->>'businessId' OR v->>'periodId' IS DISTINCT FROM b->>'periodId' OR v->>'periodGeneration' IS DISTINCT FROM b->>'periodGeneration' THEN RETURN jsonb_build_object('ready',false,'checks','{}'::jsonb,'blockers',jsonb_build_array('source_scope_mismatch:'||key),'exceptions','[]'::jsonb);END IF;
 END LOOP;
 starts_on:=(b->>'startsOn')::date;through_on:=(b->>'throughOn')::date;
 checks:=jsonb_build_object('openings',b#>>'{opening,state}'='recorded' AND b#>>'{opening,receipt,cutoverOn}'<=b->>'startsOn' AND b#>>'{opening,receipt,timeZone}'=b->>'timeZone' AND(coalesce((b#>>'{setup,period,openingBoundary}')::boolean,false)=false OR b#>>'{opening,receipt,cutoverOn}'=b->>'startsOn') AND report#>'{coverage,openingBalancesIncluded}'='true'::jsonb AND report->>'coverageStart'<=b->>'startsOn',
 'receivables',report#>'{controls,receivablesTie}'='true'::jsonb,'customer_funds',report#>'{controls,customerFundsTie}'='true'::jsonb,'money_movements',report#>'{controls,moneyMovementsTie}'='true'::jsonb,'supplier_payables',report#>'{controls,supplierPayablesTie}'='true'::jsonb,
 'debt_and_other_liabilities',true,'tax_classification',true,'assets_and_prepaids',true,'cash_and_checks',true,'transit',true,'owner_custody',true,'reconciliations',true,'outstanding_items',true,
 'source_inventory',confirmation->'schemaVersion'='1'::jsonb AND confirmation->>'sourceSha256'=wire->>'sourceSha256' AND confirmation->'sourceInventoryConfirmed'='true'::jsonb);
 IF report->>'schemaVersion' IS DISTINCT FROM '15' OR report->>'businessId' IS DISTINCT FROM b->>'businessId' OR report->>'throughOn' IS DISTINCT FROM b->>'throughOn' OR NOT(report->'controls'?&ARRAY['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie','feeSourcesTie','ownerSourcesTie']) OR EXISTS(SELECT FROM jsonb_each(report->'controls')x WHERE x.value IS DISTINCT FROM 'true'::jsonb) THEN blockers:=blockers||jsonb_build_array('ledger_or_source_controls');END IF;
 IF b->>'periodState' IS DISTINCT FROM 'open' THEN blockers:=blockers||jsonb_build_array('period_locked');END IF;
 FOR account_row IN SELECT x FROM jsonb_array_elements(c#>'{balances,rows}')x LOOP
  group_name:=CASE WHEN account_row->>'controlKind'='tax_payable' THEN 'tax_classification' WHEN account_row->>'controlKind' IN('cash','checks') THEN 'cash_and_checks' WHEN account_row->>'controlKind'='transfer_transit' THEN 'transit' WHEN account_row->>'controlKind'='owner_custody' THEN 'owner_custody' WHEN account_row->>'controlKind' IN('debt','due_owner') OR account_row->'controlKind'='null'::jsonb AND account_row->>'accountType'='liability' THEN 'debt_and_other_liabilities' ELSE 'assets_and_prepaids' END;
  IF account_row->>'requirement' IS DISTINCT FROM group_name OR account_row->>'sourceState' IS NULL OR account_row->>'sourceState' NOT IN('matched','kernel_verified') THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  IF group_name IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit') THEN
   SELECT x INTO review FROM jsonb_array_elements(c#>'{balanceReviews,rows}')x WHERE x->>'accountId'=account_row->>'accountId';
   IF review IS NULL OR(account_row->'evidenceRequired'='true'::jsonb OR review->'reviewOperationId'<>'null'::jsonb) AND NOT COALESCE(review->'sourceCurrent'='true'::jsonb AND review->>'decision'='verified' AND review->'verified'='true'::jsonb,false) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  ELSIF group_name='cash_and_checks' AND account_row->'evidenceRequired'='true'::jsonb THEN
   IF NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{physicalCounts,rows}')r WHERE r#>>'{receipt,accountId}'=account_row->>'accountId' AND r->'sourceCurrent'='true'::jsonb AND r#>>'{receipt,reviewState}'='review_ready' AND r#>>'{receipt,sourceSha256}'=c#>>'{balances,sourceSha256}' AND r#>>'{receipt,periodGeneration}'=b->>'periodGeneration' AND r#>>'{receipt,bookCents}'=account_row->>'bookCents' AND r#>>'{receipt,asOfOn}'=b->>'throughOn') THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  ELSIF group_name='owner_custody' THEN
   SELECT value INTO channel FROM jsonb_array_elements(c#>'{custodyReviews,channels}') WITH ORDINALITY WHERE value->>'accountId'=account_row->>'accountId' ORDER BY ordinality DESC LIMIT 1;
   IF channel IS NULL THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');CONTINUE;END IF;
   SELECT EXISTS(SELECT FROM(SELECT value,lead(value->>'effectiveFrom') OVER(ORDER BY ordinality) AS next_on FROM jsonb_array_elements(c#>'{custodyReviews,channels}') WITH ORDINALITY WHERE value->>'accountId'=account_row->>'accountId')x WHERE value->'active'='true'::jsonb AND(next_on IS NULL OR next_on>b->>'startsOn')) INTO active_channel;
   required:=account_row->'evidenceRequired'='true'::jsonb OR active_channel;
   IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o WHERE o->>'channelId'=channel->>'channelId' AND EXISTS(SELECT FROM jsonb_array_elements(o#>'{revisions,-1,content,allocations}')z WHERE z->>'scope'='unknown')) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
   IF required AND NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{custodyReviews,reviews}')r WHERE r->>'channelId'=channel->>'channelId' AND r->>'throughOn'=b->>'throughOn' AND r->'current'='true'::jsonb AND r->'coveringReviewVerified'='true'::jsonb AND r->'periodBoundaryReview'='true'::jsonb AND r->'boundaryTimeZoneMatches'='true'::jsonb AND r->'currentMatchingReviewed'='true'::jsonb AND r->'documentedAllocationCoverageVerified'='true'::jsonb AND r->'decisionCalculationVerified'='true'::jsonb AND r#>>'{evidenceMembership,state}'='verified' AND r->>'endBookCents'=account_row->>'bookCents' AND NOT EXISTS(SELECT FROM jsonb_each(r->'controls')q WHERE q.value IS DISTINCT FROM 'true'::jsonb)) THEN checks:=jsonb_set(checks,ARRAY[group_name],'false');END IF;
  END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{custodyReviews,channels}')x WHERE x->>'channelId'=o->>'channelId')) OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{custodyReviews,channels}')x WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{balances,rows}')a WHERE a->>'controlKind'='owner_custody' AND a->>'accountId'=x->>'accountId')) THEN checks:=jsonb_set(checks,'{owner_custody}','false');END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{taxClassifications,profiles}')p WHERE p->>'treatment'='unresolved' OR p->'synthetic' IS DISTINCT FROM 'false'::jsonb OR p->>'scopeIssueCount'<>'0' OR p->>'exemptionIssueCount'<>'0') OR c#>'{taxClassifications,costs,issues}'<>'[]'::jsonb THEN checks:=jsonb_set(checks,'{tax_classification}','false');END IF;
 FOR match_row IN SELECT x FROM jsonb_array_elements(c#>'{ownerMatching,rows}')x LOOP
  IF NOT COALESCE(crest_private.period_close_owner_match_resolved_v168(match_row,c#>'{ownerMatching,rows}',c->'ownership',starts_on,through_on),false) THEN checks:=jsonb_set(checks,'{money_movements}','false');END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{ownership,rows}')o CROSS JOIN LATERAL jsonb_array_elements(o#>'{revisions,-1,content,allocations}')a WHERE a->>'scope'='unknown') THEN blockers:=blockers||jsonb_build_array('ownership_unresolved');END IF;
 FOR account_row IN SELECT x FROM jsonb_array_elements(c#>'{reconciliations,accounts}')x LOOP
  cursor_on:=(account_row->>'requiredFrom')::date;covered:=false;closing_statement:=NULL;
  IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{reconciliations,statements}')x CROSS JOIN jsonb_array_elements(c#>'{reconciliations,statements}')y WHERE x->>'accountId'=account_row->>'accountId' AND y->>'accountId'=account_row->>'accountId' AND x#>>'{verification,state}'='current' AND y#>>'{verification,state}'='current' AND x->>'statementId'<y->>'statementId' AND x->>'startsOn'<=y->>'endsOn' AND y->>'startsOn'<=x->>'endsOn') THEN checks:=jsonb_set(checks,'{reconciliations}','false');checks:=jsonb_set(checks,'{outstanding_items}','false');CONTINUE;END IF;
  FOR statement IN SELECT x FROM jsonb_array_elements(c#>'{reconciliations,statements}')x WHERE x->>'accountId'=account_row->>'accountId' AND x#>>'{verification,state}'='current' ORDER BY x->>'startsOn',x->>'endsOn',x->>'statementId' LOOP
   IF(statement->>'endsOn')::date<cursor_on THEN CONTINUE;END IF;
   IF(statement->>'startsOn')::date>cursor_on THEN EXIT;END IF;
   IF(statement->>'endsOn')::date>=(account_row->>'requiredThrough')::date THEN covered:=true;IF statement->>'endsOn'=account_row->>'requiredThrough' THEN closing_statement:=statement->>'statementId';END IF;EXIT;END IF;
   cursor_on:=(statement->>'endsOn')::date+1;
  END LOOP;
  IF NOT covered OR closing_statement IS NULL THEN checks:=jsonb_set(checks,'{reconciliations}','false');END IF;
  IF NOT covered OR closing_statement IS NULL OR NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{outstanding,statements}')s WHERE s->>'statementId'=closing_statement AND s->'supported'='true'::jsonb) THEN checks:=jsonb_set(checks,'{outstanding_items}','false');END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{suspense,rows}')s WHERE jsonb_array_length(s->'lines')>0) THEN blockers:=blockers||jsonb_build_array('suspense_unresolved');END IF;
 IF c#>'{duplicateReviews,allCandidatesReviewed}' IS DISTINCT FROM 'true'::jsonb OR c#>'{documentReviews,allCandidatesReviewed}' IS DISTINCT FROM 'true'::jsonb THEN blockers:=blockers||jsonb_build_array('duplicate_candidates_unresolved');END IF;
 IF EXISTS(WITH expenses AS(SELECT DISTINCT ON(x->>'expenseId')x FROM jsonb_array_elements(c#>'{costs,expenseRevisions}')x ORDER BY x->>'expenseId',(x->>'revision')::bigint DESC),bills AS(SELECT DISTINCT ON(x->>'billId')x FROM jsonb_array_elements(c#>'{costs,billRevisions}')x ORDER BY x->>'billId',(x->>'revision')::bigint DESC),dates AS(
 SELECT x#>>'{payload,paidOn}' AS on_date FROM expenses WHERE x#>'{payload,voided}'='false'::jsonb
 UNION ALL SELECT x#>>'{payload,incurredOn}' FROM bills WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(c#>'{costs,supplierCancellations}')z WHERE z->>'billId'=x->>'billId'))
 SELECT FROM dates WHERE on_date>b->>'throughOn' OR on_date<coalesce(c#>>'{costs,approvedCutover,cutoverOn}',CASE WHEN c#>'{costs,openingBoundary}'='true'::jsonb THEN b->>'startsOn' ELSE '0001-01-01' END)) THEN blockers:=blockers||jsonb_build_array('cost_boundary_unresolved');END IF;
 IF c#>'{workDisclosures,qualifiedDisclosuresComplete}' IS DISTINCT FROM 'true'::jsonb OR c#>'{costReviews,qualifiedDisclosuresComplete}' IS DISTINCT FROM 'true'::jsonb
 OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{workDisclosures,rows}')r WHERE r->'sourceCurrent' IS DISTINCT FROM 'true'::jsonb OR r->>'decision' IS DISTINCT FROM 'disclose_for_qualified_close' OR r->'disclosureApproved' IS DISTINCT FROM 'true'::jsonb)
 OR EXISTS(SELECT FROM jsonb_array_elements(c#>'{costReviews,rows}')r WHERE r->'sourceCurrent' IS DISTINCT FROM 'true'::jsonb OR r->>'decision' IS DISTINCT FROM 'disclose_for_qualified_close' OR r->'disclosureApproved' IS DISTINCT FROM 'true'::jsonb)
 THEN blockers:=blockers||jsonb_build_array('required_disclosures_missing');END IF;
 FOR item IN SELECT x FROM jsonb_array_elements(c#>'{workflow,pendingDrafts}')x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'draftRevisionId','kind','pending_draft','sourceSha256',c#>'{workflow,sourceSha256}'));END LOOP;
 FOR item IN SELECT x FROM jsonb_array_elements(c#>'{workflow,unbilledWork}')x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'outcomeId','kind','unbilled_work','sourceSha256',c#>'{workflow,sourceSha256}'));END LOOP;
 FOR item IN SELECT x->'item' FROM jsonb_array_elements(crest_private.close_cost_pending_items(c->'costs'))x LOOP exceptions:=exceptions||jsonb_build_array(jsonb_build_object('id',item->'operationId','kind','pending_draft','sourceSha256',c#>'{costs,sourceSha256}'));END LOOP;
 IF jsonb_array_length(exceptions)<>(SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(exceptions)x) THEN blockers:=blockers||jsonb_build_array('exception_identity_conflict');END IF;
 FOR key IN SELECT k FROM jsonb_object_keys(checks)k ORDER BY k LOOP IF checks->key IS DISTINCT FROM 'true'::jsonb THEN blockers:=blockers||jsonb_build_array('control:'||key);END IF;END LOOP;
 RETURN jsonb_build_object('profile','crest.period-close-source-policy.v1','ready',jsonb_array_length(blockers)=0,'checks',checks,'blockers',blockers,'exceptions',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'id'),'[]'::jsonb) FROM jsonb_array_elements(exceptions)x));
END $policy$;
REVOKE ALL ON FUNCTION crest_private.period_close_source_policy_v168(jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_owner_match_resolved_v168(jsonb,jsonb,jsonb,date,date,boolean),crest_private.period_close_source_policy_v168(jsonb,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
