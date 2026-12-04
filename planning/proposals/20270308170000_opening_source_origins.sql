-- HELD shared origin resolution. Opening balances are neither new invoices nor
-- new payments. Existing ordinary source branches remain separately typed.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.receivable_origin(r crest.receivable_items)
RETURNS TABLE(event_id uuid,effective_on date,source_kind text,invoice_number text,
 opening_origin_id uuid,cutover_id uuid,legacy_reference text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $origin$
 SELECT e.id,e.effective_on,'invoice'::text,i.invoice_number,NULL::uuid,NULL::uuid,NULL::text
 FROM crest.invoices i JOIN crest.financial_events e ON e.business_id=i.business_id AND e.invoice_id=i.id
 WHERE i.business_id=r.business_id AND i.id=r.invoice_id AND i.customer_id=r.customer_id AND e.template IN('P01','P02')
 UNION ALL
 SELECT e.id,e.effective_on,'opening'::text,NULL::text,o.id,c.id,o.legacy_reference
 FROM crest.opening_receivable_origins o
 JOIN crest.opening_posted_components p ON p.business_id=o.business_id AND p.id=o.component_id AND p.source_kind='receivable'
 JOIN crest.opening_cutovers c ON c.business_id=o.business_id AND c.id=o.cutover_id
 JOIN crest.financial_events e ON e.business_id=c.business_id AND e.id=c.event_id AND e.opening_cutover_id=c.id AND e.template='P27'
 WHERE o.business_id=r.business_id AND o.id=r.opening_origin_id AND o.customer_id=r.customer_id
  AND p.receivable_id=r.id AND p.account_id=r.account_id
$origin$;

CREATE FUNCTION crest_private.opening_channel_approved(v crest.money_channel_versions,on_date date,zone text)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $channel$
 SELECT EXISTS(SELECT FROM crest.opening_cutovers c JOIN crest.opening_journal_approvals a ON a.business_id=c.business_id AND a.id=c.approval_id
  CROSS JOIN LATERAL jsonb_array_elements(a.source_material->'context'->'channelInventory') i
  WHERE c.business_id=v.business_id AND c.cutover_on<=on_date AND c.time_zone=zone
   AND i->>'channelId'=v.channel_id::text AND i->>'accountId'=v.account_id::text
   AND i->>'ownerId'=v.owner_actor_id::text AND i->>'kind'=v.kind AND i->>'ownershipScope'=v.ownership_scope AND i->'active'='true'
   AND EXISTS(SELECT FROM jsonb_array_elements(a.plan->'basis'->'reviews') r WHERE r->>'accountId'=v.account_id::text
    AND r->>'state' IN('verified','verified_zero','not_applicable')))
$channel$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
ALTER FUNCTION crest_private.receivable_origin(crest.receivable_items) OWNER TO crest_finance_account_owner;
ALTER FUNCTION crest_private.opening_channel_approved(crest.money_channel_versions,date,text) OWNER TO crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.receivable_origin(crest.receivable_items),crest_private.opening_channel_approved(crest.money_channel_versions,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.receivable_origin(crest.receivable_items),crest_private.opening_channel_approved(crest.money_channel_versions,date,text)
 TO crest_finance_integrity_owner;
