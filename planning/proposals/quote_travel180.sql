-- Only the quote command principal locks the current family and draft. Lock
-- order matches save_quote_draft and apply_quote_review. No booking principal
-- gets write access to quote records. The line evidence is captured now since
-- later edits to a Draft replace the current line projection.
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_quote_owner;
RESET ROLE; SET LOCAL ROLE crest_quote_owner;
CREATE FUNCTION crest_private.travel_anchor180(tenant uuid, family uuid, quote uuid, version_no bigint,
 fingerprint text, line_key uuid, choice text, cents bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $anchor$
DECLARE destination text; label text; gross bigint;
BEGIN
 PERFORM 1 FROM crest.quote_families f WHERE (f.business_id,f.id,f.current_revision_id)=(tenant,family,quote) FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 SELECT r.customer_safe_snapshot->>'workLocation' INTO destination FROM crest.quote_revisions r WHERE
   (r.business_id,r.family_id,r.id,r.content_version,r.content_hash)=(tenant,family,quote,version_no,fingerprint)
    AND r.state='Draft' AND r.customer_safe_snapshot->>'schemaVersion' IN ('1','2') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
 IF line_key IS NOT NULL THEN
   SELECT i.customer_snapshot->>'description',i.gross_cents INTO label,gross FROM crest.quote_items i
    WHERE (i.business_id,i.revision_id,i.stable_line_key)=(tenant,quote,line_key) AND i.active
     AND (choice='explicit' AND i.job_wide AND cents=i.gross_cents
       OR choice='embedded' AND cents<=i.gross_cents);
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='subject'; END IF;
 END IF;
 RETURN jsonb_build_object('destination',destination,'label',label,'gross',gross::text);
END $anchor$;
REVOKE ALL ON FUNCTION crest_private.travel_anchor180(uuid,uuid,uuid,bigint,text,uuid,text,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.travel_anchor180(uuid,uuid,uuid,bigint,text,uuid,text,bigint) TO crest_booking_owner;
RESET ROLE; SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_quote_owner;
RESET ROLE; SET LOCAL ROLE crest_booking_owner;

CREATE FUNCTION crest_private.travel_view180(d crest.quote_travel_decisions)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET timezone='UTC' AS $view$
 SELECT to_jsonb(d)||jsonb_build_object('content_version',d.content_version::text,'line_gross_cents',d.line_gross_cents::text,
   'amount_cents',d.amount_cents::text)
$view$;
CREATE FUNCTION crest_private.apply_quote_travel180(tenant uuid, actor uuid, operation uuid, body jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $decision$
DECLARE key_name text; estimated boolean; prior integer; evidence jsonb; d crest.quote_travel_decisions;
BEGIN
 IF NOT crest_private.record_keys180(body,ARRAY['familyId','revisionId','contentVersion','contentHash','revision',
      'origin','source','departure','oneWayMinutes','roundTripMinutes','oneWayHundredths','roundTripHundredths',
      'longDriveChecked','treatment','lineKey','cents','reason'])
   OR NOT crest_private.record_id180(body->'familyId',false)
   OR NOT crest_private.record_id180(body->'revisionId',false)
   OR NOT crest_private.record_id180(body->'lineKey',true)
   OR NOT crest_private.record_text180(body->'reason',1000,false)
   OR jsonb_typeof(body->'contentVersion')<>'string' OR body->>'contentVersion'!~'^[1-9][0-9]{0,18}$'
   OR jsonb_typeof(body->'contentHash')<>'string' OR body->>'contentHash'!~'^[0-9a-f]{64}$'
   OR jsonb_typeof(body->'revision')<>'number' OR body->>'revision'!~'^(0|[1-9][0-9]{0,9})$'
   OR jsonb_typeof(body->'longDriveChecked')<>'boolean'
   OR jsonb_typeof(body->'cents')<>'string' OR body->>'cents'!~'^(0|[1-9][0-9]{0,18})$'
   OR jsonb_typeof(body->'treatment')<>'string' OR body->>'treatment' NOT IN ('included','waived','explicit','embedded')
   OR (body->>'treatment' IN ('included','waived'))<>(body->>'cents'='0')
   OR (body->>'lineKey' IS NULL)<>(body->>'cents'='0')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='TRAVEL_DECISION_REQUIRED'; END IF;
 FOREACH key_name IN ARRAY ARRAY['oneWayMinutes','roundTripMinutes','oneWayHundredths','roundTripHundredths'] LOOP
  IF body->key_name<>'null'::jsonb AND (jsonb_typeof(body->key_name)<>'number' OR body->>key_name!~'^(0|[1-9][0-9]{0,9})$')
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='TRAVEL_MEASURE_REQUIRED'; END IF;
 END LOOP;
 estimated:=num_nonnulls(body->>'oneWayMinutes',body->>'roundTripMinutes',body->>'oneWayHundredths',body->>'roundTripHundredths')>0;
 IF coalesce((body->>'oneWayMinutes')::integer>35,false)<>(body->>'longDriveChecked')::boolean
   OR (body->>'oneWayMinutes')::integer>(body->>'roundTripMinutes')::integer
   OR (body->>'oneWayHundredths')::integer>(body->>'roundTripHundredths')::integer
   OR NOT crest_private.record_text180(body->'origin',2000,NOT estimated)
   OR NOT crest_private.record_text180(body->'source',500,NOT estimated)
   OR NOT crest_private.record_text180(body->'departure',500,NOT estimated)
   OR NOT estimated AND num_nonnulls(body->>'origin',body->>'source',body->>'departure')<>0
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='TRAVEL_REVIEW_REQUIRED'; END IF;
 evidence:=crest_private.travel_anchor180(tenant,(body->>'familyId')::uuid,(body->>'revisionId')::uuid,
   (body->>'contentVersion')::bigint,body->>'contentHash',(body->>'lineKey')::uuid,
   body->>'treatment',(body->>'cents')::bigint);
 SELECT max(t.revision) INTO prior FROM crest.quote_travel_decisions t
   WHERE t.business_id=tenant AND t.revision_id=(body->>'revisionId')::uuid;
 IF coalesce(prior,0)<>(body->>'revision')::integer THEN RAISE EXCEPTION USING ERRCODE='P1801',MESSAGE='revision'; END IF;
 INSERT INTO crest.quote_travel_decisions(business_id,family_id,revision_id,revision,previous_revision,
   content_version,content_hash,destination,origin_text,estimate_source,departure_assumption,one_way_seconds,
   round_trip_seconds,one_way_hundredths,round_trip_hundredths,reviewed_long_drive,treatment,
   stable_line_key,line_description,line_gross_cents,amount_cents,reason,operation_id,created_by)
 VALUES(tenant,(body->>'familyId')::uuid,(body->>'revisionId')::uuid,coalesce(prior,0)+1,prior,
   (body->>'contentVersion')::bigint,body->>'contentHash',evidence->>'destination',body->>'origin',
   body->>'source',body->>'departure',(body->>'oneWayMinutes')::integer*60,(body->>'roundTripMinutes')::integer*60,
   (body->>'oneWayHundredths')::integer,(body->>'roundTripHundredths')::integer,(body->>'longDriveChecked')::boolean,
   body->>'treatment',(body->>'lineKey')::uuid,evidence->>'label',(evidence->>'gross')::bigint,(body->>'cents')::bigint,
   body->>'reason',operation,actor)
 RETURNING * INTO d;
 RETURN jsonb_build_object('action','decide','id',d.revision_id,'revision',d.revision,
   'snapshot',crest_private.travel_view180(d));
END $decision$;
REVOKE ALL ON FUNCTION crest_private.travel_view180(crest.quote_travel_decisions),
 crest_private.apply_quote_travel180(uuid,uuid,uuid,jsonb) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_quote_travel180(credential bytea, session_id uuid, actor uuid, issuer text,
 subject uuid, provider_session uuid, valid_until timestamptz, business uuid, target uuid, requested integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE answer jsonb;
BEGIN
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 IF target IS NULL OR requested<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='TRAVEL_TARGET_REQUIRED'; END IF;
 SELECT crest_private.travel_view180(d) INTO answer FROM crest.quote_travel_decisions d
 WHERE d.business_id=business AND d.revision_id=target AND (requested IS NULL OR d.revision=requested)
 ORDER BY d.revision DESC LIMIT 1;
 PERFORM crest_private.field_owner180($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('businessId',business,'revisionId',target,'decision',answer);
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_quote_travel180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_quote_travel180(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer) TO crest_web;
