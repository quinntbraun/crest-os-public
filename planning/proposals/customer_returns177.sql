-- A later application, release or tip never renews an opening refund limit.
-- Count original returns once. Returned transfers still owe the customer and
-- can be paid only through their linked retry, not an independent new refund.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.customer_refund_capacity177(l crest.customer_fund_lots)
RETURNS numeric LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT CASE WHEN f.opening_root_id IS NULL THEN l.original_cents::numeric ELSE
  coalesce((
    SELECT original.opening_refundable_cents::numeric
    FROM crest.customer_fund_lots original
    WHERE (original.business_id,original.origin_id,original.parent_partition_id,original.customer_id,original.opening_cutover_id)=
      (l.business_id,l.origin_id,l.parent_partition_id,l.customer_id,f.opening_cutover_id)
      AND original.opening_item_id IS NOT NULL
  ),0)-coalesce((
    SELECT sum(refund.cents::numeric) FROM crest.customer_fund_lots part
    CROSS JOIN LATERAL (
      SELECT r.cents FROM crest.excess_receipt_returns r WHERE (r.business_id,r.fund_lot_id)=(part.business_id,part.id)
      UNION ALL
      SELECT r.cents FROM crest.service_credit_refunds r WHERE (r.business_id,r.fund_lot_id)=(part.business_id,part.id)
      UNION ALL
      SELECT r.cents FROM crest.tip_realizations t JOIN crest.tip_returns r ON (r.business_id,r.tip_realization_id)=(t.business_id,t.id)
        WHERE (t.business_id,t.fund_lot_id)=(part.business_id,part.id)
    ) refund
    WHERE (part.business_id,part.origin_id,part.parent_partition_id)=(l.business_id,l.origin_id,l.parent_partition_id)
  ),0) END
 FROM crest.funding_origins f WHERE (f.business_id,f.id)=(l.business_id,l.origin_id)
$sql$;

-- The money event and the event making the lot available are distinct.
-- P08 alone can return a service credit's released portion. P09 returns
-- other unused money, including later releases and reviewed recoveries.
CREATE FUNCTION crest_private.unused_payment177(l crest.customer_fund_lots)
RETURNS TABLE(first_cent bigint,last_cent bigint,receipt_id uuid,received_on date,held_id uuid,held_on date,
 payment_id uuid,decision_id uuid,opening_cutover_id uuid,opening_item_id uuid)
LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT bounds.first_cent,bounds.last_cent,receipt.id,receipt.effective_on,held.id,held.effective_on,
   receipt.payment_id,d.id,original.opening_cutover_id,original.opening_item_id
 FROM crest_private.customer_fund_lot_origin(l) bounds
 JOIN crest.financial_events held ON (held.business_id,held.id)=(l.business_id,bounds.event_id)
 JOIN crest.funding_origins f ON (f.business_id,f.id)=(l.business_id,l.origin_id)
 JOIN crest.funding_partitions p ON (p.business_id,p.id,p.origin_id)=(l.business_id,l.parent_partition_id,f.id)
 LEFT JOIN crest.customer_fund_lots original ON f.opening_root_id IS NOT NULL AND
    (original.business_id,original.origin_id,original.parent_partition_id,original.customer_id,original.opening_cutover_id)=
    (l.business_id,l.origin_id,p.id,l.customer_id,f.opening_cutover_id) AND original.opening_item_id IS NOT NULL
 LEFT JOIN crest.clearing_decisions d ON (d.business_id,d.id)=(l.business_id,
    CASE WHEN f.opening_root_id IS NULL AND f.payment_id IS NULL THEN crest_private.identified_ancestor177(l) END)
 JOIN crest.financial_events receipt ON receipt.business_id=l.business_id AND (
    (receipt.template='P03' AND receipt.payment_id=f.payment_id AND f.customer_id=l.customer_id) OR
    (receipt.template='P27' AND receipt.opening_cutover_id=original.opening_cutover_id) OR
    (receipt.template='P35' AND receipt.id=d.event_id))
 WHERE l.receipt_tip_event_id IS NULL
   AND NOT EXISTS(SELECT FROM crest.paired_invoice_credit_releases pair
      WHERE (pair.business_id,pair.unapplication_id)=(l.business_id,l.unapplication_id))
   AND bounds.first_cent>=p.first_cent AND bounds.last_cent<=p.last_cent
   AND bounds.last_cent-bounds.first_cent+1=l.original_cents AND held.effective_on>=receipt.effective_on
   AND (held.template IN ('P05','P11') OR held.id=receipt.id)
$sql$;
REVOKE ALL ON FUNCTION crest_private.unused_payment177(crest.customer_fund_lots),
 crest_private.customer_refund_capacity177(crest.customer_fund_lots) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unused_payment177(crest.customer_fund_lots),
 crest_private.customer_refund_capacity177(crest.customer_fund_lots) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
