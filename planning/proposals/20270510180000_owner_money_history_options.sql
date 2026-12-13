-- HELD owner-money activity and dated action options. No new financial writes.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_money_history(business uuid,root_kind text,root_id uuid,through_on date,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE available jsonb;original bigint;items jsonb:='[]'::jsonb;item record;n integer:=0;cursor_commit bigint;cursor_event bigint;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') OR root_id IS NULL OR through_on IS NULL OR(before_commit IS NULL) IS DISTINCT FROM(before_event IS NULL) OR before_commit<1 OR before_event<1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_HISTORY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 available:=crest_private.owner_money_available(business,root_kind,root_id,through_on);
 SELECT r.cents INTO STRICT original FROM(
  SELECT c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
  UNION ALL SELECT o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
  UNION ALL SELECT l.cents FROM crest.owner_custody_lots l WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
 )r;
 FOR item IN
  WITH uses AS(
   SELECT c.event_id,'origin'::text AS kind,'created'::text AS effect,c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
   UNION ALL SELECT o.event_id,'origin','created',o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
   UNION ALL SELECT m.event_id,'origin','created',l.cents FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind IN('conversion_restore','capital_return_restore') THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_contribution_movements m WHERE root_kind='contribution' AND(m.business_id,m.contribution_lot_id)=(business,root_id)
   UNION ALL SELECT x.event_id,x.kind,'used',x.cents FROM crest_private.owner_obligation_consumed_ranges(business) x WHERE root_kind='obligation' AND x.obligation_id=root_id
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind='restore' THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_custody_range_movements m WHERE root_kind='custody' AND(m.business_id,m.lot_id)=(business,root_id)
  ),events AS(
   SELECT u.event_id,u.kind,u.effect,sum(u.cents::numeric)::bigint AS cents FROM uses u GROUP BY u.event_id,u.kind,u.effect
  ) SELECT x.*,e.effective_on,e.event_sequence,g.commit_sequence,g.created_at,g.created_by,
    coalesce(s.reason,c.reason,r.reason,f.reason) AS reason,coalesce(s.evidence,c.evidence,r.evidence,f.evidence) AS evidence,
    CASE WHEN r.id IS NOT NULL THEN 'capital_return_reversal' WHEN s.id IS NOT NULL THEN 'owner_settlement' WHEN c.id IS NOT NULL THEN 'funding_correction' WHEN e.posted_expense_id IS NOT NULL THEN 'expense' ELSE 'original' END AS source_kind,
    coalesce(r.id,s.id,c.id,e.posted_expense_id,e.id) AS source_id
  FROM events x JOIN crest.financial_events e ON(e.business_id,e.id)=(business,x.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(e.business_id,e.owner_settlement_id)
  LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(e.business_id,e.owner_funding_correction_id)
  LEFT JOIN crest.owner_capital_return_reversals r ON(r.business_id,r.id)=(e.business_id,e.owner_capital_return_reversal_id)
  LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.event_id)=(e.business_id,e.id)
  WHERE e.effective_on<=through_on AND(before_commit IS NULL OR(g.commit_sequence,e.event_sequence)<(before_commit,before_event)) ORDER BY g.commit_sequence DESC,e.event_sequence DESC LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,item.event_id);
  items:=items||jsonb_build_array(jsonb_build_object('eventId',item.event_id,'effectiveOn',item.effective_on,'commitSequence',item.commit_sequence::text,'eventSequence',item.event_sequence::text,'recordedAt',to_char(item.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'actorId',item.created_by,'kind',item.kind,'effect',item.effect,'cents',item.cents::text,'sourceKind',item.source_kind,'sourceId',item.source_id,'reason',item.reason,'evidence',item.evidence));cursor_commit:=item.commit_sequence;cursor_event:=item.event_sequence;
 END LOOP;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'rootId',root_id,'kind',root_kind,'actualOn',through_on,'originalCents',original::text,'availableCents',available->>'availableCents','financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'rows',items,'nextCursor',CASE WHEN n=51 THEN jsonb_build_object('commitSequence',cursor_commit::text,'eventSequence',cursor_event::text) END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_HISTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_private.owner_money_history(uuid,text,uuid,date,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_history(uuid,text,uuid,date,bigint,bigint) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_money_action_options(business uuid,actual_date date,zone text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE channels jsonb;counted integer;period jsonb;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 WITH eligible AS MATERIALIZED(
  SELECT v.* FROM(SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=actual_date ORDER BY c.channel_id,c.effective_from DESC,c.version DESC)v
  WHERE v.id=crest_private.owner_custody_receipt_channel(business,v.channel_id,actual_date,zone) ORDER BY v.label COLLATE "C",v.channel_id LIMIT 201
 )SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('id',v.channel_id,'versionId',v.id,'version',v.version::text,'label',v.label,'kind',v.kind,'ownerId',v.owner_actor_id,'accountId',v.account_id,'providerNamespace',v.provider_namespace,'maskedSuffix',v.masked_suffix) ORDER BY v.label COLLATE "C",v.channel_id),'[]'::jsonb) INTO counted,channels FROM eligible v;
 IF counted>200 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_OPTIONS_CAPACITY_REQUIRED';END IF;
 SELECT jsonb_build_object('id',p.id,'startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'generation',coalesce(l.generation,0)::text,'state',CASE WHEN l.state='locked' THEN 'locked' ELSE 'open' END) INTO period
 FROM crest.accounting_periods p LEFT JOIN LATERAL(SELECT k.generation,k.state FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id) ORDER BY k.generation DESC LIMIT 1)l ON true
 WHERE p.business_id=business AND p.time_zone=zone AND actual_date BETWEEN p.starts_on AND p.through_on;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',actual_date,'timeZone',zone,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'channels',channels,'payableMappingId',crest_private.owner_funding_mapping(business,'due_owner',actual_date),'contributionMappingId',crest_private.owner_funding_mapping(business,'owner_contribution',actual_date),'period',period,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_OPTIONS_CAPACITY_REQUIRED';END IF;RETURN result;
END $options$;
REVOKE ALL ON FUNCTION crest_private.owner_money_action_options(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_action_options(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_money_history(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,root_kind text,root_id uuid,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_history(business,root_kind,root_id,actual_date,before_commit,before_event);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_owner_money_action_options(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;actual_date:=coalesce(actual_date,business_date);
 IF NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_action_options(business,actual_date,auth->>'timezone')||jsonb_build_object('businessOn',business_date);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
