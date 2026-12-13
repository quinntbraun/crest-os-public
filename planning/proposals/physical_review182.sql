-- Holding a check can settle a customer balance provisionally. Only a
-- confirmed arrival and current statement evidence can match its deposit.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
-- Expose the attested receipt only inside the business, actor and original
-- operation already selected by the authenticated owner command.
CREATE POLICY owner_expense_receipt182 ON crest_private.audit_events
 FOR SELECT TO crest_finance_account_owner USING (
  entity_kind='posted_expenses' AND action='post'
  AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
 );
CREATE FUNCTION crest_private.check_count_matches182(tenant uuid,account uuid,as_of date,items jsonb)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
 WITH inventory AS (
  SELECT source, item_id::text, payer, received_on, dated_on, cents
    FROM crest_private.check_positions182(tenant,NULL,as_of) WHERE account_id=account AND status='held'
 ), counted AS (
  SELECT v->>'sourceNamespace',v->>'externalId',v->>'payer',(v->>'receivedOn')::date,
     (v->>'datedOn')::date,(v->>'amountCents')::bigint FROM jsonb_array_elements(items) x(v)
 )
 SELECT NOT EXISTS((TABLE inventory EXCEPT ALL TABLE counted) UNION ALL (TABLE counted EXCEPT ALL TABLE inventory));
$sql$;
REVOKE ALL ON FUNCTION crest_private.check_count_matches182(uuid,uuid,date,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_count_matches182(uuid,uuid,date,jsonb)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
-- The supplied owner's business-only custody ranges, approved personal
-- component, receipt evidence and typed operation recovery are mandatory.
-- Keep the historical web, reader and export roles outside this boundary.
GRANT EXECUTE ON FUNCTION
 crest_commands.post_fictional_custody_same_day_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb),
 crest_commands.post_fictional_mixed_owner_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb,jsonb) TO crest_finance_preview;
