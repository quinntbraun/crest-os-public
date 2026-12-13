-- A page contains either job/customer drafts, an event trail, or observed
-- reviews. Event history is independent of the job's current appointment.
CREATE FUNCTION crest_private.outreach_context180(j crest.jobs,c crest.customers)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
DECLARE
 p crest.owner_preferences; r crest.review_requests; m crest.messages; o crest.review_observations;
 head jsonb; result jsonb; duplicate boolean; count_open integer; blocked boolean; enabled boolean;
BEGIN
 IF (j.business_id,j.customer_id) IS DISTINCT FROM (c.business_id,c.id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OUTREACH_DENIED';END IF;
 SELECT * INTO p FROM crest.owner_preferences x WHERE x.business_id=j.business_id ORDER BY x.revision DESC LIMIT 1;
 SELECT * INTO r FROM crest.review_requests x WHERE (x.business_id,x.job_id,x.is_primary)=(j.business_id,j.id,true);
 blocked:=c.outreach_opt_out OR c.archived_at IS NOT NULL;
 IF FOUND THEN
  SELECT * INTO o FROM crest.review_observations x WHERE (x.business_id,x.job_id)=(j.business_id,j.id) ORDER BY x.revision DESC LIMIT 1;
  SELECT * INTO m FROM crest.messages x WHERE (x.business_id,x.job_id,x.id)=(j.business_id,j.id,r.message_id);
  head:=crest_private.review_message_head(j.business_id,j.id);
  SELECT coalesce(max(x.sequence),0) INTO count_open FROM crest.outreach_events x
   WHERE x.business_id=j.business_id AND x.draft_id IS NULL AND x.primary_message_id=m.id;
  SELECT t.active INTO enabled FROM crest.message_templates t WHERE t.business_id=j.business_id AND t.purpose='review_request' ORDER BY t.sequence DESC LIMIT 1;
  duplicate:=EXISTS(SELECT FROM crest.outreach_drafts d WHERE (d.business_id,d.request_id)=(j.business_id,r.id));
  result:=jsonb_build_object('requestId',r.id,'state',r.state,'reason',r.reason,
   'enabled',coalesce(enabled,true),'url',p.preferences->'reviewUrl',
   'duplicate',duplicate OR m.id IS NOT NULL OR r.duplicate_count>0 OR
    jsonb_array_length(crest_private.completion_review_details(j.business_id,j.id,
       jsonb_build_object('skipReason','Check encounter','expectedDuplicateRequestIds','[]'::jsonb),r.operation_id)->'duplicateIds')>0,
   'original',CASE WHEN m.id IS NULL THEN NULL ELSE jsonb_build_object(
     'messageId',m.id,'eventId',head->'eventId','kind',head->'kind','recipient',m.recipient_snapshot,'body',m.body_snapshot,
     'opens',count_open,'eligible',NOT blocked AND r.customer_version=c.version AND NOT duplicate AND head->>'kind' IN ('prepared','opened')) END,
   'observation',CASE WHEN o.id IS NULL THEN NULL ELSE jsonb_build_object(
     'id',o.id,'revision',o.revision,'received',o.received,'rating',o.rating,'reason',o.reason,'recordedAt',o.recorded_at) END);
 END IF;
 RETURN jsonb_build_object('jobId',j.id,'customerId',c.id,'customerVersion',c.version::text,
   'customerName',c.display_name,'timezone',(SELECT a.timezone FROM crest.appointments a WHERE (a.business_id,a.id)=(j.business_id,j.current_appointment_id)),
   'phone',CASE WHEN c.phone_normalized IS NOT NULL THEN c.phone_raw END,
   'email',CASE WHEN c.email_normalized IS NOT NULL THEN c.email_raw END,'preference',c.contact_preference,
   'blocked',blocked,'profileRevision',coalesce(p.revision,0),'review',result,
   'latest',coalesce((SELECT max(x.sequence) FROM crest.outreach_drafts x WHERE (x.business_id,x.job_id)=(j.business_id,j.id)),0));
END $context$;
REVOKE ALL ON FUNCTION crest_private.outreach_context180(crest.jobs,crest.customers) FROM PUBLIC;

CREATE FUNCTION crest_private.outreach_draft_view180(d crest.outreach_drafts)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $item$
DECLARE
 j crest.jobs; c crest.customers; e crest.outreach_events; active boolean;
BEGIN
 SELECT * INTO STRICT j FROM crest.jobs x WHERE (x.business_id,x.id,x.customer_id)=(d.business_id,d.job_id,d.customer_id);
 SELECT * INTO STRICT c FROM crest.customers x WHERE (x.business_id,x.id)=(d.business_id,d.customer_id);
 SELECT * INTO e FROM crest.outreach_events x WHERE x.business_id=d.business_id AND x.draft_id=d.id AND x.primary_message_id IS NULL ORDER BY sequence DESC LIMIT 1;
 active:=coalesce(crest_private.outreach_current180(d,j),false);
 RETURN jsonb_build_object('id',d.id,'jobId',d.job_id,'customerId',d.customer_id,'sequence',d.sequence,
  'purpose',d.purpose,'trigger',d.trigger_kind,'recipient',d.recipient,'body',d.message_body,'suppression',d.suppression,
  'etaAt',d.eta_at,'profileRevision',coalesce(d.profile_revision,0),'reason',d.reason,'recordedAt',d.recorded_at,
  'action',coalesce(e.action,CASE WHEN d.suppression IS NULL THEN 'prepared' ELSE 'suppressed' END),
  'revision',coalesce(e.sequence,0),'active',active,'eligible',active AND d.customer_version=c.version
     AND NOT c.outreach_opt_out AND c.archived_at IS NULL AND d.suppression IS NULL
     AND coalesce(e.action,'prepared') NOT IN ('owner_confirmed_sent','failed','skipped')
     AND (d.eta_at IS NULL OR d.eta_at>clock_timestamp()));
END $item$;
REVOKE ALL ON FUNCTION crest_private.outreach_draft_view180(crest.outreach_drafts) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_outreach180(credential bytea,session_id uuid,actor uuid,issuer text,
 subject uuid,provider_session uuid,valid_until timestamptz,business uuid,scope text,target uuid,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $read$
DECLARE j crest.jobs; c crest.customers; job_scope jsonb; items jsonb; more boolean; before_version integer;
 pivot crest.outreach_drafts;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF scope IS NULL OR scope NOT IN ('job','customer','events','launches','observations') OR target IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OUTREACH_INPUT_REQUIRED';END IF;
 IF scope IN ('job','observations') THEN
  SELECT * INTO j FROM crest.jobs x WHERE (x.business_id,x.id)=(business,target);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OUTREACH_DENIED';END IF;
 END IF;
 IF scope IN ('job','customer') THEN
  SELECT * INTO c FROM crest.customers x WHERE (x.business_id,x.id)=(business,coalesce(j.customer_id,target));
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OUTREACH_DENIED'; END IF;
  IF scope='job' THEN job_scope:=crest_private.outreach_context180(j,c); END IF;
  IF after_id IS NOT NULL THEN
   SELECT * INTO STRICT pivot FROM crest.outreach_drafts d WHERE (d.business_id,d.customer_id,d.id)=(business,c.id,after_id)
    AND (scope='customer' OR d.job_id=j.id);
  END IF;
  IF scope='job' THEN
   WITH page AS MATERIALIZED (SELECT d FROM crest.outreach_drafts d
     WHERE (d.business_id,d.job_id)=(business,target) AND (after_id IS NULL OR d.sequence<pivot.sequence)
     ORDER BY d.sequence DESC LIMIT 7)
   SELECT jsonb_agg(crest_private.outreach_draft_view180(d) ORDER BY (d).sequence DESC) INTO items FROM page;
  ELSE
   WITH page AS MATERIALIZED (SELECT d FROM crest.outreach_drafts d
     WHERE (d.business_id,d.customer_id)=(business,target)
       AND (after_id IS NULL OR (d.recorded_at,d.id)<(pivot.recorded_at,pivot.id))
     ORDER BY d.recorded_at DESC,d.id DESC LIMIT 7)
   SELECT jsonb_agg(crest_private.outreach_draft_view180(d) ORDER BY (d).recorded_at DESC,(d).id DESC) INTO items FROM page;
  END IF;
 ELSIF scope='observations' THEN
  IF after_id IS NOT NULL THEN SELECT o.revision INTO STRICT before_version FROM crest.review_observations o
   WHERE (o.business_id,o.job_id,o.id)=(business,target,after_id); END IF;
  WITH page AS (SELECT o.* FROM crest.review_observations o WHERE (o.business_id,o.job_id)=(business,target)
    AND (before_version IS NULL OR o.revision<before_version) ORDER BY o.revision DESC LIMIT 7)
  SELECT jsonb_agg(jsonb_build_object('id',o.id,'revision',o.revision,'received',o.received,'rating',o.rating,'reason',o.reason,'recordedAt',o.recorded_at)
    ORDER BY o.revision DESC) INTO items FROM page o;
 ELSE
  IF scope='events' AND NOT EXISTS(SELECT FROM crest.outreach_drafts d WHERE (d.business_id,d.id)=(business,target))
   OR scope='launches' AND NOT EXISTS(SELECT FROM crest.messages m WHERE (m.business_id,m.id)=(business,target))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OUTREACH_DENIED'; END IF;
  IF after_id IS NOT NULL THEN SELECT x.sequence INTO STRICT before_version FROM crest.outreach_events x
   WHERE (x.business_id,x.id)=(business,after_id) AND (CASE WHEN scope='events' THEN x.draft_id ELSE x.primary_message_id END)=target; END IF;
  WITH page AS (SELECT e.* FROM crest.outreach_events e WHERE e.business_id=business
    AND e.draft_id IS NOT DISTINCT FROM CASE WHEN scope='events' THEN target END
    AND e.primary_message_id IS NOT DISTINCT FROM CASE WHEN scope='launches' THEN target END
    AND (before_version IS NULL OR e.sequence<before_version) ORDER BY e.sequence DESC LIMIT 7)
  SELECT jsonb_agg(jsonb_build_object('id',e.id,'revision',e.sequence,'action',e.action,'reason',e.reason,'recordedAt',e.recorded_at)
    ORDER BY e.sequence DESC) INTO items FROM page e;
 END IF;
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 items:=coalesce(items,'[]'::jsonb); more:=jsonb_array_length(items)>6;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'scope',scope,'target',target,'context',job_scope,
  'items',CASE WHEN more THEN items-6 ELSE items END,'more',more);
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_outreach180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_outreach180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid,uuid) TO crest_web;
