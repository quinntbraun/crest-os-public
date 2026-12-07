-- Held authenticated workspace reads. No bank credentials or personal balances.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_business_transfer_options(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE auth jsonb;business_date date;channels jsonb;period jsonb;result jsonb;transit uuid;fee uuid;total bigint;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 WITH eligible AS MATERIALIZED(
  SELECT v.*,a.code FROM(SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=actual_date ORDER BY c.channel_id,c.effective_from DESC)v
  JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id)
  WHERE v.id=crest_private.direct_receipt_channel(business,v.channel_id,actual_date,auth->>'timezone')
  ORDER BY v.label COLLATE "C",v.channel_id LIMIT 201
 ) SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('channelId',v.channel_id,'versionId',v.id,'version',v.version::text,'label',v.label,'kind',v.kind,'accountId',v.account_id,'accountCode',v.code,'maskedSuffix',v.masked_suffix) ORDER BY v.label COLLATE "C",v.channel_id),'[]'::jsonb) INTO total,channels FROM eligible v;
 IF total>200 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_OPTIONS_CAPACITY_REQUIRED';END IF;
 SELECT jsonb_build_object('id',p.id,'startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'generation',coalesce(l.generation,0)::text,'state',CASE WHEN l.state='locked' THEN 'locked' ELSE 'open' END) INTO period
 FROM crest.accounting_periods p LEFT JOIN LATERAL(SELECT k.generation,k.state FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id) ORDER BY k.generation DESC LIMIT 1)l ON true
 WHERE p.business_id=business AND p.time_zone=auth->>'timezone' AND actual_date BETWEEN p.starts_on AND p.through_on;
 transit:=crest_private.business_transfer_mapping(business,'transfer_transit',actual_date);fee:=crest_private.business_transfer_mapping(business,'fee',actual_date);
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',actual_date,'businessOn',business_date,'timeZone',auth->>'timezone','period',period,'channels',channels,'transitMappingId',transit,'feeMappingId',fee,'completeBooks',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $options$;
CREATE FUNCTION crest_commands.read_fictional_business_transfer_directory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,status text,after_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE result jsonb;data jsonb;next_cursor text;
BEGIN
 IF status IS NULL OR status NOT IN('all','in_transit','settled') OR(after_sequence IS NOT NULL AND after_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_DIRECTORY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 WITH candidates AS MATERIALIZED(
  SELECT t.*,initial.id AS initial_leg_id,initial.kind AS initial_kind,initial.actual_on,origin.label AS origin_label,destination.label AS destination_label,
   origin.version AS origin_version,destination.version AS destination_version,g.commit_sequence,
   CASE WHEN initial.kind='same_day' THEN 0 ELSE t.gross_cents::numeric-coalesce((SELECT sum(l.gross_cents::numeric) FROM crest.business_transfer_legs l WHERE(l.business_id,l.transfer_id)=(t.business_id,t.id) AND l.kind IN('arrival','return')),0) END AS remaining,
   (SELECT count(*) FROM crest.business_transfer_legs l WHERE(l.business_id,l.transfer_id)=(t.business_id,t.id)) AS leg_count
  FROM crest.business_money_transfers t JOIN crest.business_transfer_legs initial ON(initial.business_id,initial.transfer_id)=(t.business_id,t.id) AND initial.kind IN('dispatch','same_day')
  JOIN crest.money_channel_versions origin ON(origin.business_id,origin.id)=(initial.business_id,initial.origin_version_id)
  JOIN crest.money_channel_versions destination ON(destination.business_id,destination.id)=(initial.business_id,initial.destination_version_id)
  JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(initial.business_id,initial.id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE t.business_id=business AND(after_sequence IS NULL OR g.commit_sequence<after_sequence)
 ),bounded AS MATERIALIZED(
  SELECT * FROM candidates c WHERE status='all' OR(status='in_transit' AND c.remaining>0) OR(status='settled' AND c.remaining=0) ORDER BY commit_sequence DESC LIMIT 51
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('transferId',c.id,'initialLegId',c.initial_leg_id,'initialOperationId',c.operation_id,'initialKind',c.initial_kind,'dispatchedOn',c.actual_on,
  'originChannelId',c.origin_channel_id,'destinationChannelId',c.destination_channel_id,'originAccountId',c.origin_account_id,'destinationAccountId',c.destination_account_id,
  'originLabel',c.origin_label,'destinationLabel',c.destination_label,'originVersion',c.origin_version::text,'destinationVersion',c.destination_version::text,
  'grossCents',c.gross_cents::text,'remainingTransitCents',c.remaining::text,'feeExpectationCents',c.fee_expectation_cents::text,'commitSequence',c.commit_sequence::text,'legCount',c.leg_count::text,
  'state',CASE WHEN c.remaining=0 THEN 'settled' ELSE 'in_transit' END) ORDER BY c.commit_sequence DESC),'[]'::jsonb) INTO data FROM bounded c;
 IF jsonb_array_length(data)>50 THEN next_cursor:=data->49->>'commitSequence';data:=data-50;END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'status',status,'rows',data,'nextCursor',next_cursor,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_DIRECTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $directory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_business_transfer_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date),crest_commands.read_fictional_business_transfer_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
