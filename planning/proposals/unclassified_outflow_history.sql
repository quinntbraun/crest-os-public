-- Held P33 historical proof. Original commit-time guards remain unchanged.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_outflow_historical_context(business uuid,event uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $history$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;o crest_private.operations;v crest.money_channel_versions;m crest.account_mapping_versions;a crest.accounts;p crest.accounting_periods;generation bigint;channel_end date;mapping_end date;business_day date;period jsonb;mapping jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,e.unclassified_money_item_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 SELECT * INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,i.operation_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,i.channel_version_id);
 SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,i.clearing_mapping_id);
 SELECT * INTO STRICT p FROM crest.accounting_periods WHERE(business_id,id)=(business,e.period_id);
 business_day:=(i.review_context->>'businessOn')::date;
 IF p.created_at>g.created_at OR p.time_zone<>e.time_zone OR i.actual_on NOT BETWEEN p.starts_on AND p.through_on OR business_day<i.actual_on OR business_day>(g.created_at AT TIME ZONE e.time_zone)::date
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_PERIOD_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id)=(business,p.id) AND l.created_at<=g.created_at;
 IF generation%2<>0 OR e.period_generation<>generation THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_PERIOD_REQUIRED';END IF;
 period:=crest_private.fictional_accounting_period_snapshot(p)||jsonb_build_object('operationId',p.operation_id,'state','open','generation',generation::text);
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,v.account_id);
 IF v.created_at>g.created_at OR NOT v.active OR v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business' OR NOT crest_private.money_channel_account_matches(v.kind,v.ownership_scope,a)
 OR v.id IS DISTINCT FROM(SELECT c.id FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,v.channel_id) AND c.created_at<=g.created_at AND c.effective_from<=i.actual_on ORDER BY c.effective_from DESC LIMIT 1)
 OR(SELECT c.active FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,v.channel_id) AND c.created_at<=g.created_at AND c.effective_from<=business_day ORDER BY c.effective_from DESC LIMIT 1) IS DISTINCT FROM true
 OR(SELECT av.active FROM crest.account_versions av WHERE(av.business_id,av.account_id)=(business,v.account_id) AND av.created_at<=g.created_at ORDER BY av.version DESC LIMIT 1) IS DISTINCT FROM true
 OR NOT((v.opening_state='verified_zero' AND v.opening_on<=i.actual_on) OR(crest_private.opening_channel_approved(v,i.actual_on,e.time_zone) AND EXISTS(SELECT FROM crest.opening_cutovers c JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(c.business_id,c.group_id) WHERE c.business_id=business AND c.posted_at<=g.created_at AND og.commit_sequence<g.commit_sequence)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_CHANNEL_REQUIRED';END IF;
 SELECT min(c.effective_from) INTO channel_end FROM crest.money_channel_versions c WHERE(c.business_id,c.channel_id)=(business,v.channel_id) AND c.version>v.version AND c.created_at<=g.created_at;
 SELECT * INTO STRICT a FROM crest.accounts WHERE(business_id,id)=(business,m.account_id);
 IF m.created_at>g.created_at OR m.purpose<>'suspense_outflow' OR m.account_id=v.account_id OR NOT crest_private.fixed_finance_mapping_matches('suspense_outflow',a)
 OR m.id IS DISTINCT FROM(SELECT c.id FROM crest.account_mapping_versions c WHERE c.business_id=business AND c.purpose='suspense_outflow' AND c.created_at<=g.created_at AND c.effective_from<=i.actual_on ORDER BY c.effective_from DESC LIMIT 1)
 OR(SELECT av.active FROM crest.account_versions av WHERE(av.business_id,av.account_id)=(business,m.account_id) AND av.created_at<=g.created_at ORDER BY av.version DESC LIMIT 1) IS DISTINCT FROM true
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_MAPPING_REQUIRED';END IF;
 SELECT min(c.effective_from) INTO mapping_end FROM crest.account_mapping_versions c WHERE c.business_id=business AND c.purpose='suspense_outflow' AND c.version>m.version AND c.created_at<=g.created_at;
 mapping:=crest_private.finance_mapping_snapshot(m)||jsonb_build_object('accountCode',a.code,'accountType',a.account_type,'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role,'currency',a.currency,'effectiveUntil',to_char(mapping_end,'YYYY-MM-DD'));
 -- No source authority is minted here. The copied verifier reconstructs prior
 -- economic identities and recomputes the original captured fingerprint.
 RETURN jsonb_build_object('businessId',business,'recoveryEpoch',o.recovery_epoch,'ownerActorId',i.created_by,'businessOn',to_char(business_day,'YYYY-MM-DD'),'period',period,'channel',jsonb_build_object('versionId',v.id,'effectiveUntil',to_char(channel_end,'YYYY-MM-DD'),'channel',crest_private.money_channel_snapshot(v)),'clearingMapping',mapping);
END $history$;
REVOKE ALL ON FUNCTION crest_private.unclassified_outflow_historical_context(uuid,uuid) FROM PUBLIC;
DO $derive$ DECLARE definition text;changed text;needle text:='fresh:=crest_private.unclassified_money_source_context(business,i.created_by,o.recovery_epoch,''outflow'',v.channel_id,i.actual_on,e.time_zone);';BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_unclassified_outflow(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='50f5c7a3d837316acfb04c2cbcd3a4748a0a41ca8f4c64de0fbce53275e5f50b') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_PROOF_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef('crest_private.verify_unclassified_outflow(uuid,uuid)'::regprocedure) INTO definition;
 changed:=replace(definition,'CREATE OR REPLACE FUNCTION crest_private.verify_unclassified_outflow(','CREATE OR REPLACE FUNCTION crest_private.verify_unclassified_outflow_history(');
 IF changed=definition OR(length(changed)-length(replace(changed,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_PROOF_BASE_REQUIRED';END IF;
 changed:=replace(changed,needle,'fresh:=crest_private.unclassified_outflow_historical_context(business,event);');EXECUTE changed;
END $derive$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_outflow_history(uuid,uuid) FROM PUBLIC;
DO $dispatch$ DECLARE definition text;original text;prefix text:=E'BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND unclassified_money_item_id IS NOT NULL) THEN PERFORM crest_private.verify_unclassified_outflow($1,$2);RETURN;END IF;\n IF EXISTS(SELECT FROM crest.financial_events';BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 original:=replace(definition,prefix,'BEGIN IF EXISTS(SELECT FROM crest.financial_events');
 IF original=definition OR encode(sha256(convert_to(original,'UTF8')),'hex')<>'78bba020293033486b1f620dd870b4229856a3825f5f419268f8549977987bd2' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_HISTORY_DISPATCH_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,'PERFORM crest_private.verify_unclassified_outflow($1,$2);','PERFORM crest_private.verify_unclassified_outflow_history($1,$2);');
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
