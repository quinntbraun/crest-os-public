-- The caller has locked mutation authority and pinned the actor/operation.
-- Only the CRM record supplies a replacement recipient. No caller-provided
-- arbitrary address, rendered text or "delivered" flag is accepted.
CREATE FUNCTION crest_private.prepare_outreach180(j crest.jobs,c crest.customers,actor uuid,operation uuid,body jsonb)
RETURNS crest.outreach_drafts LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $prepare$
DECLARE
 prior crest.outreach_drafts; request crest.review_requests; target uuid:=(body->>'sourceId')::uuid;
 selected text:=body->>'channel'; recipient text; review_link text:=body->>'reviewUrl'; kind text:=body->>'purpose';
 duplicate boolean; eta timestamptz; latest integer; version_number integer;
BEGIN
 IF NOT crest_private.record_keys180(body,ARRAY['jobId','sourceId','customerVersion','revision','action','reason',
     'channel','purpose','duplicate','reviewUrl','profileRevision','etaAt','contactReviewed'])
  OR NOT crest_private.record_text180(body->'reason',1000,false)
  OR selected IS NULL OR selected NOT IN ('phone','email')
  OR kind IS NULL OR kind NOT IN ('appointment','arrival','pickup','return','review')
  OR jsonb_typeof(body->'duplicate') IS DISTINCT FROM 'boolean'
  OR jsonb_typeof(body->'profileRevision') IS DISTINCT FROM 'number'
  OR body->'contactReviewed' IS DISTINCT FROM 'true'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_PREPARATION_INVALID';END IF;
 IF c.outreach_opt_out OR c.archived_at IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('crest.profile/1:'||j.business_id::text,180));
 SELECT coalesce(max(d.sequence),0) INTO latest FROM crest.outreach_drafts d WHERE (d.business_id,d.job_id)=(j.business_id,j.id);
 SELECT coalesce(max(p.revision),0) INTO version_number FROM crest.owner_preferences p WHERE p.business_id=j.business_id;
 IF body->'revision' IS DISTINCT FROM to_jsonb(latest) OR body->'profileRevision' IS DISTINCT FROM to_jsonb(version_number)
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
 recipient:=CASE selected WHEN 'phone' THEN c.phone_raw ELSE c.email_raw END;
 IF recipient IS NULL OR selected='phone' AND c.phone_normalized IS NULL OR selected='email' AND c.email_normalized IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject';END IF;
 IF kind='review' THEN
  SELECT * INTO request FROM crest.review_requests r WHERE (r.business_id,r.id,r.job_id,r.customer_id,r.is_primary)=(j.business_id,target,j.id,c.id,true);
  IF NOT FOUND OR j.state<>'completed' OR body->'etaAt'<>'null'::jsonb
    OR NOT crest_private.record_text180(body->'reviewUrl',2048,false)
    OR review_link!~'^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?([/?#][^[:space:]\\]*)?$'
    OR (SELECT NOT t.active FROM crest.message_templates t WHERE t.business_id=j.business_id AND t.purpose='review_request' ORDER BY t.sequence DESC LIMIT 1)
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject';END IF;
  duplicate:=request.message_id IS NOT NULL OR request.duplicate_count>0
    OR EXISTS(SELECT FROM crest.outreach_drafts d WHERE (d.business_id,d.request_id)=(j.business_id,request.id));
  IF NOT duplicate THEN
   -- A linked visit may have gained a request after this job was completed.
   duplicate:=jsonb_array_length(crest_private.completion_review_details(j.business_id,j.id,
     jsonb_build_object('skipReason','Check encounter','expectedDuplicateRequestIds','[]'::jsonb),operation)->'duplicateIds')>0;
  END IF;
  IF body->'duplicate' IS DISTINCT FROM to_jsonb(duplicate) THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
 ELSE
  SELECT * INTO prior FROM crest.outreach_drafts d WHERE (d.business_id,d.job_id,d.id,d.purpose)=(j.business_id,j.id,target,kind);
  IF NOT FOUND OR NOT coalesce(crest_private.outreach_current180(prior,j),false) OR body->'reviewUrl'<>'null'::jsonb
    OR body->'duplicate' IS DISTINCT FROM to_jsonb(prior.message_body IS NOT NULL)
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject';END IF;
  IF body->'etaAt'<>'null'::jsonb THEN
   IF prior.leg_id IS NULL OR NOT crest_private.record_text180(body->'etaAt',32,false)
     OR body->>'etaAt'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,6})?Z$'
   THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_ETA_REQUIRED'; END IF;
   eta:=(body->>'etaAt')::timestamptz;
   IF eta<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='expired';END IF;
  END IF;
 END IF;
 RETURN crest_private.write_outreach180(j,c,kind,prior.appointment_id,prior.job_event_id,prior.leg_id,request.id,
   eta,jsonb_build_object('kind',selected,'value',recipient),body->>'reason',review_link,actor,operation);
