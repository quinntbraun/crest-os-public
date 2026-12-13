-- Stable source views for a single owner. Read authorization is checked at
-- both ends. No remote URL is present in a page, history or upload lease.
CREATE FUNCTION crest_private.photo_version180(r crest.service_photo_revisions)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $version$
 SELECT jsonb_build_object(
   'id',r.id,'revision',r.revision,'state',r.state,'action',r.action,'category',r.category,'caption',r.caption,
   'subject',jsonb_build_object('leadId',r.lead_id,'familyId',r.family_id,'jobId',r.job_id,'jobVehicleId',r.job_vehicle_id,'jobWide',r.job_wide),
   'vehicleId',r.vehicle_id,'recordedAt',r.recorded_at,'reason',r.reason)
$version$;
REVOKE ALL ON FUNCTION crest_private.photo_version180(crest.service_photo_revisions) FROM PUBLIC;

CREATE FUNCTION crest_private.service_photo_page180(business uuid,actor uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $page$
DECLARE
 scope text:=request->>'scope'; target uuid:=(request->>'target')::uuid; after_id uuid:=(request->>'after')::uuid;
 cutoff timestamptz; before_number integer; vehicles jsonb:='[]'; entries jsonb; extra boolean;
BEGIN
 IF NOT crest_private.record_keys180(request,ARRAY['scope','target','after'])
  OR scope IS NULL OR scope NOT IN ('lead','quote','job','related','vehicle','customer','attention','photo','history')
  OR NOT crest_private.record_id180(request->'target',scope='attention') OR (target IS NULL)<>(scope='attention')
  OR NOT crest_private.record_id180(request->'after',true) OR (scope='photo' AND after_id IS NOT NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_FILTER_REQUIRED'; END IF;
 IF scope IN ('job','related') THEN
  SELECT jsonb_agg(jsonb_build_object('id',v.id,'vehicleId',v.vehicle_id,'label',v.vehicle_snapshot->>'label')
         ORDER BY v.vehicle_snapshot->>'label',v.id) INTO vehicles
  FROM crest.job_vehicles v JOIN crest.jobs j ON (j.business_id,j.id)=(v.business_id,v.job_id)
  WHERE (j.business_id,j.id,j.operator_actor_id)=(business,target,actor);
  IF vehicles IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHOTO_JOB_REQUIRED'; END IF;
 END IF;
 IF scope='history' THEN
  IF after_id IS NOT NULL THEN
   SELECT r.revision INTO STRICT before_number FROM crest.service_photo_revisions r
    WHERE (r.business_id,r.photo_id,r.id,r.created_by)=(business,target,after_id,actor);
  END IF;
  WITH page AS (
   SELECT r FROM crest.service_photo_revisions r WHERE (r.business_id,r.photo_id,r.created_by)=(business,target,actor)
    AND (before_number IS NULL OR r.revision<before_number) ORDER BY r.revision DESC LIMIT 25
  ), numbered AS (SELECT r,row_number() OVER(ORDER BY (r).revision DESC) AS row_no FROM page)
  SELECT coalesce(jsonb_agg(crest_private.photo_version180(r) ORDER BY row_no) FILTER(WHERE row_no<=24),'[]'),
    count(*)>24 INTO entries,extra FROM numbered;
 ELSE
  IF after_id IS NOT NULL THEN
   SELECT a.reserved_at INTO STRICT cutoff FROM crest.service_photo_attempts a
    WHERE (a.business_id,a.id,a.created_by)=(business,after_id,actor);
  END IF;
  -- Use the newest revision, then filter. An old attribution must not leak
  -- into another customer's or vehicle's current album after a correction.
  WITH page AS MATERIALIZED (
   SELECT r,a FROM crest.service_photo_revisions r JOIN crest.service_photo_attempts a
     ON (a.business_id,a.id)=(r.business_id,r.photo_id)
   WHERE (r.business_id,r.created_by)=(business,actor) AND a.created_by=actor
     AND (cutoff IS NULL OR (a.reserved_at,a.id)<(cutoff,after_id))
     AND NOT EXISTS(SELECT FROM crest.service_photo_revisions later
       WHERE (later.business_id,later.photo_id)=(business,r.photo_id) AND later.revision>r.revision)
     AND ((scope='job' AND r.job_id=target) OR (scope='lead' AND r.lead_id=target)
       OR (scope='quote' AND r.family_id=target)
       OR (scope='vehicle' AND r.vehicle_id=target)
       OR (scope='photo' AND r.photo_id=target)
       OR (scope='attention' AND r.state IN ('pending','failed','quarantined'))
       OR (scope='related' AND r.job_id IS NULL AND r.state='available' AND EXISTS(
         SELECT FROM crest.job_encounters e JOIN crest.quote_families f ON (f.business_id,f.id)=(business,e.family_id)
         WHERE (e.business_id,e.job_id)=(business,target) AND
          (r.family_id=f.id OR (r.family_id IS NULL AND r.lead_id=f.lead_id))))
       OR (scope='customer' AND (
         EXISTS(SELECT FROM crest.jobs j WHERE (j.business_id,j.id,j.customer_id)=(business,r.job_id,target))
         OR (r.job_id IS NULL AND ((r.family_id IS NULL AND EXISTS(SELECT FROM crest.leads l
             WHERE (l.business_id,l.id,l.customer_id)=(business,r.lead_id,target)))
          OR EXISTS(SELECT FROM crest.quote_families f
             LEFT JOIN crest.leads l ON (l.business_id,l.id)=(f.business_id,f.lead_id)
             WHERE (f.business_id,f.id)=(business,r.family_id) AND coalesce(f.customer_id,l.customer_id)=target))))))
   ORDER BY a.reserved_at DESC,a.id DESC LIMIT 25
  ), numbered AS (
   SELECT r,a,row_number() OVER(ORDER BY (a).reserved_at DESC,(a).id DESC) AS row_no FROM page
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'photoId',(p.a).id,'version',crest_private.photo_version180(p.r),
    'vehicleLabel',v.vehicle_snapshot->>'label','customerName',c.display_name,'customerId',c.id,
    'capturedAt',(p.a).captured_at,'reservedAt',(p.a).reserved_at,
    'expiresAt',(p.a).reserved_at+interval '10 minutes',
    'byteSize',(p.a).byte_size,'contentType',(p.a).declared_type,'sha256',(p.a).expected_sha256,
    'verifiedAt',o.verified_at,'width',o.width,'height',o.height,
    'previewSha256',o.preview_sha256,'previewBytes',o.preview_byte_size
   ) ORDER BY p.row_no) FILTER(WHERE p.row_no<=24),'[]'),count(*)>24 INTO entries,extra
  FROM numbered p LEFT JOIN crest.service_photo_originals o ON (o.business_id,o.photo_id)=(business,(p.a).id)
   LEFT JOIN crest.job_vehicles v ON (v.business_id,v.id)=(business,(p.r).job_vehicle_id)
   LEFT JOIN crest.jobs j ON (j.business_id,j.id)=(business,(p.r).job_id)
   LEFT JOIN crest.quote_families q ON (q.business_id,q.id)=(business,(p.r).family_id)
   LEFT JOIN crest.leads l ON (l.business_id,l.id)=(business,coalesce((p.r).lead_id,q.lead_id))
   LEFT JOIN crest.customers c ON (c.business_id,c.id)=(business,coalesce(j.customer_id,q.customer_id,l.customer_id));
 END IF;
 RETURN jsonb_build_object('businessId',business,'schemaVersion',1,'request',request,
   'observedAt',statement_timestamp(),'entries',entries,'more',extra,'vehicles',vehicles);
