-- Held source-context preparation. No posting, runtime grant or normal admission.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>167 OR to_regclass('crest.accounting_period_closes') IS NULL OR to_regclass('crest.unclassified_money_items') IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_MONEY_SOURCE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.unclassified_money_source_context(business uuid,actor uuid,epoch uuid,kind text,channel uuid,on_date date,zone text)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $context$
DECLARE v crest.money_channel_versions;m crest.account_mapping_versions;period jsonb;channel_end date;mapping_end date;mapping jsonb;identities jsonb;body jsonb;clearing_purpose text;
BEGIN
 IF kind IS NULL OR kind NOT IN('outflow','inflow') OR channel IS NULL OR on_date IS NULL OR on_date<DATE '1900-01-01' OR on_date>(clock_timestamp() AT TIME ZONE zone)::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_MONEY_INPUT_REQUIRED';END IF;
 SELECT crest_private.fictional_accounting_period_snapshot(p)||jsonb_build_object('operationId',p.operation_id,'state',CASE WHEN l.state='locked' THEN 'locked' ELSE 'open' END,'generation',coalesce(l.generation,0)::text) INTO period
 FROM crest.accounting_periods p LEFT JOIN LATERAL(SELECT h.state,h.generation FROM crest.accounting_period_locks h WHERE(h.business_id,h.period_id)=(p.business_id,p.id) ORDER BY h.generation DESC LIMIT 1)l ON true
 WHERE p.business_id=business AND p.time_zone=zone AND on_date BETWEEN p.starts_on AND p.through_on;
 IF period IS NULL OR period->>'state'<>'open' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_MONEY_OPEN_PERIOD_REQUIRED';END IF;
 SELECT * INTO v FROM crest.money_channel_versions x WHERE x.business_id=business AND x.id=crest_private.direct_receipt_channel(business,channel,on_date,zone);
 IF v.id IS NULL OR NOT v.active OR v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_MONEY_CHANNEL_REQUIRED';END IF;
 SELECT min(x.effective_from) INTO channel_end FROM crest.money_channel_versions x WHERE x.business_id=business AND x.channel_id=channel AND x.version>v.version;
 clearing_purpose:=CASE WHEN kind='outflow' THEN 'suspense_outflow' ELSE 'unidentified_inflow' END;
 SELECT selected.* INTO m FROM(SELECT x.* FROM crest.account_mapping_versions x WHERE x.business_id=business AND x.purpose=clearing_purpose AND x.effective_from<=on_date ORDER BY x.effective_from DESC LIMIT 1)selected
 JOIN crest.accounts a ON(a.business_id,a.id)=(selected.business_id,selected.account_id)
 JOIN LATERAL(SELECT x.active FROM crest.account_versions x WHERE(x.business_id,x.account_id)=(a.business_id,a.id) ORDER BY x.version DESC LIMIT 1)available ON available.active
 WHERE crest_private.fixed_finance_mapping_matches(clearing_purpose,a);
 IF m.id IS NULL OR m.account_id=v.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_MONEY_MAPPING_REQUIRED';END IF;
 SELECT min(x.effective_from) INTO mapping_end FROM crest.account_mapping_versions x WHERE x.business_id=business AND x.purpose=clearing_purpose AND x.version>m.version;
 SELECT crest_private.finance_mapping_snapshot(m)||jsonb_build_object('accountCode',a.code,'accountType',a.account_type,'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role,'currency',a.currency,'effectiveUntil',to_char(mapping_end,'YYYY-MM-DD')) INTO mapping FROM crest.accounts a WHERE(a.business_id,a.id)=(business,m.account_id);
 -- Read the shared evidence table across every economic family, never only
 -- suspense items. Refuse overflow rather than return a partial duplicate list.
 IF (SELECT count(*) FROM(SELECT 1 FROM crest.external_money_evidence x WHERE x.business_id=business LIMIT 10001)bounded)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_MONEY_IDENTITY_CAPACITY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',x.business_id,'providerNamespace',x.provider_namespace,'accountId',x.external_account_id,'envelopeId',x.id,'identity',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id)) ORDER BY x.id),'[]'::jsonb) INTO identities FROM crest.external_money_evidence x WHERE x.business_id=business;
 body:=jsonb_build_object('businessId',business,'recoveryEpoch',epoch,'ownerActorId',actor,'businessOn',to_char((clock_timestamp() AT TIME ZONE zone)::date,'YYYY-MM-DD'),'period',period,'channel',jsonb_build_object('versionId',v.id,'effectiveUntil',to_char(channel_end,'YYYY-MM-DD'),'channel',crest_private.money_channel_snapshot(v)),'clearingMapping',mapping,'externalEvidence',identities);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_MONEY_SOURCE_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $context$;
REVOKE ALL ON FUNCTION crest_private.unclassified_money_source_context(uuid,uuid,uuid,text,uuid,date,text) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_unclassified_money_context(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,kind text,channel uuid,on_date date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $read$
DECLARE auth jsonb;body jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 body:=crest_private.unclassified_money_source_context(business,actor,epoch,kind,channel,on_date,auth->>'timezone');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);
 RETURN body;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_money_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
