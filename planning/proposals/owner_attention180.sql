-- The reporting account can see work remaining and source references.
-- Exclude contact file contents, notes, photo metadata, locators and hashes.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(business_id,id,created_at,row_count) ON crest.legacy_contact_batches TO crest_finance_account_owner;
GRANT SELECT(business_id,batch_id) ON crest.legacy_contact_approvals,crest.legacy_contact_applications TO crest_finance_account_owner;
GRANT SELECT(business_id,photo_id,job_id,state,recorded_at,revision) ON crest.service_photo_revisions TO crest_finance_account_owner;
CREATE POLICY owner_queue_batch180 ON crest.legacy_contact_batches FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_queue_approval180 ON crest.legacy_contact_approvals FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_queue_application180 ON crest.legacy_contact_applications FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY owner_queue_upload180 ON crest.service_photo_revisions FOR SELECT TO crest_finance_account_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE FUNCTION crest_private.owner_priorities180(tenant uuid, zone text)
RETURNS TABLE (source text, source_id uuid, on_date date, title text, dimensions jsonb, measures jsonb)
LANGUAGE sql STABLE SET search_path=pg_catalog, pg_temp SET row_security=on AS $sql$
 SELECT CASE WHEN t.kind='custody' THEN 'custody' ELSE 'active_work' END,t.id,(t.started AT TIME ZONE zone)::date,
    coalesce(t.customer,'Field work'),jsonb_build_object('job',t.job_id,'customer',t.customer_id,
      'status',replace(t.status,'_',' '),'started',t.started),
    CASE WHEN t.kind='custody' THEN jsonb_strip_nulls(jsonb_build_object('inCustody',1,
        'awaitingHandoff',CASE WHEN t.status<>'held' THEN 1 END))
      ELSE jsonb_build_object('activeWork',1) END
 FROM crest_private.owner_live180(tenant) t WHERE t.kind IN ('custody','work')
 UNION ALL
 SELECT 'contact_batch',b.id,(b.created_at AT TIME ZONE zone)::date,'Customer and vehicle import',
   jsonb_build_object('count',b.row_count::text,'status',CASE WHEN a.batch_id IS NULL THEN 'Review' ELSE 'Approved' END),
   jsonb_build_object('pendingContacts',1)
 FROM crest.legacy_contact_batches b LEFT JOIN crest.legacy_contact_approvals a
   ON (a.business_id,a.batch_id)=(b.business_id,b.id)
 WHERE b.business_id=tenant AND NOT EXISTS(SELECT FROM crest.legacy_contact_applications x
   WHERE (x.business_id,x.batch_id)=(b.business_id,b.id))
 UNION ALL
 SELECT 'service_photo',r.photo_id,(r.recorded_at AT TIME ZONE zone)::date,'Service photo',
   jsonb_strip_nulls(jsonb_build_object('job',r.job_id,'status',r.state,'revision',r.revision::text)),
   jsonb_build_object('unverifiedUploads',1)
 FROM crest.service_photo_revisions r WHERE r.business_id=tenant AND r.state IN ('pending','failed','quarantined')
   AND NOT EXISTS(SELECT FROM crest.service_photo_revisions n WHERE (n.business_id,n.photo_id)=(r.business_id,r.photo_id) AND n.revision>r.revision)
 UNION ALL
 SELECT 'bill_draft',b.bill_id,(b.payload->>'incurredOn')::date,'Supplier bill',
   jsonb_build_object('revision',b.revision::text),jsonb_build_object('unpostedBills',1)
 FROM crest.supplier_bill_draft_revisions b WHERE b.business_id=tenant
   AND NOT EXISTS(SELECT FROM crest.supplier_bill_draft_revisions n WHERE (n.business_id,n.bill_id)=(b.business_id,b.bill_id) AND n.revision>b.revision)
   AND NOT EXISTS(SELECT FROM crest.supplier_payables p WHERE (p.business_id,p.bill_id)=(b.business_id,b.bill_id))
   AND NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=b.business_id
     AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId'=b.bill_id::text)
 UNION ALL
 SELECT 'invoice_draft',d.draft_id,(d.created_at AT TIME ZONE zone)::date,c.display_name,
   jsonb_build_object('job',d.job_id,'customer',d.customer_id,'revision',d.revision::text),
   jsonb_build_object('invoiceDrafts',1)
 FROM crest.invoice_draft_revisions d JOIN crest.customers c ON (c.business_id,c.id)=(d.business_id,d.customer_id)
 WHERE d.business_id=tenant AND d.state='draft'
   AND NOT EXISTS(SELECT FROM crest.invoice_draft_revisions n WHERE (n.business_id,n.draft_id)=(d.business_id,d.draft_id) AND n.revision>d.revision)
   AND NOT EXISTS(SELECT FROM crest.invoices i WHERE (i.business_id,i.draft_id)=(d.business_id,d.draft_id))
$sql$;
REVOKE ALL ON FUNCTION crest_private.owner_priorities180(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_priorities180(uuid,text) TO crest_finance_account_owner;
RESET ROLE;