END $page$;
REVOKE ALL ON FUNCTION crest_private.service_photo_page180(uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_service_photos180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 result:=crest_private.service_photo_page180(business,actor,request);
 PERFORM crest_commands.authorize_catalog_read($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_service_photos180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_service_photos180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,jsonb) TO crest_web;

-- The application and worker resolve keys from the same server-issued ID.
-- A worker can attest to that ID only once, and only in the issuing epoch.
CREATE FUNCTION crest_commands.service_photo_access180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, photo uuid, upload boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $access$
DECLARE result jsonb;
BEGIN
 IF upload IS NULL OR photo IS NULL OR epoch IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_SCOPE_REQUIRED'; END IF;
 -- No previously issued upload or file request crosses a recovery fence.
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'crm.manage',false);
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT jsonb_build_object('businessId',business,'photoId',photo,'revision',r.revision,'state',r.state,
   'dispatchId',a.dispatch_id,'contentType',a.declared_type,'byteSize',a.byte_size,'sha256',a.expected_sha256,
   'previewSha256',o.preview_sha256,'previewBytes',o.preview_byte_size,'epoch',epoch,
   'seconds',CASE WHEN upload THEN floor(extract(epoch FROM a.reserved_at+interval '10 minutes'-clock_timestamp()))::integer END)
 INTO result FROM crest.service_photo_attempts a
 JOIN LATERAL (SELECT v.state,v.revision FROM crest.service_photo_revisions v WHERE
    (v.business_id,v.photo_id)=(a.business_id,a.id) ORDER BY v.revision DESC LIMIT 1) r ON true
 LEFT JOIN crest.service_photo_originals o ON (o.business_id,o.photo_id)=(a.business_id,a.id)
 WHERE (a.business_id,a.id,a.created_by)=(business,photo,actor)
  AND ((upload AND r.state='pending' AND o.photo_id IS NULL AND a.recovery_epoch=epoch)
    OR (NOT upload AND r.state='available' AND o.photo_id IS NOT NULL));
 IF result IS NULL OR (upload AND (result->>'seconds')::integer NOT BETWEEN 1 AND 600)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHOTO_UNAVAILABLE'; END IF;
 PERFORM crest_commands.authorize_catalog_read($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $access$;
REVOKE ALL ON FUNCTION crest_commands.service_photo_access180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.service_photo_access180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,boolean)
 TO crest_web,crest_custody_photo_dispatch;

