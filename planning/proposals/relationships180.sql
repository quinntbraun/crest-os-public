-- Link by recorded parties and vehicles, never current ownership. A receipt
-- or invoice belongs to a separate, accounting-authorized projection.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(state,created_at,follow_up_at) ON crest.leads TO crest_booking_owner;
GRANT SELECT(business_id,lead_id,vehicle_id,archived_at) ON crest.lead_vehicles TO crest_booking_owner;
GRANT SELECT(business_id,id,family_id,revision_id,customer_id,lead_id,kind,content_hash,channel,confirmation_effective_at)
 ON crest.quote_acceptances TO crest_booking_owner;
GRANT SELECT(business_id,id,family_id,sequence,content_hash,total_cents,customer_safe_snapshot)
 ON crest.quote_revisions TO crest_booking_owner;
GRANT SELECT(business_id,vehicle_id,revision_id,active) ON crest.quote_items TO crest_booking_owner;
CREATE POLICY relationship_quotes180 ON crest.quote_acceptances FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY relationship_revisions180 ON crest.quote_revisions FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY relationship_items180 ON crest.quote_items FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY relationship_vehicles180 ON crest.lead_vehicles FOR SELECT TO crest_booking_owner
 USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE INDEX relationship_customer_accepted180 ON crest.quote_acceptances
 (business_id,customer_id,confirmation_effective_at DESC,id DESC);
CREATE INDEX relationship_vehicle_quoted180 ON crest.quote_items(business_id,vehicle_id,revision_id)
 WHERE active AND vehicle_id IS NOT NULL;
CREATE INDEX relationship_vehicle_maintenance180 ON crest.follow_up_tasks(business_id,vehicle_id,created_at DESC,id DESC)
 WHERE vehicle_id IS NOT NULL;

RESET ROLE; SET LOCAL ROLE crest_booking_owner;
CREATE FUNCTION crest_commands.read_relationships180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, subject_kind text, target uuid,
 section text, before_at timestamptz, before_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $related$
DECLARE page jsonb; zone text;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF subject_kind IS NULL OR subject_kind NOT IN ('vehicle','customer') OR section IS NULL OR section NOT IN ('quotes','inquiries','maintenance')
  OR target IS NULL OR (before_at IS NULL)<>(before_id IS NULL) OR NOT isfinite(before_at)
  OR (subject_kind='customer' AND NOT EXISTS(SELECT FROM crest.customers c WHERE (c.business_id,c.id)=(business,target)))
  OR (subject_kind='vehicle' AND NOT EXISTS(SELECT FROM crest.vehicles v WHERE (v.business_id,v.id)=(business,target)))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RELATIONSHIP_RECORD_REQUIRED'; END IF;
 SELECT b.timezone INTO STRICT zone FROM crest.businesses b WHERE b.id=business;
 CASE section
 WHEN 'quotes' THEN
  SELECT jsonb_agg(row.value ORDER BY row.stamp DESC,row.id DESC) INTO page FROM (
   SELECT a.id,a.confirmation_effective_at AS stamp,jsonb_build_object('id',a.id,'at',a.confirmation_effective_at,
    'contentHash',a.content_hash,'familyId',a.family_id,'revisionId',a.revision_id,'sequence',r.sequence::text,'customerId',a.customer_id,
    'leadId',a.lead_id,'kind',a.kind,'channel',a.channel,'title',r.customer_safe_snapshot->'title',
    'recipient',r.customer_safe_snapshot#>'{recipient,displayName}','totalCents',r.total_cents::text) value
   FROM crest.quote_acceptances a
   LEFT JOIN crest.quote_revisions r ON (r.business_id,r.family_id,r.id,r.content_hash)=
      (a.business_id,a.family_id,a.revision_id,a.content_hash)
   WHERE a.business_id=business AND (before_at IS NULL OR (a.confirmation_effective_at,a.id)<(before_at,before_id))
     AND (subject_kind='customer' AND a.customer_id=target OR subject_kind='vehicle' AND a.revision_id IN
       (SELECT i.revision_id FROM crest.quote_items i WHERE i.business_id=business AND i.vehicle_id=target AND i.active))
   ORDER BY a.confirmation_effective_at DESC,a.id DESC LIMIT 11
  ) row;
 WHEN 'inquiries' THEN
  SELECT jsonb_agg(row.value ORDER BY row.stamp DESC,row.id DESC) INTO page FROM (
   SELECT l.id,l.created_at AS stamp,jsonb_build_object('id',l.id,'at',l.created_at,
     'customerId',l.customer_id,'label',l.label,'state',l.state,'followUpAt',l.follow_up_at,
     'retained',v.archived_at IS NOT NULL) value
   FROM crest.leads l LEFT JOIN crest.lead_vehicles v ON subject_kind='vehicle' AND
     (v.business_id,v.lead_id,v.vehicle_id)=(l.business_id,l.id,target)
   WHERE l.business_id=business AND (before_at IS NULL OR (l.created_at,l.id)<(before_at,before_id))
     AND (subject_kind='customer' AND l.customer_id=target OR subject_kind='vehicle' AND v.lead_id IS NOT NULL)
   ORDER BY l.created_at DESC,l.id DESC LIMIT 11
  ) row;
 ELSE
  SELECT jsonb_agg(row.value ORDER BY row.stamp DESC,row.id DESC) INTO page FROM (
   SELECT t.id,t.created_at AS stamp,jsonb_build_object('id',t.id,'at',t.created_at,'customerId',t.customer_id,
     'vehicleId',t.vehicle_id,'jobId',t.source_job_id,'rebooked',e.rebooking_job_id,'dueAt',coalesce(e.snoozed_until,t.due_at),
     'updatedAt',e.created_at,'state',e.kind) value
   FROM crest.follow_up_tasks t
   LEFT JOIN LATERAL (SELECT x.kind,x.rebooking_job_id,x.created_at,x.snoozed_until FROM crest.follow_up_task_events x
     WHERE (x.business_id,x.task_id)=(t.business_id,t.id) ORDER BY x.version DESC LIMIT 1) e ON true
   WHERE t.business_id=business AND (before_at IS NULL OR (t.created_at,t.id)<(before_at,before_id))
     AND (subject_kind='customer' AND t.customer_id=target OR subject_kind='vehicle' AND t.vehicle_id=target)
   ORDER BY t.created_at DESC,t.id DESC LIMIT 11
  ) row;
 END CASE;
 page:=coalesce(page,'[]'::jsonb);
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'kind',subject_kind,'target',target,
   'section',section,'timezone',zone,'items',page-10,'more',jsonb_array_length(page)>10);
END $related$;
REVOKE ALL ON FUNCTION crest_commands.read_relationships180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,text,timestamptz,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_relationships180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,text,timestamptz,uuid) TO crest_web;
