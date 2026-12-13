-- A balance is computed from named sources and then independently tied to
-- the ledger, with a separate equation for each account and each direction.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.owner_positions177(tenant uuid, last_on date)
RETURNS TABLE(item_id uuid,kind text,account uuid,cents numeric)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
  WITH changes AS (
    SELECT r.item_id,r.event_id,CASE WHEN r.action='classify' THEN r.cents::numeric ELSE -r.cents::numeric END AS used
    FROM crest.unclassified_outflow_resolutions r WHERE r.business_id=tenant
    UNION ALL
    SELECT r.item_id,r.event_id,CASE WHEN r.action='return' THEN r.cents::numeric ELSE -r.cents::numeric END
    FROM crest.unclassified_inflow_returns r WHERE r.business_id=tenant
    UNION ALL
    SELECT d.item_id,d.event_id,CASE WHEN d.action='classify' THEN d.cents::numeric ELSE -d.cents::numeric END
    FROM crest.clearing_decisions d WHERE d.business_id=tenant AND d.kind='inflow'
  ), totals AS (
    SELECT c.item_id,sum(c.used) AS used FROM changes c
    JOIN crest.financial_events e ON e.business_id=tenant AND e.id=c.event_id
    WHERE e.effective_on<=last_on GROUP BY c.item_id
  )
  SELECT i.id,i.kind,m.account_id,i.cents::numeric-coalesce(t.used,0)
  FROM crest.unclassified_money_items i
  JOIN crest.financial_events e ON (e.business_id,e.id)=(i.business_id,i.event_id)
  JOIN crest.account_mapping_versions m ON (m.business_id,m.id)=(i.business_id,i.clearing_mapping_id)
  LEFT JOIN totals t ON t.item_id=i.id
  WHERE i.business_id=tenant AND e.effective_on<=last_on
$sql$;

CREATE FUNCTION crest_private.owner_suspense177(tenant uuid, last_on date)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
DECLARE result jsonb;
BEGIN
  WITH positions AS MATERIALIZED (
    SELECT * FROM crest_private.owner_positions177(tenant,last_on)
  ), totals AS (
    SELECT p.account,p.kind,sum(p.cents) AS cents FROM positions p GROUP BY p.account,p.kind
  ), ledger AS (
    SELECT a.id AS account, CASE a.control_kind WHEN 'suspense_outflow' THEN 'outflow' ELSE 'inflow' END AS kind,
      sum(CASE a.control_kind WHEN 'suspense_outflow' THEN l.debit_cents::numeric-l.credit_cents
               ELSE l.credit_cents::numeric-l.debit_cents END) AS cents
    FROM crest.accounts a JOIN crest.journal_lines l ON (l.business_id,l.account_id)=(a.business_id,a.id)
    JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
    JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
    WHERE a.business_id=tenant AND a.control_kind IN ('suspense_outflow','unidentified_inflow') AND e.effective_on<=last_on
    GROUP BY a.id,a.control_kind
  )
  SELECT jsonb_build_object(
    'unresolvedOutflowCount',(count(*) FILTER (WHERE kind='outflow' AND cents>0))::text,
    'unresolvedOutflowCents',coalesce(sum(cents) FILTER (WHERE kind='outflow'),0)::text,
    'unresolvedInflowCount',(count(*) FILTER (WHERE kind='inflow' AND cents>0))::text,
    'unresolvedInflowCents',coalesce(sum(cents) FILTER (WHERE kind='inflow'),0)::text
  ) INTO result FROM positions
  HAVING NOT coalesce(bool_or(cents<0),false) AND NOT EXISTS (
    SELECT FROM totals t FULL JOIN ledger l USING(account,kind) WHERE t.cents IS DISTINCT FROM l.cents);
  IF result IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_SUSPENSE_CONTROL_FAILED'; END IF;
  RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.owner_positions177(uuid,date),crest_private.owner_suspense177(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_positions177(uuid,date),crest_private.owner_suspense177(uuid,date)
  TO crest_finance_account_owner;
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_report177(tenant uuid,last_on date) RETURNS void
LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
BEGIN
  IF EXISTS (
    WITH changes AS (
      SELECT 'debt' AS kind,d.source_id,d.account_id,d.cents FROM crest_private.clearing_debt177(tenant) d
      JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,d.event_id) WHERE e.effective_on<=last_on
      UNION ALL
      SELECT 'other_receivable',x.source_id,x.account_id,x.cents
      FROM crest_private.clearing_changes177(tenant,last_on,'supplier_refund_claim') x
      JOIN crest.financial_events e ON (e.business_id,e.id)=(tenant,x.event_id) WHERE e.effective_on<=last_on
    ), schedules AS (
      SELECT kind,source_id,account_id,sum(cents) AS balance FROM changes GROUP BY kind,source_id,account_id
    ), expected AS (
      SELECT kind,account_id,sum(balance) AS balance,min(balance) AS least_remaining FROM schedules GROUP BY kind,account_id
    ), actual AS (
      SELECT a.control_kind AS kind,l.account_id,
        sum(CASE WHEN a.control_kind='debt' THEN l.credit_cents::numeric-l.debit_cents
          ELSE l.debit_cents::numeric-l.credit_cents END) AS balance
      FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
      JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
      JOIN crest.accounts a ON (a.business_id,a.id)=(l.business_id,l.account_id)
      WHERE l.business_id=tenant AND e.effective_on<=last_on AND a.control_kind IN ('debt','other_receivable')
      GROUP BY a.control_kind,l.account_id
    )
    SELECT FROM expected p FULL JOIN actual a USING(kind,account_id)
    WHERE p.balance IS DISTINCT FROM a.balance OR p.least_remaining<0
  ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CLEARING_CONTROL_FAILED'; END IF;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_report177(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_report177(uuid,date) TO crest_finance_account_owner;
RESET ROLE;
