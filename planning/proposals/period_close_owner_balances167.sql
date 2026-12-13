-- Held167: source-derived owner custody and obligation balances, no lock authority.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CLOSE_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_period_close_balance_controls_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='182c13b3ea2b66af8f696623f5353a76f80a7359930cf4d16684626004d7e4ab') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CLOSE_V5_BASELINE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_controls_v6(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $controls$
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
 checked:=crest_private.owner_actual_return_report_context(business,as_of,period.time_zone);
 IF checked->'controls'->'taxPayableTie' IS DISTINCT FROM 'true'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_TAX_CONTROL_REQUIRED'; END IF;
 PERFORM crest_private.verify_owner_report_sources(business,as_of);
 WITH owner_activity AS MATERIALIZED (
  -- Opening custody and opening obligations are already in openingCents.
  SELECT m.event_id,m.account_id,CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END AS cents,m.id AS source_id,'custody'::text AS kind
  FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=business AND m.flow<>'opening' AND e.effective_on<=as_of
  UNION ALL
  SELECT o.event_id,o.account_id,-o.cents::numeric,o.id,'obligation' FROM crest.owner_obligations o JOIN crest.financial_events e ON(e.business_id,e.id)=(o.business_id,o.event_id)
  WHERE o.business_id=business AND o.source_opening_component_id IS NULL AND e.effective_on<=as_of
  UNION ALL
  SELECT e.id,o.account_id,x.cents::numeric,x.id,'settlement' FROM crest.owner_obligation_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id)
  JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(x.business_id,x.settlement_id) WHERE x.business_id=business AND e.effective_on<=as_of
  UNION ALL
  SELECT e.id,o.account_id,x.cents::numeric,x.id,'correction' FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id)
  JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(x.business_id,x.source_correction_id) WHERE x.business_id=business AND e.effective_on<=as_of
 ),owner_totals AS (SELECT account_id,sum(cents) AS cents,count(*) AS n FROM owner_activity GROUP BY account_id
 ),lines AS MATERIALIZED (
  SELECT l.account_id,l.debit_cents,l.credit_cents,l.opening_component_id,l.money_movement_id,l.purpose,e.effective_on,
   (l.opening_component_id IS NOT NULL OR l.money_movement_id IS NOT NULL OR
    (l.opening_component_id IS NULL AND l.money_movement_id IS NULL AND EXISTS(SELECT FROM owner_activity m WHERE m.kind='custody' AND m.source_id=l.custody_movement_id AND m.event_id=e.id AND m.account_id=l.account_id AND m.cents=l.debit_cents::numeric-l.credit_cents::numeric)) OR
    (l.opening_component_id IS NULL AND l.money_movement_id IS NULL AND l.custody_movement_id IS NULL AND l.purpose IN('expense_owner_funding','money_account_fee_personal','owner_repayment','owner_correction_payable','owner_correction_payable_opening')
     AND EXISTS(SELECT FROM crest.accounts a WHERE a.business_id=business AND a.id=l.account_id AND a.control_kind='due_owner')
     AND EXISTS(SELECT FROM owner_activity o WHERE o.kind<>'custody' AND o.event_id=e.id AND o.account_id=l.account_id)
     AND (SELECT sum(z.debit_cents::numeric-z.credit_cents::numeric) FROM crest.journal_lines z JOIN crest.journal_entries zj ON(zj.business_id,zj.id)=(z.business_id,z.entry_id)
      WHERE z.business_id=business AND zj.event_id=e.id AND z.account_id=l.account_id AND z.opening_component_id IS NULL AND z.money_movement_id IS NULL AND z.custody_movement_id IS NULL AND z.purpose IN('expense_owner_funding','money_account_fee_personal','owner_repayment','owner_correction_payable','owner_correction_payable_opening'))
      =(SELECT sum(o.cents) FROM owner_activity o WHERE o.kind<>'custody' AND o.event_id=e.id AND o.account_id=l.account_id)) OR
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
   coalesce(m.cents,0) AS money_cents,coalesce(m.n,0) AS money_count,coalesce(ow.cents,0) AS owner_cents,coalesce(ow.n,0) AS owner_count,coalesce(c.cents,0) AS correction_cents,
   coalesce(c.n,0) AS correction_count,coalesce(t.cents,0) AS transfer_cents,coalesce(t.n,0) AS transfer_count,coalesce(l.uncovered,0) AS uncovered,coalesce(l.period_count,0) AS period_count,
   EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id
    AND ch.effective_from<=as_of AND ch.active AND ch.kind IN('cash','checks') AND NOT EXISTS(
     SELECT FROM crest.money_channel_versions later WHERE later.business_id=ch.business_id AND later.channel_id=ch.channel_id
      AND later.effective_from>ch.effective_from AND later.effective_from<=as_of)) AS physical_channel
  FROM crest.accounts a JOIN LATERAL(SELECT r.name FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true
  LEFT JOIN owner_totals ow ON ow.account_id=a.id LEFT JOIN ledger l ON l.account_id=a.id LEFT JOIN opening o ON o.account_id=a.id LEFT JOIN money m ON m.account_id=a.id LEFT JOIN corrections c ON c.account_id=a.id LEFT JOIN transfers t ON t.account_id=a.id
  WHERE a.business_id=business AND(a.control_kind IN('tax_payable','cash','checks','transfer_transit','owner_custody','fixed_asset','accumulated_depreciation','prepaid','debt','due_owner')
   OR(a.control_kind IS NULL AND a.account_type IN('asset','liability')))
   AND((a.created_at AT TIME ZONE period.time_zone)::date<=as_of OR l.account_id IS NOT NULL OR o.account_id IS NOT NULL OR m.account_id IS NOT NULL
    OR EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id AND ch.effective_from<=as_of))
  ORDER BY a.id LIMIT 513
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',x.id,'code',x.code,'name',x.name,'controlKind',x.control_kind,'normalSide',x.normal_side,'accountType',x.account_type,'reportRole',x.report_role,
  'requirement',x.requirement,'bookCents',x.book::text,'openingCents',x.opening_cents::text,'openingComponentCount',x.opening_count::text,
  'ownerCents',x.owner_cents::text,'ownerSourceCount',x.owner_count::text,'moneyCents',x.money_cents::text,'moneyMovementCount',x.money_count::text,'recordingErrorCents',x.correction_cents::text,'recordingErrorCount',x.correction_count::text,
  'transferCents',x.transfer_cents::text,'transferLegCount',x.transfer_count::text,
  'periodLineCount',x.period_count::text,'uncoveredLineCount',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE x.uncovered::text END,
  'sourceCents',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE(x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents+x.owner_cents)::text END,
  'sourceState',CASE WHEN x.control_kind='tax_payable' THEN 'kernel_verified' WHEN x.uncovered>0 THEN 'unavailable'
   WHEN x.book<>x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents+x.owner_cents THEN 'mismatch'
   WHEN x.control_kind IN('cash','owner_custody','transfer_transit') AND x.book<0 THEN 'economic_violation' ELSE 'matched' END,
  'activePhysicalChannel',x.physical_channel,'evidenceRequired',x.book<>0 OR x.opening_count>0 OR x.period_count>0 OR x.physical_channel
 ) ORDER BY x.id),'[]'::jsonb) INTO rows FROM candidates x;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-balance-control-inventory.v3','businessId',business,'periodId',period.id,
  'periodGeneration',current_generation::text,'periodState',CASE WHEN current_generation%2=1 THEN 'locked' ELSE 'open' END,
  'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'asOfOn',as_of,'observedBusinessOn',today,
  'periodElapsed',period.through_on<today,'rows',rows,'arithmeticInventoryComplete',true,'taxArithmeticVerified',true,
  'physicalEvidenceVerified',false,'classificationReviewVerified',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to((body-'observedBusinessOn')::text,'UTF8')),'hex'));
