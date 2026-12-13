-- Search only the signed-in owner's business. Lists omit evidence and bank
-- details. A single selected record carries its complete original snapshot.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.legacy_capacity183(d crest.legacy_settlements,selected date)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE
 result jsonb:='[]';piece record;available nummultirange;remaining numeric;capacity numeric;debt bigint;paid numeric;
BEGIN
 FOR piece IN
   SELECT x.idx::integer AS part,x.p->>'status' AS state FROM jsonb_array_elements(
    CASE WHEN d.kind='register' THEN d.request#>'{input,detail,parts}' ELSE '[]'::jsonb END) WITH ORDINALITY x(p,idx)
   UNION ALL SELECT d.part,'settled' WHERE d.kind<>'register'
 LOOP
   available:=CASE WHEN piece.state<>'settled' THEN '{}'::nummultirange
       WHEN d.kind='register' THEN crest_private.legacy_open183(d.business_id,d.root_id,piece.part,'infinity')
       ELSE crest_private.legacy_remaining183(d,'infinity') END;
   SELECT coalesce(sum(upper(r)-lower(r)),0) INTO remaining FROM unnest(available) r;
   SELECT upper(r)-lower(r) INTO capacity FROM unnest(available) r ORDER BY lower(r) LIMIT 1;
   IF d.kind='charge_failure' THEN
     debt:=crest_private.legacy_debt183(d.business_id,d.id,selected,'infinity',false);
     paid:=greatest(0,remaining-crest_private.legacy_debt183(d.business_id,d.id,selected,'infinity',true));
   END IF;
   result:=result||jsonb_build_array(jsonb_build_object('part',piece.part::text,'remainingCents',remaining::text,
     'nextCents',coalesce(capacity,0)::text,'collectableCents',debt::text,'alreadyPaidCents',paid::text));
 END LOOP;
 RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.legacy_capacity183(crest.legacy_settlements,date) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_legacy183(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
 auth jsonb; section text:=request->>'section'; page jsonb;today date; saved crest_private.operations; selected date;
 cutover crest.opening_cutovers; d crest.legacy_settlements; root crest.legacy_settlements; name text;
 search_term text;skip integer;
 keys constant text[]:=ARRAY['section','effectiveOn','filter','offset'];
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='LEGACY_OWNER_REQUIRED'; END IF;
 IF request IS NULL OR jsonb_typeof(request)<>'object' OR octet_length(request::text)>65536 OR section IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_QUERY_REQUIRED'; END IF;
 today:=(statement_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
 IF section='preview' AND request-ARRAY['section','input']='{}'::jsonb THEN
   RETURN crest_private.legacy_plan183(business,actor,epoch,auth->>'timezone',request->'input');
 ELSIF section='lookup' AND request-ARRAY['section','operationId','id','recoveryEpoch']='{}'::jsonb
   AND crest_private.unclassified_uuid(request->'operationId') AND crest_private.unclassified_uuid(request->'id')
   AND crest_private.unclassified_uuid(request->'recoveryEpoch') THEN
   SELECT * INTO saved FROM crest_private.operations o
      WHERE (o.business_id,o.operation_id,o.actor_id)=(business,(request->>'operationId')::uuid,actor);
   IF NOT FOUND THEN
     RETURN jsonb_build_object('state',CASE WHEN request->>'recoveryEpoch'=epoch::text THEN 'absent' ELSE 'restored' END);
   END IF;
   IF saved.command_type NOT IN ('finance.legacy.post','finance.legacy.retire') OR saved.state<>'committed'
     OR (saved.result->>'id',saved.result->>'recoveryEpoch') IS DISTINCT FROM (request->>'id',request->>'recoveryEpoch')
   THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
   RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 SELECT * INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=business AND c.time_zone=auth->>'timezone';
 IF section='entry' AND request-ARRAY['section','id','effectiveOn']='{}'::jsonb
      AND crest_private.unclassified_uuid(request->'id') AND crest_private.book_date181(request->'effectiveOn') THEN
   selected:=(request->>'effectiveOn')::date;
   SELECT * INTO d FROM crest.legacy_settlements x WHERE (x.business_id,x.id)=(business,($10->>'id')::uuid);
   IF d.id IS NULL OR selected>today OR selected<cutover.cutover_on THEN
     RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_SOURCE_REQUIRED';
   END IF;
   SELECT * INTO STRICT root FROM crest.legacy_settlements x WHERE (x.business_id,x.id)=(business,d.root_id);
   SELECT c.display_name INTO STRICT name FROM crest.customers c WHERE (c.business_id,c.id)=(business,d.customer_id);
   RETURN jsonb_build_object('businessId',business,'businessOn',today,'recoveryEpoch',epoch,'request',request,
     'customer',name,'receipt',crest_private.legacy_receipt183(d),
     'original',CASE WHEN d.id<>root.id THEN crest_private.legacy_receipt183(root) END,
     'capacity',crest_private.legacy_capacity183(d,selected));
 END IF;
 IF (request?&keys AND request-keys='{}'::jsonb AND section IN ('history','customers','channels')
    AND jsonb_typeof(request->'filter')='string' AND char_length(request->>'filter')<=200
    AND request->>'filter'!~'[[:cntrl:]]' AND crest_private.book_date181(request->'effectiveOn')
    AND jsonb_typeof(request->'offset')='number' AND request->>'offset'~'^(0|[1-9][0-9]{0,8})$') IS NOT TRUE
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_QUERY_REQUIRED'; END IF;
 selected:=(request->>'effectiveOn')::date;skip:=(request->>'offset')::integer;search_term:=lower(request->>'filter');
 IF selected>today OR skip%25<>0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_QUERY_REQUIRED';END IF;
 IF section='history' THEN
   WITH matches AS MATERIALIZED(
     SELECT x.id,x.created_at,c.display_name FROM crest.legacy_settlements x
     JOIN crest.customers c ON (c.business_id,c.id)=(x.business_id,x.customer_id)
     WHERE x.business_id=business AND (search_term='' OR strpos(lower(concat_ws(' ',c.display_name,x.id,x.root_id,x.customer_id,
       x.request#>>'{input,caseReference}',x.request#>>'{input,detail,receipt}',x.request#>>'{input,detail,source}',
       x.review->>'invoice',replace(x.kind,'_',' '))),search_term)>0 OR
       (x.kind='register' AND EXISTS(SELECT FROM jsonb_array_elements(x.request#>'{input,detail,parts}') p
          WHERE strpos(lower(p->>'invoice'),search_term)>0)))
   ), slice AS (SELECT * FROM matches ORDER BY created_at DESC,id OFFSET skip LIMIT 25)
   SELECT jsonb_build_object('total',(SELECT count(*) FROM matches),'rows',coalesce(jsonb_agg(jsonb_build_object(
     'id',x.id,'rootId',x.root_id,'customerId',x.customer_id,'label',s.display_name,'kind',x.kind,
     'effectiveOn',x.effective_on,'cents',x.cents::text,'reference',x.request#>'{input,caseReference}',
     'source',coalesce(x.request#>'{input,detail,receipt}',x.review->'invoice'))
     ORDER BY x.created_at DESC,x.id),'[]')) INTO page FROM slice s JOIN crest.legacy_settlements x ON (x.business_id,x.id)=(business,s.id);
 ELSIF section='customers' THEN
   WITH matches AS MATERIALIZED(
     SELECT c.id,c.display_name,c.archived_at IS NOT NULL AS archived FROM crest.customers c
      WHERE c.business_id=business AND strpos(lower(concat_ws(' ',c.display_name,c.id)),search_term)>0
   ), slice AS (SELECT * FROM matches ORDER BY lower(display_name),id OFFSET skip LIMIT 25)
   SELECT jsonb_build_object('total',(SELECT count(*) FROM matches),'rows',coalesce(jsonb_agg(
     jsonb_build_object('id',s.id,'label',s.display_name,'archived',s.archived) ORDER BY lower(s.display_name),s.id),'[]'))
    INTO page FROM slice s;
 ELSE
   page:=crest_private.book_directory181(business,section,selected,search_term,skip);
 END IF;
 RETURN page||jsonb_build_object('businessId',business,'businessOn',today,'recoveryEpoch',epoch,'request',request,
   'cutoverId',cutover.id,'cutoverOn',cutover.cutover_on);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.read_legacy183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_legacy183(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
