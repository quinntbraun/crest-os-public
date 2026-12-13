-- All drafts below are local. Visit recipients are pinned by the booking.
-- The owner must deliberately choose a current CRM contact for a retry.
SET LOCAL ROLE crest_booking_owner;
CREATE FUNCTION crest_private.write_outreach180(j crest.jobs,c crest.customers,purpose_name text,appointment uuid,
  event_id uuid,leg uuid,request uuid,eta timestamptz,recipient_snapshot jsonb,reason_text text,review_link text,
  actor uuid,operation uuid)
RETURNS crest.outreach_drafts LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $write$
DECLARE
 profile crest.owner_preferences; saved crest.outreach_drafts; standard text; rendered text; hidden text;
 slot crest.appointments; source_copy text; zone text; ordinal integer;
BEGIN
 IF (j.business_id,j.customer_id) IS DISTINCT FROM (c.business_id,c.id) OR j.id IS NULL OR c.id IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='COMMUNICATION_OWNER_MISMATCH';END IF;
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('crest.profile/1:'||j.business_id::text,180));
 SELECT * INTO profile FROM crest.owner_preferences p WHERE p.business_id=j.business_id ORDER BY revision DESC LIMIT 1;
 SELECT coalesce(max(d.sequence),0)+1 INTO ordinal FROM crest.outreach_drafts d WHERE d.business_id=j.business_id AND d.job_id=j.id;
 IF c.outreach_opt_out THEN hidden:='opt_out';
 ELSIF c.archived_at IS NOT NULL THEN hidden:='archived';
 ELSIF recipient_snapshot IS NULL OR recipient_snapshot->>'kind'='no_contact'
    OR coalesce(length(recipient_snapshot->>'value'),0) NOT BETWEEN 1 AND 512 THEN hidden:='no_contact'; END IF;
 IF purpose_name='review' THEN
  standard:=coalesce(profile.preferences->>'reviewTemplate','Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}');
  rendered:=replace(standard,'{review_url}',review_link);
 ELSE
  SELECT * INTO STRICT slot FROM crest.appointments a WHERE (a.business_id,a.job_id,a.id)=(j.business_id,j.id,appointment);
  zone:=slot.timezone;
  IF purpose_name='appointment' THEN
   SELECT e.evidence->'confirmationDraft'->>'bodyText' INTO STRICT source_copy FROM crest.job_events e
      WHERE (e.business_id,e.job_id,e.id)=(j.business_id,j.id,event_id)
       AND e.evidence->'confirmationDraft'->>'appointmentId'=appointment::text;
   standard:=coalesce(profile.preferences->>'bookingTemplate','{appointment}');
   rendered:=replace(standard,'{appointment}',source_copy);
  ELSE
   IF NOT EXISTS(SELECT FROM crest.travel_legs l WHERE (l.business_id,l.id,l.job_context_id)=(j.business_id,leg,j.id)
      AND l.purpose=CASE purpose_name WHEN 'arrival' THEN 'mobile_work_site' WHEN 'pickup' THEN 'pickup' WHEN 'return' THEN 'return_to_customer' END)
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='COMMUNICATION_LEG_REQUIRED';END IF;
   standard:=CASE purpose_name
    WHEN 'pickup' THEN 'I''m on the way to collect your vehicle. {eta}'
    WHEN 'return' THEN 'I''m on the way to return your vehicle. {eta}'
    ELSE coalesce(profile.preferences->>'arrivalTemplate','I''m on the way for your detailing appointment. {eta}') END;
   source_copy:=CASE WHEN eta IS NULL THEN 'I''ll update you when I have an arrival estimate.'
    ELSE 'Estimated arrival around '||to_char(eta AT TIME ZONE zone,'Mon DD, YYYY HH12:MI AM')||' ('||zone||').' END;
   rendered:=replace(standard,'{eta}',source_copy);
  END IF;
 END IF;
 IF hidden IS NULL AND length(rendered)>30000 THEN hidden:='too_long'; END IF;
 IF reason_text IS NOT NULL AND hidden IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 INSERT INTO crest.outreach_drafts(business_id,job_id,customer_id,customer_version,sequence,purpose,trigger_kind,
  appointment_id,job_event_id,leg_id,request_id,profile_revision,template,recipient,message_body,suppression,eta_at,
  reason,operation_id,created_by)
 VALUES(j.business_id,j.id,c.id,c.version,ordinal,purpose_name,CASE WHEN reason_text IS NULL THEN 'automatic' ELSE 'owner' END,
  appointment,event_id,leg,request,profile.revision,standard,CASE WHEN hidden IS NULL THEN recipient_snapshot END,
  CASE WHEN hidden IS NULL THEN rendered END,hidden,eta,reason_text,operation,actor) RETURNING * INTO saved;
 RETURN saved;
