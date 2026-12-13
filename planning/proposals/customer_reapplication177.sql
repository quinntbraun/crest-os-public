-- P05 can release either an original P03 allocation or a later P04 application.
-- A P04 stays a movement of existing funds. It never gets a synthetic P03,
-- payment or second reduction of receivables.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.allocation_unapplications
  ALTER COLUMN allocation_id DROP NOT NULL,
  ADD COLUMN fund_application_id uuid,
  ADD CONSTRAINT release_one_application CHECK(num_nonnulls(allocation_id,fund_application_id)=1),
  ADD CONSTRAINT release_fund_application FOREIGN KEY(business_id,fund_application_id)
    REFERENCES crest.customer_fund_applications(business_id,id),
  ADD CONSTRAINT release_once_per_application EXCLUDE USING gist(
    business_id extensions.gist_uuid_ops WITH =,fund_application_id extensions.gist_uuid_ops WITH =,
    numrange(first_cent::numeric,last_cent::numeric,'[]') WITH &&) WHERE(fund_application_id IS NOT NULL);
CREATE INDEX release_application_lookup ON crest.allocation_unapplications(business_id,fund_application_id)
 WHERE fund_application_id IS NOT NULL;

-- Follow only the explicit, earlier P04/P05 chain. Several customers can own
-- disjoint parts of the same deposit, so a common root alone is insufficient.
CREATE FUNCTION crest_private.identified_ancestor177(l crest.customer_fund_lots)
RETURNS uuid LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 WITH RECURSIVE chain AS (
   SELECT l.id,l.unapplication_id,l.clearing_decision_id,l.original_cents,NULL::bigint AS before_sequence
   UNION ALL
   SELECT parent.id,parent.unapplication_id,parent.clearing_decision_id,parent.original_cents,prior.commit_sequence
   FROM chain c
   JOIN crest.allocation_unapplications u ON (u.business_id,u.id)=(l.business_id,c.unapplication_id)
   JOIN crest.financial_events released ON (released.business_id,released.unapplication_id,released.template)=(u.business_id,u.id,'P05')
   JOIN crest.atomic_finance_groups later ON (later.business_id,later.id)=(released.business_id,released.group_id)
   JOIN crest.customer_fund_applications a ON (a.business_id,a.id)=(u.business_id,u.fund_application_id)
   JOIN crest.financial_events applied ON (applied.business_id,applied.fund_application_id,applied.template)=(a.business_id,a.id,'P04')
   JOIN crest.atomic_finance_groups prior ON (prior.business_id,prior.id)=(applied.business_id,applied.group_id)
   JOIN crest.customer_fund_lots parent ON (parent.business_id,parent.id)=(a.business_id,a.fund_lot_id)
   WHERE (parent.origin_id,parent.parent_partition_id,parent.customer_id)=(l.origin_id,l.parent_partition_id,l.customer_id)
    AND (c.before_sequence IS NULL OR later.commit_sequence<c.before_sequence)
    AND prior.commit_sequence<later.commit_sequence AND applied.effective_on<=released.effective_on
    AND u.first_cent>=a.first_cent AND u.last_cent<=a.last_cent AND c.original_cents=u.last_cent-u.first_cent+1
 )
 SELECT d.id FROM chain c
 JOIN crest.clearing_decisions d ON (d.business_id,d.id,d.target_id,d.cents,d.action,d.cause)=
   (l.business_id,c.clearing_decision_id,l.customer_id,c.original_cents,'classify','customer_payment')
 JOIN crest.unclassified_money_items i ON (i.business_id,i.id,i.funding_origin_id,i.kind)=(d.business_id,d.item_id,l.origin_id,'inflow')
 JOIN crest.financial_events e ON (e.business_id,e.id,e.template)=(d.business_id,d.event_id,'P35')
 JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE c.id=d.id AND (c.before_sequence IS NULL OR g.commit_sequence<c.before_sequence)
$sql$;