END $controls$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_fictional_period_close_physical_count_v167(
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
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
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
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_physical_count_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_counts_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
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
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint,
 requested_account uuid,before_revision bigint,page_size integer
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE inventory jsonb;rows jsonb;body jsonb;more boolean;latest bigint;
BEGIN
 IF requested_account IS NULL OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR(before_revision IS NOT NULL AND before_revision<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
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
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_fictional_period_close_work_review_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 epoch uuid,operation uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE digest text;claimed uuid;existing crest_private.operations;workflow jsonb;item jsonb;prior jsonb;sequence bigint;receipt jsonb;audit_id uuid:=gen_random_uuid();recorded timestamptz;auth jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>16384
  OR NOT body?&ARRAY['periodId','periodGeneration','workflowSha256','itemKind','itemId','decision','reason','evidence','expectedPreviousOperationId']
  OR body-ARRAY['periodId','periodGeneration','workflowSha256','itemKind','itemId','decision','reason','evidence','expectedPreviousOperationId']<>'{}'
  OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR jsonb_typeof(body->'itemId') IS DISTINCT FROM 'string'
  OR (body->>'periodId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR (body->>'itemId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
  OR jsonb_typeof(body->'periodGeneration') IS DISTINCT FROM 'string' OR (body->>'periodGeneration')!~'^(0|[1-9][0-9]{0,18})$' OR (body->>'periodGeneration')::numeric>9223372036854775806
  OR jsonb_typeof(body->'workflowSha256') IS DISTINCT FROM 'string' OR (body->>'workflowSha256')!~'^[a-f0-9]{64}$'
  OR body->>'itemKind' IS NULL OR body->>'itemKind' NOT IN('pending_draft','unbilled_work','balance_account') OR body->>'decision' IS NULL OR body->>'decision' NOT IN('reviewed','disclose_for_qualified_close','verified','needs_review') OR (CASE WHEN body->>'itemKind'='balance_account' THEN body->>'decision' NOT IN('verified','needs_review') ELSE body->>'decision' NOT IN('reviewed','disclose_for_qualified_close') END)
  OR crest_private.opening_worksheet_note(body->'reason') IS NOT TRUE OR crest_private.opening_worksheet_document(body->'evidence') IS NOT TRUE
  OR(body->'expectedPreviousOperationId'<>'null'::jsonb AND(jsonb_typeof(body->'expectedPreviousOperationId') IS DISTINCT FROM 'string' OR (body->>'expectedPreviousOperationId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_REVIEW_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_work_review.save',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.close_work_review.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.close_work_review.save' AND o.state='committed';
  IF NOT FOUND OR(existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 IF body->>'itemKind'='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 -- Source readers clear their operation scope; restore this pending claim before its audit.
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF workflow->>'periodState'<>'open' OR (workflow->>'startsOn')::date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date OR workflow->>'sourceSha256' IS DISTINCT FROM body->>'workflowSha256'
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLOSE_WORK_SOURCE_CONFLICT';END IF;
 IF body->>'itemKind'='balance_account' THEN SELECT jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',workflow->>'asOfOn') INTO item FROM jsonb_array_elements(workflow->'rows') WHERE value->>'accountId'=body->>'itemId' AND value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit');ELSE SELECT value INTO item FROM jsonb_array_elements(workflow->(CASE WHEN body->>'itemKind'='pending_draft' THEN 'pendingDrafts' ELSE 'unbilledWork' END)) WHERE value->>(CASE WHEN body->>'itemKind'='pending_draft' THEN 'draftRevisionId' ELSE 'outcomeId' END)=body->>'itemId';END IF;
 IF body->>'itemKind'='balance_account' AND body->>'decision'='verified' AND item->>'sourceState' NOT IN('matched','kernel_verified') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_BALANCE_CONTROL_REQUIRED';END IF;
 IF item IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_WORK_ITEM_REQUIRED';END IF;
 IF body->>'itemKind'='unbilled_work' THEN item:=(item-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(item->'pendingDraftIds')::text);END IF;
 SELECT o.result INTO prior FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed'
  AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(body->>'periodId',body->>'itemKind',body->>'itemId') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF prior->>'operationId' IS DISTINCT FROM body->>'expectedPreviousOperationId' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLOSE_WORK_REVIEW_CONFLICT';END IF;
 sequence:=coalesce((prior->>'reviewSequence')::bigint,0)+1;recorded:=clock_timestamp();
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'recoveryEpoch',epoch,'periodId',body->>'periodId','periodGeneration',body->>'periodGeneration',
  'startsOn',workflow->>'startsOn','throughOn',workflow->>'throughOn','timeZone',workflow->>'timeZone','itemKind',body->>'itemKind','itemId',body->>'itemId','reviewSequence',sequence::text,'previousOperationId',body->'expectedPreviousOperationId','workflowSha256',body->>'workflowSha256','decision',body->>'decision',
  'item',item,'evidence',body->'evidence','reason',body->>'reason','auditEventId',audit_id,'recordedBy',actor,'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
 IF octet_length(receipt::text)>32768 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_REVIEW_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit_id,business,operation,actor,actor,'operations',claimed,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_work_review_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_work_review_history_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint,kind text,item uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE workflow jsonb;current_item jsonb;latest bigint;head uuid;rows jsonb;more boolean;cursor bigint;result jsonb;
BEGIN
 IF item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') OR(before_sequence IS NOT NULL AND before_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 IF kind='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 IF kind='balance_account' THEN SELECT jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',workflow->>'asOfOn') INTO current_item FROM jsonb_array_elements(workflow->'rows') WHERE value->>'accountId'=item::text AND value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit');ELSE SELECT value INTO current_item FROM jsonb_array_elements(workflow->(CASE WHEN kind='pending_draft' THEN 'pendingDrafts' ELSE 'unbilledWork' END)) WHERE value->>(CASE WHEN kind='pending_draft' THEN 'draftRevisionId' ELSE 'outcomeId' END)=item::text;END IF;
 IF kind='unbilled_work' AND current_item IS NOT NULL THEN current_item:=(current_item-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(current_item->'pendingDraftIds')::text);END IF;
 SELECT(o.result->>'reviewSequence')::bigint,o.operation_id INTO latest,head FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed'
  AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,kind,item::text) ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF before_sequence IS NOT NULL AND(before_sequence>coalesce(latest,0) OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId',o.result->>'reviewSequence')=(period::text,kind,item::text,before_sequence::text))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 WITH selected AS MATERIALIZED(SELECT o.result FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,kind,item::text) AND(before_sequence IS NULL OR(o.result->>'reviewSequence')::bigint<before_sequence) ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 26),
 listed AS MATERIALIZED(SELECT s.* FROM selected s ORDER BY(s.result->>'reviewSequence')::bigint DESC LIMIT 25)
 SELECT coalesce(jsonb_agg(jsonb_build_object('receipt',l.result,'sourceCurrent',current_item IS NOT NULL AND l.result->>'reviewSequence'=latest::text AND l.result->>'periodGeneration'=generation::text AND l.result->>'workflowSha256'=workflow->>'sourceSha256' AND l.result->'item'=current_item) ORDER BY(l.result->>'reviewSequence')::bigint DESC),'[]'::jsonb),
 (SELECT count(*)>25 FROM selected),min((l.result->>'reviewSequence')::bigint) INTO rows,more,cursor FROM listed l;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'workflowSha256',workflow->>'sourceSha256','itemKind',kind,'itemId',item,'latestSequence',coalesce(latest,0)::text,'headOperationId',head,'currentItem',current_item,'rows',rows,'nextBeforeSequence',CASE WHEN more THEN cursor::text END,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(result::text)>2097152 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_HISTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_work_review_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH items AS MATERIALIZED(
  SELECT value->>'accountId' AS id,jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',inventory->>'asOfOn') AS snapshot
  FROM jsonb_array_elements(inventory->'rows') WHERE value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit')
 ),latest AS MATERIALIZED(
  SELECT DISTINCT ON(o.result->>'itemId')o.operation_id,o.result AS receipt FROM crest_private.operations o
  WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND o.result->>'periodId'=period::text AND o.result->>'itemKind'='balance_account'
  ORDER BY o.result->>'itemId',(o.result->>'reviewSequence')::bigint DESC
 ),joined AS MATERIALIZED(
  SELECT i.id,l.operation_id,l.receipt,i.snapshot,coalesce(l.operation_id IS NOT NULL AND l.receipt->>'operationId'=l.operation_id::text AND l.receipt->>'businessId'=business::text
   AND l.receipt->>'periodGeneration'=generation::text AND l.receipt->>'workflowSha256'=inventory->>'sourceSha256' AND l.receipt->'item'=i.snapshot,false) AS current_source FROM items i LEFT JOIN latest l ON l.receipt->>'itemId'=i.id
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',j.id,'reviewOperationId',j.operation_id,'reviewSequence',coalesce(j.receipt->>'reviewSequence','0'),'decision',j.receipt->>'decision',
  'sourceCurrent',j.current_source,'verified',j.current_source AND j.receipt->>'decision'='verified' AND j.snapshot->>'sourceState' IN('matched','kernel_verified')) ORDER BY j.id),'[]'::jsonb) INTO rows FROM joined j;
 body:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'balanceSourceSha256',inventory->>'sourceSha256','rows',rows,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_BALANCE_REVIEW_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
