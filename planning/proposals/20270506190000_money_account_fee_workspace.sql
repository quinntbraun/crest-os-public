-- Held authenticated workspace reads. No bank credentials or personal balances.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_money_account_fee_options(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE auth jsonb;business_date date;channels jsonb;period jsonb;result jsonb;fee uuid;total bigint;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 WITH eligible AS MATERIALIZED(
  SELECT v.*,a.code FROM(SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=actual_date ORDER BY c.channel_id,c.effective_from DESC)v
  JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id)
  WHERE v.id=crest_private.direct_receipt_channel(business,v.channel_id,actual_date,auth->>'timezone')
  ORDER BY v.label COLLATE "C",v.channel_id LIMIT 201
 ) SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('channelId',v.channel_id,'versionId',v.id,'version',v.version::text,'label',v.label,'kind',v.kind,'accountId',v.account_id,'accountCode',v.code,'maskedSuffix',v.masked_suffix,'providerNamespace',v.provider_namespace) ORDER BY v.label COLLATE "C",v.channel_id),'[]'::jsonb) INTO total,channels FROM eligible v;
 IF total>200 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='MONEY_ACCOUNT_FEE_OPTIONS_CAPACITY_REQUIRED';END IF;
 SELECT jsonb_build_object('id',p.id,'startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'generation',coalesce(l.generation,0)::text,'state',CASE WHEN l.state='locked' THEN 'locked' ELSE 'open' END) INTO period
 FROM crest.accounting_periods p LEFT JOIN LATERAL(SELECT k.generation,k.state FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id) ORDER BY k.generation DESC LIMIT 1)l ON true
 WHERE p.business_id=business AND p.time_zone=auth->>'timezone' AND actual_date BETWEEN p.starts_on AND p.through_on;
 fee:=crest_private.business_transfer_mapping(business,'fee',actual_date);
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',actual_date,'businessOn',business_date,'timeZone',auth->>'timezone','period',period,'channels',channels,'feeMappingId',fee,'unattributedEmbeddedFees',crest_private.has_unattributed_embedded_fees(business),'completeBooks',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $options$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_money_account_fee_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_money_account_fee_directory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE auth jsonb;result jsonb;rows jsonb;more boolean;cursor bigint;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF before_sequence IS NOT NULL AND before_sequence<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_CURSOR_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 -- Dated immutable posting verification also works after the period closes.
 PERFORM crest_private.verify_fee_report_sources(business,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 WITH selected AS MATERIALIZED(
 SELECT f.*,g.commit_sequence,c.event_id,v.label,a.code,x.id_namespace,x.external_id,x.raw_reference
 FROM crest.money_account_fees f
 JOIN crest.fee_components c ON c.business_id=f.business_id AND c.id=f.fee_component_id
 JOIN crest.financial_events e ON e.business_id=c.business_id AND e.id=c.event_id
 JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id
 JOIN crest.money_channel_versions v ON v.business_id=f.business_id AND v.id=f.channel_version_id
 JOIN crest.accounts a ON a.business_id=v.business_id AND a.id=v.account_id
 JOIN crest.external_money_evidence x ON x.business_id=f.business_id AND x.id=f.debit_evidence_id
 WHERE f.business_id=business AND(before_sequence IS NULL OR g.commit_sequence<before_sequence)
 ORDER BY g.commit_sequence DESC LIMIT 51
 ),listed AS MATERIALIZED(SELECT * FROM selected ORDER BY commit_sequence DESC LIMIT 50)
 SELECT coalesce(jsonb_agg(jsonb_build_object('receipt',crest_private.money_account_fee_receipt(f),'commitSequence',l.commit_sequence::text,'channelLabel',l.label,'accountCode',l.code,
 'debitEvidence',jsonb_build_object('namespace',l.id_namespace,'id',l.external_id,'rawReference',l.raw_reference,'confirmation',l.debit_confirmation)) ORDER BY l.commit_sequence DESC),'[]'::jsonb),
 (SELECT count(*)>50 FROM selected),min(l.commit_sequence) INTO rows,more,cursor
 FROM listed l JOIN crest.money_account_fees f ON f.business_id=l.business_id AND f.id=l.id;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'rows',rows,'nextCursor',CASE WHEN more THEN cursor::text END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='MONEY_ACCOUNT_FEE_DIRECTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $directory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_money_account_fee_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
