-- HELD owner-money workspace. No new financial writes or normal activation.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_money_available(business uuid,root_kind text,root_id uuid,through_on date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $available$
DECLARE original bigint;available int8multirange;movement record;selected int8range;seen integer:=0;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') OR through_on IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 IF root_kind='contribution' THEN SELECT l.cents INTO original FROM crest.owner_contribution_lots l JOIN crest.financial_events e ON(e.business_id,e.id)=(l.business_id,l.event_id) WHERE(l.business_id,l.id)=(business,root_id) AND e.effective_on<=through_on;
 ELSIF root_kind='obligation' THEN SELECT o.cents INTO original FROM crest.owner_obligations o JOIN crest.financial_events e ON(e.business_id,e.id)=(o.business_id,o.event_id) WHERE(o.business_id,o.id)=(business,root_id) AND e.effective_on<=through_on;
 ELSE SELECT l.cents INTO original FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE(l.business_id,l.id)=(business,root_id) AND e.effective_on<=through_on;END IF;
 IF original IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_ORIGIN_REQUIRED';END IF;
 available:=int8multirange(int8range(0,original,'[)'));
 FOR movement IN
  WITH movements AS(
   SELECT m.id,m.event_id,m.offset_cents,m.cents,m.kind IN('conversion_restore','capital_return_restore') AS restore FROM crest.owner_contribution_movements m WHERE root_kind='contribution' AND(m.business_id,m.contribution_lot_id)=(business,root_id)
   UNION ALL SELECT x.id,x.event_id,x.offset_cents,x.cents,false FROM crest_private.owner_obligation_consumed_ranges(business) x WHERE root_kind='obligation' AND x.obligation_id=root_id
   UNION ALL SELECT m.id,m.event_id,m.offset_cents,m.cents,m.kind='restore' FROM crest.owner_custody_range_movements m WHERE root_kind='custody' AND(m.business_id,m.lot_id)=(business,root_id)
  ) SELECT m.* FROM movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(business,m.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE e.effective_on<=through_on ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,m.id LIMIT 10001
 LOOP
  seen:=seen+1;IF seen>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_RANGE_CAPACITY_REQUIRED';END IF;
  selected:=int8range(movement.offset_cents,movement.offset_cents+movement.cents,'[)');
  IF movement.offset_cents<0 OR movement.cents<=0 OR movement.offset_cents::numeric+movement.cents>original OR(movement.restore AND available && selected) OR(NOT movement.restore AND NOT available @> selected) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_MONEY_RANGE_SOURCE_REQUIRED';END IF;
  IF movement.restore THEN available:=available+int8multirange(selected);ELSE available:=available-int8multirange(selected);END IF;
 END LOOP;
 IF(SELECT count(*) FROM unnest(available))>256 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_RANGE_CAPACITY_REQUIRED';END IF;
 SELECT jsonb_build_object('availableCents',coalesce(sum((upper(r)::numeric-lower(r))),0)::text,'slices',coalesce(jsonb_agg(jsonb_build_object('offsetCents',lower(r)::text,'cents',(upper(r)::numeric-lower(r))::text) ORDER BY lower(r)),'[]'::jsonb)) INTO result FROM unnest(available) r;
 RETURN result;
END $available$;
REVOKE ALL ON FUNCTION crest_private.owner_money_available(uuid,text,uuid,date) FROM PUBLIC;
CREATE FUNCTION crest_private.owner_money_directory(business uuid,root_kind text,through_on date,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE listed jsonb;result jsonb;more boolean;cursor uuid;summary jsonb;row record;available jsonb;items jsonb:='[]'::jsonb;n integer:=0;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);
 PERFORM crest_private.verify_owner_contribution_movements(business);
 PERFORM crest_private.verify_owner_obligation_capacity(business);
 FOR row IN
  WITH roots AS(
   SELECT c.id,c.owner_actor_id,c.account_id,c.cents,c.event_id,CASE WHEN c.source_correction_id IS NULL THEN 'owner_paid_expense' ELSE 'funding_correction' END AS source_kind,c.source_funding_split_id AS funding_id,c.source_correction_id AS correction_id,NULL::uuid AS channel_id,NULL::uuid AS opening_component_id FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND c.business_id=business
   UNION ALL SELECT o.id,o.owner_actor_id,o.account_id,o.cents,o.event_id,CASE WHEN o.source_opening_component_id IS NOT NULL THEN 'approved_opening' WHEN o.source_correction_id IS NOT NULL THEN 'funding_correction' ELSE 'owner_paid_expense' END,o.source_funding_split_id,o.source_correction_id,NULL::uuid,o.source_opening_component_id FROM crest.owner_obligations o WHERE root_kind='obligation' AND o.business_id=business
   UNION ALL SELECT l.id,m.owner_actor_id,m.account_id,l.cents,m.event_id,CASE WHEN m.cause='opening' THEN 'approved_opening' ELSE 'customer_receipt' END,NULL::uuid,NULL::uuid,m.channel_id,m.opening_component_id FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND l.business_id=business
  ) SELECT r.*,e.effective_on,a.code,v.name FROM roots r JOIN crest.financial_events e ON(e.business_id,e.id)=(business,r.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(business,r.account_id) JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON true WHERE e.effective_on<=through_on AND(after_id IS NULL OR r.id>after_id) ORDER BY r.id LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,row.event_id);
  available:=crest_private.owner_money_available(business,root_kind,row.id,through_on);
  items:=items||jsonb_build_array(jsonb_build_object('id',row.id,'ownerId',row.owner_actor_id,'accountId',row.account_id,'accountCode',row.code,'accountName',row.name,'originalCents',row.cents::text,'availableCents',available->>'availableCents','slices',available->'slices','effectiveOn',row.effective_on,'eventId',row.event_id,'sourceKind',row.source_kind,'fundingId',row.funding_id,'correctionId',row.correction_id,'channelId',row.channel_id,'openingComponentId',row.opening_component_id));cursor:=row.id;
 END LOOP;
 SELECT jsonb_build_object('contributionCents',coalesce(sum(CASE WHEN a.code='3100' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'owedToOwnerCents',coalesce(sum(CASE WHEN a.code='2350' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'businessCustodyCents',coalesce(sum(CASE WHEN a.control_kind='owner_custody' THEN l.debit_cents::numeric-l.credit_cents ELSE 0 END),0)::text) INTO summary
 FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) WHERE l.business_id=business AND e.effective_on<=through_on;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',through_on,'kind',root_kind,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'summary',summary,'rows',items,'nextCursor',CASE WHEN n=51 THEN cursor END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_DIRECTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $directory$;
REVOKE ALL ON FUNCTION crest_private.owner_money_directory(uuid,text,date,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_directory(uuid,text,date,uuid) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_money_directory(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,root_kind text,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 actual_date:=coalesce(actual_date,business_date);
 IF NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_directory(business,root_kind,actual_date,after_id)||jsonb_build_object('businessOn',business_date,'timeZone',auth->>'timezone');
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