-- Completion can warn about a pending upload even when that photo falls
-- beyond the first album page. A failed or expired attempt is never verified.
CREATE FUNCTION crest_commands.service_photo_attention180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, job uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $attention$
DECLARE result jsonb; observed timestamptz:=statement_timestamp();
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF job IS NOT NULL AND NOT EXISTS(SELECT FROM crest.jobs j WHERE (j.business_id,j.id,j.operator_actor_id)=(business,job,actor))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PHOTO_JOB_REQUIRED'; END IF;
 SELECT jsonb_build_object('schemaVersion',1,'businessId',business,'jobId',job,'observedAt',observed,
  'pending',count(*) FILTER(WHERE r.state='pending' AND a.reserved_at+interval '10 minutes'>observed),
  'expired',count(*) FILTER(WHERE r.state='pending' AND a.reserved_at+interval '10 minutes'<=observed),
  'failed',count(*) FILTER(WHERE r.state='failed'),'quarantined',count(*) FILTER(WHERE r.state='quarantined'))
 INTO result FROM crest.service_photo_revisions r
 JOIN crest.service_photo_attempts a ON (a.business_id,a.id)=(r.business_id,r.photo_id)
 WHERE (r.business_id,r.created_by)=(business,actor) AND (job IS NULL OR r.job_id=job)
  AND r.state IN ('pending','failed','quarantined')
  AND NOT EXISTS(SELECT FROM crest.service_photo_revisions later
    WHERE (later.business_id,later.photo_id)=(business,r.photo_id) AND later.revision>r.revision);
 PERFORM crest_commands.authorize_catalog_read($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $attention$;
REVOKE ALL ON FUNCTION crest_commands.service_photo_attention180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.service_photo_attention180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_web;