END $prepare$;
REVOKE ALL ON FUNCTION crest_private.prepare_outreach180(crest.jobs,crest.customers,uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_private.apply_outreach180(business uuid,actor uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $apply$
DECLARE
 j crest.jobs; c crest.customers; d crest.outreach_drafts; primary_draft crest.messages; prior crest.outreach_events;
 event_row crest.outreach_events; observation crest.review_observations; current_primary jsonb;
 requested text:=body->>'action'; target uuid; latest integer; result_snapshot jsonb;
BEGIN
 IF NOT crest_private.record_id180(body->'jobId',false) OR NOT crest_private.record_id180(body->'sourceId',false)
   OR NOT crest_private.record_text180(body->'customerVersion',19,false) OR NOT crest_private.record_text180(body->'action',32,false)
   OR jsonb_typeof(body->'revision') IS DISTINCT FROM 'number' OR body->>'revision'!~'^(0|[1-9][0-9]{0,8})$'
   OR NOT crest_private.record_text180(body->'reason',1000,true)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_ACTION_INVALID'; END IF;
 target:=(body->>'sourceId')::uuid;
 SELECT * INTO j FROM crest.jobs x WHERE (x.business_id,x.id)=(business,(body->>'jobId')::uuid) FOR SHARE;
 SELECT * INTO c FROM crest.customers x WHERE (x.business_id,x.id)=(business,j.customer_id) FOR SHARE;
 IF j.id IS NULL OR c.id IS NULL OR c.version::text IS DISTINCT FROM body->>'customerVersion'
 THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 CASE
 WHEN requested='prepare' THEN
  d:=crest_private.prepare_outreach180(j,c,actor,operation,body);
  latest:=d.sequence;result_snapshot:=jsonb_build_object('draftId',d.id,'channel',body->'channel',
   'profileRevision',d.profile_revision,'duplicateReviewed',body->'duplicate','contactReviewed',true);
 WHEN requested='observe' THEN
  IF NOT crest_private.record_keys180(body,ARRAY['jobId','sourceId','customerVersion','revision','action','reason','received','rating'])
    OR jsonb_typeof(body->'received') IS DISTINCT FROM 'boolean' OR body->'reason'='null'::jsonb
    OR (body->'rating'<>'null'::jsonb AND (jsonb_typeof(body->'rating')<>'number' OR body->>'rating'!~'^[1-5]$' OR body->'received'<>'true'::jsonb))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='REVIEW_OBSERVATION_INVALID';END IF;
  IF j.state<>'completed' OR NOT EXISTS(SELECT FROM crest.review_requests r WHERE (r.business_id,r.job_id,r.id,r.customer_id,r.is_primary)=(business,j.id,target,c.id,true))
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject';END IF;
  SELECT coalesce(max(o.revision),0) INTO latest FROM crest.review_observations o WHERE o.business_id=business AND o.job_id=j.id;
  IF body->'revision' IS DISTINCT FROM to_jsonb(latest) OR latest=0 AND body->'received'<>'true'::jsonb
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
  INSERT INTO crest.review_observations(business_id,job_id,request_id,revision,received,rating,reason,operation_id,created_by)
   VALUES(business,j.id,target,latest+1,(body->>'received')::boolean,(body->>'rating')::smallint,body->>'reason',operation,actor)
   RETURNING * INTO observation;
  latest:=observation.revision;result_snapshot:=to_jsonb(observation);
 ELSE
  IF NOT crest_private.record_keys180(body,ARRAY['jobId','sourceId','customerVersion','revision','action','reason','primaryEventId','contactReviewed'])
    OR requested NOT IN ('launch','opened','owner_confirmed_sent','failed','skipped')
    OR NOT crest_private.record_id180(body->'primaryEventId',true)
    OR requested IN ('failed','skipped') AND body->'reason'='null'::jsonb
    OR body->'contactReviewed' IS DISTINCT FROM to_jsonb(requested='launch')
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_EVENT_INVALID';END IF;
  IF requested='launch' AND (c.outreach_opt_out OR c.archived_at IS NOT NULL)
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
  IF body->'primaryEventId'<>'null'::jsonb THEN
    IF requested<>'launch' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PRIMARY_OUTCOME_REQUIRED'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('crest.review-message/1:'||business::text||':'||target::text,0));
    SELECT * INTO primary_draft FROM crest.messages m WHERE (m.business_id,m.id,m.job_id,m.customer_id)=(business,target,j.id,c.id);
    current_primary:=crest_private.review_message_head(business,j.id);
    IF primary_draft.id IS NULL OR current_primary->>'messageId' IS DISTINCT FROM target::text
      OR current_primary->'eventId' IS DISTINCT FROM body->'primaryEventId'
      OR current_primary->>'kind' NOT IN ('prepared','opened')
      OR NOT EXISTS(SELECT FROM crest.review_requests r WHERE (r.business_id,r.message_id,r.customer_version)=(business,target,c.version))
      OR EXISTS(SELECT FROM crest.outreach_drafts x WHERE (x.business_id,x.request_id)=(business,primary_draft.request_id))
    THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
    SELECT * INTO prior FROM crest.outreach_events x WHERE x.business_id=business AND x.draft_id IS NULL AND x.primary_message_id=target ORDER BY x.sequence DESC LIMIT 1;
  ELSE
    SELECT * INTO d FROM crest.outreach_drafts x WHERE (x.business_id,x.id,x.job_id,x.customer_id)=(business,target,j.id,c.id);
    IF d.id IS NULL OR d.suppression IS NOT NULL OR requested='launch' AND
       (d.customer_version<>c.version OR NOT coalesce(crest_private.outreach_current180(d,j),false) OR d.eta_at<=clock_timestamp())
    THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
    SELECT * INTO prior FROM crest.outreach_events x WHERE x.business_id=business AND x.draft_id=target AND x.primary_message_id IS NULL ORDER BY x.sequence DESC LIMIT 1;
  END IF;
  IF body->'revision' IS DISTINCT FROM to_jsonb(coalesce(prior.sequence,0)) OR prior.action='owner_confirmed_sent'
   OR requested='launch' AND prior.action IN ('failed','skipped')
  THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision';END IF;
  INSERT INTO crest.outreach_events(business_id,job_id,draft_id,primary_message_id,sequence,action,reason,operation_id,created_by)
   VALUES(business,j.id,d.id,primary_draft.id,coalesce(prior.sequence,0)+1,requested,body->>'reason',operation,actor)
   RETURNING * INTO event_row;
  latest:=event_row.sequence;result_snapshot:=to_jsonb(event_row)||jsonb_build_object('contactReviewed',body->'contactReviewed','primaryEventId',body->'primaryEventId');
 END CASE;
 RETURN jsonb_build_object('action',requested,'id',target,'revision',latest,'jobId',j.id,'snapshot',result_snapshot);
END $apply$;
REVOKE ALL ON FUNCTION crest_private.apply_outreach180(uuid,uuid,uuid,jsonb) FROM PUBLIC;
