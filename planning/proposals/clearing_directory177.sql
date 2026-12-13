RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.clearing_directory177(
  tenant uuid,subject_kind text,item uuid,which text,section text,search_term text,skip integer,today date)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
DECLARE
  active_item crest.unclassified_money_items; result jsonb; selected date:=today; destination uuid;
BEGIN
  IF subject_kind NOT IN ('inflow','outflow','claim') OR section NOT IN ('directory','choices','history')
    OR (section='choices')<>(which IS NOT NULL)
    OR (item IS NULL)<>(section='directory' OR subject_kind='claim')
    OR (section='directory' AND subject_kind='claim') OR skip NOT BETWEEN 0 AND 1000000 OR skip%25<>0
    OR char_length(search_term)>160 OR search_term~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_FILTER_REQUIRED'; END IF;
  IF item IS NOT NULL THEN
    SELECT * INTO active_item FROM crest.unclassified_money_items i WHERE (i.business_id,i.id,i.kind)=(tenant,item,subject_kind);
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLEARING_SOURCE_REQUIRED'; END IF;
    selected:=active_item.actual_on;
    SELECT v.channel_id INTO STRICT destination FROM crest.money_channel_versions v WHERE (v.business_id,v.id)=(tenant,active_item.channel_version_id);
  END IF;
  IF section='directory' THEN
    WITH decisions AS (
      SELECT d.item_id,sum(CASE d.action WHEN 'classify' THEN d.cents::numeric ELSE -d.cents::numeric END) AS used
      FROM crest.clearing_decisions d WHERE d.business_id=tenant AND subject_kind='inflow' AND d.kind='inflow' GROUP BY d.item_id
      UNION ALL SELECT b.item_id,sum(CASE b.action WHEN 'return' THEN b.cents::numeric ELSE -b.cents::numeric END)
      FROM crest.unclassified_inflow_returns b WHERE b.business_id=tenant AND subject_kind='inflow' GROUP BY b.item_id
      UNION ALL SELECT r.item_id,sum(CASE r.action WHEN 'classify' THEN r.cents::numeric ELSE -r.cents::numeric END)
      FROM crest.unclassified_outflow_resolutions r WHERE r.business_id=tenant AND subject_kind='outflow' GROUP BY r.item_id
    ), matched AS (
      SELECT i.id,i.actual_on,i.cents,i.funding_origin_id,i.evidence_reference,i.event_id,v.label,v.channel_id,
        i.cents::numeric-coalesce(t.used,0) AS remaining,i.resolution_due_on
      FROM crest.unclassified_money_items i JOIN crest.money_channel_versions v ON (v.business_id,v.id)=(i.business_id,i.channel_version_id)
      LEFT JOIN (SELECT item_id,sum(used) AS used FROM decisions GROUP BY item_id) t ON t.item_id=i.id
      WHERE i.business_id=tenant AND i.kind=subject_kind
        AND strpos(lower(i.evidence_reference||' '||v.label||' '||i.id::text),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY (remaining>0) DESC,actual_on DESC,id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'eventId',p.event_id,'effectiveOn',p.actual_on,'dueOn',p.resolution_due_on,'cents',p.cents::text,
        'label',p.evidence_reference,'channel',p.label,'channelId',p.channel_id,'remainingCents',p.remaining::text,
        'fundingOriginId',p.funding_origin_id) ORDER BY (p.remaining>0) DESC,p.actual_on DESC,p.id),'[]')) INTO result FROM page p;
  ELSIF section='choices' THEN
    IF (subject_kind='outflow' AND which NOT IN ('debt_principal','tax_payable_settlement'))
      OR (subject_kind='inflow' AND which NOT IN ('customer_payment','transfer_arrival','supplier_refund_cost','supplier_refund_claim'))
      OR (subject_kind='claim' AND which<>'supplier_refund_cost') THEN
      RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_CHOICE_REQUIRED';
    END IF;
    WITH choices AS (
      SELECT c.id,c.display_name AS label,NULL::date AS started,NULL::numeric AS available
      FROM crest.customers c WHERE which='customer_payment' AND c.business_id=tenant AND c.archived_at IS NULL
      UNION ALL
      SELECT x.source_id,x.label,x.started,x.available FROM crest_private.clearing_capacity177(tenant,selected,which) x
      WHERE which<>'customer_payment' AND x.started<=selected AND x.available>0 AND x.label IS NOT NULL
        AND (which<>'transfer_arrival' OR x.channel_id=destination)
    ), matched AS (
      SELECT * FROM choices c WHERE strpos(lower(c.label||' '||c.id::text),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY started DESC,lower(label),id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'label',p.label,'effectiveOn',p.started,'capacityCents',p.available::text)
      ORDER BY p.started DESC,lower(p.label),p.id),'[]')) INTO result FROM page p;
  ELSE
    WITH entries AS (
      SELECT d.id,d.event_id,d.effective_on,d.action,d.cause,d.target_id,d.reverses_id,d.cents,d.source_sha256,
        d.review->>'targetLabel' AS label,d.request#>>'{input,evidence,reference}' AS evidence,
        d.request#>>'{input,reason}' AS reason,d.created_at,
        CASE d.action WHEN 'classify' THEN d.cents-(SELECT coalesce(sum(r.cents::numeric),0)
          FROM crest.clearing_decisions r WHERE (r.business_id,r.reverses_id)=(tenant,d.id)) ELSE 0 END AS remaining
      FROM crest.clearing_decisions d WHERE d.business_id=tenant AND d.kind=subject_kind AND d.item_id IS NOT DISTINCT FROM item
      UNION ALL
      SELECT b.id,b.event_id,b.effective_on,b.action,'mistaken_return',NULL,b.reverses_id,b.cents,b.source_sha256,
        v.label,b.request#>>'{externalEvidence,rawReference}',b.request->>'reason',b.created_at,
        CASE b.action WHEN 'return' THEN b.cents-(SELECT coalesce(sum(r.cents::numeric),0)
          FROM crest.unclassified_inflow_returns r WHERE (r.business_id,r.reverses_id)=(tenant,b.id)) ELSE 0 END
      FROM crest.unclassified_inflow_returns b JOIN crest.money_channel_versions v ON (v.business_id,v.id)=(b.business_id,b.channel_version_id)
      WHERE (b.business_id,b.item_id)=(tenant,item) AND subject_kind='inflow'
    ), matched AS (
      SELECT * FROM entries x WHERE strpos(lower(x.label||' '||x.evidence||' '||x.reason||' '||x.id::text),search_term)>0
    ), page AS (
      SELECT * FROM matched ORDER BY created_at DESC,id OFFSET skip LIMIT 25
    ) SELECT jsonb_build_object('total',(SELECT count(*) FROM matched),'rows',coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'eventId',p.event_id,'effectiveOn',p.effective_on,'action',p.action,'cause',p.cause,
        'targetId',p.target_id,'reversesId',p.reverses_id,'cents',p.cents::text,'sourceSha256',p.source_sha256,
        'label',p.label,'evidence',p.evidence,'reason',p.reason,'remainingCents',p.remaining::text)
      ORDER BY p.created_at DESC,p.id),'[]')) INTO result FROM page p;
  END IF;
  RETURN result;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_directory177(uuid,text,uuid,text,text,text,integer,date) FROM PUBLIC;

