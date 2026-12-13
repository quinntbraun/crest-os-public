-- Invoices follow the customer and vehicles recorded on the job. Do not
-- infer that a new owner paid a previous owner's debt, or apportion a shared
-- invoice by counting cars. Opening charges have no vehicle attribution.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(business_id,id) ON crest.vehicles TO crest_finance_account_owner;
GRANT SELECT(business_id,job_id,vehicle_id) ON crest.job_vehicles TO crest_finance_account_owner;
CREATE POLICY statement_vehicle180 ON crest.vehicles FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY statement_visit180 ON crest.job_vehicles FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);

CREATE FUNCTION crest_private.owner_charges180(tenant uuid, kind text, target uuid)
RETURNS TABLE (origin text,id uuid,invoice_number text,customer_id uuid,job_id uuid,
 issued_on date,due_on date,original_cents bigint,receivable_id uuid,coherent boolean)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $query$
 SELECT 'invoice',i.id,i.invoice_number,i.customer_id,i.job_id,i.issued_on,i.due_on,i.total_cents,r.id,
   e.id IS NOT NULL AND e.effective_on=i.issued_on AND i.currency='USD' AND
   ((i.total_cents=0 AND r.id IS NULL) OR (i.total_cents>0 AND r.id IS NOT NULL
     AND (r.customer_id,r.due_on,r.original_cents) IS NOT DISTINCT FROM (i.customer_id,i.due_on,i.total_cents)))
 FROM crest.invoices i
 LEFT JOIN crest.receivable_items r ON (r.business_id,r.invoice_id)=(i.business_id,i.id)
 LEFT JOIN crest.financial_events e ON (e.business_id,e.invoice_id)=(i.business_id,i.id)
 WHERE i.business_id=tenant AND (kind='customer' AND i.customer_id=target OR kind='vehicle' AND
   i.job_id IN (SELECT v.job_id FROM crest.job_vehicles v WHERE v.business_id=tenant AND v.vehicle_id=target))
 UNION ALL
 SELECT 'opening',r.opening_origin_id,NULL,r.customer_id,NULL,c.cutover_on,r.due_on,r.original_cents,r.id,
   c.id IS NOT NULL AND r.customer_id=o.customer_id AND r.original_cents>0 AND r.invoice_id IS NULL
 FROM crest.receivable_items r
 LEFT JOIN crest.opening_receivable_origins o ON (o.business_id,o.id)=(r.business_id,r.opening_origin_id)
 LEFT JOIN crest.opening_cutovers c ON (c.business_id,c.id)=(o.business_id,o.cutover_id)
 WHERE kind='customer' AND r.business_id=tenant AND r.customer_id=target AND r.opening_origin_id IS NOT NULL
