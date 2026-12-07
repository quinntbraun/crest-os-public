-- HELD next-schema ACCOUNTING10/11 collector. It reads existing approval proofs;
-- it never treats an old receipt or a balanced header as current reconciliation.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_reconciliation_inventory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE authority jsonb; period crest.accounting_periods; current_generation bigint; accounts jsonb; statements jsonb:='[]';
 item record; current_proof jsonb; body jsonb; statement_count integer:=0;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED'; END IF;
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='PERIOD_CLOSE_READ_COMMITTED_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 -- Take the stronger fence BEFORE a shared-only status reader. Existing current
 -- reconciliation readers take this same lock, so no SHARE->UPDATE upgrade cycle.
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM authority->>'timezone' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(l.generation),0) INTO current_generation FROM crest.accounting_period_locks l
  WHERE l.business_id=business AND l.period_id=requested_period;
 IF current_generation<>expected_generation THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT'; END IF;
 WITH channels AS MATERIALIZED (
  SELECT c.account_id,c.effective_from,c.active,
   lead(c.effective_from) OVER(PARTITION BY c.channel_id ORDER BY c.effective_from) AS next_from
  FROM crest.money_channel_versions c WHERE c.business_id=business AND c.ownership_scope='dedicated_business' AND c.kind IN('bank','wallet')
 ),money AS MATERIALIZED (
  SELECT l.account_id,min(e.effective_on) AS first_on,
   coalesce(sum(l.debit_cents::numeric-l.credit_cents) FILTER(WHERE e.effective_on<period.starts_on),0)<>0 AS opening_stock,
   bool_or(e.effective_on BETWEEN period.starts_on AND period.through_on) AS period_activity
  FROM crest.journal_lines l JOIN crest.journal_entries entry ON(entry.business_id,entry.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(entry.business_id,entry.event_id)
  WHERE l.business_id=business AND e.effective_on<=period.through_on GROUP BY l.account_id
 ),candidates AS (
  SELECT a.id,a.code,v.name,
   greatest(period.starts_on,least((SELECT min(c.effective_from) FROM channels c WHERE c.account_id=a.id AND c.effective_from<=period.through_on),m.first_on)) AS required_from,
   EXISTS(SELECT FROM channels c WHERE c.account_id=a.id AND c.active AND c.effective_from<=period.through_on AND(c.next_from IS NULL OR c.next_from>period.starts_on))
    OR coalesce(m.opening_stock,false) OR coalesce(m.period_activity,false) AS clearly_required
  FROM crest.accounts a JOIN LATERAL(SELECT r.name FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true
  LEFT JOIN money m ON m.account_id=a.id
  WHERE a.business_id=business AND a.control_kind IN('bank','wallet')
   AND(m.first_on IS NOT NULL OR EXISTS(SELECT FROM channels c WHERE c.account_id=a.id AND c.effective_from<=period.through_on))
  ORDER BY a.id LIMIT 513
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',c.id,'code',c.code,'name',c.name,'requiredFrom',c.required_from,
  'requiredThrough',period.through_on,'scopeState',CASE WHEN c.clearly_required THEN 'required' ELSE 'review_required' END) ORDER BY c.id),'[]'::jsonb) INTO accounts FROM candidates c;
 IF jsonb_array_length(accounts)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 FOR item IN
  SELECT s.id,s.account_id,s.starts_on,s.ends_on,r.id AS reconciliation_id,r.generation,r.plan->>'scope' AS scope
  FROM crest.statement_imports s JOIN jsonb_array_elements(accounts)a ON a->>'accountId'=s.account_id::text
  LEFT JOIN LATERAL(SELECT x.id,x.generation,x.plan FROM crest.statement_reconciliations x WHERE(x.business_id,x.statement_id)=(s.business_id,s.id) ORDER BY x.generation DESC LIMIT 1)r ON true
  WHERE s.business_id=business AND s.starts_on<=period.through_on AND s.ends_on>=(a->>'requiredFrom')::date
  ORDER BY s.account_id,s.starts_on,s.ends_on,s.id LIMIT 1001
 LOOP
  statement_count:=statement_count+1;
  IF statement_count>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
  IF item.reconciliation_id IS NULL THEN current_proof:=jsonb_build_object('state','absent');
  ELSIF item.scope IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') THEN
   current_proof:=crest_commands.read_fictional_statement_reconciliation_v3($1,$2,$3,$4,$5,$6,$7,$8,item.id);
  ELSIF EXISTS(SELECT FROM crest.journal_lines l JOIN crest.journal_entries entry ON(entry.business_id,entry.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(entry.business_id,entry.event_id)
   WHERE l.business_id=business AND l.account_id=item.account_id AND e.template='P27' AND e.effective_on<=period.through_on) THEN
   -- The legacy reader excludes opening stock. Its original receipt remains in
   -- history, but cannot certify an account now carrying an opening journal.
   current_proof:=jsonb_build_object('state','unsupported','reason','opening_coverage');
  ELSE
   current_proof:=crest_commands.read_fictional_initial_statement_reconciliation($1,$2,$3,$4,$5,$6,$7,$8,item.id);
  END IF;
  statements:=statements||jsonb_build_array(jsonb_build_object('statementId',item.id,'accountId',item.account_id,
   'startsOn',item.starts_on,'endsOn',item.ends_on,'latestReconciliationId',item.reconciliation_id,
   'latestGeneration',item.generation::text,'verification',current_proof));
 END LOOP;
 body:=jsonb_build_object('profile','crest.period-close-reconciliation-inventory.v1','businessId',business,'periodId',period.id,
  'periodGeneration',current_generation::text,'periodState',CASE WHEN current_generation%2=1 THEN 'locked' ELSE 'open' END,
  'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'accounts',accounts,'statements',statements,
  'inventoryComplete',true,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_reconciliation_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_reconciliation_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