END $write$;
REVOKE ALL ON FUNCTION crest_private.write_outreach180(crest.jobs,crest.customers,text,uuid,uuid,uuid,uuid,timestamptz,jsonb,text,text,uuid,uuid) FROM PUBLIC;

CREATE FUNCTION crest_private.on_outreach_source180()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $source$
DECLARE
 j crest.jobs; c crest.customers; a crest.appointments; target_job uuid; slot uuid; job_event uuid; leg uuid;
 kind text; eta timestamptz;
BEGIN
 IF NEW.business_id IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid
   OR NEW.operation_id IS DISTINCT FROM nullif(current_setting('crest.operation_id',true),'')::uuid
   OR NEW.created_by IS DISTINCT FROM nullif(current_setting('crest.actor_id',true),'')::uuid
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='COMMUNICATION_PARENT_REQUIRED';END IF;
 IF TG_TABLE_NAME='job_events' THEN
   target_job:=NEW.job_id;slot:=(NEW.evidence->'confirmationDraft'->>'appointmentId')::uuid;
   job_event:=NEW.id;kind:='appointment';
 ELSE
   target_job:=NEW.job_context_id; leg:=NEW.id; eta:=NEW.eta_at;
   kind:=CASE NEW.purpose WHEN 'mobile_work_site' THEN 'arrival' WHEN 'pickup' THEN 'pickup' ELSE 'return' END;
 END IF;
 SELECT * INTO STRICT j FROM crest.jobs x WHERE (x.business_id,x.id)=(NEW.business_id,target_job);
 SELECT * INTO STRICT c FROM crest.customers x WHERE (x.business_id,x.id)=(j.business_id,j.customer_id) FOR SHARE;
 SELECT * INTO STRICT a FROM crest.appointments x WHERE (x.business_id,x.job_id,x.id)=(j.business_id,j.id,coalesce(slot,j.current_appointment_id));
 PERFORM crest_private.write_outreach180(j,c,kind,a.id,job_event,leg,NULL,eta,a.contact_snapshot,NULL,NULL,NEW.created_by,NEW.operation_id);
 RETURN NULL;
END $source$;
REVOKE ALL ON FUNCTION crest_private.on_outreach_source180() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.on_outreach_source180() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER outreach_appointment180 AFTER INSERT ON crest.job_events FOR EACH ROW
 WHEN (jsonb_typeof(NEW.evidence->'confirmationDraft')='object') EXECUTE FUNCTION crest_private.on_outreach_source180();
CREATE TRIGGER outreach_departure180 AFTER INSERT ON crest.travel_legs FOR EACH ROW
 WHEN (NEW.job_context_id IS NOT NULL AND NEW.change_kind='depart' AND NEW.purpose IN ('mobile_work_site','pickup','return_to_customer'))
 EXECUTE FUNCTION crest_private.on_outreach_source180();
RESET ROLE;
SET LOCAL ROLE crest_booking_owner;

REVOKE EXECUTE ON FUNCTION crest_private.on_outreach_source180() FROM crest_schema_owner;
-- Recheck the effective appointment or current open travel leg at every
-- handoff. A sent message remains historical after a schedule or CRM change.
CREATE FUNCTION crest_private.outreach_current180(d crest.outreach_drafts,j crest.jobs)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $live$
 SELECT (j.business_id,j.id,j.customer_id)=(d.business_id,d.job_id,d.customer_id) AND
  CASE WHEN d.purpose='review' THEN j.state='completed'
    WHEN d.purpose='appointment' THEN j.state='scheduled' AND
     (SELECT a.id=d.appointment_id AND a.confirmation_state IN ('proposed','confirmed')
       FROM crest.appointments a WHERE (a.business_id,a.job_id)=(j.business_id,j.id) ORDER BY a.sequence DESC LIMIT 1)
    ELSE (SELECT l.state='open' FROM crest.travel_legs l WHERE (l.business_id,l.logical_id)=(d.business_id,d.leg_id)
          ORDER BY l.sequence DESC LIMIT 1) END
 AND NOT EXISTS(SELECT FROM crest.outreach_drafts later WHERE (later.business_id,later.job_id,later.purpose)=(d.business_id,d.job_id,d.purpose)
   AND later.sequence>d.sequence)
$live$;
REVOKE ALL ON FUNCTION crest_private.outreach_current180(crest.outreach_drafts,crest.jobs) FROM PUBLIC;
