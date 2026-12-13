-- Held149 read-only transit source bridge. Existing financial rows stay unchanged.
RESET ROLE;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_period_close_balance_controls(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='cd11945a017c53349a791761db2b432555183510c2a1780017e7b2c8c8966530') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_TRANSIT_BASELINE_REQUIRED';END IF;
END $baseline$;
-- HELD ACCOUNTING10.2/11 source arithmetic. Matching stock is not a physical
-- count, valuation, debt statement, ownership bridge or tax-classification review.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_fictional_period_close_balance_controls(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $controls$
DECLARE auth jsonb; period crest.accounting_periods; current_generation bigint; today date; as_of date; checked jsonb; rows jsonb; body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED'; END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='PERIOD_CLOSE_READ_COMMITTED_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(l.generation),0) INTO current_generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF current_generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT'; END IF;
 today:=(clock_timestamp() AT TIME ZONE period.time_zone)::date;as_of:=least(today,period.through_on);
 IF as_of<period.starts_on THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_NOT_STARTED'; END IF;
 checked:=crest_private.fictional_opening_report_context(business,as_of,period.time_zone);
 IF checked->'controls'->'taxPayableTie' IS DISTINCT FROM 'true'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_TAX_CONTROL_REQUIRED'; END IF;
 WITH lines AS MATERIALIZED (
  SELECT l.account_id,l.debit_cents,l.credit_cents,l.opening_component_id,l.money_movement_id,l.purpose,e.effective_on,
   (l.opening_component_id IS NOT NULL OR l.money_movement_id IS NOT NULL OR
    (l.purpose='transfer_transit' AND EXISTS(SELECT FROM crest.business_transfer_legs t JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(t.business_id,t.transit_mapping_id) WHERE(t.business_id,t.id)=(business,l.business_transfer_leg_id) AND e.business_transfer_leg_id=t.id AND e.opening_transfer_settlement_id IS NULL AND m.account_id=l.account_id AND m.purpose='transfer_transit' AND t.actual_on=e.effective_on AND t.kind IN('dispatch','arrival','return') AND e.template=CASE WHEN t.kind='dispatch' THEN 'P17' ELSE 'P18' END AND l.debit_cents=CASE WHEN t.kind='dispatch' THEN t.gross_cents ELSE 0 END AND l.credit_cents=CASE WHEN t.kind='dispatch' THEN 0 ELSE t.gross_cents END)) OR
    (l.purpose='opening_transfer_transit' AND EXISTS(SELECT FROM crest.opening_transfer_settlements t JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(t.business_id,t.component_id) JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id) WHERE(t.business_id,t.id)=(business,l.opening_transfer_settlement_id) AND e.opening_transfer_settlement_id=t.id AND e.business_transfer_leg_id IS NULL AND c.source_kind='transfer_transit' AND c.account_id=l.account_id AND t.actual_on=e.effective_on AND t.actual_on>=o.cutover_on AND e.template='P18' AND l.debit_cents=0 AND l.credit_cents=t.gross_cents)) OR
    (l.purpose='collection_failure_money' AND EXISTS(SELECT FROM crest.collection_failures f
     WHERE(f.business_id,f.id,f.money_account_id)=(business,e.collection_failure_id,l.account_id) AND f.kind='recording_error'))) AS covered
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=business AND e.effective_on<=as_of
 ),ledger AS (
  SELECT account_id,sum(debit_cents::numeric-credit_cents) AS cents,count(*) FILTER(WHERE NOT covered) AS uncovered,
   count(*) FILTER(WHERE effective_on>=period.starts_on) AS period_count FROM lines GROUP BY account_id
 ),opening AS (
  SELECT c.account_id,sum(c.debit_cents::numeric-c.credit_cents) AS cents,count(*) AS n
  FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE c.business_id=business AND o.cutover_on<=as_of GROUP BY c.account_id
 ),money AS (
  SELECT m.account_id,sum(m.signed_cents::numeric) AS cents,count(*) AS n FROM crest.money_movements m
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=business AND e.effective_on<=as_of GROUP BY m.account_id
 ),corrections AS (
  SELECT f.money_account_id AS account_id,-sum(f.cents::numeric) AS cents,count(*) AS n FROM crest.collection_failures f
  JOIN crest.financial_events e ON(e.business_id,e.collection_failure_id)=(f.business_id,f.id)
  WHERE f.business_id=business AND f.kind='recording_error' AND e.effective_on<=as_of GROUP BY f.money_account_id
 ),transfer_activity AS (
  SELECT m.account_id,sum(CASE WHEN t.kind='dispatch' THEN t.gross_cents::numeric ELSE -t.gross_cents::numeric END) AS cents,count(*) AS n
  FROM crest.business_transfer_legs t JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(t.business_id,t.id)
  JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(t.business_id,t.transit_mapping_id)
  WHERE t.business_id=business AND t.kind IN('dispatch','arrival','return') AND e.effective_on<=as_of AND m.purpose='transfer_transit' GROUP BY m.account_id
  UNION ALL
  SELECT c.account_id,-sum(t.gross_cents::numeric),count(*) FROM crest.opening_transfer_settlements t
  JOIN crest.financial_events e ON(e.business_id,e.opening_transfer_settlement_id)=(t.business_id,t.id)
  JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(t.business_id,t.component_id)
  JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE t.business_id=business AND c.source_kind='transfer_transit' AND e.effective_on<=as_of AND o.cutover_on<=as_of GROUP BY c.account_id
 ),transfers AS (SELECT account_id,sum(cents) AS cents,sum(n) AS n FROM transfer_activity GROUP BY account_id
 ),candidates AS (
  SELECT a.id,a.code,v.name,a.control_kind,a.normal_side,a.account_type,a.report_role,
   CASE WHEN a.control_kind='tax_payable' THEN 'tax_classification'
    WHEN a.control_kind IN('cash','checks') THEN 'cash_and_checks'
    WHEN a.control_kind='transfer_transit' THEN 'transit'
    WHEN a.control_kind='owner_custody' THEN 'owner_custody'
    WHEN a.account_type='liability' THEN 'debt_and_other_liabilities' ELSE 'assets_and_prepaids' END AS requirement,
   coalesce(l.cents,0) AS book,coalesce(o.cents,0) AS opening_cents,coalesce(o.n,0) AS opening_count,
   coalesce(m.cents,0) AS money_cents,coalesce(m.n,0) AS money_count,coalesce(c.cents,0) AS correction_cents,
   coalesce(c.n,0) AS correction_count,coalesce(t.cents,0) AS transfer_cents,coalesce(t.n,0) AS transfer_count,coalesce(l.uncovered,0) AS uncovered,coalesce(l.period_count,0) AS period_count,
   EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id
    AND ch.effective_from<=as_of AND ch.active AND ch.kind IN('cash','checks') AND NOT EXISTS(
     SELECT FROM crest.money_channel_versions later WHERE later.business_id=ch.business_id AND later.channel_id=ch.channel_id
      AND later.effective_from>ch.effective_from AND later.effective_from<=as_of)) AS physical_channel
  FROM crest.accounts a JOIN LATERAL(SELECT r.name FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true
  LEFT JOIN ledger l ON l.account_id=a.id LEFT JOIN opening o ON o.account_id=a.id LEFT JOIN money m ON m.account_id=a.id LEFT JOIN corrections c ON c.account_id=a.id LEFT JOIN transfers t ON t.account_id=a.id
  WHERE a.business_id=business AND(a.control_kind IN('tax_payable','cash','checks','transfer_transit','owner_custody','fixed_asset','accumulated_depreciation','prepaid','debt','due_owner')
   OR(a.control_kind IS NULL AND a.account_type IN('asset','liability')))
   AND((a.created_at AT TIME ZONE period.time_zone)::date<=as_of OR l.account_id IS NOT NULL OR o.account_id IS NOT NULL OR m.account_id IS NOT NULL
    OR EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id AND ch.effective_from<=as_of))
  ORDER BY a.id LIMIT 513
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',x.id,'code',x.code,'name',x.name,'controlKind',x.control_kind,'normalSide',x.normal_side,'accountType',x.account_type,'reportRole',x.report_role,
  'requirement',x.requirement,'bookCents',x.book::text,'openingCents',x.opening_cents::text,'openingComponentCount',x.opening_count::text,
  'moneyCents',x.money_cents::text,'moneyMovementCount',x.money_count::text,'recordingErrorCents',x.correction_cents::text,'recordingErrorCount',x.correction_count::text,
  'transferCents',x.transfer_cents::text,'transferLegCount',x.transfer_count::text,
  'periodLineCount',x.period_count::text,'uncoveredLineCount',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE x.uncovered::text END,
  'sourceCents',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE(x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents)::text END,
  'sourceState',CASE WHEN x.control_kind='tax_payable' THEN 'kernel_verified' WHEN x.uncovered>0 THEN 'unavailable'
   WHEN x.book<>x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents THEN 'mismatch'
   WHEN x.control_kind IN('cash','owner_custody','transfer_transit') AND x.book<0 THEN 'economic_violation' ELSE 'matched' END,
  'activePhysicalChannel',x.physical_channel,'evidenceRequired',x.book<>0 OR x.opening_count>0 OR x.period_count>0 OR x.physical_channel
 ) ORDER BY x.id),'[]'::jsonb) INTO rows FROM candidates x;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-balance-control-inventory.v2','businessId',business,'periodId',period.id,
  'periodGeneration',current_generation::text,'periodState',CASE WHEN current_generation%2=1 THEN 'locked' ELSE 'open' END,
  'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'asOfOn',as_of,'observedBusinessOn',today,
  'periodElapsed',period.through_on<today,'rows',rows,'arithmeticInventoryComplete',true,'taxArithmeticVerified',true,
  'physicalEvidenceVerified',false,'classificationReviewVerified',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to((body-'observedBusinessOn')::text,'UTF8')),'hex'));
END $controls$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_controls(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_controls(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