-- One projection for the owner directory, review, paired credit, standalone
-- release and deferred posting checks. Bounds are application-local, never
-- the entire parent partition when the owner applied a smaller portion.
CREATE FUNCTION crest_private.applied_funds177(tenant uuid, requested uuid, receivable uuid)
RETURNS TABLE(business_id uuid,id uuid,event_id uuid,partition_id uuid,receivable_id uuid,cents bigint,
 first_cent bigint,last_cent bigint,customer_id uuid,payment_id uuid,origin_id uuid,source_kind text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT a.business_id,a.id,a.event_id,p.id,a.receivable_id,a.cents,p.first_cent,p.last_cent,
   f.customer_id,f.payment_id,f.id,'allocation'
 FROM crest.allocation_events a
 JOIN crest.funding_partitions p ON (p.business_id,p.id)=(a.business_id,a.partition_id)
 JOIN crest.funding_origins f ON (f.business_id,f.id)=(p.business_id,p.origin_id)
 JOIN crest.financial_events e ON (e.business_id,e.id,e.template,e.payment_id)=(a.business_id,a.event_id,'P03',f.payment_id)
 WHERE a.business_id=tenant AND (requested IS NULL OR a.id=requested)
  AND (receivable IS NULL OR a.receivable_id=receivable)
  AND NOT EXISTS(SELECT FROM crest.customer_fund_applications other WHERE (other.business_id,other.id)=(a.business_id,a.id))
 UNION ALL
 SELECT a.business_id,a.id,e.id,p.id,a.receivable_id,a.last_cent-a.first_cent+1,a.first_cent,a.last_cent,
   l.customer_id,f.payment_id,f.id,'application'
 FROM crest.customer_fund_applications a
 JOIN crest.customer_fund_lots l ON (l.business_id,l.id)=(a.business_id,a.fund_lot_id)
 JOIN crest.funding_partitions p ON (p.business_id,p.id,p.origin_id)=(l.business_id,l.parent_partition_id,l.origin_id)
 JOIN crest.funding_origins f ON (f.business_id,f.id)=(p.business_id,p.origin_id)
 JOIN crest.financial_events e ON (e.business_id,e.fund_application_id,e.template)=(a.business_id,a.id,'P04')
 WHERE a.business_id=tenant AND (requested IS NULL OR a.id=requested)
  AND (receivable IS NULL OR a.receivable_id=receivable)
  AND NOT EXISTS(SELECT FROM crest.allocation_events other WHERE (other.business_id,other.id)=(a.business_id,a.id))
  AND CASE WHEN f.payment_id IS NULL AND f.opening_root_id IS NULL
    THEN crest_private.identified_ancestor177(l) IS NOT NULL
    WHEN f.opening_root_id IS NOT NULL THEN EXISTS(
      SELECT FROM crest.customer_fund_lots original
       WHERE (original.business_id,original.origin_id,original.parent_partition_id,original.customer_id,original.opening_cutover_id)
         =(l.business_id,l.origin_id,p.id,l.customer_id,f.opening_cutover_id) AND original.opening_item_id IS NOT NULL)
    ELSE f.customer_id=l.customer_id END
$sql$;

-- A failure and an unapplication both remove the selected portion. Once
-- removed it cannot be spent again, even if a later recovery creates a lot.
CREATE FUNCTION crest_private.available_application177(tenant uuid, applied uuid, kind text, first_cent bigint,last_cent bigint)
RETURNS nummultirange LANGUAGE sql STABLE STRICT SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT nummultirange(numrange($4::numeric,$5::numeric+1,'[)'))-
   coalesce(range_agg(numrange(x.first_cent::numeric,x.last_cent::numeric+1,'[)')),'{}'::nummultirange)
 FROM (
   SELECT u.first_cent,u.last_cent FROM crest.allocation_unapplications u
    WHERE u.business_id=tenant AND ((kind='allocation' AND u.allocation_id=applied) OR (kind='application' AND u.fund_application_id=applied))
   UNION ALL
   SELECT c.first_cent,c.last_cent FROM crest.collection_failure_components c
    WHERE c.business_id=tenant AND ((kind='allocation' AND c.allocation_id=applied) OR (kind='application' AND c.fund_application_id=applied))
 ) x
$sql$;

REVOKE ALL ON FUNCTION crest_private.identified_ancestor177(crest.customer_fund_lots),
 crest_private.applied_funds177(uuid,uuid,uuid),crest_private.available_application177(uuid,uuid,text,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.identified_ancestor177(crest.customer_fund_lots),
 crest_private.applied_funds177(uuid,uuid,uuid),crest_private.available_application177(uuid,uuid,text,bigint,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
