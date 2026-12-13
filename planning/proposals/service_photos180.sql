-- Check the proposed parent against the actual accepted encounter and the
-- immutable job-vehicle row. Never infer a vehicle or use a current owner
-- relationship to relabel historical work.
CREATE FUNCTION crest_private.photo_subject180(business uuid, actor uuid, subject jsonb)
RETURNS uuid LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $links$
DECLARE
 lead uuid:=(subject->>'leadId')::uuid;
 family uuid:=(subject->>'familyId')::uuid;
 job uuid:=(subject->>'jobId')::uuid;
 vehicle uuid:=(subject->>'jobVehicleId')::uuid;
 customer uuid; result uuid; offer crest.quote_families;
BEGIN
 IF NOT crest_private.record_keys180(subject,ARRAY['leadId','familyId','jobId','jobVehicleId','jobWide'])
   OR NOT crest_private.record_id180(subject->'leadId',true) OR NOT crest_private.record_id180(subject->'familyId',true)
   OR NOT crest_private.record_id180(subject->'jobId',true) OR NOT crest_private.record_id180(subject->'jobVehicleId',true)
   OR num_nonnulls(lead,family,job)=0 OR (job IS NULL AND vehicle IS NOT NULL)
   OR subject->'jobWide' IS DISTINCT FROM to_jsonb(job IS NOT NULL AND vehicle IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_SUBJECT_REQUIRED'; END IF;
 IF job IS NOT NULL THEN
  SELECT j.customer_id INTO customer FROM crest.jobs j
    WHERE (j.business_id,j.id,j.operator_actor_id)=(business,job,actor);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
  IF vehicle IS NOT NULL THEN
   SELECT v.vehicle_id INTO result FROM crest.job_vehicles v
     WHERE (v.business_id,v.job_id,v.id)=(business,job,vehicle);
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
  END IF;
 END IF;
 IF family IS NOT NULL THEN
  SELECT * INTO offer FROM crest.quote_families q WHERE (q.business_id,q.id)=(business,family);
  IF NOT FOUND OR (job IS NOT NULL AND NOT EXISTS(SELECT FROM crest.job_encounters e
         WHERE (e.business_id,e.job_id,e.family_id,e.customer_id)=(business,job,family,customer)))
    OR (lead IS NOT NULL AND offer.lead_id IS DISTINCT FROM lead)
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 END IF;
 IF lead IS NOT NULL AND NOT EXISTS(SELECT FROM crest.leads l WHERE (l.business_id,l.id)=(business,lead)
    AND (job IS NULL OR l.customer_id=customer))
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 RETURN result;
END $links$;
REVOKE ALL ON FUNCTION crest_private.photo_subject180(uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_private.apply_service_photo180(
 business uuid, actor uuid, epoch uuid, operation uuid, body jsonb, worker boolean
) RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $photo$
DECLARE
 task text:=body->>'action'; photo uuid:=(body->>'photoId')::uuid;
 expected_revision integer:=(body->>'revision')::integer;
 details jsonb:=body->'detail'; note text:=body->>'reason'; subject jsonb:=details->'subject';
 attempt crest.service_photo_attempts; old_version crest.service_photo_revisions;
 next_version crest.service_photo_revisions; original crest.service_photo_originals;
 metadata jsonb:=details->'metadata'; event_time timestamptz:=clock_timestamp();
BEGIN
 IF NOT crest_private.record_keys180(body,ARRAY['action','photoId','revision','detail','reason'])
   OR task IS NULL OR task NOT IN ('reserve','publish','fail','quarantine','edit','archive','restore','access')
   OR worker IS DISTINCT FROM (task IN ('publish','fail','quarantine'))
   OR NOT crest_private.record_id180(body->'photoId',false)
   OR jsonb_typeof(details)<>'object' OR jsonb_typeof(body->'revision')<>'number'
   OR expected_revision<0 OR (task='reserve')<>(expected_revision=0)
   OR NOT crest_private.record_text180(body->'reason',600,true)
   OR (task IN ('reserve','publish','access'))<>(note IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_ACTION_REQUIRED'; END IF;
 SELECT * INTO attempt FROM crest.service_photo_attempts a
   WHERE (a.business_id,a.id,a.created_by)=(business,photo,actor);
 IF task='reserve' THEN
  IF attempt.id IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
  IF NOT crest_private.record_keys180(details,ARRAY['subject','category','caption','contentType','byteSize','sha256','capturedAt'])
    OR NOT crest_private.record_text180(details->'caption',500,true)
    OR jsonb_typeof(details->'byteSize')<>'number' OR (details->>'byteSize')!~'^[1-9][0-9]{0,7}$'
    OR details->'capturedAt'<>'null'::jsonb AND (details->>'capturedAt')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_RESERVATION_REQUIRED'; END IF;
  INSERT INTO crest.service_photo_attempts(business_id,id,declared_type,byte_size,expected_sha256,captured_at,
    reserved_at,recovery_epoch,operation_id,created_by)
  VALUES(business,photo,details->>'contentType',(details->>'byteSize')::integer,details->>'sha256',
    (details->>'capturedAt')::timestamptz,event_time,epoch,operation,actor)
  ON CONFLICT(id) DO NOTHING RETURNING * INTO attempt;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
  next_version.state:='pending';
 ELSE
  SELECT * INTO old_version FROM crest.service_photo_revisions r
    WHERE (r.business_id,r.photo_id)=(business,photo) ORDER BY r.revision DESC LIMIT 1;
  IF attempt.id IS NULL OR old_version.revision IS DISTINCT FROM expected_revision
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
  SELECT * INTO original FROM crest.service_photo_originals o WHERE (o.business_id,o.photo_id)=(business,photo);
  next_version:=old_version;
  IF worker THEN
   IF old_version.state<>'pending' OR original.photo_id IS NOT NULL OR attempt.recovery_epoch IS DISTINCT FROM epoch
     OR operation IS DISTINCT FROM attempt.dispatch_id OR details->>'dispatchId' IS DISTINCT FROM attempt.dispatch_id::text
     OR event_time<attempt.reserved_at OR event_time>=attempt.reserved_at+interval '10 minutes'
   THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='expired'; END IF;
   IF task='publish' THEN
    IF NOT crest_private.record_keys180(details,ARRAY['dispatchId','metadata'])
     OR NOT crest_private.record_keys180(metadata,ARRAY['detected_type','byte_size','sha256','validation_version',
        'width','height','display_width','display_height','bit_depth','preview_sha256','preview_byte_size','preview_width','preview_height'])
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_METADATA_REQUIRED'; END IF;
    original:=jsonb_populate_record(NULL::crest.service_photo_originals,metadata);
    IF to_jsonb(original)-ARRAY['business_id','photo_id','verified_at','created_by','operation_id'] IS DISTINCT FROM metadata
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_METADATA_REQUIRED'; END IF;
    original.business_id:=business; original.photo_id:=photo; original.verified_at:=event_time;
    original.operation_id:=operation; original.created_by:=actor;
    INSERT INTO crest.service_photo_originals SELECT original.*;
    next_version.state:='available';
   ELSE
    IF NOT crest_private.record_keys180(details,ARRAY['dispatchId'])
      OR note IS DISTINCT FROM (CASE WHEN task='fail' THEN 'upload_mismatch' ELSE 'unsafe_content' END)
    THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PHOTO_FAILURE_REQUIRED'; END IF;
    next_version.state:=CASE WHEN task='fail' THEN 'failed' ELSE 'quarantined' END;
   END IF;
  ELSIF task='access' THEN
   IF old_version.state<>'available' OR original.photo_id IS NULL OR NOT crest_private.record_keys180(details,ARRAY['sha256','byteSize'])
    OR details->>'sha256' IS DISTINCT FROM original.sha256 OR details->'byteSize' IS DISTINCT FROM to_jsonb(original.byte_size)
   THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
   RETURN jsonb_build_object('photoId',photo,'revision',old_version.revision,'action',task,'original',details);
  ELSIF task='edit' THEN
   IF old_version.state<>'available' OR NOT crest_private.record_keys180(details,ARRAY['category','caption','subject'])
     OR NOT crest_private.record_text180(details->'caption',500,true)
     OR old_version.lead_id IS NOT NULL AND subject->>'leadId' IS DISTINCT FROM old_version.lead_id::text
     OR old_version.family_id IS NOT NULL AND subject->>'familyId' IS DISTINCT FROM old_version.family_id::text
   THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
  ELSE
   IF details<>'{}'::jsonb OR (old_version.state='archived')<>(task='restore')
      OR task='restore' AND original.photo_id IS NULL
   THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
   next_version.state:=CASE WHEN task='restore' THEN 'available' ELSE 'archived' END;
  END IF;
 END IF;
 IF task IN ('reserve','edit') THEN
  next_version.vehicle_id:=crest_private.photo_subject180(business,actor,subject);
  next_version.job_id:=(subject->>'jobId')::uuid;
  next_version.job_vehicle_id:=(subject->>'jobVehicleId')::uuid;
  next_version.job_wide:=(subject->>'jobWide')::boolean;
  next_version.lead_id:=(subject->>'leadId')::uuid; next_version.family_id:=(subject->>'familyId')::uuid;
  next_version.caption:=details->>'caption'; next_version.category:=details->>'category';
 END IF;
 next_version.id:=gen_random_uuid(); next_version.business_id:=business; next_version.photo_id:=photo;
 next_version.revision:=expected_revision+1; next_version.previous_revision:=nullif(expected_revision,0);
 next_version.reason:=note; next_version.recorded_at:=event_time; next_version.action:=task;
 next_version.created_by:=actor; next_version.operation_id:=operation;
 INSERT INTO crest.service_photo_revisions SELECT next_version.*;
 RETURN jsonb_build_object('photoId',photo,'revision',next_version.revision,'action',task,
   'version',to_jsonb(next_version),'reservation',CASE WHEN task='reserve' THEN to_jsonb(attempt) END,
   'original',CASE WHEN task='publish' THEN to_jsonb(original) END);
END $photo$;
REVOKE ALL ON FUNCTION crest_private.apply_service_photo180(uuid,uuid,uuid,uuid,jsonb,boolean) FROM PUBLIC;

-- Only the existing restricted photo worker can attest to a successful decode.
CREATE FUNCTION crest_commands.attest_service_photo180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, epoch uuid, operation uuid, body jsonb)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $publish$
 SELECT crest_private.change_field_record180($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'photo_worker',$11)
$publish$;
REVOKE ALL ON FUNCTION crest_commands.attest_service_photo180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.attest_service_photo180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)
 TO crest_custody_photo_dispatch;