CREATE FUNCTION crest_commands.read_clearing177(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,
  provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on
SET timezone='UTC' SET datestyle='ISO,YMD' AS $sql$
DECLARE
  auth jsonb; section text:=request->>'section'; page jsonb; today date; saved crest_private.operations;
  keys constant text[]:=ARRAY['section','itemId','kind','cause','filter','offset'];
BEGIN
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
  auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
  IF NOT EXISTS(SELECT FROM crest.memberships m WHERE (m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLEARING_OWNER_REQUIRED'; END IF;
  IF request IS NULL OR jsonb_typeof(request)<>'object' OR octet_length(request::text)>32768 OR section IS NULL
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_QUERY_REQUIRED'; END IF;
  today:=(statement_timestamp() AT TIME ZONE (auth->>'timezone'))::date;
  IF section='preview' AND request-ARRAY['section','input']='{}'::jsonb THEN
    RETURN crest_private.clearing_prepare177(business,actor,epoch,auth->>'timezone',request->'input');
  ELSIF section='lookup' AND request-ARRAY['section','operationId','id','recoveryEpoch']='{}'::jsonb
    AND crest_private.unclassified_uuid(request->'operationId') AND crest_private.unclassified_uuid(request->'id')
    AND crest_private.unclassified_uuid(request->'recoveryEpoch') THEN
    SELECT * INTO saved FROM crest_private.operations o
      WHERE (o.business_id,o.operation_id,o.actor_id)=(business,(request->>'operationId')::uuid,actor);
    IF NOT FOUND THEN
      RETURN jsonb_build_object('state',CASE WHEN request->>'recoveryEpoch'=epoch::text THEN 'absent' ELSE 'restored' END);
    END IF;
    IF saved.command_type NOT IN ('finance.clearing.resolve','finance.clearing.retire') OR saved.state<>'committed'
      OR (saved.result->>'id',saved.result->>'recoveryEpoch') IS DISTINCT FROM (request->>'id',request->>'recoveryEpoch')
    THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
    RETURN jsonb_build_object('state','committed','receipt',saved.result);
  END IF;
  IF (request?&keys AND request-keys='{}'::jsonb AND jsonb_typeof(request->'kind')='string'
    AND jsonb_typeof(request->'filter')='string' AND (request->'itemId'='null' OR crest_private.unclassified_uuid(request->'itemId'))
    AND jsonb_typeof(request->'cause') IN ('string','null') AND jsonb_typeof(request->'offset')='number'
    AND request->>'offset'~'^(0|[1-9][0-9]{0,6})$') IS NOT TRUE
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLEARING_QUERY_REQUIRED'; END IF;
  page:=crest_private.clearing_directory177(business,request->>'kind',(request->>'itemId')::uuid,request->>'cause',
    section,lower(request->>'filter'),(request->>'offset')::integer,today);
  RETURN page||jsonb_build_object('businessId',business,'businessOn',today,'recoveryEpoch',epoch,'request',request);
END $sql$;
REVOKE ALL ON FUNCTION crest_commands.read_clearing177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_clearing177(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)
  TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
