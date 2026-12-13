-- Held P34 mathematical capacity guard. Does not authorize any posting branch.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_outflow_resolution_capacity(business uuid,item uuid)
RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE original bigint;root_sequence bigint;actual_on date;total integer;seen integer:=0;dates date[];date_index jsonb;size integer:=1;sums numeric[];minimum numeric[];maximum numeric[];node integer;a integer;b integer;low numeric;high numeric;delta numeric;remaining numeric;last_group bigint;entry record;
BEGIN
 SELECT i.cents,g.commit_sequence,i.actual_on INTO original,root_sequence,actual_on FROM crest.unclassified_money_items i JOIN crest.financial_events e ON(e.business_id,e.id)=(i.business_id,i.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(i.business_id,i.id)=(business,item) AND i.kind='outflow';
 IF original IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT count(*) INTO total FROM(SELECT 1 FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.item_id)=(business,item) LIMIT 10001)bounded;
 IF total>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_RESOLUTION_HISTORY_CAPACITY_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND(g.commit_sequence<=root_sequence OR e.effective_on<actual_on OR e.effective_on>DATE '9999-12-31')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_ORDER_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) LEFT JOIN crest.unclassified_outflow_resolutions p ON(p.business_id,p.item_id,p.id)=(r.business_id,r.item_id,r.reverses_id) LEFT JOIN crest.financial_events pe ON(pe.business_id,pe.id)=(p.business_id,p.event_id) LEFT JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(r.business_id,r.item_id)=(business,item) AND r.action='reverse' AND(p.id IS NULL OR p.action<>'classify' OR p.cause<>r.cause OR p.source_sha256<>r.original_source_sha256 OR p.economic_on<>r.economic_on OR pe.effective_on>e.effective_on OR(pg.commit_sequence,pe.event_sequence,p.component_sequence)>=(g.commit_sequence,e.event_sequence,r.component_sequence))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_REVERSAL_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions p WHERE(p.business_id,p.item_id)=(business,item) AND p.action='classify' AND(SELECT coalesce(sum(r.cents::numeric),0) FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.item_id,r.reverses_id)=(p.business_id,p.item_id,p.id))>p.cents::numeric) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_REVERSAL_CAPACITY_REQUIRED';END IF;
 IF EXISTS(SELECT g.id FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) GROUP BY g.id HAVING bool_or(r.action='reverse') AND count(DISTINCT e.effective_on)>1) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_CORRECTION_DATE_REQUIRED';END IF;
 SELECT array_agg(day ORDER BY day) INTO dates FROM(SELECT actual_on AS day UNION SELECT e.effective_on FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) WHERE(r.business_id,r.item_id)=(business,item))d;
 SELECT jsonb_object_agg(to_char(d.day,'YYYY-MM-DD'),d.position) INTO date_index FROM unnest(dates) WITH ORDINALITY d(day,position);
 WHILE size<cardinality(dates) LOOP size:=size*2;END LOOP;
 sums:=array_fill(0::numeric,ARRAY[size*2]);minimum:=sums;maximum:=sums;remaining:=original;last_group:=root_sequence;
 FOR entry IN SELECT r.action,r.cents,e.effective_on,g.commit_sequence,e.event_sequence,r.component_sequence FROM crest.unclassified_outflow_resolutions r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.item_id)=(business,item) ORDER BY g.commit_sequence,e.event_sequence,r.component_sequence LOOP
  IF entry.commit_sequence<>last_group AND(minimum[1]<-original::numeric OR maximum[1]>0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_DATED_CAPACITY_REQUIRED';END IF;last_group:=entry.commit_sequence;
  delta:=CASE WHEN entry.action='classify' THEN -entry.cents::numeric ELSE entry.cents::numeric END;remaining:=remaining+delta;
  IF remaining<0 OR remaining>original::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_ITEM_CAPACITY_REQUIRED';END IF;
  node:=size+(date_index->>to_char(entry.effective_on,'YYYY-MM-DD'))::integer-1;sums[node]:=sums[node]+delta;minimum[node]:=least(0,sums[node]);maximum[node]:=greatest(0,sums[node]);
  WHILE node>1 LOOP node:=node/2;a:=node*2;b:=a+1;sums[node]:=sums[a]+sums[b];low:=sums[a]+minimum[b];high:=sums[a]+maximum[b];minimum[node]:=least(minimum[a],low);maximum[node]:=greatest(maximum[a],high);END LOOP;
  seen:=seen+1;
 END LOOP;
 IF seen<>total THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_LINK_REQUIRED';END IF;
 IF minimum[1]<-original::numeric OR maximum[1]>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_DATED_CAPACITY_REQUIRED';END IF;
 RETURN remaining::bigint;
END $capacity$;
REVOKE ALL ON FUNCTION crest_private.unclassified_outflow_resolution_capacity(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_outflow_resolution_capacity(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
