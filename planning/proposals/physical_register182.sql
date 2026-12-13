-- Same projections drive the register, custody totals, validation and
-- recovery. The posting sequence bound makes earlier receipts reproducible
-- even when a later event has the same business date.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.check_positions182(
  tenant uuid,items uuid[] DEFAULT NULL,as_of date DEFAULT NULL,prior_to bigint DEFAULT NULL
) RETURNS TABLE (
  item_id uuid,source text,customer_id uuid,account_id uuid,received_on date,dated_on date,
  payer text,bank_name text,number text,reference text,cents bigint,status text,
  last_on date,transfer_id uuid,leg_id uuid,bank_id uuid,failed_cents numeric
) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
 WITH instruments AS (
   SELECT p.id AS item,'receipt'::text AS kind,p.customer_id,p.account_id,p.actual_on AS received,
     (d.doc->>'datedOn')::date AS issue,d.doc->>'payer' AS payer,d.doc->>'bank' AS bank_name,
     d.doc->>'number' AS number,d.doc->>'reference' AS reference,p.gross_cents AS cents,
     p.actual_on AS available
   FROM crest.money_channel_versions v JOIN crest.payments p ON (p.business_id,p.channel_version_id)=(tenant,v.id)
   JOIN crest.financial_events e ON (e.business_id,e.payment_id)=(tenant,p.id) AND e.template='P03'
   JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(tenant,e.group_id)
   JOIN crest.money_movements m ON (m.business_id,m.event_id)=(tenant,e.id)
   JOIN crest.external_money_evidence x ON (x.business_id,x.id)=(tenant,m.evidence_id)
   CROSS JOIN LATERAL (SELECT CASE WHEN v.kind='checks' AND x.provider_namespace='physical_checks'
     AND x.id_namespace='held_check_v1' AND x.external_id=p.id::text
     THEN crest_private.check_document182(x.raw_reference) END AS doc OFFSET 0) d
   WHERE v.business_id=tenant AND v.kind='checks' AND d.doc IS NOT NULL
     AND (items IS NULL OR p.id=ANY(items)) AND (as_of IS NULL OR p.actual_on<=as_of)
     AND (prior_to IS NULL OR g.commit_sequence<prior_to)
   UNION ALL
   SELECT c.id,'opening',NULL,c.account_id,
     ((c.basis#>>'{source,detail,receivedAt}')::timestamptz AT TIME ZONE o.time_zone)::date,
     (c.basis#>>'{source,detail,datedOn}')::date,c.basis#>>'{source,detail,payer}',NULL,
     c.basis#>>'{source,detail,checkReference}','Opening schedule · '||c.source_id::text,c.debit_cents,o.cutover_on
   FROM crest.opening_posted_components c
   JOIN crest.opening_cutovers o ON (o.business_id,o.id)=(tenant,c.cutover_id)
   JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(tenant,o.group_id)
   WHERE c.business_id=tenant AND c.source_kind='checks' AND c.debit_cents>0
     AND (items IS NULL OR c.id=ANY(items)) AND (as_of IS NULL OR o.cutover_on<=as_of)
     AND (prior_to IS NULL OR g.commit_sequence<prior_to)
 )
 SELECT i.item,i.kind,i.customer_id,i.account_id,i.received,i.issue,i.payer,i.bank_name,i.number,
   i.reference,i.cents,
   CASE WHEN problems.wrong THEN 'recording_error'
        WHEN problems.failed>0 THEN 'dishonored'
        WHEN last_leg.kind='dispatch' THEN 'in_transit'
        WHEN last_leg.kind IN ('arrival','same_day') THEN 'deposited'
        ELSE 'held' END,
   greatest(i.available,last_leg.actual_on,problems.last_on),
   last_leg.transfer_id,last_leg.id,last_leg.bank_id,coalesce(problems.failed,0)
 FROM instruments i
 LEFT JOIN LATERAL (
   SELECT l.kind,l.actual_on,l.transfer_id,l.id,t.destination_account_id AS bank_id
   FROM crest.deposit_check_items d
   JOIN crest.business_transfer_legs l ON (l.business_id,l.id)=(tenant,d.leg_id)
   JOIN crest.business_money_transfers t ON (t.business_id,t.id)=(tenant,l.transfer_id)
   JOIN crest.financial_events e ON (e.business_id,e.business_transfer_leg_id)=(tenant,l.id)
   JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(tenant,e.group_id)
   WHERE d.business_id=tenant AND coalesce(d.payment_id,d.opening_component_id)=i.item
     AND (d.payment_id IS NOT NULL)=(i.kind='receipt')
     AND (as_of IS NULL OR l.actual_on<=as_of) AND (prior_to IS NULL OR g.commit_sequence<prior_to)
   ORDER BY g.commit_sequence DESC LIMIT 1
 ) last_leg ON true
 LEFT JOIN LATERAL (
   SELECT bool_or(f.kind='recording_error') AS wrong,sum(f.cents) AS failed,max(f.effective_on) AS last_on
   FROM crest.collection_failures f
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(tenant,f.id)
   JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(tenant,e.group_id)
   WHERE i.kind='receipt' AND (f.business_id,f.payment_id)=(tenant,i.item)
     AND (as_of IS NULL OR f.effective_on<=as_of) AND (prior_to IS NULL OR g.commit_sequence<prior_to)
 ) problems ON true;
$sql$;
REVOKE ALL ON FUNCTION crest_private.check_positions182(uuid,uuid[],date,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_positions182(uuid,uuid[],date,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
