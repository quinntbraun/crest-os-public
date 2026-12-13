-- Reconstruct obligations from posted source schedules. Tax is scoped to
-- the jurisdiction and control account, even where several jurisdictions
-- share 2100. Never infer capacity from an aggregate account balance.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_tax177(tenant uuid)
RETURNS TABLE(event_id uuid,account_id uuid,jurisdiction text,cents numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT o.event_id,c.account_id,c.basis#>>'{source,detail,jurisdiction}',c.credit_cents::numeric-c.debit_cents
  FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON (o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE c.business_id=tenant AND c.source_kind='tax_liability'
  UNION ALL
  SELECT m.event_id,m.account_id,m.jurisdiction,m.cents::numeric
  FROM crest.invoice_tax_payable_movements m WHERE m.business_id=tenant
  UNION ALL
  SELECT p.event_id,t.tax_account_id,t.jurisdiction,t.tax_cents::numeric
  FROM crest.tip_realizations t CROSS JOIN LATERAL crest_private.tip_generation_posting(t) p
  WHERE t.business_id=tenant AND t.tax_cents>0
  UNION ALL
  SELECT e.id,t.tax_account_id,t.jurisdiction,-r.tax_cents::numeric
  FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
  JOIN crest.financial_events e ON (e.business_id,e.tip_return_id)=(r.business_id,r.id) AND e.template='P10'
  WHERE r.business_id=tenant AND r.tax_cents>0
  UNION ALL
  SELECT e.id,t.tax_account_id,t.jurisdiction,-c.tax_cents::numeric
  FROM crest.collection_failure_components c JOIN crest.tip_realizations t ON (t.business_id,t.id)=(c.business_id,c.tip_realization_id)
  JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(c.business_id,c.collection_failure_id)
  WHERE c.business_id=tenant AND c.tax_cents>0
  UNION ALL
  SELECT e.id,c.tax_account_id,m.jurisdiction,-c.tax_cents::numeric
  FROM crest.invoice_credits c JOIN crest.financial_events e ON (e.business_id,e.invoice_credit_id)=(c.business_id,c.id)
  JOIN crest.invoice_tax_payable_movements m ON (m.business_id,m.id)=(c.business_id,c.original_tax_movement_id)
  WHERE c.business_id=tenant AND c.tax_cents>0
  UNION ALL
  SELECT d.event_id,m.account_id,m.jurisdiction,CASE d.action WHEN 'classify' THEN -d.cents::numeric ELSE d.cents END
  FROM crest.clearing_decisions d JOIN crest.tax_payable_mapping_versions m
    ON (m.business_id,m.id)=(d.business_id,d.jurisdiction_mapping_id)
  WHERE d.business_id=tenant AND d.cause='tax_payable_settlement'
$sql$;

CREATE FUNCTION crest_private.clearing_debt177(tenant uuid)
RETURNS TABLE(source_id uuid,event_id uuid,account_id uuid,cents numeric,label text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT c.id,o.event_id,c.account_id,c.credit_cents::numeric-c.debit_cents,
    (c.basis#>>'{source,detail,lender}')||' · '||(c.basis#>>'{source,detail,agreementReference}')
  FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON (o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE c.business_id=tenant AND c.source_kind='debt'
  UNION ALL
  SELECT CASE d.cause WHEN 'borrowing' THEN coalesce(d.reverses_id,d.id) ELSE d.target_id END,
    d.event_id,m.account_id,CASE WHEN (d.cause='borrowing')=(d.action='classify') THEN d.cents::numeric ELSE -d.cents::numeric END,
    CASE WHEN d.cause='borrowing' AND d.action='classify' THEN
      (d.request#>>'{input,detail,lender}')||' · '||(d.request#>>'{input,detail,agreementReference}') END
  FROM crest.clearing_decisions d JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,d.target_mapping_id)
  WHERE d.business_id=tenant AND d.cause IN ('debt_principal','borrowing')
$sql$;

-- A schedule row is a signed change in a specific outstanding obligation,
-- in-transit lot, supplier entitlement or unreturned cost component.
CREATE FUNCTION crest_private.clearing_changes177(tenant uuid,selected date,which text)
RETURNS TABLE(cause text,source_id uuid,event_id uuid,label text,account_id uuid,mapping_id uuid,channel_id uuid,cents numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT 'debt_principal',d.source_id,d.event_id,d.label,d.account_id,NULL::uuid,NULL::uuid,d.cents
  FROM crest_private.clearing_debt177(tenant) d WHERE which='debt_principal'
  UNION ALL
  SELECT 'tax_payable_settlement',m.id,t.event_id,m.jurisdiction,t.account_id,NULL,NULL,t.cents
  FROM crest_private.clearing_tax177(tenant) t JOIN LATERAL(
    SELECT v.* FROM crest.tax_payable_mapping_versions v
    WHERE v.business_id=tenant AND v.jurisdiction=t.jurisdiction AND v.effective_from<=selected
    ORDER BY v.version DESC LIMIT 1
  ) m ON m.account_id=t.account_id WHERE which='tax_payable_settlement'
  UNION ALL
  SELECT 'transfer_arrival',t.id,e.id,
    CASE l.kind WHEN 'dispatch' THEN 'Dispatched '||to_char(l.actual_on,'YYYY-MM-DD')||' · '||v.label END,
    m.account_id,l.transit_mapping_id,t.destination_channel_id,
    CASE l.kind WHEN 'dispatch' THEN l.gross_cents::numeric ELSE -l.gross_cents::numeric END
  FROM crest.business_money_transfers t JOIN crest.business_transfer_legs l ON (l.business_id,l.transfer_id)=(t.business_id,t.id)
  JOIN crest.financial_events e ON (e.business_id,e.business_transfer_leg_id)=(l.business_id,l.id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(l.business_id,l.transit_mapping_id)
  LEFT JOIN crest.money_channel_versions v ON (v.business_id,v.id)=(l.business_id,l.origin_version_id)
  WHERE t.business_id=tenant AND which='transfer_arrival' AND l.kind IN ('dispatch','arrival','return')
    AND l.unclassified_dispatch_resolution_id IS NULL
  UNION ALL
  SELECT 'transfer_arrival',t.id,r.event_id,
    CASE r.action WHEN 'classify' THEN 'Dispatched '||to_char(r.economic_on,'YYYY-MM-DD')||' · '||v.label END,
    m.account_id,d.transit_mapping_id,t.destination_channel_id,
    CASE r.action WHEN 'classify' THEN r.cents::numeric ELSE -r.cents::numeric END
  FROM crest.unclassified_transfer_dispatch_resolutions d JOIN crest.unclassified_outflow_resolutions r
    ON (r.business_id,r.id)=(d.business_id,d.id)
  JOIN crest.business_money_transfers t ON (t.business_id,t.id)=(d.business_id,d.transfer_id)
  JOIN crest.unclassified_money_items i ON (i.business_id,i.id)=(r.business_id,r.item_id)
  JOIN crest.money_channel_versions v ON (v.business_id,v.id)=(i.business_id,i.channel_version_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,d.transit_mapping_id)
  WHERE d.business_id=tenant AND which='transfer_arrival'
  UNION ALL
  SELECT 'supplier_refund_cost',l.id,e.id,
    a.code||' · '||to_char(e.effective_on,'YYYY-MM-DD')||' · '||coalesce(x.vendor,
      p.review->>'vendorName',er.payload->>'vendor','Posted purchase'),
    l.account_id,l.fixed_mapping_id,NULL,l.debit_cents::numeric
  FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
  JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
  LEFT JOIN crest.unclassified_outflow_resolutions r ON (r.business_id,r.event_id)=(e.business_id,e.id)
  LEFT JOIN crest.unclassified_expense_resolutions x ON (x.business_id,x.id)=(r.business_id,r.id)
  LEFT JOIN crest.supplier_payables p ON (p.business_id,p.id)=(l.business_id,l.supplier_payable_id)
  LEFT JOIN crest.posted_expenses pe ON (pe.business_id,pe.id)=(e.business_id,e.posted_expense_id)
  LEFT JOIN crest.expense_revisions er ON (er.business_id,er.expense_id,er.revision)=(pe.business_id,pe.expense_id,pe.expense_revision)
  WHERE l.business_id=tenant AND which='supplier_refund_cost' AND l.debit_cents>0
    AND l.purpose IN ('expense_cost','supplier_bill_cost','unclassified_expense_target')
    AND a.account_type='expense' AND a.control_kind IS NULL AND l.fixed_mapping_id IS NOT NULL
  UNION ALL
  SELECT 'supplier_refund_cost',l.id,b.event_id,NULL,l.account_id,l.fixed_mapping_id,NULL,-b.cents::numeric
  FROM crest.unclassified_outflow_resolutions b JOIN crest.unclassified_outflow_resolutions p
    ON (p.business_id,p.id)=(b.business_id,b.reverses_id)
  JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(p.business_id,p.event_id)
  JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id) AND l.purpose='unclassified_expense_target'
  WHERE b.business_id=tenant AND b.cause='ordinary_expense' AND b.action='reverse' AND which='supplier_refund_cost'
  UNION ALL
  SELECT 'supplier_refund_claim',coalesce(d.reverses_id,d.id),d.event_id,
    CASE d.action WHEN 'classify' THEN d.request#>>'{input,evidence,reference}' END,
    m.account_id,d.holding_mapping_id,NULL,CASE d.action WHEN 'classify' THEN d.cents::numeric ELSE -d.cents::numeric END
  FROM crest.clearing_decisions d JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,d.holding_mapping_id)
  WHERE d.business_id=tenant AND d.kind='claim' AND which='supplier_refund_claim'
  UNION ALL
  SELECT d.cause,d.target_id,d.event_id,NULL,m.account_id,d.target_mapping_id,NULL,
    CASE d.action WHEN 'classify' THEN -d.cents::numeric ELSE d.cents::numeric END
  FROM crest.clearing_decisions d JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,d.target_mapping_id)
  WHERE d.business_id=tenant AND d.cause=which AND d.cause IN ('transfer_arrival','supplier_refund_cost','supplier_refund_claim')
$sql$;

-- A backdated settlement can use only the amount still available at every
-- later boundary. Times are local accounting dates, never the browser date.
CREATE FUNCTION crest_private.clearing_capacity177(
  tenant uuid,selected date,which text,focus uuid DEFAULT NULL,before_sequence bigint DEFAULT NULL)
RETURNS TABLE(source_id uuid,label text,account_id uuid,mapping_id uuid,channel_id uuid,started date,
  available numeric,remaining numeric,fingerprint text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
  WITH changes AS MATERIALIZED (
    SELECT x.*,e.effective_on,g.commit_sequence,e.event_sequence
    FROM crest_private.clearing_changes177(tenant,selected,which) x
    JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,x.event_id)
    JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
    WHERE (focus IS NULL OR x.source_id=focus) AND (before_sequence IS NULL OR g.commit_sequence<before_sequence)
  ), totals AS (
    SELECT x.source_id,max(x.label) AS label,x.account_id,
      (array_agg(x.mapping_id ORDER BY x.commit_sequence,x.event_sequence) FILTER(WHERE x.mapping_id IS NOT NULL))[1] AS mapping_id,
      (array_agg(x.channel_id) FILTER(WHERE x.channel_id IS NOT NULL))[1] AS channel_id,
      min(x.effective_on) AS started,sum(x.cents) AS remaining,
      crest_private.clearing_hash177(jsonb_agg(jsonb_build_array(x.event_id,x.effective_on,x.cents::text,x.mapping_id)
        ORDER BY x.commit_sequence,x.event_sequence,x.cents,x.mapping_id)) AS fingerprint
    FROM changes x GROUP BY x.source_id,x.account_id
  ), dated AS (
    SELECT x.source_id,x.account_id,greatest(x.effective_on,selected) AS on_date,sum(x.cents) AS cents
    FROM changes x GROUP BY x.source_id,x.account_id,greatest(x.effective_on,selected)
  ), boundaries AS (
    SELECT x.source_id,x.account_id,sum(x.cents) OVER(PARTITION BY x.source_id,x.account_id ORDER BY x.on_date) AS balance
    FROM dated x
  )
  SELECT t.source_id,t.label,t.account_id,t.mapping_id,t.channel_id,t.started,
    CASE WHEN t.started>selected THEN least(0,b.available) ELSE b.available END,t.remaining,t.fingerprint
  FROM totals t JOIN (SELECT source_id,account_id,min(balance) AS available FROM boundaries GROUP BY source_id,account_id) b
    ON (b.source_id,b.account_id)=(t.source_id,t.account_id)
$sql$;

CREATE FUNCTION crest_private.clearing_fixed177(tenant uuid,purpose_key text,selected date)
RETURNS crest.account_mapping_versions LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE m crest.account_mapping_versions;
BEGIN
  SELECT * INTO m FROM crest.account_mapping_versions a
  WHERE (a.business_id,a.purpose)=(tenant,purpose_key) AND a.effective_from<=selected
  ORDER BY a.version DESC LIMIT 1;
  IF m.account_id IS NULL OR NOT EXISTS(SELECT FROM crest.accounts a
    WHERE (a.business_id,a.id)=(tenant,m.account_id) AND crest_private.fixed_finance_mapping_matches(purpose_key,a))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_MAPPING_REQUIRED',DETAIL=purpose_key; END IF;
  RETURN m;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_tax177(uuid),crest_private.clearing_debt177(uuid),
  crest_private.clearing_changes177(uuid,date,text),crest_private.clearing_capacity177(uuid,date,text,uuid,bigint),
  crest_private.clearing_fixed177(uuid,text,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_tax177(uuid),crest_private.clearing_debt177(uuid),
  crest_private.clearing_changes177(uuid,date,text),crest_private.clearing_capacity177(uuid,date,text,uuid,bigint),
  crest_private.clearing_fixed177(uuid,text,date) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
