-- Derive control-account activity from typed sources, independently of
-- journal amounts. Event, purpose, account and signed cents must all match.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_balances177(tenant uuid,as_of date)
RETURNS TABLE(event_id uuid,account_id uuid,purpose text,cents numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT r.event_id,m.account_id,'unclassified_capital_target',
    CASE r.action WHEN 'classify' THEN r.cents::numeric ELSE -r.cents::numeric END
  FROM crest.unclassified_capital_resolutions c
  JOIN crest.unclassified_outflow_resolutions r ON (r.business_id,r.id)=(c.business_id,c.id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(c.business_id,c.mapping_id)
  WHERE c.business_id=tenant AND e.effective_on<=as_of
  UNION ALL
  SELECT r.event_id,m.account_id,'capital_recognition_control',
    CASE r.action WHEN 'post' THEN -r.cents::numeric ELSE r.cents::numeric END
  FROM crest.capital_recognition_events r
  JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(r.business_id,r.control_mapping_id)
  WHERE r.business_id=tenant AND e.effective_on<=as_of
  UNION ALL
  SELECT r.event_id,m.account_id,'unclassified_transfer_target',
    CASE r.action WHEN 'classify' THEN r.cents::numeric ELSE -r.cents::numeric END
  FROM crest.unclassified_transfer_dispatch_resolutions x
  JOIN crest.unclassified_outflow_resolutions r ON (r.business_id,r.id)=(x.business_id,x.id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(r.business_id,x.transit_mapping_id)
  WHERE x.business_id=tenant AND e.effective_on<=as_of
  UNION ALL
  SELECT d.event_id,m.account_id,CASE WHEN d.kind='claim' THEN 'clearing_holding' ELSE 'clearing_target' END,
    CASE WHEN (d.kind='inflow')=(d.action='classify') THEN -d.cents::numeric ELSE d.cents::numeric END
  FROM crest.clearing_decisions d
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(d.business_id,
    CASE WHEN d.kind='claim' THEN d.holding_mapping_id ELSE d.target_mapping_id END)
  WHERE d.business_id=tenant AND d.effective_on<=as_of
    AND (d.kind='claim' OR d.cause IN ('borrowing','debt_principal','transfer_arrival','supplier_refund_claim'))
$sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_balances177(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_balances177(uuid,date) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