$query$;
REVOKE ALL ON FUNCTION crest_private.owner_charges180(uuid,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_charges180(uuid,text,uuid) TO crest_finance_account_owner;

-- Reuse the very same signed deltas as receivable aging. Multiple components
-- of one collection failure may reopen the same invoice in one event.
CREATE FUNCTION crest_private.owner_charge_events180(tenant uuid, charge uuid, last_on date)
RETURNS TABLE (id uuid,on_date date,ordinal bigint,position_no integer,reason text,
 signed_cents numeric,payment_id uuid,gross_cents bigint,channel text)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $query$
 WITH changes AS (
   SELECT d.effective_on,d.commit_sequence,d.event_sequence,sum(d.signed_cents) AS cents
   FROM crest_private.receivable_posted_deltas(tenant,charge) d WHERE d.effective_on<=last_on
   GROUP BY d.effective_on,d.commit_sequence,d.event_sequence
 )
 SELECT e.id,d.effective_on,d.commit_sequence,d.event_sequence,
   CASE WHEN e.payment_id IS NOT NULL THEN 'received'
        WHEN e.fund_application_id IS NOT NULL THEN 'applied'
        WHEN e.unapplication_id IS NOT NULL THEN 'unapplied'
        WHEN e.invoice_credit_id IS NOT NULL THEN 'credited'
        WHEN e.collection_failure_id IS NOT NULL THEN 'failed'
        WHEN e.collection_failure_settlement_id IS NOT NULL THEN 'settled' END,
   d.cents,e.payment_id,p.gross_cents,m.label
 FROM changes d
 LEFT JOIN crest.atomic_finance_groups g ON (g.business_id,g.commit_sequence)=(tenant,d.commit_sequence)
 LEFT JOIN crest.financial_events e ON (e.business_id,e.group_id,e.event_sequence,e.effective_on)=
   (tenant,g.id,d.event_sequence,d.effective_on)
 LEFT JOIN crest.payments p ON (p.business_id,p.id,p.actual_on)=(tenant,e.payment_id,d.effective_on)
 LEFT JOIN crest.money_channel_versions m ON (m.business_id,m.id)=(tenant,p.channel_version_id)
$query$;
REVOKE ALL ON FUNCTION crest_private.owner_charge_events180(uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_charge_events180(uuid,uuid,date) TO crest_finance_account_owner;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE; SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_owner_statement180(
 credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid,
 expected_provider_session uuid, provider_valid_until timestamptz, requested_business uuid,
 subject_kind text, target uuid, section text, selected_charge uuid, row_offset integer, expected_snapshot text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog, pg_temp SET row_security=on SET TimeZone='UTC' AS $statement$
DECLARE authority jsonb; verified jsonb; zone text; as_of date; report jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF subject_kind IS NULL OR subject_kind NOT IN ('customer','vehicle') OR target IS NULL
    OR section IS NULL OR section NOT IN ('invoices','outstanding','cash','activity')
    OR (section='activity')<>(selected_charge IS NOT NULL) OR (section='cash' AND subject_kind<>'customer')
    OR row_offset IS NULL OR row_offset<0 OR row_offset%10<>0 OR (row_offset>0 AND expected_snapshot IS NULL)
    OR (expected_snapshot IS NOT NULL AND expected_snapshot!~'^[0-9a-f]{64}$') THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_SCOPE_REQUIRED';
 END IF;
 authority:=crest_private.analytical_scope179($1,$2,$3,$4,$5,$6,$7,$8,false,false);
 zone:=authority->>'timezone';as_of:=(statement_timestamp() AT TIME ZONE zone)::date;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 IF subject_kind='customer' AND NOT EXISTS(SELECT FROM crest.customers c WHERE (c.business_id,c.id)=(requested_business,target))
    OR subject_kind='vehicle' AND NOT EXISTS(SELECT FROM crest.vehicles v WHERE (v.business_id,v.id)=(requested_business,target)) THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_SCOPE_REQUIRED';
 END IF;

 -- One snapshot for system controls, all balances, the active page and its
 -- fingerprint. A subsequent page must refer to the very same source records.
 WITH controls AS MATERIALIZED (
   SELECT crest_private.unclassified_report_context176(requested_business,as_of,zone) proof
 ), charges AS MATERIALIZED (
   SELECT * FROM crest_private.owner_charges180(requested_business,subject_kind,target)
 ), changes AS MATERIALIZED (
   SELECT c.receivable_id,t.*
   FROM charges c CROSS JOIN LATERAL crest_private.owner_charge_events180(requested_business,c.receivable_id,as_of) t
   WHERE c.receivable_id IS NOT NULL AND c.issued_on<=as_of
 ), totals AS (
   SELECT receivable_id,sum(signed_cents) AS delta,
     -sum(signed_cents) FILTER(WHERE reason='credited') AS credited,
     -sum(signed_cents) FILTER(WHERE reason IN ('applied','received','settled')) AS paid,
     sum(signed_cents) FILTER(WHERE reason IN ('unapplied','failed')) AS reopened
   FROM changes GROUP BY receivable_id
 ), balances AS MATERIALIZED (
   SELECT c.*,coalesce(t.credited,0) AS credited,coalesce(t.paid,0) AS paid,coalesce(t.reopened,0) AS reopened,
     CASE WHEN c.issued_on<=as_of THEN c.original_cents::numeric+coalesce(t.delta,0) END AS balance
   FROM charges c LEFT JOIN totals t ON t.receivable_id=c.receivable_id
 ), held AS (
   SELECT coalesce(sum(l.credit_cents::numeric-l.debit_cents),0) AS amount
   FROM crest.customer_fund_lots f
   JOIN crest.journal_lines l ON (l.business_id,l.fund_lot_id,l.account_id)=(f.business_id,f.id,f.account_id)
   JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE subject_kind='customer' AND f.business_id=requested_business AND f.customer_id=target AND e.effective_on<=as_of
 ), cash AS MATERIALIZED (
   SELECT t.source,t.source_id,t.on_date,t.measures,m.label
   FROM crest_private.owner_cash177(requested_business,DATE '1900-01-01',as_of) t
   LEFT JOIN crest.payments p ON t.source='payment' AND (p.business_id,p.id)=(requested_business,t.source_id)
   LEFT JOIN crest.money_channel_versions m ON (m.business_id,m.id)=(p.business_id,p.channel_version_id)
   WHERE subject_kind='customer' AND t.dimensions->>'customer'=target::text
 ), history AS MATERIALIZED (
   SELECT 'invoice' AS record_type,b.issued_on AS day,b.origin AS source,b.id,NULL::uuid AS parent,
     NULL::bigint AS ordinal,NULL::integer AS position_no,
     jsonb_build_object('origin',b.origin,'id',b.id,'customerId',b.customer_id,'invoiceNumber',b.invoice_number,
       'jobId',b.job_id,'issuedOn',b.issued_on,'dueOn',b.due_on,'receivableId',b.receivable_id,
       'originalCents',b.original_cents::text,'creditedCents',b.credited::text,'allocatedCents',b.paid::text,
       'reopenedCents',b.reopened::text,'balanceCents',b.balance::text) AS data
   FROM balances b
   UNION ALL
   SELECT 'activity',x.on_date,x.reason,x.id,x.receivable_id,x.ordinal,x.position_no,
     jsonb_build_object('id',x.id,'on',x.on_date,'action',x.reason,'receivableId',x.receivable_id,
       'paymentId',x.payment_id,'channel',x.channel,'grossCents',x.gross_cents::text,'signedCents',x.signed_cents::text,
       'sequence',x.ordinal::text,'position',x.position_no)
   FROM changes x
   UNION ALL
   SELECT 'cash',c.on_date,c.source,c.source_id,NULL,NULL,NULL,
     jsonb_build_object('id',c.source_id,'on',c.on_date,'action',c.source,'channel',c.label,
       'signedCents',c.measures->>'netCashCents','appliedCents',c.measures->>'appliedCents',
       'tipCents',c.measures->>'receivedTipsCents','heldCents',c.measures->>'excessCents')
   FROM cash c
 ), summary AS (
   SELECT coalesce(sum(balance),0) AS due,coalesce(sum(balance) FILTER(WHERE due_on<as_of),0) AS late,
     count(*) FILTER(WHERE balance>0) AS unpaid,count(*) AS issued
   FROM balances
 ), signature AS (
   SELECT encode(sha256(convert_to(jsonb_build_array(requested_business,zone,subject_kind,target,as_of,
       (SELECT amount FROM held))::text||coalesce(string_agg(encode(sha256(convert_to(data::text,'UTF8')),'hex'),
       '' ORDER BY record_type,source,id,parent),''),'UTF8')),'hex') AS digest
   FROM history
 ), selected AS (
   SELECT * FROM history h WHERE
     (section='outstanding' AND h.record_type='invoice' AND (h.data->>'balanceCents')::numeric>0)
     OR (section='invoices' AND h.record_type='invoice')
     OR (section=h.record_type AND (section='cash' OR h.parent=selected_charge))
 ), batch AS (
   SELECT *,row_number() OVER(ORDER BY day DESC,ordinal DESC,position_no DESC,source COLLATE "C",id) AS rn
   FROM selected
 )
 SELECT jsonb_build_object(
   'version',1,'businessId',requested_business,'kind',subject_kind,'target',target,'currency','USD','timeZone',zone,
   'asOf',as_of,'observedAt',proof->'observedAt','openingIncluded',proof#>'{coverage,openingBalancesIncluded}',
   'outstandingCents',due::text,'overdueCents',late::text,'heldCents',CASE WHEN subject_kind='customer' THEN amount::text END,
   'openCount',unpaid::text,'chargeCount',issued::text,'snapshot',digest,'section',section,'offset',row_offset,
   'receivableId',selected_charge,
   'charge',CASE WHEN selected_charge IS NOT NULL THEN
     (SELECT data FROM history WHERE record_type='invoice' AND data->>'receivableId'=selected_charge::text) END,
   'totalRows',(SELECT count(*)::text FROM batch),
   'rows',coalesce((SELECT jsonb_agg(data ORDER BY rn) FROM batch WHERE rn>row_offset AND rn<=row_offset::bigint+10),'[]'::jsonb))
 INTO report FROM controls CROSS JOIN summary CROSS JOIN held CROSS JOIN signature
 WHERE proof->>'businessId'=requested_business::text AND proof->>'currency'='USD'
   AND (proof->>'throughOn')::date=as_of AND proof->>'timeZone'=zone
   AND proof#>>'{controls,receivablesTie}'='true' AND proof#>>'{controls,customerFundsTie}'='true'
   AND NOT EXISTS(SELECT FROM jsonb_each_text(proof->'controls') WHERE value IS DISTINCT FROM 'true')
   AND amount>=0
   AND NOT EXISTS(SELECT FROM balances WHERE coherent IS NOT TRUE OR balance<0 OR balance>original_cents
      OR balance IS DISTINCT FROM CASE WHEN issued_on<=as_of THEN original_cents-credited-paid+reopened END)
   AND NOT EXISTS(SELECT FROM changes WHERE id IS NULL OR reason IS NULL OR signed_cents=0
      OR (reason IN ('unapplied','failed'))<>(signed_cents>0)
      OR (reason='received' AND (gross_cents IS NULL OR gross_cents < -signed_cents OR channel IS NULL)));
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_CONTROL_FAILED';END IF;
 verified:=crest_private.analytical_scope179($1,$2,$3,$4,$5,$6,$7,$8,false,true);
 IF authority IS DISTINCT FROM verified THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_TENANT_READ_DENIED';
 END IF;
 IF expected_snapshot IS NOT NULL AND expected_snapshot IS DISTINCT FROM report->>'snapshot' THEN
   RETURN jsonb_build_object('changed',true);
 END IF;
 IF section='activity' AND report->>'charge' IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_SCOPE_REQUIRED';
 END IF;
 RETURN report;
END $statement$;
REVOKE ALL ON FUNCTION crest_commands.read_owner_statement180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,text,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_owner_statement180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,text,uuid,integer,text) TO crest_finance_preview;
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