CREATE FUNCTION crest_commands.read_physical_money182(
  credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
  business uuid,epoch uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
 SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
 auth jsonb; today date; as_of date; view_name text:=request->>'view'; skip integer;
 customer uuid; transfer uuid; needle text; result jsonb; drawer numeric; checks numeric;
 fields constant text[]:=ARRAY['view','asOf','offset','customerId','transferId','search'];
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHYSICAL_MONEY_OWNER_REQUIRED'; END IF;
 today:=(statement_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF request IS NULL OR jsonb_typeof(request)<>'object' OR octet_length(request::text)>4096 OR
    NOT request?&fields OR request-fields<>'{}'::jsonb OR coalesce(view_name,'') NOT IN
    ('all','open','held','in_transit','deposited','exceptions','matched')
    OR jsonb_typeof(request->'offset')<>'number' OR request->>'offset'!~'^(0|[1-9][0-9]{0,7})$'
    OR jsonb_typeof(request->'search')<>'string' OR char_length(request->>'search')>180
    OR (request->'asOf'<>'null' AND request->>'asOf'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHYSICAL_MONEY_QUERY_REQUIRED'; END IF;
 customer:=(request->>'customerId')::uuid;
 transfer:=(request->>'transferId')::uuid;
 skip:=(request->>'offset')::integer;
 as_of:=coalesce((request->>'asOf')::date,today);
 needle:=lower(btrim(request->>'search'));
 IF as_of<DATE '1900-01-01' OR as_of>today OR (customer IS NOT NULL AND transfer IS NOT NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHYSICAL_MONEY_QUERY_REQUIRED'; END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 SELECT sum(l.debit_cents::numeric-l.credit_cents) FILTER(WHERE a.control_kind='cash'),
        sum(l.debit_cents::numeric-l.credit_cents) FILTER(WHERE a.control_kind='checks')
 INTO drawer,checks
 FROM crest.accounts a JOIN crest.journal_lines l ON (l.business_id,l.account_id)=(business,a.id)
 JOIN crest.journal_entries j ON (j.business_id,j.id)=(business,l.entry_id)
 JOIN crest.financial_events e ON (e.business_id,e.id)=(business,j.event_id)
 WHERE a.business_id=business AND a.control_kind IN ('cash','checks') AND e.effective_on<=as_of;
 WITH inventory AS MATERIALIZED (
   SELECT p.*,(
     SELECT r.id
     FROM crest.money_movements m JOIN crest.statement_reconciliation_allocations a
       ON (a.business_id,a.movement_id)=(business,m.id)
     JOIN crest.statement_reconciliations r ON (r.business_id,r.id)=(business,a.reconciliation_id)
     JOIN crest.statement_imports s ON (s.business_id,s.id)=(business,r.statement_id)
     WHERE p.status='deposited' AND (m.business_id,m.business_transfer_leg_id)=(business,p.leg_id)
       AND m.signed_cents>0 AND s.ends_on<=as_of AND NOT EXISTS(
         SELECT FROM crest.statement_reconciliations later WHERE (later.business_id,later.statement_id)=(business,r.statement_id)
           AND later.generation>r.generation)
     GROUP BY r.id,m.id HAVING sum(a.signed_cents)=m.signed_cents ORDER BY r.id LIMIT 1
   ) AS match_id
   FROM crest_private.check_positions182(business,NULL,as_of) p
 ), scoped AS MATERIALIZED (
   SELECT * FROM inventory p WHERE (customer IS NULL OR p.customer_id=customer)
     AND (transfer IS NULL OR p.transfer_id=transfer)
     AND (needle='' OR strpos(lower(concat_ws(' ',p.payer,p.number,p.bank_name,p.reference)),needle)>0)
 ), page AS MATERIALIZED (
   SELECT * FROM scoped p
   WHERE CASE view_name
    WHEN 'open' THEN p.status IN ('held','in_transit','deposited') AND p.match_id IS NULL
    WHEN 'all' THEN true
    WHEN 'exceptions' THEN p.status IN ('dishonored','recording_error')
    WHEN 'matched' THEN p.match_id IS NOT NULL
    ELSE p.status=view_name AND p.match_id IS NULL END
   ORDER BY p.received_on DESC,p.item_id OFFSET skip LIMIT 51
 ), visible AS (SELECT * FROM page ORDER BY received_on DESC,item_id LIMIT 50)
 SELECT jsonb_build_object(
   'schemaVersion',1,'businessId',business,'recoveryEpoch',epoch,'request',request,
   'asOf',as_of,'businessOn',today,'cashCents',coalesce(drawer,0)::text,'checksCents',coalesce(checks,0)::text,
   'inventoryCents',(SELECT coalesce(sum(cents),0)::text FROM inventory WHERE status='held'),
   'heldCents',(SELECT coalesce(sum(cents),0)::text FROM scoped WHERE status='held'),
   'inTransitCents',(SELECT coalesce(sum(cents),0)::text FROM scoped WHERE status='in_transit'),
   'unmatchedCents',(SELECT coalesce(sum(cents),0)::text FROM scoped WHERE status='deposited' AND match_id IS NULL),
   'hasMore',(SELECT count(*)>50 FROM page),'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
     'id',p.item_id,'source',p.source,'customerId',p.customer_id,'accountId',p.account_id,
     'receivedOn',p.received_on,'datedOn',p.dated_on,'payer',p.payer,'bank',p.bank_name,
     'number',p.number,'reference',p.reference,'cents',p.cents::text,'failedCents',p.failed_cents::text,
     'status',CASE WHEN p.match_id IS NULL THEN p.status ELSE 'matched' END,'lastOn',p.last_on,
     'transferId',p.transfer_id,'legId',p.leg_id,'bankAccountId',p.bank_id,'reconciliationId',p.match_id
   ) ORDER BY p.received_on DESC,p.item_id) FROM visible p),'[]'::jsonb)) INTO result;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.read_physical_money182(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_physical_money182(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)
 TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
